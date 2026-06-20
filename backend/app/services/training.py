from __future__ import annotations

import pickle
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import ForecastCache, ModelMetric, ModelRegistry, Violation

try:
    import joblib  # type: ignore
except Exception:  # pragma: no cover
    joblib = None

try:
    import hdbscan  # type: ignore
except Exception:  # pragma: no cover
    hdbscan = None

try:
    import xgboost as xgb  # type: ignore
except Exception:  # pragma: no cover
    xgb = None

try:
    from prophet import Prophet  # type: ignore
except Exception:  # pragma: no cover
    Prophet = None

MODEL_ARTIFACT_DIR = Path(__file__).resolve().parents[2] / "artifacts" / "models"
MODEL_ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
MAX_TRAINING_ROWS = 20_000
MAX_CLUSTER_SAMPLE = 6_000


def _safe_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _clamp(value: float, lower: float = 0.0, upper: float = 1.0) -> float:
    return max(lower, min(upper, value))


def _to_iso(value: datetime | None) -> str | None:
    return value.isoformat(timespec="seconds") if value else None


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_") or "model"


def _save_model_artifact(model: Any, model_name: str, model_type: str) -> str:
    artifact_name = f"{model_type}_{_slugify(model_name)}_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
    path = MODEL_ARTIFACT_DIR / f"{artifact_name}.joblib" if joblib is not None else MODEL_ARTIFACT_DIR / f"{artifact_name}.pkl"

    payload = {
        "model_name": model_name,
        "model_type": model_type,
        "saved_at": datetime.now(timezone.utc).isoformat(),
        "model": model,
    }
    if joblib is not None:
        joblib.dump(payload, path)
    else:
        with open(path, "wb") as fh:
            pickle.dump(payload, fh)
    return str(path)


def _build_violation_dataframe(db: Session) -> pd.DataFrame:
    statement = (
        select(
            Violation.id,
            Violation.latitude,
            Violation.longitude,
            Violation.violation_type,
            Violation.police_station,
            Violation.junction_name,
            Violation.validation_status,
            Violation.created_datetime,
            Violation.hour,
            Violation.weekday,
            Violation.month,
        )
        .limit(MAX_TRAINING_ROWS)
    )
    result = db.execute(statement)
    rows = result.fetchall()

    if not rows:
        return pd.DataFrame(columns=[
            "id", "latitude", "longitude", "violation_type", "police_station",
            "junction_name", "validation_status", "created_datetime", "hour", "weekday", "month"
        ])

    df = pd.DataFrame(
        rows,
        columns=[
            "id", "latitude", "longitude", "violation_type", "police_station",
            "junction_name", "validation_status", "created_datetime", "hour", "weekday", "month"
        ],
    )
    df["created_datetime"] = pd.to_datetime(df["created_datetime"], utc=True, errors="coerce")
    df = df.dropna(subset=["created_datetime", "latitude", "longitude"]).copy()
    return df


