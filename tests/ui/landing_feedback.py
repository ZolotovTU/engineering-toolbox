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
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    # Landing: five sections in order
    page.goto(BASE + "/")
    page.wait_for_timeout(1500)
    for text in [
        "PROBE",
        "Четыре инструмента и проверка схем",
        "Как устроен PROBE",
        "Бесплатно: инструменты и проверка схем",
        "Нашли баг или нужен новый модуль?",
    ]:
        check(f"landing section: {text}", page.get_by_text(text, exact=False).count() > 0)

    check("FAQ details rendered", page.locator("details").count() >= 4)
    page.locator("summary").first.click()
    check(
        "FAQ opens",
        page.locator("details").first.get_attribute("open") is not None,
    )

    # Feedback: empty submit -> field error
    page.goto(BASE + "/feedback")
    page.wait_for_timeout(1500)
    check("feedback page loads", page.get_by_role("heading", name="Обратная связь").count() > 0)
    page.get_by_role("button", name="Отправить").click()
    check(
        "empty message rejected",
        page.get_by_text("Опишите проблему").count() > 0,
    )

    # Short message -> error stays
    page.locator("textarea").first.fill("коротко")
    page.get_by_role("button", name="Отправить").click()
    check(
        "short message rejected",
        page.get_by_text("Опишите проблему").count() > 0,
    )

    # Valid message -> delivered, or explicit error with mailto fallback
    message = "Проверка формы после переименования проекта в PROBE"
    page.locator("textarea").first.fill(message)
    page.get_by_role("button", name="Отправить").click()
    page.wait_for_timeout(5000)
    delivered = page.get_by_text("Спасибо, сообщение отправлено").count() > 0
    fallback = page.get_by_role("link", name="Отправить письмом").count() > 0
    check(
        "delivery or explicit mailto fallback",
        delivered or fallback,
        "delivered" if delivered else ("fallback" if fallback else "no state"),
    )
    if not delivered:
        check(
            "message preserved after error",
            page.locator("textarea").first.input_value() == message,
        )

    # Landing mobile: 375 px without horizontal scroll
    page.set_viewport_size({"width": 375, "height": 812})
    for path in ["/", "/feedback"]:
        page.goto(BASE + path)
        page.wait_for_timeout(1500)
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        check(f"no horizontal scroll {path}", overflow <= 1, f"{overflow}px")

    real_errors = [
        e
        for e in errors
        if "Failed to load resource" not in e and "api.web3forms.com" not in e
    ]
    check("no console errors", len(real_errors) == 0, " | ".join(real_errors))

    browser.close()

raise SystemExit(1 if failed else 0)
