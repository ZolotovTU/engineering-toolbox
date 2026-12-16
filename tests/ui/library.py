"""Regression check: the old cloud library is gone, /schematic replaces it.

Run against a dev/prod server:
    python -X utf8 tests/ui/library.py
"""

from __future__ import annotations

import os

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000")


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        response = page.goto(f"{BASE}/library")
        assert response is not None and response.status == 404
        expect(page.get_by_role("heading", name="Страница не найдена")).to_be_visible()

        page.goto(f"{BASE}/schematic")
        expect(
            page.get_by_role("heading", name="PROBE · Проверка схем")
        ).to_be_visible()
        expect(
            page.get_by_text("Проверка схем доступна после входа.")
        ).to_be_visible()
        print("OK: /library removed, /schematic gate works")
        browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
