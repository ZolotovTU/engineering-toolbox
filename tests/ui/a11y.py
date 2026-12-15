import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

AXE_URL = "https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js"
LOCAL_AXE = (
    Path(__file__).resolve().parents[2] / "node_modules" / "axe-core" / "axe.min.js"
)
PUBLIC_PAGES = [
    ("/", "landing"),
    ("/tools?tab=calc", "tools-calc"),
    ("/feedback", "feedback"),
    ("/login", "login"),
]
PRIVATE_PAGES = [
    ("/library", "library"),
    ("/library/assist", "assist"),
]
BACKEND = Path(__file__).resolve().parents[2] / "backend"


def env(name: str) -> str:
    env_file = BACKEND / ".env"
    if not env_file.exists():
        return ""
    for line in env_file.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    return ""


def run_axe(page, label) -> int:
    if LOCAL_AXE.exists():
        try:
            page.add_script_tag(path=str(LOCAL_AXE))
        except Exception:  # noqa: BLE001 - fall through to CDN
            pass
    if page.evaluate("() => typeof axe === 'undefined'"):
        try:
            page.add_script_tag(url=AXE_URL)
        except Exception as error:  # noqa: BLE001
            raise RuntimeError(
                f"{label}: axe not loaded ({type(error).__name__}); a11y gate cannot pass blind"
            ) from error
    if page.evaluate("() => typeof axe === 'undefined'"):
        raise RuntimeError(f"{label}: axe not loaded; a11y gate cannot pass blind")
    result = page.evaluate(
        """async () => {
            const r = await axe.run(document, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
            })
            return r.violations.map(v => ({
                id: v.id,
                impact: v.impact,
                nodes: v.nodes.length,
                help: v.help,
                targets: v.nodes.slice(0, 5).map(n => n.target.join(' ')),
            }))
        }"""
    )
    print(f"{label}: violations={len(result)}")
    for item in result:
        print(f"   {item['id']} [{item['impact']}] x{item['nodes']}: {item['help']}")
        for target in item.get("targets", []):
            print(f"      target: {target}")
    return len(result)


def main() -> int:
    email = env("SUPABASE_TEST_ANNA_EMAIL")
    password = env("SUPABASE_TEST_ANNA_PASSWORD")
    total = 0

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for scheme in ("light", "dark"):
            context = browser.new_context(
                viewport={"width": 1200, "height": 1000}, color_scheme=scheme
            )
            page = context.new_page()
            for path, name in PUBLIC_PAGES:
                page.goto("http://localhost:3000" + path)
                page.wait_for_timeout(1500)
                total += run_axe(page, f"{scheme}/{name}")

            if email and password:
                page.goto("http://localhost:3000/login")
                page.get_by_label("Email").fill(email)
                page.get_by_label("Пароль").fill(password)
                page.get_by_role("button", name="Войти").click()
                page.wait_for_url("**/library", timeout=20000)
                for path, name in PRIVATE_PAGES:
                    page.goto("http://localhost:3000" + path)
                    page.wait_for_timeout(2500)
                    total += run_axe(page, f"{scheme}/{name}")
            else:
                print("private pages skipped: test credentials are not configured")

            context.close()
        browser.close()

    print(f"total violations: {total}")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
