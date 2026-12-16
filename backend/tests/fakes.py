"""In-memory fakes for the API contract tests (no Supabase needed)."""

from __future__ import annotations

import copy
import uuid
from datetime import UTC, datetime
from typing import Any

from deps import (
    AuthError,
    ConflictError,
    CurrentUser,
    DeleteOutcome,
    ForbiddenError,
    Page,
    PublishOutcome,
)

ANNA_ID = "11111111-1111-4111-8111-111111111111"
BORIS_ID = "22222222-2222-4222-8222-222222222222"
OUTSIDER_ID = "33333333-3333-4333-8333-333333333333"

ANNA = CurrentUser(id=ANNA_ID, email="anna@example.test")
BORIS = CurrentUser(id=BORIS_ID, email="boris@example.test")


def now() -> str:
    return datetime.now(UTC).isoformat()


class FakeAuthClient:
    def __init__(self) -> None:
        self.tokens = {"anna-token": ANNA, "boris-token": BORIS}

    def get_user(self, access_token: str) -> CurrentUser:
        user = self.tokens.get(access_token)
        if user is None:
            raise AuthError("Invalid session")
        return user


class FakeRegisterStore:
    def __init__(self) -> None:
        self.maps: dict[str, dict[str, Any]] = {}

    def seed_map(self, owner_id: str, **overrides: Any) -> dict[str, Any]:
        map_id = str(uuid.uuid4())
        row: dict[str, Any] = {
            "id": map_id,
            "owner_id": owner_id,
            "device": "Test device",
            "vendor": None,
            "model": None,
            "slave_id": 1,
            "description": None,
            "visibility": "private",
            "published_version": None,
            "created_at": now(),
            "updated_at": now(),
            "versions": [
                {
                    "version": 1,
                    "status": "draft",
                    "registers": [],
                    "created_at": now(),
                    "published_at": None,
                }
            ],
        }
        row.update(overrides)
        self.maps[map_id] = row
        return self._detail(row)

    def list_maps(self, query: str | None, limit: int, offset: int) -> Page:
        rows = list(self.maps.values())
        if query:
            pattern = query.lower()
            rows = [
                row
                for row in rows
                if pattern in str(row.get("device", "")).lower()
                or pattern in str(row.get("vendor") or "").lower()
                or pattern in str(row.get("model") or "").lower()
            ]
        rows.sort(key=lambda row: row["updated_at"], reverse=True)
        page = rows[offset : offset + limit]
        return Page(items=[self._public(row) for row in page], total=len(rows))

    def get_map(self, map_id: str) -> dict[str, Any] | None:
        row = self.maps.get(map_id)
        return self._detail(row) if row else None

    def create_map(self, payload: dict[str, Any], owner_id: str) -> dict[str, Any]:
        return self.seed_map(owner_id, **payload)

    def patch_map(
        self, map_id: str, payload: dict[str, Any], expected_updated_at: str | None
    ) -> dict[str, Any] | None:
        row = self.maps.get(map_id)
        if row is None:
            return None
        if expected_updated_at and row["updated_at"] != expected_updated_at:
            raise ConflictError("stale map")
        row.update(payload)
        row["updated_at"] = now()
        return self._detail(row)

    def delete_map(self, map_id: str) -> DeleteOutcome:
        row = self.maps.get(map_id)
        if row is None:
            return DeleteOutcome(status="not_found")
        if row.get("published_version"):
            return DeleteOutcome(status="has_published")
        del self.maps[map_id]
        return DeleteOutcome(status="deleted")

    def create_version(self, map_id: str) -> dict[str, Any] | None:
        row = self.maps.get(map_id)
        if row is None:
            return None
        base = row["versions"][-1]
        number = base["version"] + 1
        row["versions"].append(
            {
                "version": number,
                "status": "draft",
                "registers": copy.deepcopy(base["registers"]),
                "created_at": now(),
                "published_at": None,
            }
        )
        return {
            "status": "created",
            "version": number,
            "version_id": str(uuid.uuid4()),
            "based_on": base["version"],
        }

    def get_version(self, map_id: str, version: int) -> dict[str, Any] | None:
        row = self.maps.get(map_id)
        if row is None:
            return None
        for item in row["versions"]:
            if item["version"] == version:
                return {
                    "id": str(uuid.uuid4()),
                    "version": item["version"],
                    "status": item["status"],
                    "notes": None,
                    "created_at": item["created_at"],
                    "published_at": item["published_at"],
                    "registers": copy.deepcopy(item["registers"]),
                }
        return None

    def replace_registers(
        self, map_id: str, version: int, registers: list[dict[str, Any]]
    ) -> dict[str, Any] | None:
        row = self.maps.get(map_id)
        if row is None:
            return None
        for item in row["versions"]:
            if item["version"] != version:
                continue
            if item["status"] != "draft":
                raise ConflictError("version_immutable")
            item["registers"] = [{**register, "id": str(uuid.uuid4())} for register in registers]
            return {
                "version": version,
                "status": item["status"],
                "registers": copy.deepcopy(item["registers"]),
            }
        return None

    def publish(self, map_id: str, version: int) -> PublishOutcome:
        row = self.maps.get(map_id)
        if row is None:
            return PublishOutcome(status="not_found")
        target = next((v for v in row["versions"] if v["version"] == version), None)
        if target is None:
            return PublishOutcome(status="not_found")
        if target["status"] != "draft":
            return PublishOutcome(status="already_published", version=version)
        if not target["registers"]:
            return PublishOutcome(status="empty_map")

        bad = next(
            (
                register
                for register in target["registers"]
                if register["data_type"] in {"u32", "s32", "f32"} and register["address"] > 65534
            ),
            None,
        )
        if bad is not None:
            return PublishOutcome(status="out_of_range", address=bad["address"])

        conflicts = find_bit_overlaps(target["registers"])
        if conflicts:
            return PublishOutcome(status="overlap", conflicts=conflicts)

        previous = row.get("published_version")
        for item in row["versions"]:
            if item["status"] == "published":
                item["status"] = "superseded"
        target["status"] = "published"
        target["published_at"] = now()
        row["published_version"] = version
        return PublishOutcome(status="published", version=version, superseded_version=previous)

    @staticmethod
    def _public(row: dict[str, Any]) -> dict[str, Any]:
        return {key: value for key, value in row.items() if key != "versions"}

    @staticmethod
    def _detail(row: dict[str, Any]) -> dict[str, Any]:
        result = {key: value for key, value in row.items() if key != "versions"}
        result["versions"] = [
            {
                "version": item["version"],
                "status": item["status"],
                "created_at": item["created_at"],
                "published_at": item["published_at"],
                "register_count": len(item["registers"]),
            }
            for item in row["versions"]
        ]
        return result


