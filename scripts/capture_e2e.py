"""Capture browser evidence for the three golden scenarios."""

from __future__ import annotations

import shutil
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "screenshots"
ARTIFACTS = ROOT / "tests" / "ui" / "artifacts"
OUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()

    # G1: tools + share-link
    page.goto(f"http://localhost:3000/tools?tab=crc&input={quote('01 03 00 00 00 02')}")
    expect(page.get_by_text("C4 0B").first).to_be_visible()
    page.screenshot(path=str(OUT / "e2e-tools.png"), full_page=True)

    # G2: feedback success (Web3Forms is intercepted, no email is sent)
    page.route(
        "https://api.web3forms.com/submit",
        lambda route: route.fulfill(
            status=200, content_type="application/json", body='{"success": true}'
        ),
    )
    page.goto("http://localhost:3000/feedback")
    page.locator("textarea").first.fill(
        "Проверка формы: сообщение достаточной длины для успешной отправки"
    )
    page.get_by_role("button", name="Отправить").click()
    expect(page.get_by_text("Спасибо, сообщение отправлено")).to_be_visible()
    page.screenshot(path=str(OUT / "e2e-feedback.png"), full_page=True)

    # G3: reuse the live library screenshots produced by tests/ui/library.py
    for source, target in [
        ("library.png", "e2e-library.png"),
        ("library-map.png", "e2e-library-map.png"),
        ("assist.png", "e2e-assist.png"),
    ]:
        if (ARTIFACTS / source).exists():
            shutil.copyfile(ARTIFACTS / source, OUT / target)

    browser.close()

print("screenshots:", *[path.name for path in sorted(OUT.glob("e2e-*.png"))])
