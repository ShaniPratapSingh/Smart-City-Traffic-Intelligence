from collections import Counter
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from sqlalchemy.orm import Session

from app.models.models import Violation, Hotspot
from app.services.congestion import compute_congestion_impact


EARTH_RADIUS_KM = 6371.0


def _haversine_km(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(np.radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = np.sin(dlat / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * np.arcsin(np.sqrt(a))


def violations_to_dataframe(db: Session, filters: dict | None = None) -> pd.DataFrame:
    q = db.query(Violation)
    if filters:
        if filters.get("police_station") and filters["police_station"] != "all":
            q = q.filter(Violation.police_station == filters["police_station"])
        if filters.get("violation_type") and filters["violation_type"] != "all":
            q = q.filter(Violation.violation_type == filters["violation_type"])
        if filters.get("vehicle_type") and filters["vehicle_type"] != "all":
            q = q.filter(Violation.vehicle_type == filters["vehicle_type"])
        if filters.get("validation_status") and filters["validation_status"] != "all":
            q = q.filter(Violation.validation_status == filters["validation_status"])
        if filters.get("hour_start") is not None:
            q = q.filter(Violation.hour >= filters["hour_start"])
        if filters.get("hour_end") is not None:
            q = q.filter(Violation.hour <= filters["hour_end"])
    rows = q.all()
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame([{
        "id": r.id, "latitude": r.latitude, "longitude": r.longitude,
        "police_station": r.police_station, "junction_name": r.junction_name,
        "violation_type": r.violation_type, "violation_types": r.violation_types or [],
        "hour": r.hour, "is_peak_hour": r.is_peak_hour,
        "validation_status": r.validation_status, "vehicle_type": r.vehicle_type,
        "created_datetime": r.created_datetime,
    } for r in rows])
    df["created_datetime"] = pd.to_datetime(df["created_datetime"], utc=True)
    return df


def detect_hotspots(db: Session, eps_km: float = 0.15, min_samples: int = 15, top_n: int = 10) -> list[dict]:
    df = violations_to_dataframe(db)
    if df.empty:
        return []

    coords = df[["latitude", "longitude"]].values
    eps_rad = eps_km / EARTH_RADIUS_KM
    clustering = DBSCAN(eps=eps_rad, min_samples=min_samples, metric="haversine").fit(np.radians(coords))
    df["cluster"] = clustering.labels_

    cluster_stats = []
    noise_count = (df["cluster"] == -1).sum()
    valid_clusters = df[df["cluster"] >= 0]["cluster"].unique()

    junction_criticality = df.groupby("junction_name").size()
    max_junction = junction_criticality.max() if len(junction_criticality) else 1
    station_load = df.groupby("police_station").size()
    max_station = station_load.max() if len(station_load) else 1

    for cid in valid_clusters:
        cluster_df = df[df["cluster"] == cid]
        n = len(cluster_df)
        lat = cluster_df["latitude"].mean()
        lon = cluster_df["longitude"].mean()

        junction = cluster_df["junction_name"].mode().iloc[0] if len(cluster_df) else "Unknown"
        station = cluster_df["police_station"].mode().iloc[0] if len(cluster_df) else "Unknown"

        hour_counts = Counter(cluster_df["hour"].tolist())
        peak_hour = hour_counts.most_common(1)[0][0] if hour_counts else 0
        peak_start = max(0, peak_hour - 1)
        peak_end = min(23, peak_hour + 2)

        type_counts = Counter()
        for types in cluster_df["violation_types"]:
            if types:
                type_counts.update(types)
        top_types = [t for t, _ in type_counts.most_common(5)]

        unique_days = cluster_df["created_datetime"].dt.date.nunique() if "created_datetime" in cluster_df else 1
        total_days = max(1, (df["created_datetime"].max() - df["created_datetime"].min()).days + 1) if "created_datetime" in df.columns and len(df) else 1

        density_score = float(min(100, (n / max(1, len(valid_clusters))) * 10))
        recurrence_score = float(min(100, (unique_days / total_days) * 100))
        peak_ratio = float(cluster_df["is_peak_hour"].mean() if "is_peak_hour" in cluster_df else 0)
        peak_hour_factor = float(peak_ratio * 100)

        junction_crit = (junction_criticality.get(junction, 0) / max_junction) * 100 if junction != "No Junction" else 30
        station_factor = (station_load.get(station, 0) / max_station) * 100

        approved = float((cluster_df["validation_status"] == "approved").mean())

        impact = compute_congestion_impact(
            violation_density=float(density_score),
            peak_hour_factor=float(peak_hour_factor),
            junction_criticality=float(junction_crit),
            repeat_factor=float(recurrence_score),
            validation_confidence=float(approved * 100),
        )

        priority = float(
            impact["score"] * 0.4
            + density_score * 0.25
            + recurrence_score * 0.2
            + peak_hour_factor * 0.15
        )

        cluster_stats.append({
            "cluster_id": int(cid),
            "latitude": float(lat),
            "longitude": float(lon),
            "junction_name": junction,
            "police_station": station,
            "total_violations": int(n),
            "density_score": float(round(density_score, 2)),
            "recurrence_score": float(round(recurrence_score, 2)),
            "risk_score": float(round(impact["score"], 2)),
            "priority_score": float(round(priority, 2)),
            "congestion_impact": float(round(impact["score"], 2)),
            "impact_category": impact["category"],
            "peak_hour_start": int(peak_start),
            "peak_hour_end": int(peak_end),
            "top_violation_types": list(top_types),
            "factor_breakdown": impact["breakdown"],
            "suggested_action": _suggest_action(impact["category"], station, junction, peak_start, peak_end, top_types),
        })

    cluster_stats.sort(key=lambda x: x["priority_score"], reverse=True)
    for i, hs in enumerate(cluster_stats[:top_n], 1):
        hs["rank"] = i

    db.query(Hotspot).delete()
    now = datetime.now(timezone.utc)
    for hs in cluster_stats[:top_n]:
        db.add(Hotspot(
            rank=hs["rank"], cluster_id=hs["cluster_id"],
            latitude=hs["latitude"], longitude=hs["longitude"],
            junction_name=hs["junction_name"], police_station=hs["police_station"],
            total_violations=hs["total_violations"],
            density_score=hs["density_score"], recurrence_score=hs["recurrence_score"],
            risk_score=hs["risk_score"], priority_score=hs["priority_score"],
            congestion_impact=hs["congestion_impact"], impact_category=hs["impact_category"],
            peak_hour_start=hs["peak_hour_start"], peak_hour_end=hs["peak_hour_end"],
            top_violation_types=hs["top_violation_types"],
            factor_breakdown=hs["factor_breakdown"],
            suggested_action=hs["suggested_action"],
            computed_at=now,
        ))
    db.commit()

    return cluster_stats[:top_n]


def _suggest_action(category, station, junction, peak_start, peak_end, top_types):
    types_str = ", ".join(top_types[:2]) if top_types else "parking violations"
    junction_label = junction if junction and junction != "No Junction" else "identified cluster zone"
    if category == "Critical":
        return f"Deploy 4-6 officers at {station} near {junction_label} during {peak_start}:00–{peak_end}:00. Prioritize {types_str}. Consider towing support."
    if category == "High":
        return f"Deploy 3 officers at {station} during peak window {peak_start}:00–{peak_end}:00. Focus on {types_str} enforcement."
    if category == "Medium":
        return f"Increase patrol frequency at {junction_label}. Monitor {types_str} during {peak_start}:00–{peak_end}:00."
    return f"Routine patrol at {station}. Log recurring {types_str} patterns for trend monitoring."


def get_hotspots_from_db(db: Session) -> list[dict]:
    hotspots = db.query(Hotspot).order_by(Hotspot.rank).all()
    return [{
        "rank": h.rank, "cluster_id": h.cluster_id,
        "latitude": h.latitude, "longitude": h.longitude,
        "junction_name": h.junction_name, "police_station": h.police_station,
        "total_violations": h.total_violations,
        "density_score": h.density_score, "recurrence_score": h.recurrence_score,
        "risk_score": h.risk_score, "priority_score": h.priority_score,
        "congestion_impact": h.congestion_impact, "impact_category": h.impact_category,
        "peak_hour_start": h.peak_hour_start, "peak_hour_end": h.peak_hour_end,
        "top_violation_types": h.top_violation_types,
        "factor_breakdown": h.factor_breakdown,
        "suggested_action": h.suggested_action,
    } for h in hotspots]
