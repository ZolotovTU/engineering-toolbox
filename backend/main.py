"""PROBE backend API (stage 11): register maps, catalog, doc sources."""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal, NoReturn
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator

from deps import (
    AuthClient,
    AuthError,
    AuthNetworkError,
    CatalogStore,
    ConflictError,
    CurrentUser,
    DocStore,
    ForbiddenError,
    InvalidInputError,
    NotFoundError,
    ProfileStore,
    RegisterStore,
    StoreError,
)
from settings import Settings
from supabase_clients import (
    SupabaseAuthClient,
    SupabaseCatalogStore,
    SupabaseDocStore,
    SupabaseProfileStore,
    SupabaseRegisterStore,
)

app = FastAPI(title="PROBE API", version="0.1.0")


def get_settings() -> Settings:
    return Settings()


def get_auth_client(
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthClient:
    return SupabaseAuthClient(settings)


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


# ---------------------------------------------------------------------------
# Dependencies
# ---------------------------------------------------------------------------


def extract_bearer(authorization: str | None) -> str:
    if authorization is None:
        unauthorized()
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        unauthorized()
    return token.strip()


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
    auth_client: Annotated[AuthClient, Depends(get_auth_client)] = ...,
) -> CurrentUser:
    token = extract_bearer(authorization)
    try:
        return auth_client.get_user(token)
    except AuthError as exc:
        unauthorized(exc)
    except AuthNetworkError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "auth_unavailable"},
        ) from exc


def get_registers(
    authorization: Annotated[str | None, Header()] = None,
    settings: Annotated[Settings, Depends(get_settings)] = ...,
) -> RegisterStore:
    return SupabaseRegisterStore(settings, access_token=extract_bearer(authorization))


def get_catalog(
    authorization: Annotated[str | None, Header()] = None,
    settings: Annotated[Settings, Depends(get_settings)] = ...,
) -> CatalogStore:
    return SupabaseCatalogStore(settings, access_token=extract_bearer(authorization))


def get_docs(
    authorization: Annotated[str | None, Header()] = None,
    settings: Annotated[Settings, Depends(get_settings)] = ...,
) -> DocStore:
    return SupabaseDocStore(settings, access_token=extract_bearer(authorization))


def get_profiles(
    authorization: Annotated[str | None, Header()] = None,
    settings: Annotated[Settings, Depends(get_settings)] = ...,
) -> ProfileStore:
    return SupabaseProfileStore(settings, access_token=extract_bearer(authorization))


# ---------------------------------------------------------------------------
# Errors
# ---------------------------------------------------------------------------


def unauthorized(cause: Exception | None = None) -> NoReturn:
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED, detail={"code": "unauthorized"}
    ) from cause


def error(status_code: int, code: str, **extra: Any) -> NoReturn:
    raise HTTPException(status_code=status_code, detail={"code": code, **extra})


def map_store_errors(exc: Exception) -> NoReturn:
    if isinstance(exc, AuthError):
        unauthorized(exc)
    if isinstance(exc, ForbiddenError):
        error(status.HTTP_403_FORBIDDEN, "forbidden")
    if isinstance(exc, NotFoundError):
        error(status.HTTP_404_NOT_FOUND, "not_found")
    if isinstance(exc, ConflictError):
        error(status.HTTP_409_CONFLICT, "version_conflict")
    if isinstance(exc, InvalidInputError):
        error(status.HTTP_422_UNPROCESSABLE_CONTENT, exc.code, details=exc.details)
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={"code": "store_unavailable"},
    ) from exc


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------


Visibility = Literal["private", "team", "public"]
Access = Literal["r", "w", "rw"]
DataType = Literal["u16", "s16", "u32", "s32", "f32", "bit", "string"]
Function = Literal[1, 2, 3, 4, 6, 16]
CatalogKind = Literal["nominal", "package", "wire", "material", "note"]


class MapCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device: str = Field(min_length=1, max_length=120)
    vendor: str | None = Field(default=None, max_length=120)
    model: str | None = Field(default=None, max_length=120)
    slave_id: int = Field(ge=1, le=247)
    description: str | None = Field(default=None, max_length=2000)
    visibility: Visibility = "private"


class MapPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device: str | None = Field(default=None, min_length=1, max_length=120)
    vendor: str | None = Field(default=None, max_length=120)
    model: str | None = Field(default=None, max_length=120)
    slave_id: int | None = Field(default=None, ge=1, le=247)
    description: str | None = Field(default=None, max_length=2000)
    visibility: Visibility | None = None
    expected_updated_at: str | None = None


class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    function: Function
    address: int = Field(ge=0, le=65535)
    data_type: DataType
    scale: float = 1.0
    unit: str | None = Field(default=None, max_length=24)
    access: Access = "r"
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    bit_offset: int | None = Field(default=None, ge=0, le=15)
    bit_length: int | None = Field(default=None, ge=1, le=16)

    @model_validator(mode="after")
    def check_shape(self) -> "RegisterIn":
        if self.scale == 0:
            raise ValueError("scale must not be zero")
        is_bit = self.data_type == "bit"
        if is_bit and (self.bit_offset is None or self.bit_length is None):
            raise ValueError("bit register requires bit_offset and bit_length")
        if not is_bit and (self.bit_offset is not None or self.bit_length is not None):
            raise ValueError("bit_offset/bit_length are only allowed for bit")
        if is_bit and self.bit_offset + self.bit_length > 16:
            raise ValueError("bit field must fit into 16 bits")
        if self.data_type in {"u32", "s32", "f32"} and self.address > 65534:
            raise ValueError("32-bit value does not fit into the address space")
        return self


class RegistersIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    registers: list[RegisterIn] = Field(max_length=2000)


class CatalogItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: CatalogKind
    code: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=160)
    summary: str = Field(min_length=1, max_length=2000)
    data: dict[str, Any] = Field(default_factory=dict)
    tags: list[str] = Field(default_factory=list)
    source_url: str | None = None
    published: bool = False


class CatalogItemPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=160)
    summary: str | None = Field(default=None, min_length=1, max_length=2000)
    data: dict[str, Any] | None = None
    tags: list[str] | None = None
    source_url: str | None = None
    published: bool | None = None


# ---------------------------------------------------------------------------
# Health and profile
# ---------------------------------------------------------------------------


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/me")
def me(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    profiles: Annotated[ProfileStore, Depends(get_profiles)],
) -> dict[str, Any]:
    profile = profiles.get_profile(user.id)
    return {
        "id": user.id,
        "email": user.email,
        "display_name": (profile or {}).get("display_name"),
        "role": (profile or {}).get("role", "user"),
    }


# ---------------------------------------------------------------------------
# Register maps
# ---------------------------------------------------------------------------


