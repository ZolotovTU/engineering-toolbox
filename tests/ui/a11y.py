from playwright.sync_api import sync_playwright

AXE_URL = "https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js"
PAGES = [
    ("/", "landing"),
    ("/tools?tab=calc", "tools-calc"),
    ("/feedback", "feedback"),
]


def run_axe(page, label):
    try:
        page.add_script_tag(url=AXE_URL)
    except Exception as error:  # noqa: BLE001
        print(f"{label}: axe not loaded: {type(error).__name__}")
        return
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
            }))
        }"""
    )
    print(f"{label}: violations={len(result)}")
    for item in result:
        print(f"   {item['id']} [{item['impact']}] x{item['nodes']}: {item['help']}")


with sync_playwright() as p:
    browser = p.chromium.launch()
    for scheme in ("light", "dark"):
        context = browser.new_context(
            viewport={"width": 1200, "height": 1000}, color_scheme=scheme
        )
        page = context.new_page()
        for path, name in PAGES:
            page.goto("http://localhost:3000" + path)
            page.wait_for_timeout(2000)
            run_axe(page, f"{scheme}/{name}")
        context.close()
    browser.close()
