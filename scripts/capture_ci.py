"""Capture a GitHub Actions run page as README evidence."""

from __future__ import annotations

import sys

from playwright.sync_api import sync_playwright

url = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else "docs/screenshots/ci-green.png"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1600, "height": 1200})
    page.goto(url, wait_until="networkidle", timeout=60_000)
    page.screenshot(path=out, full_page=True)
    print(f"saved {out} from {url}")
    browser.close()
