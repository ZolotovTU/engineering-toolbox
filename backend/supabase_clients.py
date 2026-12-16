"""Supabase clients: Auth + PostgREST, one instance per request / per token."""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from deps import (
    AuthError,
    AuthNetworkError,
    ConflictError,
    CurrentUser,
    DeleteOutcome,
    ForbiddenError,
    InvalidInputError,
    NotFoundError,
    Page,
    PublishOutcome,
    StoreError,
)
from settings import Settings

MAP_FIELDS = (
    "id,owner_id,device,vendor,model,slave_id,description,visibility,"
    "published_version,created_at,updated_at"
)

MAP_DETAIL_SELECT = (
    MAP_FIELDS + ",register_map_versions(version,status,created_at,published_at,registers(count))"
)

REGISTER_FIELDS = (
    "id,function,address,data_type,scale,unit,access,name,description,bit_offset,bit_length"
)

CATALOG_FIELDS = "id,kind,code,title,summary,data,tags,source_url,version,published,updated_at"

SOURCE_FIELDS = "id,library_id,title,vendor,kind,source_url,reputation,topics,snapshot_at"

TIMEOUT = 20.0


class _HttpClient:
    def __init__(self, settings: Settings, access_token: str) -> None:
        self._base_url = settings.api_url
        self._api_key = settings.supabase_publishable_key.strip()
        self._access_token = access_token

    def _headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {
            "apikey": self._api_key,
            "Authorization": f"Bearer {self._access_token}",
            "Accept": "application/json",
        }
        if extra:
            headers.update(extra)
        return headers

    def request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json: Any = None,
        headers: dict[str, str] | None = None,
    ) -> httpx.Response:
        try:
            return httpx.request(
                method,
                f"{self._base_url}{path}",
                params=params,
                json=json,
                headers=self._headers(headers),
                timeout=TIMEOUT,
            )
        except httpx.HTTPError as exc:
            raise StoreError(f"{method} {path} failed in transport") from exc

    def check(self, response: httpx.Response, action: str) -> Any:
        if response.status_code in {401}:
            raise AuthError("Invalid session")
        if response.status_code in {403}:
            raise ForbiddenError("Operation is not allowed for this role")
        if response.status_code == 404:
            raise NotFoundError("Endpoint or row not found")
        if response.status_code == 409:
            payload = _safe_json(response)
            code = payload.get("code") if isinstance(payload, dict) else None
            raise ConflictError("duplicate" if code == "23505" else "conflict")
        if response.status_code in {400, 422}:
            payload = _safe_json(response)
            code = payload.get("code") if isinstance(payload, dict) else None
            if code == "23505":
                raise ConflictError("Duplicate value")
            raise InvalidInputError("invalid_input", payload)
        if response.status_code >= 500:
            raise StoreError(f"{action}: HTTP {response.status_code}")
        if response.status_code not in {200, 201, 204, 206}:
            raise StoreError(f"{action}: HTTP {response.status_code}")
        return _safe_json(response)


class SupabaseAuthClient:
    def __init__(self, settings: Settings) -> None:
        self._base_url = settings.api_url
        self._api_key = settings.supabase_publishable_key.strip()

    def get_user(self, access_token: str) -> CurrentUser:
        try:
            response = httpx.get(
                f"{self._base_url}/auth/v1/user",
                headers={
                    "apikey": self._api_key,
                    "Authorization": f"Bearer {access_token}",
                },
                timeout=TIMEOUT,
            )
        except httpx.HTTPError as exc:
            raise AuthNetworkError("Auth request failed") from exc

        if response.status_code in {401, 403}:
            raise AuthError("Invalid session")
        if response.status_code != 200:
            raise AuthNetworkError(f"Auth HTTP {response.status_code}")

        payload = response.json()
        user_id = payload.get("id")
        if not isinstance(user_id, str) or not user_id:
            raise AuthError("Invalid session payload")
        email = payload.get("email")
        return CurrentUser(id=user_id, email=email if isinstance(email, str) else "")


