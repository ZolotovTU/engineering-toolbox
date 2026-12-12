"""UI acceptance test for the «ОУ» tab — docs/multi-agent/handoff/OPAMP-CONTRACT.md §5.

Run against a dev server started from this worktree:
    npm run dev
    python -X utf8 tests/ui/opamp.py

The historical note below describes the pre-implementation state only.

Expected to FAIL until front-opamp lands: components/tool-hub.tsx has no «ОУ»
tab yet (TABS = calc/protobuf/crc/modbus) and components/tabs/opamp-tab.tsx
does not exist, so the picker, fields and result panels are missing. The
script still runs every step to the end (locators come back empty) and exits 1.

Vectors mirror contract §4 (V1, V4, V5, V6, V8, V9) so UI and lib agree on the
same numbers. Run against a live dev server:

    npm run dev
    python tests/ui/opamp.py

Assumptions to align with front (recorded in STATUS-QA.md):
- circuit picker: buttons (preferred), radios or a Base UI Select «Схема»;
- circuit labels follow the §1 table: «Инвертирующий», «Неинвертирующий»,
  «Повторитель», «Дифференциальный», «Интегратор», «Компаратор с гистерезисом»;
- fields are labelled with the contract ids (Rin/Rg/R1, Rf/R2, C, Vin, V1,
  V2, Vref, Voh, Vol) and accept plain base-unit numbers; the Schmitt step
  types a negative voltage, so Vol must allow «-» (sanitizeDecimal would
  strip it and make V9 impossible to enter);
- results follow the formatSIUnit convention (≤ 3 significant digits), so the
  regexes accept e.g. «-10», «0.0909», «159 Гц».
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


CIRCUIT_LABELS = {
    "inverting": re.compile(r"(?<!Не)инвертирующий", re.IGNORECASE),
    "non-inverting": re.compile(r"неинвертирующий", re.IGNORECASE),
    "buffer": re.compile(r"повторител", re.IGNORECASE),
    "difference": re.compile(r"дифференциальн", re.IGNORECASE),
    "integrator": re.compile(r"интеграт", re.IGNORECASE),
    "schmitt": re.compile(r"компаратор|гистерез|шмитт", re.IGNORECASE),
}

# Field label patterns, most specific first (see docstring).
RIN = [r"R\s?in", r"\bR1\b", r"\bRg\b"]
RG = [r"\bRg\b", r"\bR1\b", r"R\s?in"]
R1 = [r"\bR1\b", r"R\s?in", r"\bRg\b"]
RF = [r"R\s?f", r"\bR2\b"]
CAP = [r"\bC\b", r"ёмкост"]
VIN = [r"\bVin\b"]
VV1 = [r"\bV1\b"]
VV2 = [r"\bV2\b"]
VREF = [r"V\s?ref", r"Vопор"]
VOH = [r"V\s?oh", r"Vверх"]
VOL = [r"V\s?ol", r"Vниж"]


def select_circuit(page, circuit):
    """Pick a circuit; supports buttons, radios and a Base UI Select."""
    label = CIRCUIT_LABELS[circuit]
    button = page.get_by_role("button", name=label)
    if button.count():
        button.first.click()
        page.wait_for_timeout(400)
        return True
    radio = page.get_by_role("radio", name=label)
    if radio.count():
        radio.first.click()
        page.wait_for_timeout(400)
        return True
    combo = page.get_by_role(
        "combobox", name=re.compile(r"схем", re.IGNORECASE)
    )
    if combo.count():
        combo.first.click()
        option = page.get_by_role("option", name=label)
        if option.count():
            option.first.click()
            page.wait_for_timeout(400)
            return True
    return False


def fill_field(page, patterns, value):
    """Fill the first visible input labelled like one of the patterns."""
    for pattern in patterns:
        fields = page.get_by_label(re.compile(pattern, re.IGNORECASE))
        for index in range(fields.count()):
            field = fields.nth(index)
            try:
                if field.is_visible():
                    field.fill(value)
                    page.wait_for_timeout(350)
                    return True
            except Exception:  # noqa: BLE001 - label match may hit a hidden node
                continue
    return False


def fill_fields(page, specs):
    """Fill several fields; returns the names that were not found."""
    missing = []
    for name, patterns, value in specs:
        if not fill_field(page, patterns, value):
            missing.append(name)
    return missing


def panel(page):
    """The visible tabpanel of the hub; falls back to the whole body."""
    panels = page.locator('[role="tabpanel"]:visible')
    return panels.first if panels.count() else page.locator("body")


def panel_text(page):
    try:
        return panel(page).inner_text()
    except Exception:  # noqa: BLE001 - the tab may not exist yet
        return ""


def panel_alerts(page):
    try:
        return panel(page).get_by_role("alert")
    except Exception:  # noqa: BLE001
        return page.locator("[role=alert]")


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

    # 1. Share-link and the tab itself (contract §5: ?tab=opamp, подпись «ОУ»)
    page.goto(f"{BASE}/tools?tab=opamp")
    page.wait_for_timeout(1500)
    tab = page.get_by_role("tab", name="ОУ")
    check("«ОУ» tab exists", tab.count() > 0)
    selected = (
        tab.count() > 0 and tab.first.get_attribute("aria-selected") == "true"
    )
    check("«ОУ» tab active from ?tab=opamp", selected)
    if tab.count() and not selected:
        tab.first.click()
        page.wait_for_timeout(800)

    # 2. Inverting (default circuit, V1/V2): K = −Rf/Rin = −10, β ≈ 0.0909
    check("switch to inverting", select_circuit(page, "inverting"))
    missing = fill_fields(
        page, [("Rin", RIN, "10000"), ("Rf", RF, "100000")]
    )
    check("inverting: fields filled", not missing, ", ".join(missing))
    text = panel_text(page)
    check(
        "inverting: K = −10 rendered",
        re.search(r"[-−]10(?![\d])", text) is not None,
    )
    check(
        "inverting: β = 0.0909 rendered",
        re.search(r"0[.,]0909", text) is not None,
    )
    check("inverting: no error state", panel_alerts(page).count() == 0)

    # 3. Non-inverting (V4): K = 1 + Rf/Rg = 10
    check("switch to non-inverting", select_circuit(page, "non-inverting"))
    missing = fill_fields(
        page, [("Rg", RG, "1000"), ("Rf", RF, "9000")]
    )
    check("non-inverting: fields filled", not missing, ", ".join(missing))
    text = panel_text(page)
    check(
        "non-inverting: K = 10 rendered",
        re.search(r"(?<![\d.,])10(?![\d.,])", text) is not None,
    )
    check("non-inverting: no error state", panel_alerts(page).count() == 0)

    # 4. Buffer (V5): unity gain, no inputs; result panel from §5
    check("switch to buffer", select_circuit(page, "buffer"))
    text = panel_text(page)
    check(
        "buffer: result panel visible",
        "Расчёт обратной связи" in text,
    )
    check(
        "buffer: K = 1 rendered",
        re.search(r"(^|[^0-9.,])1([^0-9.,]|$)", text) is not None,
    )
    check("buffer: no error state", panel_alerts(page).count() == 0)

    # 5. Difference (V6): K = Rf/Rin = 10. Vout is out of scope: the result
    # type has no output-voltage field (orchestrator decision, STATUS-QA.md).
    check("switch to difference", select_circuit(page, "difference"))
    missing = fill_fields(
        page,
        [
            ("Rin", RIN, "10000"),
            ("Rf", RF, "100000"),
            ("V1", VV1, "1"),
            ("V2", VV2, "1.5"),
        ],
    )
    check("difference: fields filled", not missing, ", ".join(missing))
    text = panel_text(page)
    check(
        "difference: K = 10 rendered",
        re.search(r"(?<![\d.,])10(?![\d.,])", text) is not None,
    )
    check(
        "difference: Vout = 5 V rendered",
        re.search(r"(?<![\d.,])5(?:[.,]0+)?\s*В", text) is not None,
    )
    check("difference: no error state", panel_alerts(page).count() == 0)

    # 6. Integrator (V8): fc = 1/(2π·Rin·C) ≈ 159 Гц
    check("switch to integrator", select_circuit(page, "integrator"))
    missing = fill_fields(
        page, [("Rin", RIN, "10000"), ("C", CAP, "0.0000001")]
    )
    check("integrator: fields filled", not missing, ", ".join(missing))
    text = panel_text(page)
    check(
        "integrator: fc ≈ 159 Hz rendered",
        re.search(r"159(?:[.,]\d+)?", text) is not None,
    )
    check("integrator: no error state", panel_alerts(page).count() == 0)

    # 7. Schmitt (V9): vth = 0.5, vtl = −0.5, hysteresis = 1
    check("switch to schmitt", select_circuit(page, "schmitt"))
    missing = fill_fields(
        page,
        [
            ("R1", R1, "10000"),
            ("R2", RF, "90000"),
            ("Vref", VREF, "0"),
            ("Voh", VOH, "5"),
            # Negative levels are part of V9; the field must allow «-».
            ("Vol", VOL, "-5"),
        ],
    )
    check("schmitt: fields filled", not missing, ", ".join(missing))
    text = panel_text(page)
    check(
        "schmitt: vth = 0.5 rendered",
        re.search(r"(?<![-−])0[.,]5(?![\d])", text) is not None,
    )
    check(
        "schmitt: vtl = −0.5 rendered",
        re.search(r"[-−]0[.,]5", text) is not None,
    )
    check(
        "schmitt: hysteresis = 1 rendered",
        re.search(r"(^|[^0-9.,])1([^0-9.,]|$)", text) is not None,
    )
    check("schmitt: no error state", panel_alerts(page).count() == 0)

    # 8. Error state (contract §2/§5): Rin = 0 → role="alert", no NaN
    check("switch back to inverting", select_circuit(page, "inverting"))
    fill_fields(page, [("Rin", RIN, "0")])
    page.wait_for_timeout(400)
    alerts = panel_alerts(page)
    check("Rin = 0 shows role=alert", alerts.count() > 0)
    alert_text = alerts.first.inner_text() if alerts.count() else ""
    check(
        "alert names the field",
        re.search(r"rin", alert_text, re.IGNORECASE) is not None,
        alert_text,
    )
    check("no NaN in the panel", "NaN" not in panel_text(page))

    # 8b. Regressions from the review: hidden fields, large gain, exponent.
    select_circuit(page, "buffer")
    check(
        "hidden Rin=0 does not break buffer",
        panel_alerts(page).count() == 0,
    )

    select_circuit(page, "inverting")
    fill_fields(page, [("Rin", RIN, "1000"), ("Rf", RF, "1000000")])
    check(
        "large K = -1000 rendered",
        re.search(r"[-−]1000(?![\d])", panel_text(page)) is not None,
    )

    select_circuit(page, "integrator")
    fill_fields(page, [("Rin", RIN, "10000"), ("C", CAP, "1e-7")])
    check(
        "scientific C input gives fc = 159 Hz",
        re.search(r"159", panel_text(page)) is not None,
    )

    # 9. Mobile 375 px: no horizontal scroll, tab and picker still usable
    page.set_viewport_size({"width": 375, "height": 812})
    page.goto(f"{BASE}/tools?tab=opamp")
    page.wait_for_timeout(1500)
    tab375 = page.get_by_role("tab", name="ОУ")
    check(
        "«ОУ» tab active at 375 px",
        tab375.count() > 0
        and tab375.first.get_attribute("aria-selected") == "true",
    )
    overflow = page.evaluate(
        "() => document.documentElement.scrollWidth - window.innerWidth"
    )
    check("no horizontal scroll at 375 px", overflow <= 1, f"{overflow}px")
    check("circuit switch works at 375 px", select_circuit(page, "schmitt"))

    # 10. Both themes (same approach as tools.py): light, then dark class
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(f"{BASE}/tools?tab=opamp")
    page.wait_for_timeout(1500)
    select_circuit(page, "inverting")
    fill_fields(page, [("Rin", RIN, "10000"), ("Rf", RF, "100000")])
    check(
        "light theme: result rendered",
        re.search(r"[-−]10(?![\d])", panel_text(page)) is not None,
    )
    page.evaluate("() => document.documentElement.classList.add('dark')")
    check(
        "dark theme applies",
        page.evaluate(
            "() => document.documentElement.classList.contains('dark')"
        ),
    )
    check(
        "dark theme: result still rendered",
        re.search(r"[-−]10(?![\d])", panel_text(page)) is not None,
    )
    page.evaluate("() => document.documentElement.classList.remove('dark')")

    # 11. Console must stay clean across all steps
    relevant = [text for text in errors if "favicon" not in text]
    check("no console errors", len(relevant) == 0, " | ".join(relevant))

    browser.close()

raise SystemExit(1 if failed else 0)
