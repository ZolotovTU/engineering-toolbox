import os
import sys
from urllib.parse import quote, urlparse

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else os.environ.get("BASE_URL", "")).rstrip("/")
if not BASE:
    BASE = "https://engineering-toolbox-7g572l1w3-ztu-team.vercel.app"

# Vercel's new edge IPs are unreachable from some RU networks; the classic
# anycast still works. Pass `--anycast` to pin the host to it.
USE_ANYCAST = "--anycast" in sys.argv
failed = 0


def launch_options():
    if not USE_ANYCAST:
        return {}
    host = urlparse(BASE).hostname
    return {
        "args": [f"--host-resolver-rules=MAP {host} 76.76.21.21"],
    }


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


with sync_playwright() as p:
    browser = p.chromium.launch(**launch_options())
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    # Landing
    page.goto(BASE + "/")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1200)
    for text in [
        "PROBE",
        "Четыре инструмента в одном окне",
        "Как устроен PROBE",
        "Бесплатно, без аккаунта",
        "Нашли баг или нужен новый модуль?",
    ]:
        check(f"landing: {text}", page.get_by_text(text, exact=False).count() > 0)
    check("3D canvas mounted", page.locator("canvas").count() > 0)
    check(
        "hero title split by GSAP",
        page.evaluate("() => document.querySelector('.hero-title')?.children.length ?? 0") > 0,
    )

    # Tools: share-link
    page.goto(f"{BASE}/tools?tab=crc&input={quote('01 03 00 00 00 02')}")
    page.wait_for_load_state("networkidle")
    check(
        "CRC tab from ?tab",
        page.get_by_role("tab", name="CRC").get_attribute("aria-selected") == "true",
    )
    check(
        "CRC input from ?input",
        page.locator("textarea:visible").first.input_value() == "01 03 00 00 00 02",
    )
    check("CRC result C4 0B", page.get_by_text("C4 0B").count() > 0)

    # Calculators
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_load_state("networkidle")
    for label in ["20 мА", "100 мВт", "150 Ом", "1.59 кГц", "4.7 кОм"]:
        check(f"calc: {label}", page.get_by_text(label).count() > 0)

    # Protobuf
    page.goto(f"{BASE}/tools?tab=protobuf&input={quote('28 FF FF FF FF FF FF FF FF FF 01')}")
    page.wait_for_load_state("networkidle")
    check(
        "protobuf uint64",
        page.get_by_text("18446744073709551615").count() > 0,
    )

    # New in this build: tabs order, unit pickers, PWA manifest
    check(
        "calculators tab first",
        page.get_by_role("tab").first.inner_text().strip() == "Калькуляторы",
    )
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_load_state("networkidle")
    check(
        "unit picker present",
        page.get_by_role(
            "combobox", name="R: единица измерения", exact=True
        ).count()
        >= 1,
    )
    check(
        "calculator schemas rendered",
        page.locator("svg[role='img']").count() >= 5,
    )
    status = page.evaluate(
        "async () => (await fetch('/manifest.webmanifest')).status"
    )
    check("PWA manifest served", status == 200, status)

    # Feedback form: validation + delivery state
    page.goto(f"{BASE}/feedback")
    page.wait_for_load_state("networkidle")
    page.get_by_role("button", name="Отправить").click()
    check("feedback validation", page.get_by_text("Опишите проблему").count() > 0)
    page.locator("textarea").first.fill("Проверка после деплоя: кадр 01 03 00 00 00 02")
    page.get_by_role("button", name="Отправить").click()
    page.wait_for_timeout(4000)
    delivered = page.get_by_text("Спасибо, сообщение отправлено").count() > 0
    fallback = page.get_by_role("link", name="Отправить письмом").count() > 0
    check(
        "feedback delivery or mailto fallback",
        delivered or fallback,
        "delivered" if delivered else ("fallback" if fallback else "нет состояния"),
    )
    check("feedback not stuck in sending", page.get_by_role("button", name="Отправка…").count() == 0)

    # Mobile 375
    page.set_viewport_size({"width": 375, "height": 812})
    for path in ["/", "/tools?tab=calc", "/feedback"]:
        page.goto(BASE + path)
        page.wait_for_load_state("networkidle")
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        check(f"no horizontal scroll {path}", overflow <= 1, f"{overflow}px")

    real_errors = [
        e
        for e in errors
        if "Failed to load resource" not in e and "api.web3forms.com" not in e
    ]
    check("no console errors", len(real_errors) == 0, " | ".join(real_errors))

    browser.close()

raise SystemExit(1 if failed else 0)