class FakeCatalogStore:
    def __init__(self, editor: bool = False, admin: bool = False) -> None:
        self.editor = editor
        self.admin = admin
        self.items: dict[str, dict[str, Any]] = {}

    def seed(self, **overrides: Any) -> dict[str, Any]:
        item_id = str(uuid.uuid4())
        item = {
            "id": item_id,
            "kind": "package",
            "code": "0603",
            "title": "SMD 0603",
            "summary": "1.6 x 0.8 mm",
            "data": {},
            "tags": ["smd"],
            "source_url": None,
            "version": 1,
            "published": True,
        }
        item.update(overrides)
        self.items[item_id] = item
        return dict(item)

    def list_items(self, filters: dict[str, Any], limit: int, offset: int) -> Page:
        # RLS: regular users see only published rows, editors also see drafts.
        rows = [item for item in self.items.values() if item["published"] or self.editor]
        kind = filters.get("kind")
        if kind:
            rows = [item for item in rows if item["kind"] == kind]
        query = (filters.get("query") or "").lower()
        if query:
            rows = [
                item
                for item in rows
                if query in item["code"].lower() or query in item["title"].lower()
            ]
        rows.sort(key=lambda item: item["code"])
        return Page(items=rows[offset : offset + limit], total=len(rows))

    def get_item(self, item_id: str) -> dict[str, Any] | None:
        return self.items.get(item_id)

    def create_item(self, payload: dict[str, Any]) -> dict[str, Any]:
        self._require_editor()
        for existing in self.items.values():
            if existing["kind"] == payload["kind"] and existing["code"] == payload["code"]:
                raise ConflictError("duplicate")
        return self.seed(**payload)

    def patch_item(self, item_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        item = self.items.get(item_id)
        if item is None:
            return None
        self._require_editor()
        item.update(payload)
        item["version"] += 1
        return dict(item)

    def delete_item(self, item_id: str) -> DeleteOutcome:
        if item_id not in self.items:
            return DeleteOutcome(status="not_found")
        if not self.admin:
            return DeleteOutcome(status="forbidden")
        del self.items[item_id]
        return DeleteOutcome(status="deleted")

    def _require_editor(self) -> None:
        if not self.editor:
            raise ForbiddenError("editor role required")


class FakeDocStore:
    def __init__(self) -> None:
        self.sources: list[dict[str, Any]] = [
            {
                "id": str(uuid.uuid4()),
                "library_id": "/xywml/stm32f1_hal_doc",
                "title": "STM32F1 HAL manual",
                "vendor": "STMicroelectronics / community mirror",
                "kind": "hal_manual",
                "source_url": "https://github.com/xywml/stm32f1_hal_doc",
                "reputation": "Medium",
                "topics": ["GPIO", "RCC"],
                "snapshot_at": now(),
                "chunk_count": 34,
            }
        ]

    def list_sources(self) -> list[dict[str, Any]]:
        return [dict(item) for item in self.sources]

    def get_source(self, source_id: str) -> dict[str, Any] | None:
        for item in self.sources:
            if item["id"] == source_id:
                result = dict(item)
                result["topics_detail"] = [
                    {"topic": "GPIO", "chunk_count": 20},
                    {"topic": "RCC", "chunk_count": 14},
                ]
                return result
        return None


class FakeProfileStore:
    def __init__(self) -> None:
        self.profiles = {
            ANNA_ID: {"id": ANNA_ID, "display_name": "anna", "role": "editor"},
            BORIS_ID: {"id": BORIS_ID, "display_name": "boris", "role": "user"},
        }

    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        return self.profiles.get(user_id)


class FakeRagStore:
    def __init__(self) -> None:
        self.fragments: list[dict[str, Any]] = [
            {
                "chunk_id": "/xywml/stm32f1_hal_doc:gpio-crl:0",
                "source_id": str(uuid.uuid4()),
                "library_id": "/xywml/stm32f1_hal_doc",
                "topic": "GPIO CRL/CRH: режимы и CNF",
                "source_url": "https://example.test/gpio",
                "content": "Биты MODEy[1:0] в GPIOx_CRL задают режим вывода.",
                "similarity": 0.83,
            },
            {
                "chunk_id": "/xywml/stm32f1_hal_doc:rcc:0",
                "source_id": str(uuid.uuid4()),
                "library_id": "/xywml/stm32f1_hal_doc",
                "topic": "RCC: включение тактирования",
                "source_url": "https://example.test/rcc",
                "content": "Перед настройкой периферии включите бит в RCC_APB2ENR.",
                "similarity": 0.61,
            },
        ]
        self.logs: list[dict[str, Any]] = []
        self.recent = 0
        self.catalog_items: list[dict[str, Any]] = []

    def search(self, query_vec, model_id, library_id, match_count):
        return list(self.fragments)

    def search_catalog(self, query: str, limit: int):
        return list(self.catalog_items)

    def log_run(self, payload: dict[str, Any]) -> None:
        self.logs.append(payload)

    def count_recent(self, minutes: int) -> int:
        return self.recent


class FakeLlm:
    model = "fake-model"

    def __init__(self) -> None:
        self.answer: dict[str, Any] = {
            "answer": "Режим задают биты MODEy[1:0].",
            "citations": ["/xywml/stm32f1_hal_doc:gpio-crl:0"],
            "needs_clarification": False,
            "insufficient_context": False,
        }
        self.vision_answer: dict[str, Any] = {
            "summary": "Схема выглядит корректной, явных ошибок не найдено.",
            "verdict": "ok",
            "findings": [],
            "questions": [],
            "unreadable": [],
        }
        self.error: Exception | None = None
        self.vision_error: Exception | None = None
        self.complete_calls = 0
        self.vision_calls = 0
        self.embed_calls = 0
        self.last_usage: dict[str, Any] | None = {"input_tokens": 10, "output_tokens": 5}
        self.last_model: str | None = "fake-model"
        self.last_vision_args: dict[str, Any] | None = None

    def complete_json(self, *, system, user, schema, name):
        self.complete_calls += 1
        if self.error is not None:
            raise self.error
        return dict(self.answer)

    def complete_vision_json(self, *, system, user, schema, name, image_base64, media_type):
        self.vision_calls += 1
        self.last_vision_args = {
            "system": system,
            "user": user,
            "schema": schema,
            "name": name,
            "image_base64": image_base64,
            "media_type": media_type,
        }
        if self.vision_error is not None:
            raise self.vision_error
        self.last_usage = {
            "prompt_tokens": 120,
            "completion_tokens": 60,
            "total_tokens": 180,
        }
        self.last_model = "fake-vision"
        return dict(self.vision_answer)

    def embed(self, texts):
        self.embed_calls += 1
        return [[0.01] * 1536 for _ in texts]


class FakeSchematicStore:
    def __init__(self) -> None:
        self.rows: list[dict[str, Any]] = []
        self.log_calls = 0

    @staticmethod
    def _parse_dt(value: Any) -> datetime:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))

    def _rows_since(
        self, since: str, user_id: str | None = None, *, include_reserved: bool = True
    ) -> list[dict[str, Any]]:
        since_dt = self._parse_dt(since)
        counted = {"ok", "invalid_output"}
        if include_reserved:
            counted.add("reserved")
        rows = []
        for row in self.rows:
            if row.get("status") not in counted:
                continue
            if self._parse_dt(row["created_at"]) < since_dt:
                continue
            if user_id is not None and row.get("user_id") != user_id:
                continue
            rows.append(row)
        rows.sort(key=lambda row: str(row["created_at"]), reverse=True)
        return rows

    def usage_since(self, user_id: str | None, since: str) -> dict[str, Any]:
        rows = self._rows_since(since, user_id)
        return {
            "checks": len(rows),
            "tokens": sum(int(row.get("total_tokens") or 0) for row in rows),
            "cost_rub": round(sum(float(row.get("cost_rub") or 0) for row in rows), 6),
            "last_at": rows[0]["created_at"] if rows else None,
        }

    def reserve_check(self, payload: dict[str, Any]) -> dict[str, Any]:
        current = datetime.now(UTC)
        day_start = current.replace(hour=0, minute=0, second=0, microsecond=0)
        since = day_start.isoformat()
        user_rows = self._rows_since(since, payload["p_user_id"])
        global_rows = self._rows_since(since)
        checks = len(user_rows)
        tokens = sum(int(row.get("total_tokens") or 0) for row in user_rows)
        global_tokens = sum(int(row.get("total_tokens") or 0) for row in global_rows)
        global_cost = sum(float(row.get("cost_rub") or 0) for row in global_rows)
        usage = {
            "checks": checks,
            "tokens": tokens,
            "last_at": user_rows[0]["created_at"] if user_rows else None,
        }
        reserved = int(payload.get("p_reserved_tokens") or 0)
        reserved_cost = float(payload.get("p_reserved_cost") or 0)
        if checks >= int(payload.get("p_max_checks") or 3):
            return {"allowed": False, "reason": "quota_exceeded", "usage": usage}
        last_at = usage["last_at"]
        if last_at:
            elapsed = (current - self._parse_dt(last_at)).total_seconds()
            if elapsed < int(payload.get("p_rate_seconds") or 20):
                return {"allowed": False, "reason": "rate_limited", "usage": usage}
        if tokens + reserved > int(payload.get("p_daily_tokens") or 25000):
            return {"allowed": False, "reason": "budget_exceeded", "usage": usage}
        if global_tokens + reserved > int(payload.get("p_global_tokens") or 1_000_000):
            return {"allowed": False, "reason": "budget_exceeded", "usage": usage}
        if global_cost + reserved_cost > float(payload.get("p_global_cost") or 500):
            return {"allowed": False, "reason": "budget_exceeded", "usage": usage}
        row = {
            "id": str(uuid.uuid4()),
            "created_at": current.isoformat(),
            "status": "reserved",
            "user_id": payload["p_user_id"],
            "prompt_version": payload["p_prompt_version"],
            "image_sha256": payload["p_image_sha256"],
            "image_bytes": payload["p_image_bytes"],
            "width": payload["p_width"],
            "height": payload["p_height"],
            "media_type": payload["p_media_type"],
            "focus": payload["p_focus"],
            "total_tokens": reserved,
            "cost_rub": reserved_cost,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "findings_count": 0,
        }
        self.rows.append(row)
        self.log_calls += 1
        return {"allowed": True, "check_id": row["id"], "usage": usage}

    def finalize_check(self, check_id: str, payload: dict[str, Any]) -> None:
        for row in self.rows:
            if row["id"] == check_id:
                row.update(
                    {
                        "status": payload["p_status"],
                        "model": payload["p_model"],
                        "usage": payload["p_usage"],
                        "prompt_tokens": payload["p_prompt_tokens"],
                        "completion_tokens": payload["p_completion_tokens"],
                        "total_tokens": payload["p_total_tokens"],
                        "cost_rub": payload["p_cost_rub"],
                        "findings_count": payload["p_findings_count"],
                        "latency_ms": payload["p_latency_ms"],
                    }
                )
                return


def find_bit_overlaps(registers: list[dict[str, Any]]) -> list[dict[str, Any]]:
    fields = [
        (r["function"], r["address"], r["bit_offset"], r["bit_offset"] + r["bit_length"])
        for r in registers
        if r["data_type"] == "bit"
        and r.get("bit_offset") is not None
        and r.get("bit_length") is not None
    ]
    seen: set[tuple[int, int]] = set()
    conflicts: list[dict[str, Any]] = []
    for i in range(len(fields)):
        for j in range(i + 1, len(fields)):
            a, b = fields[i], fields[j]
            if a[0] == b[0] and a[1] == b[1] and a[2] < b[3] and b[2] < a[3]:
                key = (a[0], a[1])
                if key not in seen:
                    seen.add(key)
                    conflicts.append({"function": a[0], "address": a[1]})
    return conflicts
