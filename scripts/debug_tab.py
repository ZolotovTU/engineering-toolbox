from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page()
    page.on("console", lambda m: print("console:", m.type, m.text))
    page.on("pageerror", lambda e: print("pageerror:", e))
    page.goto("http://localhost:3000/tools?tab=crc&input=01%2003%2000%2000%2000%2002")
    page.wait_for_timeout(3000)
    print("url:", page.url)
    print("search:", page.evaluate("() => window.location.search"))
    print("tab param:", page.evaluate("() => new URLSearchParams(window.location.search).get('tab')"))
    print("storage:", page.evaluate("() => JSON.stringify(window.localStorage)"))
    print(
        "active:",
        page.locator('[role="tab"][aria-selected="true"]').all_text_contents(),
    )
    print("tabs:", page.locator('[role="tab"]').all_text_contents())
    print("crc text:", page.get_by_text("C4 0B").count())
    page.get_by_role("tab", name="CRC").click()
    page.wait_for_timeout(1000)
    print("after click url:", page.url)
    print(
        "after click active:",
        page.locator('[role="tab"][aria-selected="true"]').all_text_contents(),
    )
    browser.close()
