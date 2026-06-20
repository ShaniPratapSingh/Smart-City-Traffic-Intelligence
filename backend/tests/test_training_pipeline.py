from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.database import Base
from app.models.models import ForecastCache, ModelMetric, ModelRegistry, Violation
from app.services.training import run_training_pipeline


def test_run_training_pipeline_persists_metrics():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)

    with SessionLocal() as db:
        db.add_all([
            Violation(
                id="v1",
                latitude=12.93,
                longitude=77.59,
                violation_type="Illegal Parking",
                vehicle_number="KA01AB1234",
                police_station="Madiwala",
                junction_name="Junction A",
                validation_status="approved",
                created_datetime=datetime(2024, 1, 1, 8, 0, tzinfo=timezone.utc),
                hour=8,
                weekday=0,
                week=1,
                month=1,
                is_peak_hour=True,
                is_weekend=False,
            ),
            Violation(
                id="v2",
                latitude=12.94,
                longitude=77.60,
                violation_type="Helmet Violation",
                vehicle_number="KA01AB5678",
                police_station="Madiwala",
                junction_name="Junction A",
                validation_status="approved",
                created_datetime=datetime(2024, 1, 1, 9, 0, tzinfo=timezone.utc),
                hour=9,
                weekday=0,
                week=1,
                month=1,
                is_peak_hour=True,
                is_weekend=False,
            ),
            Violation(
                id="v3",
                latitude=12.95,
                longitude=77.61,
                violation_type="Illegal Parking",
                vehicle_number="KA01CD9999",
                police_station="Koramangala",
                junction_name="Junction B",
                validation_status="approved",
                created_datetime=datetime(2024, 1, 2, 18, 0, tzinfo=timezone.utc),
                hour=18,
                weekday=1,
                week=1,
                month=1,
                is_peak_hour=True,
                is_weekend=False,
            ),
        ])
        db.commit()

        result = run_training_pipeline(db)

        assert result["status"] == "completed"
        assert result["dataset_size"] >= 3
        assert result["metrics_saved"] >= 2
        assert result["forecast_count"] >= 7
        assert result["hotspot_count"] >= 0
        assert db.query(ModelRegistry).count() >= 2
        assert db.query(ModelMetric).count() >= 2
        assert db.query(ForecastCache).count() >= 7
        assert any(row.model_type == "hotspot" for row in db.query(ModelRegistry).all())
        assert any(row.model_type == "forecast" for row in db.query(ModelRegistry).all())
