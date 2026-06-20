from datetime import datetime
from typing import Optional

try:
    from pydantic import BaseModel
except Exception:  # pragma: no cover - fallback when pydantic is not installed (e.g. editor/linter)
    # Minimal fallback so the module can be imported when pydantic isn't available.
    class BaseModel:  # type: ignore
        class Config:  # type: ignore
            pass


class ViolationOut(BaseModel):
    id: str
    latitude: float
    longitude: float
    location: Optional[str] = None
    vehicle_type: Optional[str] = None
    violation_type: Optional[str] = None
    violation_types: Optional[list] = None
    police_station: Optional[str] = None
    junction_name: Optional[str] = None
    validation_status: Optional[str] = None
    created_datetime: Optional[datetime] = None
    hour: Optional[int] = None
    is_peak_hour: Optional[bool] = None

    class Config:
        from_attributes = True


class HotspotOut(BaseModel):
    rank: int
    cluster_id: int
    latitude: float
    longitude: float
    junction_name: Optional[str]
    police_station: Optional[str]
    total_violations: int
    density_score: float
    recurrence_score: float
    risk_score: float
    priority_score: float
    congestion_impact: float
    impact_category: str
    peak_hour_start: Optional[int]
    peak_hour_end: Optional[int]
    top_violation_types: Optional[list]
    factor_breakdown: Optional[list]
    suggested_action: Optional[str]


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str
    role: str
    username: str
    email: str


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
    confirm_password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
    confirm_password: str


class ProfileUpdateRequest(BaseModel):
    username: Optional[str] = None
    email: Optional[str] = None
    full_name: Optional[str] = None


class SessionOut(BaseModel):
    id: int
    login_time: datetime
    last_activity: datetime
    device: Optional[str] = None
    ip_address: Optional[str] = None

    class Config:
        from_attributes = True


class UserManagementOut(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str] = None
    role: str
    organization: Optional[str] = None
    department: Optional[str] = None
    reason: Optional[str] = None
    is_active: bool
    is_protected: bool
    created_at: datetime

    class Config:
        from_attributes = True
