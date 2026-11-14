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
    page = context.new_page()

    # Band select
    page.goto("http://localhost:3000/tools?tab=calc")
    page.wait_for_timeout(2500)
    band = page.get_by_role("combobox", name="цифра 1")
    check("band select rendered", band.count() == 1)
    band.click()
    page.wait_for_timeout(400)
    page.locator("[data-slot='select-content']").screenshot(
        path="tests/ui/artifacts/select-bands.png"
    )
    highlighted = page.locator("[data-slot='select-item'][data-highlighted]")
    check("band option highlighted", highlighted.count() == 1)
    if highlighted.count():
        bg = highlighted.first.evaluate(
            "(el) => getComputedStyle(el).backgroundColor"
        )
        check("highlight is primary green", bg.startswith("lab(44.4"), bg)
    page.get_by_role("option", name="синий").click()
    page.wait_for_timeout(300)
    check("band value updated", band.inner_text().strip() == "синий", band.inner_text())
    check("nominal recalculated", page.get_by_text("6.7 кОм").count() > 0)

    # Modbus function select
    page.goto("http://localhost:3000/tools?tab=modbus")
    page.wait_for_timeout(2000)
    fn = page.get_by_role("combobox", name="Функция Modbus")
    check("function select rendered", fn.count() == 1)
    fn.click()
    page.wait_for_timeout(300)
    page.get_by_role("option", name="0x06 — запись регистра").click()
    page.wait_for_timeout(400)
    check("function label shown", "0x06" in fn.inner_text(), fn.inner_text())
    check(
        "encoder rebuilt frame with fn 06",
        page.get_by_text("01 06 00 00 00 02").count() > 0,
    )

    page.set_viewport_size({"width": 375, "height": 812})
    page.goto("http://localhost:3000/tools?tab=calc")
    page.wait_for_timeout(2000)
    overflow = page.evaluate(
        "() => document.documentElement.scrollWidth - window.innerWidth"
    )
    check("no horizontal scroll at 375", overflow <= 1, f"{overflow}px")

    browser.close()

raise SystemExit(1 if failed else 0)
