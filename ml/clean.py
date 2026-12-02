"""Raw posts -> clean listings + rejected posts (with a reason) + quality report.

    python -m ml.clean

Input : data/raw/posts.csv   (post_id, post_date, province, text, marked_sold)
Output: data/clean/listings.csv, data/clean/rejected.csv, artifacts/quality.json
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from ml import parse

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "posts.csv"
CLEAN_DIR = ROOT / "data" / "clean"
ARTIFACTS = ROOT / "artifacts"

REQUIRED_COLUMNS = ["post_id", "post_date", "province", "text", "marked_sold"]
PRICE_MIN, PRICE_MAX = 1_000, 300_000

# Order matters: a post is rejected for the FIRST rule it fails.
REASONS = {
    "question": "โพสต์ถาม/พูดคุย ไม่ใช่ประกาศขาย",
    "service_ad": "โฆษณาบริการซ่อม/ล้าง",
    "parts": "ขายอะไหล่ ไม่ใช่ตัวเครื่อง",
    "shop_takeover": "เซ้งร้าน (อยู่นอกขอบเขตโมเดลนี้)",
    "no_price": "ไม่ระบุราคา (ทักแชท/สอบถาม)",
    "no_capacity": "ไม่ระบุขนาด kg",
    "price_out_of_range": "ราคาผิดปกติ (นอกช่วงที่เป็นไปได้)",
    "duplicate": "โพสต์ซ้ำ (เก็บไว้เฉพาะโพสต์ล่าสุด)",
}


def validate_schema(df: pd.DataFrame) -> None:
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise SystemExit(f"posts.csv is missing columns: {missing}")
    bad_dates = pd.to_datetime(df["post_date"], errors="coerce").isna()
    if bad_dates.any():
        raise SystemExit(f"bad post_date in rows: {df.loc[bad_dates, 'post_id'].tolist()[:10]}")
    if df["post_id"].duplicated().any():
        raise SystemExit("post_id must be unique")


def extract(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["post_date"] = pd.to_datetime(out["post_date"])
    year = out["post_date"].dt.year
    text = out["text"].fillna("")
    out["post_type"] = text.map(parse.parse_post_type)
    out["brand"] = text.map(parse.parse_brand)
    out["kind"] = text.map(parse.parse_kind)
    out["capacity_kg"] = text.map(parse.parse_capacity_kg)
    out["age_years"] = [parse.parse_age_years(t, y) for t, y in zip(text, year)]
    out["condition"] = text.map(parse.parse_condition)
    out["coin_op"] = text.map(parse.parse_coin_op)
    out["price"] = text.map(parse.parse_price)
    out["sold"] = out["marked_sold"].fillna("").astype(str).str.upper().eq("Y")
    out["_norm"] = text.map(parse.normalize)
    return out


def reject_reason(row) -> str | None:
    if row.post_type != "machine":
        return row.post_type
    if pd.isna(row.price):
        return "no_price"
    if pd.isna(row.capacity_kg):
        return "no_capacity"
    if not PRICE_MIN <= row.price <= PRICE_MAX:
        return "price_out_of_range"
    return None


def run() -> dict:
    raw = pd.read_csv(RAW, dtype=str, encoding="utf-8-sig")
    validate_schema(raw)
    df = extract(raw)
    df["reject_reason"] = df.apply(reject_reason, axis=1)

    # Duplicates: identical text among otherwise-usable posts; keep the most recent.
    usable = df["reject_reason"].isna()
    dup = df[usable].sort_values("post_date").duplicated("_norm", keep="last")
    df.loc[dup[dup].index, "reject_reason"] = "duplicate"

    fields = ["brand", "capacity_kg", "age_years", "condition", "price"]
    machines = df[df["post_type"] == "machine"]
    clean = df[df["reject_reason"].isna()].drop(columns=["_norm", "reject_reason", "marked_sold"])
    rejected = df[df["reject_reason"].notna()][["post_id", "post_date", "text", "reject_reason"]]

    CLEAN_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    clean.to_csv(CLEAN_DIR / "listings.csv", index=False, encoding="utf-8-sig")
    rejected.assign(reason_th=rejected["reject_reason"].map(REASONS)).to_csv(
        CLEAN_DIR / "rejected.csv", index=False, encoding="utf-8-sig")

    monthly = (df.assign(month=df["post_date"].dt.to_period("Q").astype(str),
                         ok=df["reject_reason"].isna())
               .groupby("month").agg(total=("post_id", "size"), usable=("ok", "sum")).reset_index())
    report = {
        # Synthetic posts from ml.generate_sample have ids "SYN-xxxx"; the UI shows a banner.
        "is_sample": bool(raw["post_id"].str.startswith("SYN-").any()),
        "total_posts": int(len(df)),
        "usable_posts": int(len(clean)),
        "usable_rate": round(len(clean) / len(df), 3),
        "date_from": df["post_date"].min().date().isoformat(),
        "date_to": df["post_date"].max().date().isoformat(),
        "rejected": [{"reason": k, "label": v, "count": int((df["reject_reason"] == k).sum())}
                     for k, v in REASONS.items()],
        # Missing rate among sale posts (machine) — tells you what to ask collectors to look for.
        "missing_rate": {f: round(float(machines[f].isna().mean()), 3) for f in fields},
        "by_quarter": [{"period": r.month, "total": int(r.total), "usable": int(r.usable)}
                       for r in monthly.itertuples()],
        "examples_rejected": rejected.groupby("reject_reason").head(1)
            .assign(label=lambda x: x["reject_reason"].map(REASONS))[["text", "label"]]
            .to_dict("records"),
    }
    (ARTIFACTS / "quality.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{report['usable_posts']}/{report['total_posts']} usable ({report['usable_rate']:.0%})")
    return report


if __name__ == "__main__":
    run()