@app.get("/register-maps")
def list_maps(
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
    query: Annotated[str | None, Query(max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict[str, Any]:
    try:
        page = store.list_maps(query, limit, offset)
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP by contract
        map_store_errors(exc)
    return {"items": page.items, "total": page.total}


@app.post("/register-maps", status_code=status.HTTP_201_CREATED)
def create_map(
    body: MapCreate,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        return store.create_map(body.model_dump(), user.id)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)


@app.get("/register-maps/{map_id}")
def get_map(
    map_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        found = store.get_map(str(map_id))
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if found is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return found


@app.patch("/register-maps/{map_id}")
def patch_map(
    map_id: UUID,
    body: MapPatch,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    payload = body.model_dump(exclude_unset=True)
    expected = payload.pop("expected_updated_at", None)
    if not payload:
        error(status.HTTP_422_UNPROCESSABLE_CONTENT, "validation_error")
    try:
        updated = store.patch_map(str(map_id), payload, expected)
    except ConflictError:
        error(status.HTTP_409_CONFLICT, "version_conflict")
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if updated is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return updated


@app.delete("/register-maps/{map_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_map(
    map_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> Response:
    try:
        outcome = store.delete_map(str(map_id))
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if outcome.status == "not_found":
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    if outcome.status == "has_published":
        error(status.HTTP_409_CONFLICT, "map_has_published_version")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/register-maps/{map_id}/versions", status_code=status.HTTP_201_CREATED)
def create_version(
    map_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        created = store.create_version(str(map_id))
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if created is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return {
        "version": created.get("version"),
        "status": "draft",
        "based_on": created.get("based_on"),
    }


@app.get("/register-maps/{map_id}/versions/{version}")
def get_version(
    map_id: UUID,
    version: int,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        found = store.get_version(str(map_id), version)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if found is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return found


def validate_registers(items: list[RegisterIn]) -> list[dict[str, Any]]:
    """Reject duplicate slots early; bit overlaps are a publish-time check."""
    errors: list[dict[str, Any]] = []
    slots: set[tuple[int, int, int]] = set()
    for index, item in enumerate(items):
        slot = (item.function, item.address, item.bit_offset or 0)
        if slot in slots:
            errors.append(
                {
                    "index": index,
                    "field": "address",
                    "message": "duplicate slot (function, address, bit_offset)",
                }
            )
        slots.add(slot)
    if errors:
        raise InvalidInputError("invalid_map", errors)
    return [item.model_dump() for item in items]


@app.put("/register-maps/{map_id}/versions/{version}/registers")
def put_registers(
    map_id: UUID,
    version: int,
    body: RegistersIn,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        payload = validate_registers(body.registers)
        saved = store.replace_registers(str(map_id), version, payload)
    except InvalidInputError as exc:
        error(status.HTTP_422_UNPROCESSABLE_CONTENT, exc.code, details=exc.details)
    except ConflictError:
        error(status.HTTP_409_CONFLICT, "version_immutable")
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if saved is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return saved


@app.post("/register-maps/{map_id}/versions/{version}/publish")
def publish_version(
    map_id: UUID,
    version: int,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> dict[str, Any]:
    try:
        outcome = store.publish(str(map_id), version)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)

    if outcome.status == "published":
        return {
            "status": "published",
            "version": outcome.version,
            "superseded_version": outcome.superseded_version,
        }
    if outcome.status == "not_found":
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    if outcome.status == "already_published":
        error(status.HTTP_409_CONFLICT, "already_published")
    if outcome.status == "empty_map":
        error(status.HTTP_409_CONFLICT, "empty_map")
    if outcome.status == "overlap":
        error(status.HTTP_409_CONFLICT, "overlap", conflicts=outcome.conflicts or [])
    if outcome.status == "out_of_range":
        error(status.HTTP_422_UNPROCESSABLE_CONTENT, "address_out_of_range", address=outcome.address)
    unauthorized()


def _macro(name: str) -> str:
    macro = re.sub(r"[^A-Za-z0-9]+", "_", name).strip("_").upper()
    return macro or "REG"


def build_header(map_row: dict[str, Any], version: dict[str, Any]) -> str:
    device = map_row.get("device", "device")
    number = version.get("version", 0)
    lines = [
        "/* Generated by PROBE. Do not edit by hand. */",
        f"/* Map: {device}, version {number}. */",
        f"#ifndef PROBE_{_macro(device)}_V{number}_H",
        f"#define PROBE_{_macro(device)}_V{number}_H",
        "",
    ]
    used: set[str] = set()
    for item in version.get("registers", []):
        base = _macro(str(item.get("name", "REG")))
        name = base
        suffix = 2
        while name in used:
            name = f"{base}_{suffix}"
            suffix += 1
        used.add(name)
        address = int(item.get("address", 0)) & 0xFFFF
        c_type = {
            "u16": "uint16_t",
            "s16": "int16_t",
            "u32": "uint32_t",
            "s32": "int32_t",
            "f32": "float",
            "bit": "uint16_t",
            "string": "char",
        }.get(item.get("data_type"), "uint16_t")
        lines.append(f"#define REG_{name}_ADDR 0x{address:04X}u")
        lines.append(f"#define REG_{name}_TYPE {c_type}")
        lines.append(f"#define REG_{name}_SCALE {float(item.get('scale', 1)):g}f")
        if item.get("unit"):
            lines.append(f'#define REG_{name}_UNIT "{item["unit"]}"')
    lines.extend(["", f"#endif /* PROBE_{_macro(device)}_V{number}_H */", ""])
    return "\n".join(lines)


@app.get("/register-maps/{map_id}/versions/{version}/export/c-header")
def export_header(
    map_id: UUID,
    version: int,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[RegisterStore, Depends(get_registers)],
) -> PlainTextResponse:
    try:
        map_row = store.get_map(str(map_id))
        version_row = store.get_version(str(map_id), version)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if map_row is None or version_row is None:
        error(status.HTTP_404_NOT_FOUND, "map_not_found")
    return PlainTextResponse(
        build_header(map_row, version_row),
        media_type="text/x-c",
        headers={"Content-Disposition": f'attachment; filename="registers_v{version}.h"'},
    )


# ---------------------------------------------------------------------------
# Catalog
# ---------------------------------------------------------------------------


@app.get("/catalog")
def list_catalog(
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[CatalogStore, Depends(get_catalog)],
    kind: Annotated[CatalogKind | None, Query()] = None,
    query: Annotated[str | None, Query(max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict[str, Any]:
    try:
        page = store.list_items({"kind": kind, "query": query}, limit, offset)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    return {"items": page.items, "total": page.total}


@app.get("/catalog/{item_id}")
def get_catalog_item(
    item_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[CatalogStore, Depends(get_catalog)],
) -> dict[str, Any]:
    try:
        found = store.get_item(str(item_id))
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if found is None:
        error(status.HTTP_404_NOT_FOUND, "catalog_item_not_found")
    return found


@app.post("/catalog", status_code=status.HTTP_201_CREATED)
def create_catalog_item(
    body: CatalogItemIn,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[CatalogStore, Depends(get_catalog)],
) -> dict[str, Any]:
    try:
        return store.create_item(body.model_dump())
    except ConflictError:
        error(status.HTTP_409_CONFLICT, "catalog_item_exists")
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)


@app.patch("/catalog/{item_id}")
def patch_catalog_item(
    item_id: UUID,
    body: CatalogItemPatch,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[CatalogStore, Depends(get_catalog)],
) -> dict[str, Any]:
    payload = body.model_dump(exclude_unset=True)
    if not payload:
        error(status.HTTP_422_UNPROCESSABLE_CONTENT, "validation_error")
    try:
        updated = store.patch_item(str(item_id), payload)
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if updated is None:
        error(status.HTTP_404_NOT_FOUND, "catalog_item_not_found")
    return updated


@app.delete("/catalog/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_catalog_item(
    item_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[CatalogStore, Depends(get_catalog)],
) -> Response:
    try:
        outcome = store.delete_item(str(item_id))
    except NotFoundError:
        error(status.HTTP_404_NOT_FOUND, "catalog_item_not_found")
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if outcome.status == "not_found":
        error(status.HTTP_404_NOT_FOUND, "catalog_item_not_found")
    if outcome.status == "forbidden":
        error(status.HTTP_403_FORBIDDEN, "forbidden")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Documentation sources
# ---------------------------------------------------------------------------


@app.get("/doc-sources")
def list_sources(
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[DocStore, Depends(get_docs)],
) -> dict[str, Any]:
    try:
        items = store.list_sources()
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    return {"items": items}


@app.get("/doc-sources/{source_id}")
def get_source(
    source_id: UUID,
    _: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[DocStore, Depends(get_docs)],
) -> dict[str, Any]:
    try:
        found = store.get_source(str(source_id))
    except Exception as exc:  # noqa: BLE001
        map_store_errors(exc)
    if found is None:
        error(status.HTTP_404_NOT_FOUND, "source_not_found")
    return found
