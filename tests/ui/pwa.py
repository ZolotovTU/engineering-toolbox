from playwright.sync_api import sync_playwright

failed = 0


def check(name, ok, extra=""):
    global failed
    if not ok:
        failed += 1
    print(("OK   " if ok else "FAIL ") + name + (f" -> {extra}" if extra else ""))


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 1200, "height": 900})
    page = context.new_page()

    page.goto("http://localhost:3003/tools")
    page.wait_for_timeout(2500)

    manifest = page.locator("link[rel='manifest']").get_attribute("href")
    check("manifest linked", manifest == "/manifest.webmanifest", manifest)

    status = page.evaluate(
        "async () => (await fetch('/manifest.webmanifest')).status"
    )
    check("manifest served", status == 200, status)

    ready = page.evaluate(
        """async () => {
            if (!('serviceWorker' in navigator)) return 'no-sw'
            const reg = await navigator.serviceWorker.ready
            return reg.active ? reg.active.state : 'none'
        }"""
    )
    check("service worker active", ready == "activated", ready)

    # Give the SW a moment to cache the shell and chunks.
    page.wait_for_timeout(2500)

    context.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    check("offline page renders", page.get_by_text("PROBE", exact=True).count() > 0)
    check(
        "offline tabs render",
        page.get_by_role("tab", name="Калькуляторы").count() > 0,
    )
    context.set_offline(False)

    browser.close()

raise SystemExit(1 if failed else 0)
