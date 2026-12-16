"""Golden user scenarios: tools/share-link, feedback, live library."""

from __future__ import annotations

import re
from urllib.parse import parse_qs, quote, urlparse

import pytest
from playwright.sync_api import expect

from .conftest import BASE_URL, LIVE_EMAIL, LIVE_PASSWORD


def test_tools_crc_and_share_link(page, context):
    initial = "01 03 00 00 00 02"
    changed = "AA BB CC"
    page.goto(f"{BASE_URL}/tools?tab=crc&input={quote(initial)}")

    expect(page.get_by_role("tab", name="CRC")).to_have_attribute("aria-selected", "true")
    expect(page.get_by_text("C4 0B").first).to_be_visible()

    page.locator("textarea:visible").first.fill(changed)
    page.get_by_role("button", name="поделиться").click()
    expect(page.get_by_text("✓ ссылка скопирована")).to_be_visible()

    clipboard = page.evaluate("navigator.clipboard.readText()")
    shared = parse_qs(urlparse(clipboard).query)
    assert shared.get("tab") == ["crc"]
    assert shared.get("input") == [changed]

    restored = context.new_page()
    restored.goto(clipboard)
    expect(restored.get_by_role("tab", name="CRC")).to_have_attribute("aria-selected", "true")
    assert restored.locator("textarea:visible").first.input_value() == changed
    expect(restored.get_by_text("3 байт")).to_be_visible()
    restored.close()


def test_tools_smd_decoder(page):
    page.goto(f"{BASE_URL}/tools?tab=calc")

    expect(page.get_by_role("tab", name="Калькуляторы")).to_have_attribute(
        "aria-selected", "true"
    )
    panel = page.locator("section").filter(
        has=page.get_by_role("heading", name="SMD-маркировка", exact=True)
    )
    marking = page.get_by_label("Маркировка", exact=True)
    results = panel.get_by_role("list", name="Варианты расшифровки")
    marking.fill("01C")
    expect(results).to_contain_text("10 кОм")
    expect(results).to_contain_text("±1 %")

    marking.fill("104H")
    expect(panel.get_by_role("alert")).to_contain_text("datasheet")

    page.get_by_label("Сопротивление", exact=True).fill("10k")
    expect(panel.get_by_text("103", exact=True)).to_be_visible()


def test_feedback_validation_success_and_error(page, context):
    page.route(
        "https://api.web3forms.com/submit",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            body='{"success": true}',
        ),
    )
    page.goto(f"{BASE_URL}/feedback")

    page.get_by_role("button", name="Отправить").click()
    expect(page.get_by_text(re.compile("Опишите проблему"))).to_be_visible()

    message = page.locator("textarea").first
    message.fill("коротко")
    page.get_by_role("button", name="Отправить").click()
    expect(page.get_by_text(re.compile("Опишите проблему"))).to_be_visible()

    message.fill("Проверка формы: сообщение достаточной длины")
    page.get_by_role("button", name="Отправить").click()
    expect(page.get_by_text("Спасибо, сообщение отправлено")).to_be_visible()

    failing = context.new_page()
    failing.route(
        "https://api.web3forms.com/submit",
        lambda route: route.fulfill(
            status=503,
            content_type="application/json",
            body='{"success": false}',
        ),
    )
    failing.goto(f"{BASE_URL}/feedback")
    failing.locator("textarea").first.fill(
        "Проверка ошибки: сервис недоступен, текст должен сохраниться"
    )
    failing.get_by_role("button", name="Отправить").click()
    expect(failing.get_by_text("Сервис не принял")).to_be_visible()
    assert "текст должен сохраниться" in failing.locator("textarea").first.input_value()
    failing.close()

    soft_fail = context.new_page()
    soft_fail.route(
        "https://api.web3forms.com/submit",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            body='{"success": false}',
        ),
    )
    soft_fail.goto(f"{BASE_URL}/feedback")
    soft_fail.locator("textarea").first.fill(
        "Проверка ответа success=false, текст должен сохраниться"
    )
    soft_fail.get_by_role("button", name="Отправить").click()
    expect(soft_fail.get_by_text("Сервис не принял")).to_be_visible()
    assert "success=false" in soft_fail.locator("textarea").first.input_value()
    soft_fail.close()

    offline = context.new_page()
    offline.route("https://api.web3forms.com/submit", lambda route: route.abort("timedout"))
    offline.goto(f"{BASE_URL}/feedback")
    offline.locator("textarea").first.fill("Проверка обрыва связи, текст должен сохраниться")
    offline.get_by_role("button", name="Отправить").click()
    expect(offline.get_by_text("Нет связи с сервисом")).to_be_visible()
    assert "обрыва связи" in offline.locator("textarea").first.input_value()
    offline.close()


def test_library_removed_and_schematic_gate(page):
    response = page.goto(f"{BASE_URL}/library")
    assert response is not None and response.status == 404

    page.goto(f"{BASE_URL}/schematic")
    expect(
        page.get_by_role("heading", name="PROBE · Проверка схем")
    ).to_be_visible()
    expect(page.get_by_text("Проверка схем доступна после входа.")).to_be_visible()
    expect(page.get_by_role("link", name="Войти")).to_be_visible()
    expect(page.get_by_role("heading", name="PROBE · Библиотека")).to_have_count(0)


def test_landing_links_to_schematic(page):
    page.goto(f"{BASE_URL}/")
    link = page.get_by_role("link", name="Проверка схем").first
    expect(link).to_be_visible()
    expect(link).to_have_attribute("href", "/schematic")
