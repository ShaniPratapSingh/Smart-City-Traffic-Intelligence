from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, Text, Boolean, JSON, Index
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Violation(Base):
    __tablename__ = "violations"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location: Mapped[str | None] = mapped_column(Text)
    vehicle_number: Mapped[str | None] = mapped_column(String(64))
    vehicle_type: Mapped[str | None] = mapped_column(String(64))
    description: Mapped[str | None] = mapped_column(Text)
    violation_type: Mapped[str | None] = mapped_column(Text)
    violation_types: Mapped[list | None] = mapped_column(JSON)
    offence_code: Mapped[str | None] = mapped_column(Text)
    created_datetime: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_datetime: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    modified_datetime: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    device_id: Mapped[str | None] = mapped_column(String(32))
    created_by_id: Mapped[str | None] = mapped_column(String(32))
    center_code: Mapped[str | None] = mapped_column(String(16))
    police_station: Mapped[str | None] = mapped_column(String(128))
    data_sent_to_scita: Mapped[bool | None] = mapped_column(Boolean)
    junction_name: Mapped[str | None] = mapped_column(String(256))
    action_taken_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    data_sent_to_scita_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_vehicle_number: Mapped[str | None] = mapped_column(String(64))
    updated_vehicle_type: Mapped[str | None] = mapped_column(String(64))
    validation_status: Mapped[str | None] = mapped_column(String(32))
    validation_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    hour: Mapped[int | None] = mapped_column(Integer)
    weekday: Mapped[int | None] = mapped_column(Integer)
    week: Mapped[int | None] = mapped_column(Integer)
    month: Mapped[int | None] = mapped_column(Integer)
    is_peak_hour: Mapped[bool | None] = mapped_column(Boolean, default=False)
    is_weekend: Mapped[bool | None] = mapped_column(Boolean, default=False)

    __table_args__ = (
        Index("ix_violations_coords", "latitude", "longitude"),
        Index("ix_violations_created", "created_datetime"),
        Index("ix_violations_station", "police_station"),
        Index("ix_violations_junction", "junction_name"),
    )


class Hotspot(Base):
    __tablename__ = "hotspots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    rank: Mapped[int] = mapped_column(Integer)
    cluster_id: Mapped[int] = mapped_column(Integer)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    junction_name: Mapped[str | None] = mapped_column(String(256))
    police_station: Mapped[str | None] = mapped_column(String(128))
    total_violations: Mapped[int] = mapped_column(Integer)
    density_score: Mapped[float] = mapped_column(Float)
    recurrence_score: Mapped[float] = mapped_column(Float)
    risk_score: Mapped[float] = mapped_column(Float)
    priority_score: Mapped[float] = mapped_column(Float)
    congestion_impact: Mapped[float] = mapped_column(Float)
    impact_category: Mapped[str] = mapped_column(String(16))
    peak_hour_start: Mapped[int | None] = mapped_column(Integer)
    peak_hour_end: Mapped[int | None] = mapped_column(Integer)
    top_violation_types: Mapped[list | None] = mapped_column(JSON)
    factor_breakdown: Mapped[dict | None] = mapped_column(JSON)
    suggested_action: Mapped[str | None] = mapped_column(Text)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    email: Mapped[str] = mapped_column(String(128), unique=True)
    full_name: Mapped[str | None] = mapped_column(String(128), default=None)
    hashed_password: Mapped[str] = mapped_column(String(256))
    role: Mapped[str] = mapped_column(String(32))
    police_station: Mapped[str | None] = mapped_column(String(128))
    organization: Mapped[str | None] = mapped_column(String(128), default=None)
    department: Mapped[str | None] = mapped_column(String(128), default=None)
    reason: Mapped[str | None] = mapped_column(Text, default=None)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_protected: Mapped[bool] = mapped_column(Boolean, default=False)
    failed_login_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer)
    token: Mapped[str] = mapped_column(String(256), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)


