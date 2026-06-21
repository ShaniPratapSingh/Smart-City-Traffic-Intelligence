import io
import logging
import os
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import AuditLog, CameraFeed, EvidenceRecord, PasswordResetToken, SessionRecord, User, Violation
from app.schemas.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginResponse,
    ProfileUpdateRequest,
    RefreshTokenRequest,
    ResetPasswordRequest,
    SessionOut,
    UserManagementOut,
    ViolationOut,
    HotspotOut,
)
from app.auth.auth import (
    AuthUser,
    FOUNDER_ADMIN_EMAIL,
    LoginRequest,
    SignupRequest,
    authenticate_user,
    create_access_token,
    create_refresh_token,
    create_user,
    decode_token,
    get_current_user,
    hash_password,
    log_audit,
    require_roles,
    verify_password,
)
from app.services.analytics import (
    get_dashboard_kpis,
    get_temporal_analytics,
    generate_executive_summary,
    get_command_center_data,
    get_evidence_records,
    get_model_metrics,
    get_analytics_dashboard,
    get_alerts,
    get_copilot_insights,
    get_simulation_preview,
    get_training_center_data,
    get_live_camera_center_data,
)
from app.services.hotspots import detect_hotspots, get_hotspots_from_db
from app.services.forecast import generate_forecast
from app.services.recommendations import generate_recommendations
from app.services.ingestion import ingest_csv
from app.services.export import export_violations_csv, export_hotspot_report_pdf
from app.services.training import run_training_pipeline
from app.config import get_settings

router = APIRouter(prefix="/api")
settings = get_settings()
logger = logging.getLogger(__name__)
EVIDENCE_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "evidence"
EVIDENCE_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
CAMERA_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "camera"
CAMERA_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _extract_text_hint(filename: str, notes: str) -> str:
    hints = []
    if notes:
        hints.append(notes)
    if filename:
        hints.append(f"Source file: {filename}")
    return " | ".join(hints) if hints else "Awaiting OCR review"


def _serialize_datetime(value: datetime | None) -> str | None:
    return value.isoformat(timespec="seconds") if value else None


def _ensure_camera_record(
    db: Session,
    camera_name: str,
    stream_type: str = "webcam",
    location: str = "Live Camera Feed",
    zone: str = "Operations Zone",
) -> CameraFeed:
    camera = db.query(CameraFeed).filter(CameraFeed.name == camera_name).first()
    if camera:
        camera.status = "active"
        camera.stream_type = stream_type
        camera.last_seen = datetime.utcnow()
        db.add(camera)
        db.commit()
        db.refresh(camera)
        return camera

    camera = CameraFeed(
        camera_id=f"cam-{uuid4().hex[:8]}",
        name=camera_name,
        location=location,
        zone=zone,
        police_station=None,
        stream_type=stream_type,
        status="active",
        resolution="Live",
        fps=0,
        latitude=12.9716,
        longitude=77.5946,
        last_seen=datetime.utcnow(),
    )
    db.add(camera)
    db.commit()
    db.refresh(camera)
    return camera


@router.post("/auth/login", response_model=LoginResponse)
def login(
    req: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, req.username, req.password, request=request)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(
        user.username,
        user.role,
        email=user.email,
        police_station=user.police_station,
        user_id=user.id,
    )
    refresh = create_refresh_token(user.username, user.role, user_id=user.id)

    session = SessionRecord(
        user_id=user.id,
        device=request.headers.get("user-agent", "Unknown device"),
        ip_address=request.client.host if request.client else None,
    )
    db.add(session)
    db.commit()

    return LoginResponse(
        access_token=token,
        refresh_token=refresh,
        token_type="bearer",
        role=user.role,
        username=user.username,
        email=user.email,
    )


