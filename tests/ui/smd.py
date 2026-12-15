"""UI acceptance test for the SMD panel inside «Калькуляторы» — docs/smd-marking/CONTRACT.md.

Run against a dev server:
    npm run dev
    python -X utf8 tests/ui/smd.py
"""

import os
import re

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000")
failed = 0


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


def smd_panel(page):
    heading = page.get_by_role("heading", name="SMD-маркировка", exact=True)
    return page.locator("section").filter(has=heading).first


def panel_text(page):
    return smd_panel(page).inner_text()


def alerts(page):
    return smd_panel(page).get_by_role("alert")


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors = []
    page.on(
        "console",
        lambda m: errors.append(m.text) if m.type == "error" else None,
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    external_requests = []

    def on_request(request):
        url = request.url
        if not url.startswith(BASE) and not url.startswith(("data:", "blob:")):
            external_requests.append(url)

    page.on("request", on_request)

    # 1. Embedded into the calculators tab: no separate SMD tab
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_timeout(1500)
    tab = page.get_by_role("tab", name="Калькуляторы")
    check("«Калькуляторы» tab active", tab.count() > 0 and tab.first.get_attribute("aria-selected") == "true")
    check("no separate «SMD-коды» tab", page.get_by_role("tab", name="SMD-коды").count() == 0)
    check("SMD-маркировка panel is rendered", "SMD-маркировка" in panel_text(page))

    marking = page.get_by_label("Маркировка", exact=True)
    lookup = page.get_by_label("Сопротивление", exact=True)

    def fill_marking(value):
        marking.fill(value)
        page.wait_for_timeout(350)
        return panel_text(page)

    # 2. EIA-96
    text = fill_marking("01C")
    check("01C → 10 кОм", "10 кОм" in text, text[:200])
    check("01C → EIA-96 label", "EIA-96" in text)
    check("01C → tolerance ±1 %", "±1 %" in text)
    check("01C → no alert", alerts(page).count() == 0)

    text = fill_marking("30Y")
    check("30Y → 2 Ом", re.search(r"2(?:[.,]0+)?\s*Ом", text) is not None, text)

    # 3. Rotated glyphs
    text = fill_marking("IEE")
    check("IEE → 330 Ом", "330 Ом" in text, text[:200])
    check("IEE → low confidence", "низкая уверенность" in text)

    text = fill_marking("0EE")
    check("0EE → 33 Ом", re.search(r"33\s*Ом", text) is not None, text)

    # 4. 4-digit ambiguity
    text = fill_marking("1201")
    check("1201 → 1.2 кОм", "1.2 кОм" in text, text[:300])
    check("1201 → rotated candidate 1.02 кОм", "1.02 кОм" in text)
    check("1201 → ambiguity warning", "повороте" in text)

    # 5. Same code as resistor and capacitor
    text = fill_marking("104")
    check("104 resistor → 100 кОм", "100 кОм" in text, text[:300])
    check("104 capacitor → 100 нФ", "100 нФ" in text)
    check("104 has both kinds", "Резистор" in text and "Конденсатор" in text)

    # 6. 4-digit capacitor warning
    text = fill_marking("1001")
    check("1001 capacitor → 1 нФ", "1 нФ" in text, text[:300])
    warnings = smd_panel(page).get_by_role("status", name="Предупреждения")
    warnings_text = warnings.inner_text() if warnings.count() else ""
    check(
        "1001 → date-code warning in warnings block",
        re.search(r"дат|парти", warnings_text, re.IGNORECASE) is not None,
        warnings_text,
    )

    # 7. Errors: 2-digit, fuse marking, empty
    text = fill_marking("30")
    check("30 → insufficient-data error", alerts(page).count() > 0)
    alert_text = alerts(page).first.inner_text() if alerts(page).count() else ""
    check("30 → alert text", "Недостаточно данных" in alert_text, alert_text)

    text = fill_marking("104H")
    alert_text = alerts(page).first.inner_text() if alerts(page).count() else ""
    check("104H → alert", alerts(page).count() > 0)
    check(
        "104H → no decoded candidates",
        page.locator("ul[aria-label='Варианты расшифровки']").count() == 0,
    )
    check(
        "104H → alert does not decode a value",
        "100 нФ" not in alert_text and "100 кОм" not in alert_text,
        alert_text,
    )
    check("104H → points to datasheet", "datasheet" in alert_text.lower())

    text = fill_marking("")
    check("empty → alert", alerts(page).count() > 0)
    check("no NaN in the panel", "NaN" not in text)

    fill_marking("01-C")
    check("01-C → alert (no silent stripping)", alerts(page).count() > 0)
    fill_marking("01С")
    check("Cyrillic 01С → alert (no silent stripping)", alerts(page).count() > 0)
    fill_marking("123456789")
    too_long = alerts(page).first.inner_text() if alerts(page).count() else ""
    check("9 chars → too-long alert", "слишком" in too_long, too_long)

    # 8. Reverse lookup
    lookup.fill("10k")
    page.wait_for_timeout(350)
    text = panel_text(page)
    check("10k → EIA-96 01C", "01C" in text, text[-400:])
    check("10k → 3-digit 103", "103" in text)
    check("10k → 4-digit 1002", "1002" in text)

    lookup.fill("4700")
    page.wait_for_timeout(350)
    text = panel_text(page)
    check("4700 → 3-digit 472", "472" in text)
    check("4700 → no exact EIA-96", "не из ряда E96" in text)

    lookup.fill("0")
    page.wait_for_timeout(350)
    check("0 → lookup alert", alerts(page).count() > 0)
    check("no NaN after invalid lookup", "NaN" not in panel_text(page))

    lookup.fill("4к7")
    page.wait_for_timeout(350)
    check("Cyrillic 4к7 → lookup alert (not silently 47 Ω)", alerts(page).count() > 0)

    lookup.fill("1" * 30)
    page.wait_for_timeout(350)
    check("30-char lookup → alert (not silently truncated)", alerts(page).count() > 0)

    # 9. Non-default values persist after reload
    lookup.fill("4k7")
    fill_marking("331")
    page.wait_for_timeout(350)
    page.reload()
    page.wait_for_timeout(1500)
    check(
        "marking persists after reload",
        page.get_by_label("Маркировка", exact=True).input_value() == "331",
    )
    check(
        "lookup persists after reload",
        page.get_by_label("Сопротивление", exact=True).input_value() == "4k7",
    )

    # 10. Mobile 375 px: no horizontal scroll
    page.set_viewport_size({"width": 375, "height": 812})
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_timeout(1500)
    tab375 = page.get_by_role("tab", name="Калькуляторы")
    check(
        "tab active at 375 px",
        tab375.count() > 0
        and tab375.first.get_attribute("aria-selected") == "true",
    )
    overflow = page.evaluate(
        "() => document.documentElement.scrollWidth - window.innerWidth"
    )
    check("no horizontal scroll at 375 px", overflow <= 1, f"{overflow}px")
    fill_marking("IEE")
    check("mobile: rotated result rendered", "330 Ом" in panel_text(page))

    # 11. Both themes
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(f"{BASE}/tools?tab=calc")
    page.wait_for_timeout(1500)
    fill_marking("01C")
    check("light: result rendered", "10 кОм" in panel_text(page))
    page.evaluate("() => document.documentElement.classList.add('dark')")
    check(
        "dark theme applies",
        page.evaluate("() => document.documentElement.classList.contains('dark')"),
    )
    check("dark: result still rendered", "10 кОм" in panel_text(page))
    page.evaluate("() => document.documentElement.classList.remove('dark')")

    # 12. Offline contract and clean console
    check(
        "no external network requests",
        len(external_requests) == 0,
        " | ".join(external_requests[:5]),
    )
    relevant = [text for text in errors if "favicon" not in text]
    check("no console errors", len(relevant) == 0, " | ".join(relevant))

    browser.close()

raise SystemExit(1 if failed else 0)
