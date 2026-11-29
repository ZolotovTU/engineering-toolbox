"""Check that the tools tab list has no visible scrollbar."""

from __future__ import annotations

import time
import urllib.request

from playwright.sync_api import sync_playwright

WEB = "http://localhost:3000"


def wait_http(url: str, attempts: int = 40) -> None:
    for _ in range(attempts):
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status < 500:
                    return
        except Exception:  # noqa: BLE001
            time.sleep(1)
    raise SystemExit(f"web is not ready: {url}")


def main() -> int:
    wait_http(f"{WEB}/tools")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.goto(f"{WEB}/tools", wait_until="networkidle")

        for width in (1280, 375):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(300)
            metrics = page.evaluate(
                """() => {
                  const list = document.querySelector('[data-slot="tabs-list"]');
                  const style = getComputedStyle(list);
                  return {
                    scrollWidth: list.scrollWidth,
                    clientWidth: list.clientWidth,
                    offsetHeight: list.offsetHeight,
                    clientHeight: list.clientHeight,
                    overflowX: style.overflowX,
                    scrollbarWidth: style.scrollbarWidth,
                    pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                  };
                }"""
            )
            print(width, metrics)
            scrollbar_present = metrics["offsetHeight"] - metrics["clientHeight"] > 0
            if metrics["overflowX"] in {"auto", "scroll"} and scrollbar_present:
                print("FAIL: a visible scrollbar is rendered in the tools menu")
                return 1
            if metrics["pageScroll"] > 0:
                print("FAIL: page has horizontal scroll")
                return 1

        browser.close()
    print("OK: no scrollbar in the tools menu")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
