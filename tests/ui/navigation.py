"""Navigation between the landing, tools and the schematic check page."""

from __future__ import annotations

import time
import urllib.request
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

WEB = "http://localhost:3000"
ARTIFACTS = Path(__file__).resolve().parent / "artifacts"


def wait_http(url: str, attempts: int = 40) -> None:
    for _ in range(attempts):
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status < 500:
                    return
        except Exception:  # noqa: BLE001 - readiness probe
            time.sleep(1)
    raise SystemExit(f"web is not ready: {url}")


def main() -> int:
    wait_http(f"{WEB}/")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors: list[str] = []
        page.on(
            "console",
            lambda message: errors.append(message.text)
            if message.type == "error"
            else None,
        )

        page.goto(f"{WEB}/", wait_until="networkidle")
        expect(page.get_by_role("link", name="Проверка схем").first).to_be_visible()
        page.screenshot(path=str(ARTIFACTS / "landing.png"))

        page.get_by_role("link", name="Проверка схем").first.click()
        page.wait_for_url("**/schematic", timeout=15000)
        expect(page.get_by_text("Проверка схем доступна после входа.")).to_be_visible()

        page.goto(f"{WEB}/tools", wait_until="networkidle")
        expect(page.get_by_role("link", name="Проверка схем")).to_be_visible()

        print("landing -> schematic -> tools: ok")
        print("console errors:", errors or "none")
        browser.close()
        return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
