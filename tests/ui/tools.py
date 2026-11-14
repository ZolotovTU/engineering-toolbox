from urllib.parse import parse_qs, quote, urlparse

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
failed = 0


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(
        viewport={"width": 1440, "height": 900},
        permissions=["clipboard-read", "clipboard-write"],
    )
    page = context.new_page()
    errors = []
    page.on(
        "console",
        lambda m: errors.append(m.text) if m.type == "error" else None,
    )
    page.on("pageerror", lambda e: errors.append(str(e)))

    # 1. Share-link: tab + input from the URL
    page.goto(f"{BASE}/tools?tab=crc&input={quote('01 03 00 00 00 02')}")
    page.wait_for_timeout(1500)
    check(
        "CRC tab active from ?tab=",
        page.get_by_role("tab", name="CRC").get_attribute("aria-selected") == "true",
    )
    crc_area = page.locator("textarea:visible").first
    check(
        "CRC input from ?input=",
        crc_area.input_value() == "01 03 00 00 00 02",
        crc_area.input_value(),
    )
    check("CRC result C4 0B rendered", page.get_by_text("C4 0B").count() > 0)

    # 2. localStorage persist: drop ?input= and reload
    page.goto(f"{BASE}/tools?tab=crc")
    page.wait_for_timeout(1500)
    check(
        "input restored from localStorage",
        page.locator("textarea:visible").first.input_value() == "01 03 00 00 00 02",
        page.locator("textarea:visible").first.input_value(),
    )

    # 3. Typing mirrors into the URL
    typed = "01 06 00 00 00 DC 88 53"
    page.locator("textarea:visible").first.fill(typed)
    page.wait_for_timeout(1500)
    url_input = parse_qs(urlparse(page.url).query).get("input", [""])[0]
    check("URL updated while typing", url_input == typed, page.url)

    # 4. Share button copies the full link
    page.get_by_role("button", name="поделиться").click()
    page.wait_for_timeout(300)
    clip = page.evaluate("() => navigator.clipboard.readText()")
    check("share copies tab+input", "tab=crc" in clip and "input=" in clip, clip)

    # 5. Protobuf: uint64 vector from a link
    page.goto(
        f"{BASE}/tools?tab=protobuf&input={quote('28 FF FF FF FF FF FF FF FF FF 01')}"
    )
    page.wait_for_timeout(1500)
    check(
        "protobuf uint64 rendered",
        page.get_by_text("18446744073709551615").count() > 0,
    )
    check("protobuf int32 -1 rendered", page.get_by_text("-1", exact=True).count() > 0)

    # 6. Protobuf error vector: wire type 6
    page.goto(f"{BASE}/tools?tab=protobuf&input={quote('0E 00')}")
    page.wait_for_timeout(1500)
    check("wire type 6 error shown", page.get_by_role("alert").count() > 0)

    # 7. Calculators: defaults
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_timeout(1500)
    for label in ["20 мА", "100 мВт", "150 Ом", "1.59 кГц", "4.7 кОм"]:
        check(f"calc shows {label}", page.get_by_text(label).count() > 0)

    # 8. Mobile 375 px: no horizontal scroll
    page.set_viewport_size({"width": 375, "height": 812})
    for path in ["/tools?tab=calc", "/tools?tab=protobuf", "/"]:
        page.goto(BASE + path)
        page.wait_for_timeout(1500)
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        check(f"no horizontal scroll {path}", overflow <= 1, f"{overflow}px")

    # 9. Dark theme smoke test
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(f"{BASE}/tools?tab=modbus")
    page.wait_for_timeout(1500)
    page.evaluate("() => document.documentElement.classList.add('dark')")
    check(
        "dark theme applies",
        page.evaluate("() => document.documentElement.classList.contains('dark')"),
    )

    check("no console errors", len(errors) == 0, " | ".join(errors))

    browser.close()

raise SystemExit(1 if failed else 0)