class SupabaseRegisterStore(_HttpClient):
    def list_maps(self, query: str | None, limit: int, offset: int) -> Page:
        params: dict[str, Any] = {
            "select": MAP_FIELDS,
            "order": "updated_at.desc,id.desc",
            "limit": str(limit),
            "offset": str(offset),
        }
        query = _safe_query(query)
        if query:
            pattern = f"*{query}*"
            params["or"] = f"(device.ilike.{pattern},vendor.ilike.{pattern},model.ilike.{pattern})"
        response = self.request(
            "GET",
            "/rest/v1/register_maps",
            params=params,
            headers={"Prefer": "count=exact"},
        )
        payload = self.check(response, "maps list")
        if not isinstance(payload, list):
            raise StoreError("maps list is not an array")
        total = _total_from_content_range(response)
        return Page(items=[self._map_row(row) for row in payload], total=total)

    def get_map(self, map_id: str) -> dict[str, Any] | None:
        response = self.request(
            "GET",
            "/rest/v1/register_maps",
            params={"select": MAP_DETAIL_SELECT, "id": f"eq.{map_id}", "limit": "1"},
        )
        payload = self.check(response, "map get")
        if not isinstance(payload, list) or not payload:
            return None
        return self._map_row(payload[0], detailed=True)

    def create_map(self, payload: dict[str, Any], owner_id: str) -> dict[str, Any]:
        body = {**payload, "owner_id": owner_id}
        response = self.request(
            "POST",
            "/rest/v1/register_maps",
            params={"select": "id"},
            json=body,
            headers={"Content-Type": "application/json", "Prefer": "return=representation"},
        )
        created = self.check(response, "map create")
        row = created[0] if isinstance(created, list) and created else created
        if not isinstance(row, dict) or "id" not in row:
            raise StoreError("map create returned unexpected payload")
        detailed = self.get_map(str(row["id"]))
        if detailed is None:
            raise StoreError("map create: created row is not visible")
        return detailed

    def patch_map(
        self, map_id: str, payload: dict[str, Any], expected_updated_at: str | None
    ) -> dict[str, Any] | None:
        params: dict[str, Any] = {"id": f"eq.{map_id}", "select": "id"}
        if expected_updated_at:
            params["updated_at"] = f"eq.{expected_updated_at}"
        response = self.request(
            "PATCH",
            "/rest/v1/register_maps",
            params=params,
            json=payload,
            headers={"Content-Type": "application/json", "Prefer": "return=representation"},
        )
        updated = self.check(response, "map patch")
        if not updated:
            existing = self.get_map(map_id)
            if existing is None:
                return None
            raise ConflictError("Map was modified by another request")
        return self.get_map(map_id)

    def delete_map(self, map_id: str) -> DeleteOutcome:
        existing = self.get_map(map_id)
        if existing is None:
            return DeleteOutcome(status="not_found")
        if existing.get("published_version"):
            return DeleteOutcome(status="has_published")
        response = self.request("DELETE", "/rest/v1/register_maps", params={"id": f"eq.{map_id}"})
        self.check(response, "map delete")
        return DeleteOutcome(status="deleted")

    def create_version(self, map_id: str) -> dict[str, Any] | None:
        payload = self.request(
            "POST",
            "/rest/v1/rpc/create_register_map_version",
            json={"p_map_id": map_id},
            headers={"Content-Type": "application/json"},
        )
        result = self.check(payload, "create version")
        if not isinstance(result, dict):
            raise StoreError("create version returned unexpected payload")
        status = result.get("status")
        if status == "not_found":
            return None
        if status == "unauthorized":
            raise AuthError("RPC reported unauthorized")
        if status != "created":
            raise StoreError(f"create version unknown status: {status!r}")
        return result

    def get_version(self, map_id: str, version: int) -> dict[str, Any] | None:
        response = self.request(
            "GET",
            "/rest/v1/register_map_versions",
            params={
                "select": f"id,version,status,notes,created_at,published_at,registers({REGISTER_FIELDS})",
                "map_id": f"eq.{map_id}",
                "version": f"eq.{version}",
                "limit": "1",
            },
        )
        payload = self.check(response, "version get")
        if not isinstance(payload, list) or not payload:
            return None
        row = payload[0]
        registers = row.pop("registers", []) or []
        return {
            "id": str(row["id"]),
            "version": row["version"],
            "status": row["status"],
            "notes": row.get("notes"),
            "created_at": row.get("created_at"),
            "published_at": row.get("published_at"),
            "registers": [self._register_row(item) for item in registers],
        }

    def replace_registers(
        self, map_id: str, version: int, registers: list[dict[str, Any]]
    ) -> dict[str, Any] | None:
        current = self.get_version(map_id, version)
        if current is None:
            return None
        if current["status"] != "draft":
            raise ConflictError("version_immutable")

        version_id = current["id"]
        self.check(
            self.request("DELETE", "/rest/v1/registers", params={"version_id": f"eq.{version_id}"}),
            "registers delete",
        )
        if registers:
            body = [{**item, "version_id": version_id} for item in registers]
            created = self.check(
                self.request(
                    "POST",
                    "/rest/v1/registers",
                    params={"select": REGISTER_FIELDS},
                    json=body,
                    headers={
                        "Content-Type": "application/json",
                        "Prefer": "return=representation",
                    },
                ),
                "registers insert",
            )
            rows = created if isinstance(created, list) else []
        else:
            rows = []
        return {
            "version": version,
            "status": current["status"],
            "registers": [self._register_row(row) for row in rows],
        }

    def publish(self, map_id: str, version: int) -> PublishOutcome:
        response = self.request(
            "POST",
            "/rest/v1/rpc/publish_register_map_version",
            json={"p_map_id": map_id, "p_version": version},
            headers={"Content-Type": "application/json"},
        )
        payload = self.check(response, "publish")
        if not isinstance(payload, dict):
            raise StoreError("publish returned unexpected payload")
        status = payload.get("status")
        if status == "published":
            return PublishOutcome(
                status="published",
                version=payload.get("version"),
                superseded_version=payload.get("superseded_version"),
            )
        if status in {"not_found", "already_published", "empty_map", "overlap", "out_of_range"}:
            return PublishOutcome(
                status=status,
                version=payload.get("version"),
                conflicts=payload.get("conflicts"),
                address=payload.get("address"),
            )
        if status == "unauthorized":
            raise AuthError("RPC reported unauthorized")
        raise StoreError(f"publish unknown status: {status!r}")

    @staticmethod
    def _map_row(row: dict[str, Any], detailed: bool = False) -> dict[str, Any]:
        versions = row.get("register_map_versions") or []
        result: dict[str, Any] = {
            "id": str(row["id"]),
            "owner_id": str(row["owner_id"]),
            "device": row["device"],
            "vendor": row.get("vendor"),
            "model": row.get("model"),
            "slave_id": row["slave_id"],
            "description": row.get("description"),
            "visibility": row["visibility"],
            "published_version": row.get("published_version"),
            "created_at": row.get("created_at"),
            "updated_at": row.get("updated_at"),
        }
        if detailed:
            result["versions"] = [
                {
                    "version": item.get("version"),
                    "status": item.get("status"),
                    "created_at": item.get("created_at"),
                    "published_at": item.get("published_at"),
                    "register_count": _register_count(item),
                }
                for item in sorted(versions, key=lambda v: v.get("version") or 0)
            ]
        return result

    @staticmethod
    def _register_row(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "function": row["function"],
            "address": row["address"],
            "data_type": row["data_type"],
            "scale": _numeric(row.get("scale", 1)),
            "unit": row.get("unit"),
            "access": row["access"],
            "name": row["name"],
            "description": row.get("description"),
            "bit_offset": row.get("bit_offset"),
            "bit_length": row.get("bit_length"),
        }