def _train_hotspot_model(df: pd.DataFrame) -> dict[str, Any]:
    coords = df[["latitude", "longitude"]].dropna().copy()
    coords = coords[(coords["latitude"].between(12, 14)) & (coords["longitude"].between(76, 79))]

    if len(coords) < 3:
        raise ValueError("Not enough valid coordinates to train hotspot model")

    if len(coords) > MAX_CLUSTER_SAMPLE:
        coords = coords.sample(n=MAX_CLUSTER_SAMPLE, random_state=42).reset_index(drop=True)
    sample_note = f"sampled {len(coords)} of {len(df)} rows" if len(coords) != len(df) else "full dataset"

    coord_values = np.radians(coords[["latitude", "longitude"]].values)
    if len(coords) < 6:
        labels = np.zeros(len(coord_values), dtype=int)
        cluster_count = 1
        coverage = min(1.0, len(coords) / 6.0)
        silhouette_norm = _clamp(coverage)
        algorithm = "FallbackHeuristic"
        model = None
    elif hdbscan is not None:
        model = hdbscan.HDBSCAN(
            min_cluster_size=max(3, min(10, len(coord_values) // 8)),
            min_samples=3,
        )
        labels = model.fit_predict(coord_values)
        algorithm = "HDBSCAN"

        valid = labels != -1
        cluster_count = int(len(set(labels[valid]))) if valid.any() else 0
        coverage = float(valid.mean()) if len(labels) else 0.0

        if cluster_count > 1 and coverage > 0.2:
            from sklearn.metrics import silhouette_score

            sample = coord_values[valid]
            try:
                silhouette = silhouette_score(sample, labels[valid])
                silhouette_norm = _clamp((silhouette + 1.0) / 2.0)
            except Exception:
                silhouette_norm = _clamp(coverage)
        else:
            silhouette_norm = _clamp(coverage)
    else:
        model = DBSCAN(
            eps=0.15 / 6371.0,
            min_samples=max(3, min(8, len(coord_values) // 10)),
            metric="haversine",
        )
        labels = model.fit_predict(coord_values)
        algorithm = "DBSCAN"

        valid = labels != -1
        cluster_count = int(len(set(labels[valid]))) if valid.any() else 0
        coverage = float(valid.mean()) if len(labels) else 0.0

        if cluster_count > 1 and coverage > 0.2:
            from sklearn.metrics import silhouette_score

            sample = coord_values[valid]
            try:
                silhouette = silhouette_score(sample, labels[valid])
                silhouette_norm = _clamp((silhouette + 1.0) / 2.0)
            except Exception:
                silhouette_norm = _clamp(coverage)
        else:
            silhouette_norm = _clamp(coverage)

    precision = _clamp(coverage)
    recall = _clamp(min(1.0, cluster_count / max(1, len(coords) // 20)))
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    accuracy = _clamp(0.45 * precision + 0.35 * silhouette_norm + 0.20 * recall)
    map50 = float(coverage)
    map50_95 = float(silhouette_norm)
    hotspot_count = max(0, int(cluster_count))
    noise_count = int((labels == -1).sum()) if hasattr(labels, "sum") else 0

    artifact_path = _save_model_artifact(
        model if model is not None else {"labels": labels, "coords": coords.to_dict("records")},
        f"Hotspot {algorithm}",
        "hotspot",
    )

    return {
        "model_name": f"Hotspot {algorithm}",
        "model_type": "hotspot",
        "algorithm": algorithm,
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "map50": map50,
        "map50_95": map50_95,
        "dataset_size": int(len(df)),
        "cluster_count": hotspot_count,
        "hotspot_count": hotspot_count,
        "noise_count": noise_count,
        "silhouette_score": map50_95,
        "artifact_path": artifact_path,
        "notes": (
            f"{algorithm} identified {cluster_count} hotspot clusters "
            f"with {coverage:.2%} coordinate coverage and {noise_count} noise points. "
            f"{sample_note}."
        ),
    }


def _train_forecast_model(df: pd.DataFrame) -> dict[str, Any]:
    daily = (
        df.groupby(pd.Grouper(key="created_datetime", freq="D"))
        .size()
        .reset_index(name="count")
    )
    daily = daily.sort_values("created_datetime").reset_index(drop=True)

    if len(daily) < 2:
        raise ValueError("Not enough daily history to train forecast model")

    daily["day_index"] = np.arange(len(daily))
    daily["day_of_week"] = daily["created_datetime"].dt.dayofweek
    daily["month"] = daily["created_datetime"].dt.month

    features = ["day_index", "day_of_week", "month"]
    rmse = mae = mape = 0.0
    accuracy = 0.0
    mean_count = float(daily["count"].mean()) if not daily.empty else 0.0

    model = None
    algorithm = "LinearRegression"

    if Prophet is not None and len(daily) >= 7:
        try:
            prophet_df = daily[["created_datetime", "count"]].rename(
                columns={"created_datetime": "ds", "count": "y"}
            )
            model = Prophet()
            model.fit(prophet_df)
            future = model.make_future_dataframe(periods=30, freq="D")
            forecast = model.predict(future)
            model_name = "Forecast Prophet"
            algorithm = "Prophet"
            future_dates = forecast["ds"].tail(30).to_list()
            forecast_values = forecast["yhat"].tail(30).to_numpy()
            tail_count = min(7, len(daily))
            actual_tail = daily["count"].tail(tail_count)
            pred_tail = forecast["yhat"].tail(tail_count)
            rmse = float(np.sqrt(mean_squared_error(actual_tail, pred_tail))) if len(actual_tail) >= 2 else 0.0
            mae = float(mean_absolute_error(actual_tail, pred_tail)) if len(actual_tail) >= 1 else 0.0
            mape = float(np.mean(np.abs((actual_tail - pred_tail) / np.maximum(actual_tail, 1))) * 100) if len(actual_tail) >= 1 else 0.0
            accuracy = _clamp(1.0 / (1.0 + rmse / max(1.0, mean_count)))
        except Exception:
            model = LinearRegression()
            algorithm = "LinearRegression"
            model_name = "Forecast Linear Regression"
            model.fit(daily[features], daily["count"])
            forecast_values = model.predict(daily[features])
            rmse = float(np.sqrt(mean_squared_error(daily["count"], forecast_values)))
            mae = float(mean_absolute_error(daily["count"], forecast_values))
            mape = float(np.mean(np.abs((daily["count"] - forecast_values) / np.maximum(daily["count"], 1))) * 100)
            accuracy = _clamp(1.0 / (1.0 + rmse / max(1.0, mean_count)))
    elif xgb is not None and len(daily) >= 6:
        try:
            model = xgb.XGBRegressor(n_estimators=100, max_depth=4, objective="reg:squarederror")
            model.fit(daily[features], daily["count"])
            algorithm = "XGBoost"
            model_name = "Forecast XGBoost"
            preds = model.predict(daily[features])
            rmse = float(np.sqrt(mean_squared_error(daily["count"], preds)))
            mae = float(mean_absolute_error(daily["count"], preds))
            mape = float(np.mean(np.abs((daily["count"] - preds) / np.maximum(daily["count"], 1))) * 100)
            accuracy = _clamp(1.0 / (1.0 + rmse / max(1.0, mean_count)))
        except Exception:
            model = LinearRegression()
            algorithm = "LinearRegression"
            model_name = "Forecast Linear Regression"
            model.fit(daily[features], daily["count"])
            preds = model.predict(daily[features])
            rmse = float(np.sqrt(mean_squared_error(daily["count"], preds)))
            mae = float(mean_absolute_error(daily["count"], preds))
            mape = float(np.mean(np.abs((daily["count"] - preds) / np.maximum(daily["count"], 1))) * 100)
            accuracy = _clamp(1.0 / (1.0 + rmse / max(1.0, mean_count)))
    else:
        model = LinearRegression()
        model_name = "Forecast Linear Regression"
        model.fit(daily[features], daily["count"])
        preds = model.predict(daily[features])
        rmse = float(np.sqrt(mean_squared_error(daily["count"], preds)))
        mae = float(mean_absolute_error(daily["count"], preds))
        mape = float(np.mean(np.abs((daily["count"] - preds) / np.maximum(daily["count"], 1))) * 100)
        accuracy = _clamp(1.0 / (1.0 + rmse / max(1.0, mean_count)))

    future_rows = []
    last_day = daily["created_datetime"].iloc[-1]
    for i in range(1, 31):
        future_date = last_day + timedelta(days=i)
        future_rows.append(
            {
                "day_index": len(daily) + i - 1,
                "day_of_week": future_date.dayofweek,
                "month": future_date.month,
            }
        )
    future_df = pd.DataFrame(future_rows)

    if algorithm == "Prophet" and model is not None and "future_dates" in locals():
        forecast_values = np.asarray([max(0.0, float(v)) for v in forecast_values[:7]])
        forecast_dates = [d.strftime("%Y-%m-%d") for d in future_dates[:7]]
        tomorrow = float(forecast_values[0]) if len(forecast_values) else 0.0
        forecast_7day = [float(v) for v in forecast_values[:7]]
        forecast_30day = [float(v) for v in forecast_values[:30]]
    else:
        forecast_values = model.predict(future_df[["day_index", "day_of_week", "month"]])
        forecast_values = np.asarray([max(0.0, float(v)) for v in forecast_values])
        forecast_dates = [(last_day + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(1, 31)]
        tomorrow = float(forecast_values[0]) if len(forecast_values) else 0.0
        forecast_7day = [float(v) for v in forecast_values[:7]]
        forecast_30day = [float(v) for v in forecast_values[:30]]

    mean_count = float(daily["count"].mean())
    precision = _clamp(1.0 - min(1.0, mae / max(1.0, mean_count)))
    recall = _clamp(1.0 - min(1.0, mape / 100.0))
    f1 = _clamp((accuracy + precision) / 2.0)
    artifact_path = _save_model_artifact(model, model_name, "forecast")

    return {
        "model_name": model_name,
        "model_type": "forecast",
        "algorithm": algorithm,
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "map50": rmse,
        "map50_95": mae,
        "dataset_size": int(len(df)),
        "artifact_path": artifact_path,
        "notes": (
            f"{algorithm} forecast model used daily volume history to predict 30 days "
            f"with RMSE {rmse:.2f} and MAE {mae:.2f}."
        ),
        "forecast_values": forecast_values,
        "forecast_dates": forecast_dates,
        "tomorrow_forecast": tomorrow,
        "forecast_7day": forecast_7day,
        "forecast_30day": forecast_30day,
    }


def _persist_metrics(db: Session, result: dict[str, Any]) -> None:
    now = datetime.now(timezone.utc)
    metric_map50 = float(result.get("map50") if result.get("map50") is not None else 0.0)
    metric_map50_95 = float(result.get("map50_95") if result.get("map50_95") is not None else 0.0)
    metric_mape = float(result.get("mape") if result.get("mape") is not None else 0.0)

    metric = ModelMetric(
        model_name=result["model_name"],
        model_type=result["model_type"],
        accuracy=float(result["accuracy"]),
        precision=float(result["precision"]),
        recall=float(result["recall"]),
        f1_score=float(result["f1_score"]),
        map50=metric_map50,
        map50_95=metric_map50_95,
        mape=metric_mape or None,
        cluster_count=result.get("cluster_count"),
        noise_count=result.get("noise_count"),
        silhouette_score=result.get("silhouette_score"),
        last_trained=now,
        dataset_size=int(result["dataset_size"]),
        notes=result.get("notes"),
    )
    db.add(metric)

    registry = ModelRegistry(
        model_name=result["model_name"],
        model_type=result["model_type"],
        dataset_version=f"records-{int(result['dataset_size'])}",
        algorithm=result.get("algorithm"),
        accuracy=float(result["accuracy"]),
        precision=float(result["precision"]),
        recall=float(result["recall"]),
        f1_score=float(result["f1_score"]),
        rmse=metric_map50,
        mae=metric_map50_95,
        mape=metric_mape or None,
        cluster_count=result.get("cluster_count"),
        noise_count=result.get("noise_count"),
        silhouette_score=result.get("silhouette_score"),
        training_duration="completed",
        dataset_size=int(result["dataset_size"]),
        status="completed",
        notes=(result.get("notes") or "") + (f" | artifact: {result.get('artifact_path')}" if result.get("artifact_path") else ""),
        created_at=now,
        last_trained=now,
    )
    db.add(registry)
    db.commit()


def run_training_pipeline(db: Session) -> dict[str, Any]:
    df = _build_violation_dataframe(db)
    if df.empty:
        raise ValueError("No violation data available for training")

    hotspot_result = _train_hotspot_model(df)
    forecast_result = _train_forecast_model(df)

    _persist_metrics(db, hotspot_result)
    _persist_metrics(db, forecast_result)

    db.query(ForecastCache).delete()
    for forecast_date, forecast_value in zip(
        forecast_result.get("forecast_dates", []),
        forecast_result.get("forecast_values", []),
    ):
        try:
            dt = datetime.strptime(forecast_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except Exception:
            dt = datetime.now(timezone.utc)
        db.add(
            ForecastCache(
                forecast_date=dt,
                predicted_volume=float(forecast_value),
                lower_bound=float(max(0.0, float(forecast_value) * 0.9)),
                upper_bound=float(float(forecast_value) * 1.1),
                computed_at=datetime.now(timezone.utc),
            )
        )
    db.commit()

    return {
        "status": "completed",
        "dataset_size": int(len(df)),
        "metrics_saved": 2,
        "forecast_count": len(forecast_result.get("forecast_dates", [])),
        "hotspot_count": int(hotspot_result.get("hotspot_count", 0)),
        "artifacts_saved": 2,
        "results": [
            {
                "model_name": hotspot_result["model_name"],
                "model_type": hotspot_result["model_type"],
                "accuracy": hotspot_result["accuracy"],
                "artifact_path": hotspot_result.get("artifact_path"),
            },
            {
                "model_name": forecast_result["model_name"],
                "model_type": forecast_result["model_type"],
                "accuracy": forecast_result["accuracy"],
                "artifact_path": forecast_result.get("artifact_path"),
            },
        ],
    }
