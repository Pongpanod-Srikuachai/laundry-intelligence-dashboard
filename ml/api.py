"""HTTP API for the dashboard.

    uvicorn ml.api:app --port 8000 --reload
"""
from __future__ import annotations

import json
import time
from contextlib import asynccontextmanager
from collections import defaultdict, deque
from pathlib import Path
from typing import Literal

import joblib
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field

from ml import auth
from ml.train import kg_bucket, prepare

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"
LISTINGS = Path(__file__).resolve().parents[1] / "data" / "clean" / "listings.csv"

@asynccontextmanager
async def lifespan(_app: FastAPI):
    generated = auth.ensure_admin()
    if generated:
        line = "=" * 60
        print("\n".join([
            "", line,
            f"  สร้างบัญชีแรกแล้ว  ชื่อผู้ใช้: admin   รหัสผ่าน: {generated}",
            "  (ตั้งรหัสเองได้ด้วย ADMIN_PASSWORD ใน .env ก่อนรันครั้งแรก)",
            line, "",
        ]), flush=True)
    yield


app = FastAPI(title="Laundry price API", lifespan=lifespan)


# ---------- auth ----------
_failures: dict[str, deque] = defaultdict(deque)
MAX_FAILURES, WINDOW = 5, 300  # 5 wrong passwords per 5 minutes per IP


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)


def current_user(authorization: str | None = Header(default=None)) -> dict:
    token = (authorization or "").removeprefix("Bearer ").strip()
    username = auth.read_token(token) if token else None
    if not username:
        raise HTTPException(401, "กรุณาเข้าสู่ระบบ", headers={"WWW-Authenticate": "Bearer"})
    info = auth.load_users()[username]
    return {"username": username, "name": info.get("name", username), "role": info.get("role", "viewer")}


@app.post("/api/login")
def login(body: LoginIn, request: Request):
    ip = request.client.host if request.client else "?"
    recent = _failures[ip]
    while recent and recent[0] < time.time() - WINDOW:
        recent.popleft()
    if len(recent) >= MAX_FAILURES:
        raise HTTPException(429, "ใส่รหัสผิดหลายครั้งเกินไป กรุณารอ 5 นาทีแล้วลองใหม่")
    user = auth.authenticate(body.username.strip(), body.password)
    if not user:
        recent.append(time.time())
        raise HTTPException(401, "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")
    recent.clear()
    return {"token": auth.make_token(body.username.strip()),
            "user": {"username": body.username.strip(), "name": user.get("name"), "role": user.get("role")}}


@app.get("/api/me")
def me(user: dict = Depends(current_user)):
    return user


# Everything below requires a valid login.
api = APIRouter(dependencies=[Depends(current_user)])


def load_json(name: str) -> dict:
    path = ARTIFACTS / name
    if not path.exists():
        raise HTTPException(503, f"{name} not found — run: python -m ml.clean && python -m ml.train")
    return json.loads(path.read_text(encoding="utf-8"))


class PredictIn(BaseModel):
    brand: str
    kind: Literal["washer", "dryer"] = "washer"
    capacity_kg: float = Field(gt=0, le=60)
    age_years: float | None = Field(default=None, ge=0, le=30)
    condition: Literal["good", "fair", "repair", "unknown"] = "unknown"
    coin_op: bool = True


@api.get("/api/quality")
def quality():
    return load_json("quality.json")


@api.get("/api/metrics")
def metrics():
    return load_json("metrics.json")


@api.get("/api/market")
def market():
    return load_json("market.json")


@api.get("/api/listings")
def listings():
    path = ARTIFACTS / "listings.json"
    if not path.exists():
        raise HTTPException(503, "listings.json not found — run: python -m ml.train")
    return json.loads(path.read_text(encoding="utf-8"))


@api.post("/api/predict")
def predict(body: PredictIn):
    if not (ARTIFACTS / "model.joblib").exists():
        raise HTTPException(503, "model not trained — run: python -m ml.train")
    bundle = joblib.load(ARTIFACTS / "model.joblib")
    row = pd.DataFrame([{**body.model_dump(),
                         "condition": None if body.condition == "unknown" else body.condition}])
    if bundle["use_model"]:
        estimate = float(np.exp(bundle["model"].predict(prepare(row, bundle["age_fill"]))[0]))
    else:
        estimate = float(bundle["baseline"].predict(row)[0])
    band = bundle["band"]

    # Comparable real listings: same kind + capacity bucket, closest in age.
    df = pd.read_csv(LISTINGS, encoding="utf-8-sig")
    same = df[(df["kind"] == body.kind) & (kg_bucket(df["capacity_kg"]) == kg_bucket(row["capacity_kg"])[0])]
    if body.brand in set(same["brand"]):
        same = same[same["brand"] == body.brand]
    age = body.age_years if body.age_years is not None else bundle["age_fill"]
    # Same condition first, then closest age.
    cond = None if body.condition == "unknown" else body.condition
    comps = (same.assign(c=(same["condition"] != cond).astype(int) if cond else 0,
                         d=(same["age_years"].fillna(99) - age).abs())
             .sort_values(["c", "d"]).head(5))

    return {
        "estimate": round(estimate, -2),
        "low": round(estimate * (1 - band), -2),
        "high": round(estimate * (1 + band), -2),
        "band_pct": round(band, 3),
        "method": "model" if bundle["use_model"] else "baseline",
        "comparables": [{"text": r.text, "price": int(r.price), "date": r.post_date,
                         "sold": bool(r.sold)} for r in comps.itertuples()],
    }


app.include_router(api)
