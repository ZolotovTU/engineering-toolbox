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

    # 1. Normal motion: content reveals in view, hero title split by GSAP
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/")
    page.wait_for_timeout(1500)
    page.wait_for_timeout(1200)

    title_children = page.evaluate(
        "() => document.querySelector('.hero-title')?.children.length ?? 0"
    )
    check("GSAP SplitText wraps hero title lines", title_children > 0, title_children)
    check(
        "hero title visible",
        page.locator(".hero-title").is_visible(),
    )

    for text in ["Как устроен PROBE", "Бесплатно: инструменты и проверка схем"]:
        loc = page.get_by_role("heading", name=text)
        loc.scroll_into_view_if_needed()
        page.wait_for_timeout(800)
        opacity = loc.evaluate(
            "(el) => getComputedStyle(el.closest('.reveal') ?? el).opacity"
        )
        check(f"reveal visible: {text}", float(opacity) > 0.9, opacity)

    page.wait_for_timeout(500)
    real_errors = [e for e in errors if "Failed to load resource" not in e]
    check("no console errors (motion)", len(real_errors) == 0, " | ".join(real_errors))
    context.close()

    # 2. Reduced motion: no animation, content visible right away
    reduced = browser.new_context(
        viewport={"width": 1440, "height": 900}, reduced_motion="reduce"
    )
    page = reduced.new_page()
    page.goto(BASE + "/")
    page.wait_for_timeout(1500)
    opacity = page.get_by_role(
        "heading", name="Как устроен PROBE"
    ).evaluate("(el) => getComputedStyle(el.closest('.reveal') ?? el).opacity")
    check("reduced motion: content visible without reveal", float(opacity) == 1, opacity)
    check(
        "reduced motion: no GSAP parallax transform",
        page.evaluate(
            "() => getComputedStyle(document.querySelector('.hero-copy')).transform"
        )
        in ("none", "matrix(1, 0, 0, 1, 0, 0)")
    )
    reduced.close()

    # 3. JavaScript disabled: noscript rule keeps reveal content visible
    nojs = browser.new_context(java_script_enabled=False)
    page = nojs.new_page()
    page.goto(BASE + "/")
    html = page.content()
    check("no-JS: hero heading in SSR markup", "PROBE" in html)
    check("no-JS: noscript reveal override present", ".reveal{opacity:1" in html)
    check(
        "no-JS: full landing rendered",
        "Нашли баг или нужен новый модуль?" in html,
    )
    nojs.close()

    browser.close()

raise SystemExit(1 if failed else 0)
