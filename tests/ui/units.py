from playwright.sync_api import sync_playwright

failed = 0


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(
        viewport={"width": 1200, "height": 1000}, device_scale_factor=2
    )
    context.add_init_script("localStorage.clear()")
    page = context.new_page()

    page.goto("http://localhost:3000/tools?tab=calc")
    page.wait_for_timeout(2500)

    r_unit = page.get_by_role("combobox", name="R: единица измерения", exact=True).first
    check("R unit select exists", r_unit.count() == 1)
    check("R default unit is Ом", r_unit.inner_text().strip() == "Ом", r_unit.inner_text())

    r1_unit = page.get_by_role("combobox", name="R1: единица измерения", exact=True)
    check("R1 default unit is кОм", r1_unit.inner_text().strip() == "кОм")
    c_unit = page.get_by_role("combobox", name="C: единица измерения", exact=True)
    check("C default unit is нФ", c_unit.inner_text().strip() == "нФ")
    fc_unit = page.get_by_role("combobox", name="fc: единица измерения", exact=True)
    check("fc default unit is кГц", fc_unit.inner_text().strip() == "кГц")

    check("divider 10k/10k -> 2.5 В", page.get_by_text("2.5 В").count() > 0)
    check("RC 1k/100n -> 1.59 кГц", page.get_by_text("1.59 кГц").count() > 0)

    # Change R unit to кОм: 250 Ом becomes 250 кОм -> 20 мкА
    r_unit.click()
    page.wait_for_timeout(300)
    page.get_by_role("option", name="кОм").click()
    page.wait_for_timeout(400)
    check("after кОм selection I = 20 мкА", page.get_by_text("20 мкА").count() > 0)

    page.locator("[role='tabpanel']:visible section").first.screenshot(
        path="tests/ui/artifacts/panel-units.png"
    )

    # Mobile
    page.set_viewport_size({"width": 375, "height": 812})
    page.goto("http://localhost:3000/tools?tab=calc")
    page.wait_for_timeout(2000)
    overflow = page.evaluate(
        "() => document.documentElement.scrollWidth - window.innerWidth"
    )
    check("no horizontal scroll at 375", overflow <= 1, f"{overflow}px")

    browser.close()

raise SystemExit(1 if failed else 0)