class SupabaseCatalogStore(_HttpClient):
    def list_items(self, filters: dict[str, Any], limit: int, offset: int) -> Page:
        # `published` is not filtered here: RLS already hides drafts from
        # regular users and exposes them to editors (migration 0003).
        params: dict[str, Any] = {
            "select": CATALOG_FIELDS,
            "order": "code.asc,id.asc",
            "limit": str(limit),
            "offset": str(offset),
        }
        kind = filters.get("kind")
        if kind:
            params["kind"] = f"eq.{kind}"
        query = _safe_query(filters.get("query"))
        if query:
            pattern = f"*{query}*"
            params["or"] = f"(code.ilike.{pattern},title.ilike.{pattern})"
        response = self.request(
            "GET",
            "/rest/v1/catalog_items",
            params=params,
            headers={"Prefer": "count=exact"},
        )
        payload = self.check(response, "catalog list")
        if not isinstance(payload, list):
            raise StoreError("catalog list is not an array")
        return Page(
            items=[self._catalog_row(row) for row in payload],
            total=_total_from_content_range(response),
        )

    def get_item(self, item_id: str) -> dict[str, Any] | None:
        response = self.request(
            "GET",
            "/rest/v1/catalog_items",
            params={"select": CATALOG_FIELDS, "id": f"eq.{item_id}", "limit": "1"},
        )
        payload = self.check(response, "catalog get")
        if not isinstance(payload, list) or not payload:
            return None
        return self._catalog_row(payload[0])

    def create_item(self, payload: dict[str, Any]) -> dict[str, Any]:
        response = self.request(
            "POST",
            "/rest/v1/catalog_items",
            params={"select": CATALOG_FIELDS},
            json=payload,
            headers={"Content-Type": "application/json", "Prefer": "return=representation"},
        )
        created = self.check(response, "catalog create")
        row = created[0] if isinstance(created, list) and created else created
        if not isinstance(row, dict):
            raise StoreError("catalog create returned unexpected payload")
        return self._catalog_row(row)

    def patch_item(self, item_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        body = {**payload}
        response = self.request(
            "PATCH",
            "/rest/v1/catalog_items",
            params={"id": f"eq.{item_id}", "select": CATALOG_FIELDS},
            json=body,
            headers={"Content-Type": "application/json", "Prefer": "return=representation"},
        )
        updated = self.check(response, "catalog patch")
        if not updated:
            # PostgREST returns an empty list both for a missing row and for a
            # row hidden by the UPDATE policy. Distinguish 404 from 403.
            existing = self.get_item(item_id)
            if existing is None:
                return None
            raise ForbiddenError("Editor role is required to modify the catalog")
        row = updated[0] if isinstance(updated, list) else updated
        return self._catalog_row(row)

    def delete_item(self, item_id: str) -> DeleteOutcome:
        # DELETE returns 204 even when RLS filtered the row, so verify before
        # and after the request instead of trusting the status code.
        existing = self.get_item(item_id)
        if existing is None:
            return DeleteOutcome(status="not_found")
        self.check(
            self.request("DELETE", "/rest/v1/catalog_items", params={"id": f"eq.{item_id}"}),
            "catalog delete",
        )
        if self.get_item(item_id) is not None:
            return DeleteOutcome(status="forbidden")
        return DeleteOutcome(status="deleted")

    @staticmethod
    def _catalog_row(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "kind": row["kind"],
            "code": row["code"],
            "title": row["title"],
            "summary": row["summary"],
            "data": row.get("data") or {},
            "tags": row.get("tags") or [],
            "source_url": row.get("source_url"),
            "version": row.get("version", 1),
            "published": bool(row.get("published")),
        }


class SupabaseProfileStore(_HttpClient):
    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        response = self.request(
            "GET",
            "/rest/v1/profiles",
            params={
                "select": "id,display_name,role",
                "id": f"eq.{user_id}",
                "limit": "1",
            },
        )
        payload = self.check(response, "profile get")
        if not isinstance(payload, list) or not payload:
            return None
        row = payload[0]
        return {
            "id": str(row["id"]),
            "display_name": row.get("display_name"),
            "role": row.get("role", "user"),
        }


class SupabaseRagStore(_HttpClient):
    def search_catalog(self, query: str, limit: int = 3) -> list[dict[str, Any]]:
        """Exact-ish lookup in the reference catalog by words of the question."""
        tokens = _catalog_tokens(query)
        if not tokens:
            return []
        conditions = [
            f"{field}.ilike.*{token}*" for token in tokens for field in ("code", "title", "summary")
        ]
        response = self.request(
            "GET",
            "/rest/v1/catalog_items",
            params={
                "select": CATALOG_FIELDS,
                "published": "eq.true",
                "or": "(" + ",".join(conditions) + ")",
                "limit": str(max(1, min(limit, 5))),
            },
        )
        payload = self.check(response, "catalog lookup")
        return payload if isinstance(payload, list) else []

    def search(
        self,
        query_vec: list[float],
        model_id: str,
        library_id: str | None,
        match_count: int,
    ) -> list[dict[str, Any]]:
        # pgvector input as text: PostgREST passes a JSON string, Postgres
        # casts it to vector through the type input function.
        vector = "[" + ",".join(f"{value:.8f}" for value in query_vec) + "]"
        response = self.request(
            "POST",
            "/rest/v1/rpc/match_doc_chunks",
            json={
                "query_vec": vector,
                "model_id": model_id,
                "filter_library": library_id,
                "match_count": match_count,
            },
            headers={"Content-Type": "application/json"},
        )
        payload = self.check(response, "rag search")
        return payload if isinstance(payload, list) else []

    def log_run(self, payload: dict[str, Any]) -> None:
        self.check(
            self.request(
                "POST",
                "/rest/v1/qa_runs",
                json=payload,
                headers={
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal",
                },
            ),
            "qa log",
        )

    def count_recent(self, minutes: int) -> int:
        since = (datetime.now(UTC) - timedelta(minutes=minutes)).isoformat()
        response = self.request(
            "GET",
            "/rest/v1/qa_runs",
            params={
                "select": "id",
                "created_at": f"gte.{since}",
                "limit": "1",
            },
            headers={"Prefer": "count=exact"},
        )
        self.check(response, "qa count")
        return _total_from_content_range(response)


class SupabaseDocStore(_HttpClient):
    def list_sources(self) -> list[dict[str, Any]]:
        response = self.request(
            "GET",
            "/rest/v1/doc_sources",
            params={
                "select": SOURCE_FIELDS + ",doc_chunks(count)",
                "published": "eq.true",
                "order": "vendor.asc,title.asc",
            },
        )
        payload = self.check(response, "doc sources list")
        if not isinstance(payload, list):
            raise StoreError("doc sources list is not an array")
        return [
            self._source_row(row, chunk_count=_aggregate_count(row.get("doc_chunks")))
            for row in payload
        ]

    def get_source(self, source_id: str) -> dict[str, Any] | None:
        response = self.request(
            "GET",
            "/rest/v1/doc_sources",
            params={
                "select": SOURCE_FIELDS + ",doc_chunks(topic)",
                "id": f"eq.{source_id}",
                "limit": "1",
            },
        )
        payload = self.check(response, "doc source get")
        if not isinstance(payload, list) or not payload:
            return None
        row = payload[0]
        chunks = row.pop("doc_chunks", []) or []
        result = self._source_row(row)
        counts: dict[str, int] = {}
        for chunk in chunks:
            topic = chunk.get("topic") or "other"
            counts[topic] = counts.get(topic, 0) + 1
        result["topics_detail"] = [
            {"topic": topic, "chunk_count": count} for topic, count in sorted(counts.items())
        ]
        return result

    @staticmethod
    def _source_row(row: dict[str, Any], chunk_count: int = 0) -> dict[str, Any]:
        return {
            "id": str(row["id"]),
            "library_id": row["library_id"],
            "title": row["title"],
            "vendor": row["vendor"],
            "kind": row["kind"],
            "source_url": row["source_url"],
            "reputation": row.get("reputation"),
            "topics": row.get("topics") or [],
            "snapshot_at": row.get("snapshot_at"),
            "chunk_count": chunk_count,
        }


class SupabaseSchematicStore(_HttpClient):
    """Schematic journal/quota over a server-only service role key.

    The browser never receives this key. Table RLS stays closed for direct
    client writes; atomic quota reservation is a security-definer RPC.
    """

    def __init__(self, settings: Settings) -> None:
        service_key = settings.supabase_service_key.strip()
        if not service_key:
            raise StoreError("SUPABASE_SERVICE_KEY is not configured")
        super().__init__(settings, access_token=service_key)
        self._api_key = service_key

    def usage_since(self, user_id: str | None, since: str) -> dict[str, Any]:
        params: dict[str, Any] = {
            "select": "id,user_id,status,total_tokens,cost_rub,created_at",
            "created_at": f"gte.{since}",
            "order": "created_at.desc",
            "limit": "10000",
        }
        if user_id is not None:
            params["user_id"] = f"eq.{user_id}"
        response = self.request("GET", "/rest/v1/schematic_checks", params=params)
        payload = self.check(response, "schematic usage")
        rows = payload if isinstance(payload, list) else []
        counted = {"ok", "invalid_output", "reserved"}
        checks = sum(1 for row in rows if row.get("status") in counted)
        tokens = 0
        cost = 0.0
        for row in rows:
            try:
                tokens += int(row.get("total_tokens") or 0)
            except (TypeError, ValueError):
                pass
            try:
                cost += float(row.get("cost_rub") or 0)
            except (TypeError, ValueError):
                pass
        last_at = rows[0].get("created_at") if rows else None
        return {
            "checks": checks,
            "tokens": tokens,
            "cost_rub": round(cost, 6),
            "last_at": last_at,
        }

    def reserve_check(self, payload: dict[str, Any]) -> dict[str, Any]:
        response = self.request(
            "POST",
            "/rest/v1/rpc/reserve_schematic_check",
            json=payload,
            headers={"Content-Type": "application/json"},
        )
        result = self.check(response, "schematic reserve")
        return result if isinstance(result, dict) else {}

    def finalize_check(self, check_id: str, payload: dict[str, Any]) -> None:
        self.check(
            self.request(
                "POST",
                "/rest/v1/rpc/finalize_schematic_check",
                json={"p_id": check_id, **payload},
                headers={"Content-Type": "application/json"},
            ),
            "schematic finalize",
        )


def _safe_json(response: httpx.Response) -> Any:
    if not response.content:
        return None
    try:
        return response.json()
    except ValueError:
        return None


def _total_from_content_range(response: httpx.Response) -> int:
    value = response.headers.get("content-range", "")
    _, _, total = value.partition("/")
    try:
        return int(total)
    except ValueError:
        return 0


def _register_count(item: dict[str, Any]) -> int:
    return _aggregate_count(item.get("registers") or item.get("doc_chunks"))


def _aggregate_count(raw: Any) -> int:
    """PostgREST returns aggregates as [{"count": N}]."""
    if isinstance(raw, list) and raw and isinstance(raw[0], dict):
        count = raw[0].get("count")
        if isinstance(count, int):
            return count
    return 0


def _safe_query(value: Any) -> str | None:
    """Strip PostgREST grammar characters before building an `or` filter."""
    if not isinstance(value, str) or not value.strip():
        return None
    cleaned = re.sub(r'[,()"\\]', " ", value).strip()
    return cleaned or None


CATALOG_STOPWORDS = {
    "в",
    "во",
    "на",
    "и",
    "или",
    "для",
    "что",
    "какой",
    "какие",
    "какова",
    "сколько",
    "это",
    "мм",
    "см",
    "размер",
    "размеры",
    "the",
    "a",
    "of",
    "in",
    "mm",
}


def _catalog_tokens(query: str) -> list[str]:
    words = re.findall(r"[A-Za-zА-Яа-я0-9][A-Za-zА-Яа-я0-9.+_-]*", query)
    tokens: list[str] = []
    for word in words:
        if len(word) < 2 or word.lower() in CATALOG_STOPWORDS:
            continue
        tokens.append(word)
        if len(tokens) == 5:
            break
    # "SMD 0805": the generic word matches every package, while the token with
    # digits is the actual code. Prefer precise tokens when they exist.
    precise = [token for token in tokens if any(ch.isdigit() for ch in token)]
    return precise or tokens


def _numeric(value: Any) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0
