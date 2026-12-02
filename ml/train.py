"""Train + evaluate the used-machine price model against a simple baseline.

    python -m ml.train

How we know the model works:
  1. Time split — train on the oldest 80% of posts, test on the newest 20%
     (that is how it will be used: price posts that appear in the future).
  2. Baseline — median price of the same kind + capacity in the training set.
  3. The model is served ONLY if it beats the baseline on MAE. Otherwise the
     API falls back to the baseline and metrics.json says so.

Output: artifacts/model.joblib, artifacts/metrics.json, artifacts/market.json
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

ROOT = Path(__file__).resolve().parents[1]
LISTINGS = ROOT / "data" / "clean" / "listings.csv"
ARTIFACTS = ROOT / "artifacts"

CATEGORICAL = ["brand", "kind", "condition"]
NUMERIC = ["capacity_kg", "age_years", "age_missing", "coin_op"]
KG_BINS = [0, 9, 12, 16, 100]
KG_LABELS = ["≤9 kg", "10–12 kg", "13–16 kg", "17+ kg"]


def prepare(df: pd.DataFrame, age_fill: float) -> pd.DataFrame:
    X = pd.DataFrame({
        "brand": df["brand"].fillna("ไม่ระบุ"),
        "kind": df["kind"].fillna("washer"),
        "condition": df["condition"].fillna("unknown"),
        "capacity_kg": df["capacity_kg"].astype(float),
        "age_years": df["age_years"].astype(float).fillna(age_fill),
        "age_missing": df["age_years"].isna().astype(int),
        "coin_op": df["coin_op"].astype(str).str.lower().isin(["true", "1"]).astype(int),
    })
    return X


def kg_bucket(kg: pd.Series) -> pd.Series:
    return pd.cut(kg.astype(float), KG_BINS, labels=KG_LABELS).astype(str)


class MedianBaseline:
    """Median price of the same kind + capacity bucket; falls back to kind, then overall."""

    def fit(self, df: pd.DataFrame):
        key = df["kind"] + "|" + kg_bucket(df["capacity_kg"])
        self.by_key = df.groupby(key)["price"].median().to_dict()
        self.by_kind = df.groupby("kind")["price"].median().to_dict()
        self.overall = float(df["price"].median())
        return self

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        keys = df["kind"] + "|" + kg_bucket(df["capacity_kg"])
        return np.array([self.by_key.get(k, self.by_kind.get(kind, self.overall))
                         for k, kind in zip(keys, df["kind"])])


def build_model() -> Pipeline:
    pre = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
        ("num", "passthrough", NUMERIC),
    ])
    return Pipeline([("pre", pre), ("rf", RandomForestRegressor(
        n_estimators=300, min_samples_leaf=3, random_state=0))])


def score(y: np.ndarray, pred: np.ndarray) -> dict:
    pct = np.abs(pred - y) / y
    return {"mae": round(float(np.mean(np.abs(pred - y)))),
            "mape": round(float(np.mean(pct)), 3),
            "within_15": round(float(np.mean(pct <= 0.15)), 3),
            "within_30": round(float(np.mean(pct <= 0.30)), 3)}


def run() -> dict:
    df = pd.read_csv(LISTINGS, encoding="utf-8-sig", parse_dates=["post_date"]).sort_values("post_date")
    cut = int(len(df) * 0.8)
    train, test = df.iloc[:cut], df.iloc[cut:]
    age_fill = float(train["age_years"].median())

    baseline = MedianBaseline().fit(train)
    model = build_model().fit(prepare(train, age_fill), np.log(train["price"]))

    y = test["price"].to_numpy()
    pred_base = baseline.predict(test)
    pred_model = np.exp(model.predict(prepare(test, age_fill)))
    m_base, m_model = score(y, pred_base), score(y, pred_model)
    use_model = m_model["mae"] < m_base["mae"]
    pred_served = pred_model if use_model else pred_base

    # Prediction range = 80th percentile of % error on the test set (honest, data-driven).
    band = float(np.quantile(np.abs(pred_served - y) / y, 0.8))

    errors = test.assign(predicted=pred_served.round(-2), error_pct=(pred_served - y) / y)
    worst = errors.reindex(errors["error_pct"].abs().sort_values(ascending=False).index).head(8)

    by_condition = (errors.groupby(errors["condition"].fillna("unknown"))
                    .apply(lambda g: score(g["price"].to_numpy(), g["predicted"].to_numpy())["mape"],
                           include_groups=False).round(3).to_dict())

    # Final served model: refit on ALL data (test metrics above stay the reported ones).
    age_fill_all = float(df["age_years"].median())
    final = {"use_model": use_model, "age_fill": age_fill_all, "band": band,
             "model": build_model().fit(prepare(df, age_fill_all), np.log(df["price"])),
             "baseline": MedianBaseline().fit(df)}
    ARTIFACTS.mkdir(exist_ok=True)
    joblib.dump(final, ARTIFACTS / "model.joblib")

    # Feature importance aggregated back to original columns.
    rf, names = final["model"]["rf"], final["model"]["pre"].get_feature_names_out()
    imp: dict[str, float] = {}
    for n, v in zip(names, rf.feature_importances_):
        col = n.split("__", 1)[1]
        col = next((c for c in CATEGORICAL if col.startswith(c + "_")), col)
        col = "age_years" if col == "age_missing" else col
        imp[col] = imp.get(col, 0) + float(v)

    metrics = {
        "train_rows": int(len(train)), "test_rows": int(len(test)),
        "train_period": [train["post_date"].min().date().isoformat(), train["post_date"].max().date().isoformat()],
        "test_period": [test["post_date"].min().date().isoformat(), test["post_date"].max().date().isoformat()],
        "baseline": m_base, "model": m_model,
        "served": "model" if use_model else "baseline",
        "band_pct": round(band, 3),
        "mape_by_condition": by_condition,
        "feature_importance": dict(sorted(((k, round(v, 3)) for k, v in imp.items()),
                                          key=lambda kv: -kv[1])),
        "scatter": [{"actual": int(a), "predicted": int(p)} for a, p in zip(y, pred_served)],
        "worst": [{"text": r.text, "actual": int(r.price), "predicted": int(r.predicted),
                   "error_pct": round(float(r.error_pct), 3)} for r in worst.itertuples()],
    }
    (ARTIFACTS / "metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")
    write_market(df, final)
    print(f"baseline MAE {m_base['mae']:,}  model MAE {m_model['mae']:,}  -> serving {metrics['served']}")
    return metrics


def write_market(df: pd.DataFrame, final: dict) -> None:
    df = df.assign(kg_bucket=kg_bucket(df["capacity_kg"]),
                   condition=df["condition"].fillna("unknown"),
                   brand=df["brand"].fillna("ไม่ระบุ"))
    # "Fair price" for each listing = out-of-fold model estimate (never predicts a row it trained on).
    X = prepare(df, final["age_fill"])
    est = np.exp(cross_val_predict(build_model(), X, np.log(df["price"]),
                                   cv=KFold(5, shuffle=True, random_state=0)))
    ratio = df["price"] / est
    df["price_vs_median"] = pd.cut(ratio, [0, 0.9, 1.1, 99],
                                   labels=["ถูกกว่าราคาประเมิน >10%", "ใกล้ราคาประเมิน ±10%", "แพงกว่าราคาประเมิน >10%"])

    def table(col):
        g = df.groupby(col, observed=True).agg(n=("price", "size"), median=("price", "median"),
                                               sold_rate=("sold", "mean")).reset_index()
        return [{"key": str(r[col]), "n": int(r["n"]), "median": int(r["median"]),
                 "sold_rate": round(float(r["sold_rate"]), 3)} for _, r in g.iterrows()]

    market = {
        "listings": int(len(df)),
        "sold_rate": round(float(df["sold"].mean()), 3),
        "median_price": int(df["price"].median()),
        "by_brand": sorted(table("brand"), key=lambda r: -r["median"]),
        "by_kg": sorted(table("kg_bucket"), key=lambda r: KG_LABELS.index(r["key"])),
        "by_condition": table("condition"),
        "by_price_position": table("price_vs_median"),
        # Price per kg by age (per kg so big and small machines are comparable).
        "depreciation": [{"age": int(a), "per_kg": int(g["ppk"].median()), "n": int(len(g))} for a, g in
                         df.dropna(subset=["age_years"]).assign(
                             age=lambda x: x["age_years"].round().clip(upper=8),
                             ppk=lambda x: x["price"] / x["capacity_kg"]).groupby("age")],
        # Quarterly trend in price per kg (comparable across machine sizes).
        "by_quarter": [{"period": str(q), "per_kg": int(g["ppk"].median()), "n": int(len(g)),
                        "sold_rate": round(float(g["sold"].mean()), 3)}
                       for q, g in df.assign(ppk=df["price"] / df["capacity_kg"])
                       .groupby(df["post_date"].dt.to_period("Q"))],
        "by_province": sorted(table("province"), key=lambda r: -r["n"]),
        "options": {"brands": sorted(df["brand"].unique().tolist()),
                    "kinds": ["washer", "dryer"], "conditions": ["good", "fair", "repair", "unknown"]},
    }
    listings = df.assign(estimate=est.round(-2), vs_estimate=(ratio - 1).round(3)).sort_values(
        "post_date", ascending=False)
    rows = [{"id": r.post_id, "date": r.post_date.date().isoformat(), "province": r.province,
             "brand": r.brand, "kind": r.kind, "capacity_kg": float(r.capacity_kg),
             "age_years": None if pd.isna(r.age_years) else float(r.age_years),
             "condition": r.condition, "price": int(r.price), "estimate": int(r.estimate),
             "vs_estimate": float(r.vs_estimate), "sold": bool(r.sold), "text": r.text}
            for r in listings.itertuples()]
    (ARTIFACTS / "listings.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    (ARTIFACTS / "market.json").write_text(json.dumps(market, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    # Import via the package so pickled classes resolve as ml.train.* (not __main__.*).
    from ml.train import run as _run
    _run()
