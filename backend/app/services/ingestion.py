import json
import ast
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import Violation


PEAK_HOURS = {5, 6, 7, 8, 17, 18, 19, 20}
PARKING_VIOLATIONS = {
    "NO PARKING", "WRONG PARKING", "PARKING IN A MAIN ROAD",
    "PARKING ON FOOTPATH", "PARKING NEAR BUSTOP/SCHOOL/HOSPITAL ETC",
    "DOUBLE PARKING", "PARKING NEAR ROAD CROSSING",
    "PARKING NEAR TRAFFIC LIGHT OR ZEBRA CROSS",
    "PARKING OPPOSITE TO ANOTHER PARKED VEHICLE", "PARKING OTHER THAN BUS STOP",
}


def parse_violation_types(raw: str | None) -> list[str]:
    if not raw or raw in ("NULL", "null", ""):
        return []
    try:
        parsed = json.loads(raw.replace("'", '"'))
        if isinstance(parsed, list):
            return [str(v).strip().upper() for v in parsed]
    except (json.JSONDecodeError, ValueError):
        pass
    try:
        parsed = ast.literal_eval(raw)
        if isinstance(parsed, list):
            return [str(v).strip().upper() for v in parsed]
    except (ValueError, SyntaxError):
        pass
    return [raw.strip().upper()]


def parse_datetime(val: Any) -> datetime | None:
    if val is None:
        return None
    try:
        if pd.isna(val):
            return None
    except Exception:
        pass
    if isinstance(val, datetime):
        return val if val.tzinfo else val.replace(tzinfo=timezone.utc)
    if hasattr(val, "to_pydatetime"):
        try:
            dt = val.to_pydatetime()
            if dt is None or (hasattr(dt, "tzinfo") and dt.tzinfo is None):
                return dt
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            return None
    if isinstance(val, (int, float)):
        return None
    if not isinstance(val, str):
        return None

    text = val.strip()
    if text in ("", "NULL", "null", "NaN", "nan", "None", "none"):
        return None

    try:
        text = text.replace("+00", "+00:00")
        if text.endswith("+00:00"):
            return datetime.fromisoformat(text)
        return datetime.fromisoformat(text + "+00:00")
    except ValueError:
        try:
            parsed = pd.to_datetime(text, utc=True, errors="coerce")
            if pd.notna(parsed):
                return parsed.to_pydatetime()
        except Exception:
            return None
        return None


def parse_bool(val: Any) -> bool | None:
    if val is None:
        return None
    try:
        if pd.isna(val):
            return None
    except Exception:
        pass

    if isinstance(val, bool):
        return val
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        if val in (0, 1):
            return bool(val)
        return None
    if not isinstance(val, str):
        return None

    text = val.strip()
    if text.upper() in ("", "NULL", "NONE", "NAN", "NA", "N/A"):
        return None
    if text.upper() in ("TRUE", "T", "YES", "Y", "1"):
        return True
    if text.upper() in ("FALSE", "F", "NO", "N", "0"):
        return False
    return None


def clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["violation_types"] = df["violation_type"].apply(parse_violation_types)
    df["violation_type_primary"] = df["violation_types"].apply(
        lambda xs: xs[0] if xs else "UNKNOWN"
    )

    for col in ["latitude", "longitude"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    valid_coords = (
        df["latitude"].between(12.5, 13.5)
        & df["longitude"].between(77.0, 78.0)
    )
    df = df[valid_coords].copy()

    df["created_datetime"] = pd.to_datetime(
        df["created_datetime"], utc=True, errors="coerce"
    )
    df = df[df["created_datetime"].notna()].copy()

    dt = df["created_datetime"]
    df["hour"] = dt.dt.hour
    df["weekday"] = dt.dt.weekday
    df["week"] = dt.dt.isocalendar().week.astype(int)
    df["month"] = dt.dt.month
    df["is_peak_hour"] = df["hour"].isin(PEAK_HOURS)
    df["is_weekend"] = df["weekday"].isin([5, 6])

    for col in ["police_station", "junction_name", "vehicle_type", "validation_status"]:
        df[col] = df[col].replace({"NULL": None, "null": None, "": None})
        df[col] = df[col].fillna("Unknown" if col != "validation_status" else "pending")

    df["data_sent_to_scita"] = df["data_sent_to_scita"].apply(parse_bool)
    df["is_parking_violation"] = df["violation_types"].apply(
        lambda xs: any(v in PARKING_VIOLATIONS for v in xs)
    )
    return df


def load_csv(path: str) -> pd.DataFrame:
    df = pd.read_csv(path, low_memory=False)
    return clean_dataframe(df)


def dataframe_to_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    def clean_text(value: Any) -> str | None:
        if value is None:
            return None
        try:
            if pd.isna(value):
                return None
        except Exception:
            pass
        if hasattr(value, "item"):
            try:
                value = value.item()
            except Exception:
                pass
        if isinstance(value, str):
            text = value.strip()
        else:
            text = str(value).strip()
        if text in ("", "NULL", "null", "NaN", "nan", "None", "none"):
            return None
        return text

    def clean_int(value: Any) -> int | None:
        if value is None:
            return None
        try:
            if pd.isna(value):
                return None
        except Exception:
            pass
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    out = df.copy()

    required_columns = {
        "violation_types", "violation_type_primary", "hour", "weekday", "week", "month",
        "is_peak_hour", "is_weekend", "created_datetime", "data_sent_to_scita"
    }
    if not required_columns.issubset(out.columns):
        out = clean_dataframe(out)

    if "violation_type" not in out.columns or out["violation_type"].isna().all():
        out["violation_type"] = out["violation_type_primary"]

    for col in [
        "location", "vehicle_number", "vehicle_type", "description", "offence_code",
        "device_id", "created_by_id", "center_code", "police_station", "junction_name",
        "updated_vehicle_number", "updated_vehicle_type", "validation_status"
    ]:
        out[col] = out[col].apply(clean_text)

    # normalize nullable timestamp fields once more to avoid NaT/NaN values leaking into inserts
    for col in [
        "closed_datetime", "modified_datetime", "action_taken_timestamp",
        "data_sent_to_scita_timestamp", "validation_timestamp"
    ]:
        out[col] = out[col].apply(parse_datetime)

    out["created_datetime"] = out["created_datetime"]

    for col in ["hour", "weekday", "week", "month"]:
        out[col] = out[col].apply(clean_int)

    out["data_sent_to_scita"] = out["data_sent_to_scita"].apply(parse_bool)

    columns = [
        "id", "latitude", "longitude", "location", "vehicle_number", "vehicle_type",
        "description", "violation_type", "violation_types", "offence_code", "created_datetime",
        "closed_datetime", "modified_datetime", "device_id", "created_by_id", "center_code",
        "police_station", "data_sent_to_scita", "junction_name", "action_taken_timestamp",
        "data_sent_to_scita_timestamp", "updated_vehicle_number", "updated_vehicle_type",
        "validation_status", "validation_timestamp", "hour", "weekday", "week", "month",
        "is_peak_hour", "is_weekend",
    ]
    records = out[columns].to_dict(orient="records")
    for rec in records:
        for key, value in list(rec.items()):
            try:
                if pd.isna(value):
                    rec[key] = None
            except Exception:
                pass

        rec["hour"] = rec["hour"] if rec["hour"] is not None else None
        rec["weekday"] = rec["weekday"] if rec["weekday"] is not None else None
        rec["week"] = rec["week"] if rec["week"] is not None else None
        rec["month"] = rec["month"] if rec["month"] is not None else None
        rec["is_peak_hour"] = bool(rec["is_peak_hour"]) if rec["is_peak_hour"] is not None else None
        rec["is_weekend"] = bool(rec["is_weekend"]) if rec["is_weekend"] is not None else None
        rec["latitude"] = float(rec["latitude"]) if rec["latitude"] is not None else None
        rec["longitude"] = float(rec["longitude"]) if rec["longitude"] is not None else None
    return records


def ingest_csv(db: Session, path: str, batch_size: int = 5000) -> dict:
    try:
        df = load_csv(path)
        db.query(Violation).delete()
        db.commit()

        records = dataframe_to_records(df)
        total = len(records)
        for i in range(0, total, batch_size):
            batch = records[i : i + batch_size]
            db.bulk_insert_mappings(Violation, batch)
            db.commit()

        return {
            "total_records": total,
            "date_range": {
                "start": df["created_datetime"].min().isoformat(),
                "end": df["created_datetime"].max().isoformat(),
            },
            "police_stations": int(df["police_station"].nunique()),
            "junctions": int(df["junction_name"].nunique()),
        }
    except Exception:
        db.rollback()
        raise
