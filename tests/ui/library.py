"""Live UI check for the library slice: login, catalog, maps list.

Reads test credentials from backend/.env; never prints them.

    python tests/ui/library.py
"""

from __future__ import annotations

import re
import time
import urllib.request
import uuid
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ENV = ROOT / "backend" / ".env"
ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
WEB = "http://localhost:3000"
API = "http://127.0.0.1:8000"


def env(name: str) -> str:
    for line in ENV.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    raise SystemExit(f"{name} is missing in backend/.env")


def wait_http(url: str, attempts: int = 40) -> None:
    for _ in range(attempts):
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status < 500:
                    return
        except Exception:  # noqa: BLE001 - readiness probe
            time.sleep(1)
    raise SystemExit(f"service is not ready: {url}")


def cleanup_smoke_maps() -> int:
    """Remove leftovers from previous runs (service role)."""
    key = env("SUPABASE_SERVICE_KEY")
    response = httpx.delete(
        f"{env('SUPABASE_URL').rstrip('/')}/rest/v1/register_maps",
        params={"device": "eq.UI smoke"},
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
        timeout=20,
    )
    return response.status_code


def main() -> int:
    wait_http(f"{API}/health")
    wait_http(f"{WEB}/login")
    cleanup_smoke_maps()

    email = env("SUPABASE_TEST_ANNA_EMAIL")
    password = env("SUPABASE_TEST_ANNA_PASSWORD")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 1000})
        console_errors: list[str] = []
        page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error"
            else None,
        )

        page.goto(f"{WEB}/login", wait_until="domcontentloaded")
        page.wait_for_load_state("networkidle")
        page.get_by_label("Email").fill(email)
        page.get_by_label("Пароль").fill(password)
        page.get_by_role("button", name="Войти").click()

        try:
            page.wait_for_url("**/library", timeout=20000)
        except Exception:  # noqa: BLE001 - retry once after hydration
            if "/library" not in page.url:
                page.get_by_role("button", name="Войти").click()
                page.wait_for_url("**/library", timeout=20000)
            else:
                raise
        expect(page.get_by_role("heading", name="PROBE · Библиотека")).to_be_visible()
        expect(page.get_by_text("Справочник электронщика")).to_be_visible()
        expect(page.get_by_text("Карты регистров Modbus")).to_be_visible()

        expect(page.get_by_text("найдено: 46")).to_be_visible(timeout=20000)

        page.get_by_label("Поиск по справочнику").fill("E24")
        expect(page.get_by_text("Ряд E24 (IEC 60063)")).to_be_visible(timeout=20000)
        expect(page.get_by_text("найдено: 1")).to_be_visible(timeout=20000)

        # Editor: create a draft catalog item and verify it is visible.
        probe_code = f"ui-smoke-{uuid.uuid4().hex[:6]}"
        page.get_by_label("Поиск по справочнику").fill("")
        page.get_by_role("button", name="Новая запись").click()
        page.get_by_label("Код").fill(probe_code)
        page.get_by_label("Название").fill("UI smoke note")
        page.get_by_label("Кратко").fill("Временная запись из Playwright")
        page.get_by_role("button", name="Сохранить").click()
        page.get_by_label("Поиск по справочнику").fill(probe_code)
        expect(page.get_by_text("UI smoke note")).to_be_visible(timeout=20000)

        cleanup_item = httpx.delete(
            f"{env('SUPABASE_URL').rstrip('/')}/rest/v1/catalog_items",
            params={"code": f"eq.{probe_code}"},
            headers={
                "apikey": env("SUPABASE_SERVICE_KEY"),
                "Authorization": f"Bearer {env('SUPABASE_SERVICE_KEY')}",
            },
            timeout=20,
        )
        print("catalog editor: create ok, cleanup", cleanup_item.status_code)

        expect(page.get_by_text("Карт пока нет.")).to_be_visible(timeout=20000)

        page.get_by_role("button", name="Новая карта").click()
        page.get_by_label("Устройство").fill("UI smoke")
        page.get_by_label("Slave ID").fill("1")
        page.get_by_role("button", name="Создать карту").click()
        expect(
            page.get_by_text("Карта «UI smoke» создана: черновик версии 1.")
        ).to_be_visible(timeout=20000)
        expect(page.get_by_text("UI smoke", exact=True)).to_be_visible()

        # Detail page: add a register, save, publish, export.
        page.get_by_role("link", name=re.compile("UI smoke")).click()
        page.wait_for_url(re.compile(r"/library/[0-9a-f-]{36}"), timeout=20000)
        expect(page.get_by_role("heading", name="UI smoke")).to_be_visible()

        page.get_by_role("button", name="Добавить регистр").click()
        page.get_by_label("Имя регистра 1").fill("Температура")
        page.get_by_label("Единица регистра 1").fill("C")
        page.get_by_role("button", name="Сохранить").click()
        expect(page.get_by_text("Сохранено: 1 регистр.")).to_be_visible(timeout=20000)

        page.get_by_role("button", name="Опубликовать").click()
        expect(page.get_by_text("Опубликована версия 1.")).to_be_visible(timeout=20000)
        expect(page.get_by_text("pub v1")).to_be_visible(timeout=20000)

        with page.expect_download() as download_info:
            page.get_by_role("button", name="Экспорт .h").click()
        download = download_info.value

        # New version: copy of v1, editable, publish supersedes v1.
        page.get_by_role("button", name="Новая версия").click()
        expect(page.get_by_text("Создан черновик версии 2.")).to_be_visible(
            timeout=20000
        )
        expect(
            page.get_by_role("button", name=re.compile(r"v2 · черновик"))
        ).to_be_visible(timeout=20000)

        page.get_by_label("Имя регистра 1").fill("Температура 2")
        page.get_by_role("button", name="Сохранить").click()
        expect(page.get_by_text("Сохранено: 1 регистр.")).to_be_visible(timeout=20000)
        page.get_by_role("button", name="Опубликовать").click()
        expect(page.get_by_text(re.compile("Опубликована версия 2"))).to_be_visible(
            timeout=20000
        )
        expect(page.get_by_text("pub v2")).to_be_visible(timeout=20000)

        # Assistant: answer with a citation from the knowledge snapshot.
        page.goto(f"{WEB}/library/assist", wait_until="domcontentloaded")
        page.get_by_label("Вопрос по документации").fill(
            "Какие биты в GPIOx_CRL задают режим вывода?"
        )
        page.get_by_role("button", name="Спросить").click()
        expect(page.get_by_text(re.compile("MODE", re.IGNORECASE))).to_be_visible(
            timeout=60000
        )
        expect(page.get_by_text("источники")).to_be_visible(timeout=20000)
        page.screenshot(path=str(ARTIFACTS / "assist.png"), full_page=True)

        ARTIFACTS.mkdir(parents=True, exist_ok=True)
        target = ARTIFACTS / "library.png"
        page.screenshot(path=str(target), full_page=True)
        detail_target = ARTIFACTS / "library-map.png"
        page.screenshot(path=str(detail_target), full_page=True)

        cleanup = httpx.delete(
            f"{env('SUPABASE_URL').rstrip('/')}/rest/v1/register_maps",
            params={"device": "eq.UI smoke"},
            headers={
                "apikey": env("SUPABASE_SERVICE_KEY"),
                "Authorization": f"Bearer {env('SUPABASE_SERVICE_KEY')}",
            },
            timeout=20,
        )

        relevant_errors = [text for text in console_errors if "favicon" not in text]
        print("url:", page.url)
        print("catalog: 46 items, E24 search ok")
        print("maps: create ok, cleanup", cleanup.status_code)
        print("detail: save, publish, export", download.suggested_filename)
        print("console errors:", relevant_errors or "none")
        print("screenshot:", target)
        browser.close()
        return 0 if not relevant_errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