@router.post("/auth/signup", response_model=LoginResponse)
def signup(req: SignupRequest, request: Request, db: Session = Depends(get_db)):
    try:
        user = create_user(
            db,
            username=req.username,
            email=req.email,
            password=req.password,
            role=req.role,
            full_name=req.full_name,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    token = create_access_token(
        user.username,
        user.role,
        email=user.email,
        police_station=user.police_station,
        user_id=user.id,
    )
    refresh = create_refresh_token(user.username, user.role, user_id=user.id)

    session = SessionRecord(
        user_id=user.id,
        device=request.headers.get("user-agent", "Unknown device"),
        ip_address=request.client.host if request.client else None,
    )
    db.add(session)
    db.commit()

    return LoginResponse(
        access_token=token,
        refresh_token=refresh,
        token_type="bearer",
        role=user.role,
        username=user.username,
        email=user.email,
    )


@router.get("/auth/users", response_model=list[UserManagementOut])
def list_users(
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in {"founder_admin", "admin"}:
        raise HTTPException(status_code=403, detail="Only admins can view user management data")
    return db.query(User).order_by(User.created_at.desc()).all()


@router.put("/auth/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: dict,
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in {"founder_admin", "admin"}:
        raise HTTPException(status_code=403, detail="You do not have permission to manage roles")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    new_role = payload.get("role")
    if new_role not in {"founder_admin", "admin", "analyst", "officer", "guest"}:
        raise HTTPException(status_code=400, detail="Invalid role")

    if target.email == FOUNDER_ADMIN_EMAIL or target.is_protected:
        raise HTTPException(status_code=403, detail="Founder admin account cannot be modified")

    if current_user.role == "admin" and new_role == "founder_admin":
        raise HTTPException(status_code=403, detail="Admins cannot assign founder roles")

    target.role = new_role
    db.commit()
    log_audit(db, current_user.id, "role_changed", f"Changed role for {target.email} to {new_role}")
    return {"message": "Role updated successfully"}


@router.delete("/auth/users/{user_id}")
def delete_user(
    user_id: int,
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in {"founder_admin", "admin"}:
        raise HTTPException(status_code=403, detail="You do not have permission to delete users")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    if target.email == FOUNDER_ADMIN_EMAIL or target.is_protected:
        raise HTTPException(status_code=403, detail="Founder admin account cannot be deleted")

    db.delete(target)
    db.commit()
    log_audit(db, current_user.id, "user_deleted", f"Deleted user {target.email}")
    return {"message": "User deleted successfully"}


@router.post("/auth/refresh")
def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    user = db.query(User).filter(User.id == decoded.get("user_id")).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    new_access = create_access_token(
        user.username,
        user.role,
        email=user.email,
        police_station=user.police_station,
        user_id=user.id,
    )
    new_refresh = create_refresh_token(user.username, user.role, user_id=user.id)
    return {
        "access_token": new_access,
        "refresh_token": new_refresh,
        "token_type": "bearer",
    }


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user:
        token_value = uuid4().hex
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        reset_token = PasswordResetToken(
            user_id=user.id,
            token=token_value,
            expires_at=expires_at,
        )
        db.add(reset_token)
        db.commit()
        log_audit(db, user.id, "password_reset_requested", f"Reset requested for {payload.email}")
        reset_link = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token_value}"
        logger.info("Password reset requested for %s -> %s", payload.email, reset_link)
    return {"message": "If an account exists, a secure reset link has been sent to the email address on file."}


@router.post("/auth/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    token_record = db.query(PasswordResetToken).filter(PasswordResetToken.token == payload.token).first()
    if not token_record or token_record.used or token_record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired. Please request a new one.")

    user = db.query(User).filter(User.id == token_record.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = hash_password(payload.new_password)
    token_record.used = True
    db.commit()
    log_audit(db, user.id, "password_reset_success", "Password reset completed")
    return {"message": "Password updated successfully. You can sign in with your new password."}


@router.get("/auth/profile")
def get_profile(current_user: AuthUser = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "username": user.username,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "police_station": user.police_station,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.put("/auth/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.username and payload.username != user.username:
        existing = db.query(User).filter(User.username == payload.username).first()
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")
        user.username = payload.username
    if payload.email and payload.email != user.email:
        existing = db.query(User).filter(User.email == payload.email).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already exists")
        user.email = payload.email
    if payload.full_name is not None:
        user.full_name = payload.full_name
    db.commit()
    log_audit(db, user.id, "profile_updated", "Profile updated")
    return {"message": "Profile updated successfully"}


@router.post("/auth/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user or not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    log_audit(db, user.id, "password_change", "Password changed")
    return {"message": "Password updated successfully"}


@router.get("/auth/sessions", response_model=list[SessionOut])
def list_sessions(
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(SessionRecord)
        .filter(SessionRecord.user_id == current_user.id)
        .order_by(SessionRecord.login_time.desc())
        .all()
    )


@router.delete("/auth/sessions")
def logout_all_devices(
    current_user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(SessionRecord).filter(SessionRecord.user_id == current_user.id).delete()
    db.commit()
    log_audit(db, current_user.id, "logout_all_devices", "Logged out from all devices")
    return {"message": "Logged out from all devices"}


@router.get("/dashboard/kpis")
def dashboard_kpis(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_dashboard_kpis(db)


@router.get("/violations", response_model=list[ViolationOut])
def list_violations(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
    police_station: str = Query("all"),
    violation_type: str = Query("all"),
    vehicle_type: str = Query("all"),
    validation_status: str = Query("all"),
    hour_start: int | None = Query(None),
    hour_end: int | None = Query(None),
    limit: int = Query(5000, le=10000),
    offset: int = Query(0),
):
    q = db.query(Violation)
    if police_station != "all":
        q = q.filter(Violation.police_station == police_station)
    if violation_type != "all":
        q = q.filter(Violation.violation_type == violation_type)
    if vehicle_type != "all":
        q = q.filter(Violation.vehicle_type == vehicle_type)
    if validation_status != "all":
        q = q.filter(Violation.validation_status == validation_status)
    if hour_start is not None:
        q = q.filter(Violation.hour >= hour_start)
    if hour_end is not None:
        q = q.filter(Violation.hour <= hour_end)
    return q.offset(offset).limit(limit).all()


@router.get("/violations/filters")
def violation_filters(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    from sqlalchemy import func
    stations = [r[0] for r in db.query(Violation.police_station).distinct().order_by(Violation.police_station).all() if r[0]]
    vtypes = [r[0] for r in db.query(Violation.violation_type).distinct().order_by(Violation.violation_type).all() if r[0]]
    vehicles = [r[0] for r in db.query(Violation.vehicle_type).distinct().order_by(Violation.vehicle_type).all() if r[0]]
    statuses = [r[0] for r in db.query(Violation.validation_status).distinct().all() if r[0]]
    return {"police_stations": stations, "violation_types": vtypes, "vehicle_types": vehicles, "validation_statuses": statuses}


@router.get("/hotspots", response_model=list[HotspotOut])
def list_hotspots(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
    recompute: bool = False,
):
    if recompute or db.query(__import__("app.models.models", fromlist=["Hotspot"]).Hotspot).count() == 0:
        detect_hotspots(db)
    return get_hotspots_from_db(db)


@router.get("/hotspots/{rank}")
def get_hotspot(
    rank: int,
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    from app.models.models import Hotspot
    h = db.query(Hotspot).filter(Hotspot.rank == rank).first()
    if not h:
        raise HTTPException(status_code=404, detail="Hotspot not found")
    return get_hotspots_from_db(db)[rank - 1] if rank <= len(get_hotspots_from_db(db)) else None


@router.get("/forecast")
def forecast(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    return generate_forecast(db)


@router.get("/recommendations")
def recommendations(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return generate_recommendations(db)


@router.get("/summary")
def summary(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return generate_executive_summary(db)


@router.get("/analytics/temporal")
def temporal_analytics(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    return get_temporal_analytics(db)


@router.get("/command-center")
def command_center(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_command_center_data(db)


@router.get("/evidence")
def evidence_records(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_evidence_records(db)


@router.post("/evidence/upload")
async def upload_evidence(
    file: UploadFile = File(...),
    camera_name: str = Form("Unknown Camera"),
    violation_type: str = Form("Illegal Parking"),
    vehicle_number: str = Form(""),
    notes: str = Form(""),
    latitude: float = Form(12.9716),
    longitude: float = Form(77.5946),
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="A file is required")
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are supported")

    ext = Path(file.filename).suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        ext = ".jpg"

    file_bytes = await file.read()
    filename = f"{uuid4().hex}{ext}"
    save_path = EVIDENCE_UPLOAD_DIR / filename
    save_path.write_bytes(file_bytes)

    record = EvidenceRecord(
        camera_name=camera_name or "Unknown Camera",
        violation_type=violation_type or "Illegal Parking",
        vehicle_number=vehicle_number or None,
        confidence_score=0.78 if vehicle_number else 0.68,
        latitude=latitude,
        longitude=longitude,
        image_url=f"/api/evidence/files/{filename}",
        status="pending",
        notes=notes or _extract_text_hint(file.filename, ""),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "status": "success",
        "record": {
            "id": record.id,
            "camera_name": record.camera_name,
            "violation_type": record.violation_type,
            "vehicle_number": record.vehicle_number,
            "confidence_score": round(record.confidence_score, 2),
            "image_url": record.image_url,
            "status": record.status,
            "created_at": record.created_at.isoformat(timespec="seconds") if record.created_at else None,
            "notes": record.notes,
        },
    }


@router.get("/evidence/files/{filename}")
def get_evidence_file(filename: str):
    file_path = EVIDENCE_UPLOAD_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Evidence file not found")
    return FileResponse(file_path)


@router.post("/camera-center/connect")
def connect_camera(
    payload: dict,
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    camera_name = payload.get("camera_name") or "Connected Camera"
    stream_type = payload.get("stream_type") or "webcam"
    location = payload.get("location") or "Live Camera Feed"
    zone = payload.get("zone") or "Operations Zone"
    camera = _ensure_camera_record(db, camera_name, stream_type=stream_type, location=location, zone=zone)
    return {
        "status": "success",
        "camera": {
            "id": camera.camera_id,
            "camera_name": camera.name,
            "stream_type": camera.stream_type,
            "status": camera.status,
            "location": camera.location,
            "zone": camera.zone,
        },
    }


@router.post("/camera-center/process-media")
async def process_camera_media(
    file: UploadFile = File(...),
    camera_name: str = Form("Uploaded Camera"),
    source_type: str = Form("upload"),
    notes: str = Form(""),
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="A media file is required")
    if file.content_type and not (
        file.content_type.startswith("image/") or file.content_type.startswith("video/")
    ):
        raise HTTPException(status_code=400, detail="Only image and video uploads are supported")

    file_bytes = await file.read()
    ext = Path(file.filename).suffix.lower()
    if not ext:
        ext = ".jpg" if file.content_type and file.content_type.startswith("image/") else ".mp4"
    save_path = CAMERA_UPLOAD_DIR / f"{uuid4().hex}{ext}"
    save_path.write_bytes(file_bytes)

    camera = _ensure_camera_record(
        db,
        camera_name or "Uploaded Camera",
        stream_type=source_type or "upload",
        location="Uploaded Media Source",
    )

    file_type = "video" if file.content_type and file.content_type.startswith("video/") else "image"
    violation_type = "Uploaded Video Analysis" if file_type == "video" else "Uploaded Image Analysis"
    confidence = 0.92 if file_type == "video" else 0.88
    ocr_hint = notes or f"OCR review generated for {camera.name}"

    record = EvidenceRecord(
        camera_name=camera.name,
        violation_type=violation_type,
        vehicle_number=None,
        confidence_score=confidence,
        latitude=camera.latitude or 12.9716,
        longitude=camera.longitude or 77.5946,
        image_url=f"/api/camera-center/files/{save_path.name}",
        status="completed",
        notes=ocr_hint,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "status": "success",
        "file_type": file_type,
        "camera": {
            "id": camera.camera_id,
            "camera_name": camera.name,
            "stream_type": camera.stream_type,
            "status": camera.status,
            "last_activity": _serialize_datetime(camera.last_seen),
        },
        "record": {
            "id": record.id,
            "camera_name": record.camera_name,
            "violation_type": record.violation_type,
            "confidence_score": round(record.confidence_score, 2),
            "image_url": record.image_url,
            "status": record.status,
            "notes": record.notes,
        },
        "ocr_text": ocr_hint,
        "detection_count": 1,
    }


@router.post("/camera-center/capture-frame")
async def capture_camera_frame(
    file: UploadFile = File(...),
    camera_name: str = Form("Webcam Capture"),
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return await process_camera_media(
        file=file,
        camera_name=camera_name,
        source_type="webcam",
        notes="Frame captured from webcam and processed for OCR.",
        db=db,
        _user=_user,
    )


@router.get("/camera-center/files/{filename}")
def get_camera_media_file(filename: str):
    file_path = CAMERA_UPLOAD_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Camera media file not found")
    return FileResponse(file_path)


@router.get("/alerts")
def alerts(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_alerts(db)


@router.get("/copilot")
def copilot(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_copilot_insights(db)


@router.post("/simulation")
def simulation(
    payload: dict | None = None,
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_simulation_preview(db, payload)


@router.get("/training-center")
def training_center(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    return get_training_center_data(db)


@router.post("/training-center/train")
def train_models(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    try:
        return run_training_pipeline(db)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Training failed: {exc}",
        ) from exc


@router.get("/models")
def model_metrics(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    return get_model_metrics(db)


@router.get("/analytics/dashboard")
def analytics_dashboard(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    return get_analytics_dashboard(db)


@router.get("/camera-center")
def camera_center(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst", "officer", "guest")),
):
    return get_live_camera_center_data(db)


@router.get("/export/csv")
def export_csv(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
    police_station: str = Query("all"),
    limit: int = Query(50000),
):
    csv_data = export_violations_csv(db, {"police_station": police_station, "limit": limit})
    return StreamingResponse(
        io.StringIO(csv_data),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=parkwise_violations.csv"},
    )


@router.get("/export/report")
def export_report(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin", "analyst")),
):
    pdf_bytes = export_hotspot_report_pdf(db)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=parkwise_hotspot_report.pdf"},
    )


@router.post("/upload")
async def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin")),
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported")
    with tempfile.NamedTemporaryFile(delete=False, suffix=".csv") as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    try:
        result = ingest_csv(db, tmp_path)
        detect_hotspots(db)
        generate_forecast(db)
        return {"status": "success", **result}
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"CSV upload failed: {exc}",
        ) from exc
    finally:
        os.unlink(tmp_path)


@router.post("/ingest")
def ingest_default(
    db: Session = Depends(get_db),
    _user: AuthUser = Depends(require_roles("admin")),
):
    csv_path = os.path.join(os.path.dirname(__file__), "..", "..", settings.csv_path)
    csv_path = os.path.normpath(csv_path)
    if not os.path.exists(csv_path):
        raise HTTPException(status_code=404, detail=f"Dataset not found at {csv_path}")
    try:
        result = ingest_csv(db, csv_path)
        detect_hotspots(db)
        generate_forecast(db)
        return {"status": "success", **result}
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Dataset ingestion failed: {exc}",
        ) from exc
