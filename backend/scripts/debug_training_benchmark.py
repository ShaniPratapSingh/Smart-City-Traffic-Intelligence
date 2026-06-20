import time
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.config import get_settings
from app.database import initialize_db
from app.services.training import _build_violation_dataframe, _train_hotspot_model, _train_forecast_model

settings = get_settings()
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
initialize_db()

with SessionLocal() as db:
    t0 = time.time()
    df = _build_violation_dataframe(db)
    elapsed = time.time() - t0
    print(f'build_dataframe_rows={len(df)} elapsed={elapsed:.3f}s')

    t1 = time.time()
    hotspot = _train_hotspot_model(df)
    print(
        'hotspot_elapsed=' + f"{time.time() - t1:.3f}s" +
        ' cluster_count=' + str(hotspot.get('cluster_count')) +
        ' accuracy=' + f"{hotspot.get('accuracy'):.5f}"
    )

    t2 = time.time()
    forecast = _train_forecast_model(df)
    print(
        'forecast_elapsed=' + f"{time.time() - t2:.3f}s" +
        ' accuracy=' + f"{forecast.get('accuracy'):.5f}"
    )
