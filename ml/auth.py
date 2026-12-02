"""Minimal, dependency-free authentication.

- Passwords: PBKDF2-SHA256 with a per-user salt (stdlib hashlib), compared in constant time.
- Sessions: a signed token  base64(payload).base64(HMAC-SHA256(payload))  with an expiry.
- Users live in data/users.json (git-ignored). Manage them with:

    python -m ml.auth add <username> --name "ชื่อที่แสดง"     # asks for the password
    python -m ml.auth list
    python -m ml.auth remove <username>

On first start, if there are no users, an `admin` account is created with
ADMIN_PASSWORD from .env (or a random password printed to the terminal once).
"""
from __future__ import annotations

import argparse
import base64
import getpass
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
USERS_FILE = Path(os.environ.get("USERS_FILE", ROOT / "data" / "users.json"))
SECRET_FILE = Path(os.environ.get("AUTH_SECRET_FILE", ROOT / "data" / ".auth_secret"))
TOKEN_TTL = 7 * 24 * 3600
ITERATIONS = 200_000


def _env_file() -> dict[str, str]:
    """Read KEY=VALUE pairs from .env without extra dependencies."""
    path = ROOT / ".env"
    out: dict[str, str] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def _setting(key: str) -> str | None:
    return os.environ.get(key) or _env_file().get(key) or None


def _secret() -> bytes:
    if value := _setting("AUTH_SECRET"):
        return value.encode()
    if not SECRET_FILE.exists():
        SECRET_FILE.parent.mkdir(parents=True, exist_ok=True)
        SECRET_FILE.write_text(secrets.token_hex(32), encoding="utf-8")
    return SECRET_FILE.read_text(encoding="utf-8").strip().encode()


# ---------- passwords ----------
def hash_password(password: str, salt: bytes | None = None) -> dict:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return {"salt": salt.hex(), "hash": digest.hex(), "iterations": ITERATIONS}


def verify_password(password: str, record: dict) -> bool:
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(record["salt"]),
                                 int(record.get("iterations", ITERATIONS)))
    return hmac.compare_digest(digest.hex(), record["hash"])


# ---------- users ----------
def load_users() -> dict:
    if not USERS_FILE.exists():
        return {}
    return json.loads(USERS_FILE.read_text(encoding="utf-8"))


def save_users(users: dict) -> None:
    USERS_FILE.parent.mkdir(parents=True, exist_ok=True)
    USERS_FILE.write_text(json.dumps(users, ensure_ascii=False, indent=2), encoding="utf-8")


def add_user(username: str, password: str, name: str | None = None, role: str = "viewer") -> None:
    if len(password) < 8:
        raise ValueError("password must be at least 8 characters")
    users = load_users()
    users[username] = {"name": name or username, "role": role, **hash_password(password)}
    save_users(users)


def authenticate(username: str, password: str) -> dict | None:
    user = load_users().get(username)
    if not user:
        verify_password(password, hash_password("x"))  # same work either way: no user-enumeration timing
        return None
    return user if verify_password(password, user) else None


def ensure_admin() -> str | None:
    """Create the first admin if no users exist. Returns a generated password, if one was made."""
    if load_users():
        return None
    password = _setting("ADMIN_PASSWORD")
    generated = None
    if not password:
        password = generated = secrets.token_urlsafe(9)
    add_user("admin", password, name="ผู้ดูแลระบบ", role="admin")
    return generated


# ---------- tokens ----------
def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def make_token(username: str, ttl: int = TOKEN_TTL, now: float | None = None) -> str:
    payload = _b64(json.dumps({"u": username, "exp": int((now or time.time()) + ttl)}).encode())
    sig = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{sig}"


def read_token(token: str, now: float | None = None) -> str | None:
    """Return the username if the token is genuine, unexpired and the user still exists."""
    try:
        payload, sig = token.split(".", 1)
        expected = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(_unb64(payload))
    except (ValueError, json.JSONDecodeError):
        return None
    if data.get("exp", 0) < (now or time.time()):
        return None
    return data["u"] if data.get("u") in load_users() else None


# ---------- CLI ----------
def main() -> None:
    ap = argparse.ArgumentParser(prog="python -m ml.auth")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add", help="add or reset a user")
    a.add_argument("username")
    a.add_argument("--name")
    a.add_argument("--admin", action="store_true")
    sub.add_parser("list")
    r = sub.add_parser("remove")
    r.add_argument("username")
    args = ap.parse_args()

    if args.cmd == "add":
        pw = getpass.getpass("รหัสผ่าน (อย่างน้อย 8 ตัว): ")
        if pw != getpass.getpass("ยืนยันรหัสผ่าน: "):
            raise SystemExit("รหัสผ่านไม่ตรงกัน")
        add_user(args.username, pw, args.name, "admin" if args.admin else "viewer")
        print(f"บันทึกผู้ใช้ {args.username} แล้ว")
    elif args.cmd == "list":
        for u, info in load_users().items():
            print(f"{u}\t{info.get('role')}\t{info.get('name')}")
    elif args.cmd == "remove":
        users = load_users()
        users.pop(args.username, None)
        save_users(users)
        print(f"ลบ {args.username} แล้ว")


if __name__ == "__main__":
    main()
