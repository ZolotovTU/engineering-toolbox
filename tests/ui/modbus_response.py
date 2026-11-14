from urllib.parse import quote

from playwright.sync_api import sync_playwright

RESPONSE = "01 03 04 00 E6 00 14 1B CB"

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(
        viewport={"width": 1200, "height": 1000}, device_scale_factor=2
    )
    context.add_init_script("localStorage.clear()")
    page = context.new_page()
    page.goto(f"http://localhost:3000/tools?tab=modbus&input={quote(RESPONSE)}")
    page.wait_for_timeout(2500)
    panel = page.locator("[role='tabpanel']:visible section").nth(0)
    print("kind label:", page.get_by_text("ответ").count())
    print("schema label:", panel.locator("svg[role='img']").get_attribute("aria-label"))
    panel.screenshot(path="tests/ui/artifacts/modbus-response.png")
    browser.close()
