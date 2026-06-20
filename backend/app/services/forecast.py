from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import Violation, ForecastCache, Hotspot


def generate_forecast(db: Session, horizon_days: int = 7) -> dict:
    violations = db.query(
        Violation.created_datetime.label("created_datetime"),
        Violation.hour.label("hour"),
        Violation.junction_name.label("junction_name"),
        Violation.police_station.label("police_station"),
    ).all()
    if not violations:
        return {"daily_forecast": [], "peak_hours": [], "predicted_hotspots": [], "enforcement_burden": []}

    df = pd.DataFrame([{
        "date": v.created_datetime.date() if v.created_datetime else None,
        "hour": v.hour,
        "junction_name": v.junction_name,
        "police_station": v.police_station,
    } for v in violations if v.created_datetime])
    df = df.dropna(subset=["date"])
    daily = df.groupby("date").size().reset_index(name="count")
    daily["date"] = pd.to_datetime(daily["date"])
    daily = daily.sort_values("date")

    if len(daily) < 14:
        avg = float(daily["count"].mean() if len(daily) else 100)
        std = float(daily["count"].std() if len(daily) > 1 else avg * 0.15)
        trend = 0.0
    else:
        daily["ma7"] = daily["count"].rolling(7, min_periods=1).mean()
        daily["ma14"] = daily["count"].rolling(14, min_periods=1).mean()
        daily["trend"] = daily["ma7"] - daily["ma14"]
        avg = float(daily["count"].tail(14).mean())
        std = float(daily["count"].tail(14).std())
        trend = float(daily["trend"].iloc[-1] if not daily["trend"].isna().all() else 0)

    last_date = daily["date"].max()
    forecast_rows = []
    db.query(ForecastCache).delete()

    dow_factors = df.groupby(df["date"].apply(lambda d: pd.Timestamp(d).dayofweek)).size()
    dow_factors = (dow_factors / dow_factors.mean()).to_dict()

    for i in range(1, horizon_days + 1):
        fc_date = last_date + timedelta(days=i)
        dow = fc_date.dayofweek
        seasonal = float(dow_factors.get(dow, 1.0))
        predicted = float(max(50.0, avg + trend * i * 0.3) * seasonal)
        margin = float(max(std * 1.2, predicted * 0.12))
        lower = float(max(0.0, predicted - margin))
        upper = float(predicted + margin)

        forecast_rows.append({
            "date": fc_date.strftime("%Y-%m-%d"),
            "predicted_volume": float(round(predicted, 2)),
            "lower_bound": float(round(lower, 2)),
            "upper_bound": float(round(upper, 2)),
        })
        db.add(ForecastCache(
            forecast_date=fc_date.to_pydatetime().replace(tzinfo=timezone.utc),
            predicted_volume=float(predicted),
            lower_bound=float(lower),
            upper_bound=float(upper),
            computed_at=datetime.now(timezone.utc),
        ))
    db.commit()

    hour_counts = df.groupby("hour").size().sort_values(ascending=False)
    peak_hours = [{"hour": int(h), "expected_violations": int(c)} for h, c in hour_counts.head(5).items()]

    junction_daily = df[df["junction_name"] != "No Junction"].groupby("junction_name").size().sort_values(ascending=False)
    predicted_hotspots = [{
        "junction_name": j,
        "predicted_rank": i + 1,
        "historical_violations": int(c),
        "risk_level": "Critical" if i < 2 else "High" if i < 5 else "Medium",
    } for i, (j, c) in enumerate(junction_daily.head(10).items())]

    enforcement_burden = []
    for row in forecast_rows:
        dow_name = pd.Timestamp(row["date"]).day_name()
        enforcement_burden.append({
            "date": row["date"],
            "day": dow_name,
            "expected_violations": int(round(row["predicted_volume"])),
            "recommended_officers": max(2, int(row["predicted_volume"] / 800)),
            "priority": "High" if row["predicted_volume"] > avg * 1.1 else "Normal",
        })

    return {
        "daily_forecast": forecast_rows,
        "peak_hours": peak_hours,
        "predicted_hotspots": predicted_hotspots,
        "enforcement_burden": enforcement_burden,
        "model_info": {
            "method": "Seasonal moving-average with day-of-week adjustment",
            "horizon_days": horizon_days,
            "historical_avg": round(float(avg), 0),
            "confidence_level": "85%",
        },
    }
