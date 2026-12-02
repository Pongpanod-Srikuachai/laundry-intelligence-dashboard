import importlib

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def env(tmp_path, monkeypatch):
    """Isolated users file + secret so tests never touch real accounts."""
    monkeypatch.setenv("USERS_FILE", str(tmp_path / "users.json"))
    monkeypatch.setenv("AUTH_SECRET", "test-secret")
    monkeypatch.setenv("ADMIN_PASSWORD", "admin-pass-123")
    import ml.auth as auth
    importlib.reload(auth)
    import ml.api as api
    importlib.reload(api)
    return auth, api


def test_password_hash_roundtrip(env):
    auth, _ = env
    rec = auth.hash_password("correct horse")
    assert auth.verify_password("correct horse", rec)
    assert not auth.verify_password("wrong horse", rec)
    assert "correct horse" not in str(rec)


def test_short_password_rejected(env):
    auth, _ = env
    with pytest.raises(ValueError):
        auth.add_user("bob", "short")


def test_token_tamper_and_expiry(env):
    auth, _ = env
    auth.add_user("bob", "password123")
    token = auth.make_token("bob")
    assert auth.read_token(token) == "bob"
    payload, sig = token.split(".")
    assert auth.read_token(payload + "." + sig[:-2] + "xx") is None          # bad signature
    assert auth.read_token(auth.make_token("bob", ttl=-1)) is None              # expired
    auth.save_users({})
    assert auth.read_token(token) is None                                       # user removed


def test_api_requires_login(env):
    _, api = env
    with TestClient(api.app) as client:                    # startup creates admin from ADMIN_PASSWORD
        assert client.get("/api/market").status_code == 401
        assert client.post("/api/login", json={"username": "admin", "password": "nope"}).status_code == 401
        r = client.post("/api/login", json={"username": "admin", "password": "admin-pass-123"})
        assert r.status_code == 200
        token = r.json()["token"]
        me = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
        assert me.json()["role"] == "admin"
        assert client.get("/api/quality", headers={"Authorization": f"Bearer {token}"}).status_code in (200, 503)


def test_login_rate_limited(env):
    _, api = env
    with TestClient(api.app) as client:
        codes = [client.post("/api/login", json={"username": "admin", "password": "x"}).status_code for _ in range(6)]
        assert codes[:5] == [401] * 5 and codes[5] == 429
