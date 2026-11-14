from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 1200, "height": 1000})
    context.add_init_script("localStorage.clear()")
    page = context.new_page()
    page.goto("http://localhost:3000/tools?tab=calc")
    page.wait_for_timeout(2500)
    panel = page.locator("[role='tabpanel']:visible section").nth(0)
    print("inputs:", panel.locator("input").all())
    for i in range(panel.locator("input").count()):
        el = panel.locator("input").nth(i)
        print(i, el.input_value(), el.get_attribute("id"))
    print("labels:", panel.locator("label").all_inner_texts())

    panel.get_by_role("combobox", name="I: единица измерения", exact=True).click()
    page.wait_for_timeout(300)
    page.get_by_role("option", name="мА", exact=True).click()
    page.wait_for_timeout(300)
    i_input = panel.get_by_label("I", exact=True)
    print("I input found:", i_input.count())
    i_input.fill("20")
    page.wait_for_timeout(500)
    for i in range(panel.locator("input").count()):
        el = panel.locator("input").nth(i)
        print("after", i, el.input_value())
    print(panel.inner_text()[:400])
    browser.close()
