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

    for label in ["U", "I", "R", "P", "Vin", "Vf", "If"]:
        count = page.get_by_role(
            "combobox", name=f"{label}: единица измерения", exact=True
        ).count()
        check(f"unit select for {label}", count >= 1, count)

    check("ohm I=20 мА", page.get_by_text("20 мА").count() > 0)
    check("ohm P=100 мВт", page.get_by_text("100 мВт").count() > 0)
    check("LED R=150 Ом", page.get_by_text("150 Ом").count() > 0)
    check("RC fc=1.59 кГц", page.get_by_text("1.59 кГц").count() > 0)

    # Enter I in mA: 20 mA with U=5 V -> R=250 Ом, P=100 мВт
    panel = page.locator("[role='tabpanel']:visible section").nth(0)
    i_unit = panel.get_by_role(
        "combobox", name="I: единица измерения", exact=True
    )
    i_unit.click()
    page.wait_for_timeout(300)
    page.get_by_role("option", name="мА", exact=True).click()
    page.wait_for_timeout(300)
    i_input = panel.get_by_label("I", exact=True)
    panel.get_by_label("R", exact=True).fill("")
    i_input.fill("20")
    page.wait_for_timeout(500)
    check("I=20 мА -> R 250 Ом", page.get_by_text("250 Ом").count() > 0)
    check("I=20 мА -> P 100 мВт", page.get_by_text("100 мВт").count() > 0)

    page.locator("[role='tabpanel']:visible section").nth(0).screenshot(
        path="tests/ui/artifacts/units-all.png"
    )
    browser.close()

raise SystemExit(1 if failed else 0)