class SessionRecord(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer)
    login_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    logout_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    last_activity: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    device: Mapped[str | None] = mapped_column(Text, default=None)
    ip_address: Mapped[str | None] = mapped_column(String(64), default=None)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(Integer, default=None)
    action: Mapped[str] = mapped_column(String(64))
    details: Mapped[str | None] = mapped_column(Text, default=None)
    ip_address: Mapped[str | None] = mapped_column(String(64), default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)


class ForecastCache(Base):
    __tablename__ = "forecast_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    forecast_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    predicted_volume: Mapped[float] = mapped_column(Float)
    lower_bound: Mapped[float] = mapped_column(Float)
    upper_bound: Mapped[float] = mapped_column(Float)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class CameraFeed(Base):
    __tablename__ = "camera_feeds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    camera_id: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(128))
    location: Mapped[str] = mapped_column(String(256))
    zone: Mapped[str] = mapped_column(String(128))
    police_station: Mapped[str | None] = mapped_column(String(128))
    stream_type: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(16), default="active")
    resolution: Mapped[str | None] = mapped_column(String(32))
    fps: Mapped[int | None] = mapped_column(Integer)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EvidenceRecord(Base):
    __tablename__ = "evidence_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    camera_name: Mapped[str] = mapped_column(String(128))
    violation_type: Mapped[str] = mapped_column(String(128))
    vehicle_number: Mapped[str | None] = mapped_column(String(64))
    confidence_score: Mapped[float] = mapped_column(Float)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    image_url: Mapped[str | None] = mapped_column(String(512))
    status: Mapped[str] = mapped_column(String(32), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    notes: Mapped[str | None] = mapped_column(Text)


class ModelMetric(Base):
    __tablename__ = "model_metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_name: Mapped[str] = mapped_column(String(128))
    model_type: Mapped[str] = mapped_column(String(64))
    accuracy: Mapped[float] = mapped_column(Float)
    precision: Mapped[float] = mapped_column(Float)
    recall: Mapped[float] = mapped_column(Float)
    f1_score: Mapped[float] = mapped_column(Float)
    map50: Mapped[float] = mapped_column(Float)
    map50_95: Mapped[float] = mapped_column(Float)
    mape: Mapped[float | None] = mapped_column(Float, default=None)
    cluster_count: Mapped[int | None] = mapped_column(Integer, default=None)
    noise_count: Mapped[int | None] = mapped_column(Integer, default=None)
    silhouette_score: Mapped[float | None] = mapped_column(Float, default=None)
    last_trained: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    dataset_size: Mapped[int] = mapped_column(Integer)
    notes: Mapped[str | None] = mapped_column(Text)


class ModelRegistry(Base):
    __tablename__ = "model_registry"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_name: Mapped[str] = mapped_column(String(128))
    model_type: Mapped[str] = mapped_column(String(64))
    dataset_version: Mapped[str | None] = mapped_column(String(64), default=None)
    algorithm: Mapped[str | None] = mapped_column(String(64), default=None)
    accuracy: Mapped[float | None] = mapped_column(Float, default=None)
    precision: Mapped[float | None] = mapped_column(Float, default=None)
    recall: Mapped[float | None] = mapped_column(Float, default=None)
    f1_score: Mapped[float | None] = mapped_column(Float, default=None)
    rmse: Mapped[float | None] = mapped_column(Float, default=None)
    mae: Mapped[float | None] = mapped_column(Float, default=None)
    mape: Mapped[float | None] = mapped_column(Float, default=None)
    cluster_count: Mapped[int | None] = mapped_column(Integer, default=None)
    noise_count: Mapped[int | None] = mapped_column(Integer, default=None)
    silhouette_score: Mapped[float | None] = mapped_column(Float, default=None)
    training_duration: Mapped[str | None] = mapped_column(String(32), default=None)
    dataset_size: Mapped[int | None] = mapped_column(Integer, default=None)
    status: Mapped[str] = mapped_column(String(32), default="completed")
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    last_trained: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
