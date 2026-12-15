from playwright.sync_api import sync_playwright

failed = 0


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 1200, "height": 1000})
    context.add_init_script("localStorage.clear()")
    page = context.new_page()

    page.goto("http://localhost:3000/tools")
    page.wait_for_timeout(2500)

    # First tab is calculators
    first_tab = page.get_by_role("tab").first
    check("first tab is Калькуляторы", first_tab.inner_text().strip() == "Калькуляторы")
    check(
        "calculators active by default",
        page.get_by_role("tab", name="Калькуляторы").get_attribute("aria-selected")
        == "true",
    )

    panel = page.locator("[role='tabpanel']:visible section").nth(0)
    u_field = panel.locator("input").first

    u_field.fill("")
    u_field.type("abc")
    check("letters rejected in U", u_field.input_value() == "", u_field.input_value())

    u_field.type("1a2,5b")
    check(
        "digits and comma kept",
        u_field.input_value() == "12.5",
        u_field.input_value(),
    )

    # Modbus integer field
    page.goto("http://localhost:3000/tools?tab=modbus")
    page.wait_for_timeout(2000)
    slave = page.locator("input").first
    slave.fill("")
    slave.type("12a3")
    check("letters rejected in slave", slave.input_value() == "123", slave.input_value())

    # Tab order persisted in the list
    page.goto("http://localhost:3000/tools")
    page.wait_for_timeout(1500)
    labels = page.get_by_role("tab").all_inner_texts()
    check(
        "tab order",
        [label.strip() for label in labels]
        == ["Калькуляторы", "Protobuf", "CRC", "Modbus RTU", "ОУ"],
        labels,
    )

    browser.close()

raise SystemExit(1 if failed else 0)
