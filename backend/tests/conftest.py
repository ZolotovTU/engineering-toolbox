from __future__ import annotations

from types import SimpleNamespace

import main as app_module  # noqa: E402
import pytest
from fastapi.testclient import TestClient

from tests.fakes import (  # noqa: E402
    ANNA_ID,
    FakeAuthClient,
    FakeCatalogStore,
    FakeDocStore,
    FakeLlm,
    FakeProfileStore,
    FakeRagStore,
    FakeRegisterStore,
    FakeSchematicStore,
)


@pytest.fixture
def api() -> SimpleNamespace:
    auth = FakeAuthClient()
    store = FakeRegisterStore()
    catalog = FakeCatalogStore(editor=False)
    docs = FakeDocStore()
    profiles = FakeProfileStore()
    rag = FakeRagStore()
    schematic = FakeSchematicStore()
    llm = FakeLlm()

    app_module.app.dependency_overrides[app_module.get_auth_client] = lambda: auth
    app_module.app.dependency_overrides[app_module.get_registers] = lambda: store
    app_module.app.dependency_overrides[app_module.get_catalog] = lambda: catalog
    app_module.app.dependency_overrides[app_module.get_docs] = lambda: docs
    app_module.app.dependency_overrides[app_module.get_profiles] = lambda: profiles
    app_module.app.dependency_overrides[app_module.get_rag] = lambda: rag
    app_module.app.dependency_overrides[app_module.get_schematic_store] = lambda: schematic
    app_module.app.dependency_overrides[app_module.get_llm] = lambda: llm

    client = TestClient(app_module.app)
    yield SimpleNamespace(
        client=client,
        auth=auth,
        store=store,
        catalog=catalog,
        docs=docs,
        profiles=profiles,
        rag=rag,
        schematic=schematic,
        llm=llm,
        anna_id=ANNA_ID,
        client_app=app_module,
    )
    app_module.app.dependency_overrides.clear()


@pytest.fixture
def user_headers() -> dict[str, str]:
    return {"Authorization": "Bearer anna-token"}


@pytest.fixture
def other_headers() -> dict[str, str]:
    return {"Authorization": "Bearer boris-token"}
