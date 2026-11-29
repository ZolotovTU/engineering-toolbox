from __future__ import annotations


def test_health_has_no_auth(api):
    response = api.client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_me_requires_token(api):
    response = api.client.get("/me")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "unauthorized"


def test_me_rejects_unknown_token(api):
    response = api.client.get("/me", headers={"Authorization": "Bearer nope"})
    assert response.status_code == 401


def test_me_returns_profile(api, user_headers):
    response = api.client.get("/me", headers=user_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == api.anna_id
    assert body["email"] == "anna@example.test"
    assert body["role"] == "editor"
    assert body["display_name"] == "anna"


def test_malformed_authorization_header(api):
    response = api.client.get("/me", headers={"Authorization": "Token abc"})
    assert response.status_code == 401
