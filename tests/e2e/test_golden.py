"""Golden user scenarios: tools/share-link, feedback, live library."""

from __future__ import annotations

import os
import re
import uuid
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


@pytest.mark.live
def test_library_login_catalog_map_publish_export(page, live_ready):
    device = f"E2E {uuid.uuid4().hex[:8]}"

    page.goto(f"{BASE_URL}/login")
    page.get_by_label("Email").fill(LIVE_EMAIL)
    page.get_by_label("Пароль").fill(LIVE_PASSWORD)
    page.get_by_role("button", name="Войти").click()
    page.wait_for_url("**/library", timeout=30_000)

    expect(page.get_by_role("heading", name="PROBE · Библиотека")).to_be_visible()
    expect(page.get_by_text(re.compile(r"найдено: \d+"))).to_be_visible(timeout=30_000)

    page.get_by_label("Поиск по справочнику").fill("E24")
    expect(page.get_by_text("Ряд E24 (IEC 60063)")).to_be_visible(timeout=30_000)

    page.get_by_label("Поиск по справочнику").fill("")
    page.get_by_role("button", name="Новая карта").click()
    page.get_by_label("Устройство").fill(device)
    page.get_by_label("Slave ID").fill("1")
    page.get_by_role("button", name="Создать карту").click()
    expect(page.get_by_text(re.compile(device))).to_be_visible(timeout=30_000)

    page.get_by_role("link", name=re.compile(device)).click()
    page.wait_for_url(re.compile(r"/library/[0-9a-f-]{36}"), timeout=30_000)

    page.get_by_role("button", name="Добавить регистр").click()
    page.get_by_label("Имя регистра 1").fill("Температура")
    page.get_by_label("Единица регистра 1").fill("C")
    page.get_by_role("button", name="Сохранить").click()
    expect(page.get_by_text("Сохранено: 1 регистр.")).to_be_visible(timeout=30_000)

    page.get_by_role("button", name="Опубликовать").click()
    expect(page.get_by_text("Опубликована версия 1.")).to_be_visible(timeout=30_000)
    expect(page.get_by_text("pub v1")).to_be_visible(timeout=30_000)

    with page.expect_download() as download_info:
        page.get_by_role("button", name="Экспорт .h").click()
    download = download_info.value
    assert download.suggested_filename.endswith(".h")

    page.get_by_role("button", name="Новая версия").click()
    expect(page.get_by_text("Создан черновик версии 2.")).to_be_visible(timeout=30_000)
    page.get_by_label("Имя регистра 1").fill("Температура 2")
    page.get_by_role("button", name="Сохранить").click()
    expect(page.get_by_text("Сохранено: 1 регистр.")).to_be_visible(timeout=30_000)
    page.get_by_role("button", name="Опубликовать").click()
    expect(page.get_by_text(re.compile("Опубликована версия 2"))).to_be_visible(timeout=30_000)
    expect(page.get_by_text("pub v2")).to_be_visible(timeout=30_000)

    # Optional cleanup: the live test account is dedicated, published maps are
    # immutable by design. Set E2E_SERVICE_KEY to remove the probe map.
    service_key = os.environ.get("E2E_SERVICE_KEY", "")
    supabase_url = os.environ.get("E2E_SUPABASE_URL", "")
    if service_key and supabase_url:
        import httpx

        httpx.delete(
            f"{supabase_url.rstrip('/')}/rest/v1/register_maps",
            params={"device": f"eq.{device}"},
            headers={
                "apikey": service_key,
                "Authorization": f"Bearer {service_key}",
            },
            timeout=20,
        )
