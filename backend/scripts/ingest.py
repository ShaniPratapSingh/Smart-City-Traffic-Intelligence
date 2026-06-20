#!/usr/bin/env python3
"""Ingest default CSV dataset and compute analytics."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import SessionLocal, Base, engine
from app.config import get_settings
from app.services.ingestion import ingest_csv
from app.services.hotspots import detect_hotspots
from app.services.forecast import generate_forecast

settings = get_settings()


def main():
    Base.metadata.create_all(bind=engine)
    csv_path = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", settings.csv_path))
    print(f"Ingesting from {csv_path}...")
    db = SessionLocal()
    try:
        result = ingest_csv(db, csv_path)
        print(f"Ingested {result['total_records']} records")
        print("Detecting hotspots...")
        hotspots = detect_hotspots(db)
        print(f"Found {len(hotspots)} hotspots")
        print("Generating forecast...")
        forecast = generate_forecast(db)
        print(f"Forecast generated for {len(forecast['daily_forecast'])} days")
    finally:
        db.close()
    print("Done!")


if __name__ == "__main__":
    main()
