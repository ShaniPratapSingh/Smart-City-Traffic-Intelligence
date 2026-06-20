import csv
import io
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.models.models import Hotspot, Violation
from app.services.analytics import generate_executive_summary, get_dashboard_kpis


def export_violations_csv(db: Session, filters: dict | None = None) -> str:
    q = db.query(Violation)
    if filters:
        if filters.get("police_station") and filters["police_station"] != "all":
            q = q.filter(Violation.police_station == filters["police_station"])
        if filters.get("limit"):
            q = q.limit(int(filters["limit"]))
        else:
            q = q.limit(50000)
    else:
        q = q.limit(50000)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "id", "latitude", "longitude", "location", "vehicle_type",
        "violation_type", "police_station", "junction_name",
        "validation_status", "created_datetime", "hour", "is_peak_hour",
    ])
    for v in q.all():
        writer.writerow([
            v.id, v.latitude, v.longitude, v.location, v.vehicle_type,
            v.violation_type, v.police_station, v.junction_name,
            v.validation_status, v.created_datetime, v.hour, v.is_peak_hour,
        ])
    return output.getvalue()


def export_hotspot_report_pdf(db: Session) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.75 * inch)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("Title", parent=styles["Heading1"], fontSize=18, spaceAfter=12, textColor=colors.HexColor("#0ea5e9"))
    elements = []

    elements.append(Paragraph("ParkWise AI — Hotspot Enforcement Report", title_style))
    elements.append(Paragraph(f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]))
    elements.append(Spacer(1, 0.3 * inch))

    summary = generate_executive_summary(db)
    kpis = get_dashboard_kpis(db)
    elements.append(Paragraph("Executive Summary", styles["Heading2"]))
    for insight in summary.get("insights", [])[:5]:
        elements.append(Paragraph(f"• {insight}", styles["Normal"]))
        elements.append(Spacer(1, 0.1 * inch))

    elements.append(Spacer(1, 0.2 * inch))
    elements.append(Paragraph("Key Metrics", styles["Heading2"]))
    metrics = [
        ["Total Violations", f"{kpis['total_violations']:,}"],
        ["Active Hotspots", str(kpis["active_hotspots"])],
        ["Peak Hour", f"{kpis['peak_violation_hour']}:00"],
        ["Approval Rate", f"{kpis['validation_approval_rate']}%"],
    ]
    t = Table(metrics, colWidths=[3 * inch, 2 * inch])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 0.3 * inch))

    hotspots = db.query(Hotspot).order_by(Hotspot.rank).limit(10).all()
    elements.append(Paragraph("Top Hotspots", styles["Heading2"]))
    hs_data = [["Rank", "Location", "Station", "Violations", "Impact", "Score"]]
    for h in hotspots:
        loc = h.junction_name if h.junction_name != "No Junction" else "Cluster Zone"
        hs_data.append([str(h.rank), loc[:30], h.police_station[:20], str(h.total_violations), h.impact_category, f"{h.congestion_impact:.1f}"])
    ht = Table(hs_data, colWidths=[0.5 * inch, 1.8 * inch, 1.2 * inch, 0.8 * inch, 0.8 * inch, 0.6 * inch])
    ht.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0ea5e9")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    elements.append(ht)

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()
