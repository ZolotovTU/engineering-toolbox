"""Substitutable boundaries: auth and data stores.

Tests override these with fakes via `app.dependency_overrides`.
A new store is created per request, so the JWT of one request is never shared
with another through a module-level session.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal, Protocol


@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str


class AuthError(Exception):
    """Session is missing or invalid."""


class AuthNetworkError(Exception):
    """Auth service is unreachable. Must not be confused with 401."""


class StoreError(Exception):
    """Data API / RPC failure that is not an authorization problem."""


class ForbiddenError(Exception):
    """Role or RLS policy rejected the operation."""


class NotFoundError(Exception):
    """Row does not exist or is hidden by RLS."""


class ConflictError(Exception):
    """State conflict (already published, version conflict)."""


class InvalidInputError(Exception):
    """Domain validation failed; payload carries the details."""

    def __init__(self, code: str, details: Any = None) -> None:
        super().__init__(code)
        self.code = code
        self.details = details


class LlmUnavailable(Exception):
    """Provider is unreachable, rejects the key, or exhausted its attempts."""


class LlmInvalidOutput(Exception):
    """Provider replied, but the answer violates the contract."""


@dataclass(frozen=True)
class PublishOutcome:
    status: Literal[
        "published",
        "not_found",
        "already_published",
        "empty_map",
        "overlap",
        "out_of_range",
        "unauthorized",
    ]
    version: int | None = None
    superseded_version: int | None = None
    conflicts: list[dict[str, Any]] | None = None
    address: int | None = None


@dataclass(frozen=True)
class DeleteOutcome:
    status: Literal["deleted", "not_found", "has_published", "forbidden"]
    detail: str | None = None


@dataclass(frozen=True)
class Page:
    items: list[dict[str, Any]] = field(default_factory=list)
    total: int = 0


class AuthClient(Protocol):
    def get_user(self, access_token: str) -> CurrentUser: ...


class RegisterStore(Protocol):
    def list_maps(self, query: str | None, limit: int, offset: int) -> Page: ...

    def get_map(self, map_id: str) -> dict[str, Any] | None: ...

    def create_map(self, payload: dict[str, Any], owner_id: str) -> dict[str, Any]: ...

    def patch_map(
        self, map_id: str, payload: dict[str, Any], expected_updated_at: str | None
    ) -> dict[str, Any] | None: ...

    def delete_map(self, map_id: str) -> DeleteOutcome: ...

    def create_version(self, map_id: str) -> dict[str, Any] | None: ...

    def get_version(self, map_id: str, version: int) -> dict[str, Any] | None: ...

    def replace_registers(
        self, map_id: str, version: int, registers: list[dict[str, Any]]
    ) -> dict[str, Any] | None: ...

    def publish(self, map_id: str, version: int) -> PublishOutcome: ...


class CatalogStore(Protocol):
    def list_items(self, filters: dict[str, Any], limit: int, offset: int) -> Page: ...

    def get_item(self, item_id: str) -> dict[str, Any] | None: ...

    def create_item(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    def patch_item(self, item_id: str, payload: dict[str, Any]) -> dict[str, Any] | None: ...

    def delete_item(self, item_id: str) -> DeleteOutcome: ...


class ProfileStore(Protocol):
    def get_profile(self, user_id: str) -> dict[str, Any] | None: ...


class RagStore(Protocol):
    def search(
        self,
        query_vec: list[float],
        model_id: str,
        library_id: str | None,
        match_count: int,
    ) -> list[dict[str, Any]]: ...

    def search_catalog(self, query: str, limit: int) -> list[dict[str, Any]]: ...

    def log_run(self, payload: dict[str, Any]) -> None: ...

    def count_recent(self, minutes: int) -> int: ...


class DocStore(Protocol):
    def list_sources(self) -> list[dict[str, Any]]: ...

    def get_source(self, source_id: str) -> dict[str, Any] | None: ...


class SchematicStore(Protocol):
    def usage_since(self, user_id: str | None, since: str) -> dict[str, Any]: ...

    def reserve_check(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    def finalize_check(self, check_id: str, payload: dict[str, Any]) -> None: ...


def get_auth_client() -> AuthClient:
    raise RuntimeError("Auth client is not wired")


def get_register_store() -> RegisterStore:
    raise RuntimeError("Register store is not wired")


def get_catalog_store() -> CatalogStore:
    raise RuntimeError("Catalog store is not wired")


def get_doc_store() -> DocStore:
    raise RuntimeError("Doc store is not wired")


def get_profile_store() -> ProfileStore:
    raise RuntimeError("Profile store is not wired")


def get_rag_store() -> RagStore:
    raise RuntimeError("RAG store is not wired")


def get_schematic_store() -> SchematicStore:
    raise RuntimeError("Schematic store is not wired")
