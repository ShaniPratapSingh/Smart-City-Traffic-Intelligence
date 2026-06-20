from sqlalchemy.orm import Session

from app.models.models import Hotspot, Violation
from app.services.hotspots import detect_hotspots


def generate_recommendations(db: Session) -> dict:
    hotspots = db.query(Hotspot).order_by(Hotspot.rank).limit(10).all()
    if not hotspots:
        hotspots_data = detect_hotspots(db)
        hotspots = db.query(Hotspot).order_by(Hotspot.rank).limit(10).all()

    total = db.query(Violation).count()
    peak_violations = db.query(Violation).filter(Violation.is_peak_hour == True).count()
    critical = db.query(Hotspot).filter(Hotspot.impact_category == "Critical").count()
    high = db.query(Hotspot).filter(Hotspot.impact_category == "High").count()

    recommendations = []
    for h in hotspots[:5]:
        officers = 4 if h.impact_category == "Critical" else 3 if h.impact_category == "High" else 2
        recommendations.append({
            "id": h.rank,
            "priority": h.impact_category,
            "action": h.suggested_action,
            "location": h.junction_name if h.junction_name != "No Junction" else f"Cluster near {h.police_station}",
            "police_station": h.police_station,
            "officers_required": officers,
            "time_window": f"{h.peak_hour_start}:00 – {h.peak_hour_end}:00",
            "violation_types": h.top_violation_types[:3] if h.top_violation_types else [],
            "congestion_score": h.congestion_impact,
            "towing_needed": h.impact_category in ("Critical", "High") and any(
                t in ("DOUBLE PARKING", "PARKING IN A MAIN ROAD", "WRONG PARKING")
                for t in (h.top_violation_types or [])
            ),
        })

    station_escalations = []
    station_counts = {}
    for h in hotspots:
        if h.impact_category in ("Critical", "High"):
            station_counts[h.police_station] = station_counts.get(h.police_station, 0) + 1
    for station, count in sorted(station_counts.items(), key=lambda x: -x[1])[:3]:
        station_escalations.append({
            "police_station": station,
            "critical_hotspots": count,
            "recommendation": f"Escalate enforcement coordination at {station} — {count} high-priority hotspot(s) identified.",
        })

    patrol_windows = []
    seen = set()
    for h in hotspots[:8]:
        key = (h.police_station, h.peak_hour_start, h.peak_hour_end)
        if key not in seen:
            seen.add(key)
            patrol_windows.append({
                "police_station": h.police_station,
                "start_hour": h.peak_hour_start,
                "end_hour": h.peak_hour_end,
                "priority": h.impact_category,
            })

    return {
        "recommendations": recommendations,
        "patrol_windows": patrol_windows,
        "station_escalations": station_escalations,
        "summary_stats": {
            "total_violations": total,
            "peak_hour_share": round(peak_violations / max(1, total) * 100, 1),
            "critical_hotspots": critical,
            "high_risk_hotspots": high,
        },
    }
