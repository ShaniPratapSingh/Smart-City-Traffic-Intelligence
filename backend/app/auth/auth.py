from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional
import re

import bcrypt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.models import AuditLog, PasswordResetToken, SessionRecord, User

settings = get_settings()
JWT_SECRET = settings.jwt_secret or settings.secret_key
security = HTTPBearer(auto_error=False)

ALLOWED_SIGNUP_ROLES = {"officer", "analyst", "admin"}
ALLOWED_ROLE_VALUES = {"founder_admin", "admin", "analyst", "officer", "guest"}
FOUNDER_ADMIN_EMAIL = "shanisingh200022@gmail.com"
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

DEMO_USERS = {
    "admin": {"password": "admin123", "role": "admin", "email": "admin@parkwise.gov", "police_station": None},
    "analyst": {"password": "analyst123", "role": "analyst", "email": "analyst@parkwise.gov", "police_station": None},
    "officer": {"password": "officer123", "role": "officer", "email": "officer@parkwise.gov", "police_station": "Madiwala"},
    "guest": {"password": "guest123", "role": "guest", "email": "guest@parkwise.gov", "police_station": None},
}

MEMORY_USERS: dict[str, "AuthUser"] = {}


@dataclass
class AuthUser:
    username: str
    email: str
    role: str
    police_station: Optional[str] = None
    id: Optional[int] = None


class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    username: str


class LoginRequest(BaseModel):
    username: str
    password: str


class SignupRequest(BaseModel):
    username: str
    email: str
    password: str
    role: str = "officer"
    full_name: str | None = None


def _password_bytes(password: str) -> bytes:
    return password.encode("utf-8")[:72]


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_password_bytes(plain), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("utf-8")


def _is_strong_password(password: str) -> bool:
    return (
        len(password) >= 8 and
        re.search(r"[A-Z]", password) is not None and
        re.search(r"[a-z]", password) is not None and
        re.search(r"\d", password) is not None and
        re.search(r"[^A-Za-z0-9]", password) is not None
    )


def _is_email(value: str) -> bool:
    return bool(EMAIL_REGEX.fullmatch(value.strip()))


def create_access_token(username: str, role: str, email: str = "", police_station: Optional[str] = None, user_id: Optional[int] = None) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": username,
        "role": role,
        "email": email,
        "police_station": police_station,
        "user_id": user_id,
        "exp": expire,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=settings.algorithm)


def create_refresh_token(username: str, role: str, user_id: Optional[int] = None) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    payload = {"sub": username, "role": role, "user_id": user_id, "exp": expire, "type": "refresh"}
    return jwt.encode(payload, JWT_SECRET, algorithm=settings.algorithm)


def _normalize_role(role: str) -> str:
    return role.strip().lower()


def _is_founder_email(email: str) -> bool:
    return email.strip().lower() == FOUNDER_ADMIN_EMAIL


def _validate_signup_role(role: str) -> str:
    normalized = _normalize_role(role)
    if normalized not in ALLOWED_SIGNUP_ROLES:
        raise ValueError("Only 'officer', 'analyst', and 'admin' roles can be created during signup")
    return normalized


def _resolve_signup_role(role: str, email: str) -> str:
    normalized = _validate_signup_role(role)
    if normalized == "admin" and _is_founder_email(email):
        return "founder_admin"
    return normalized


def _is_founder_role(role: str) -> bool:
    return _normalize_role(role) == "founder_admin"


def _is_protected_user(user: User) -> bool:
    return bool(user.is_protected) or _is_founder_role(user.role)


def _to_auth_user(user_obj: User | AuthUser) -> AuthUser:
    return AuthUser(
        id=getattr(user_obj, "id", None),
        username=user_obj.username,
        email=user_obj.email,
        role=user_obj.role,
        police_station=getattr(user_obj, "police_station", None),
    )


def log_audit(db: Optional[Session], user_id: Optional[int], action: str, details: Optional[str] = None, ip_address: Optional[str] = None):
    if db is None:
        return
    try:
        db.add(AuditLog(user_id=user_id, action=action, details=details, ip_address=ip_address))
        db.commit()
    except SQLAlchemyError:
        db.rollback()


def _is_account_locked(user: User) -> bool:
    return user.locked_until is not None and user.locked_until > datetime.now(timezone.utc)


def _record_failed_attempt(db: Session, user: User):
    user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
    if user.failed_login_attempts >= 5:
        user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.commit()


def _reset_failed_attempts(db: Session, user: User):
    user.failed_login_attempts = 0
    user.locked_until = None
    db.commit()


def _find_user_by_login(db: Session, login_value: str) -> Optional[User]:
    value = login_value.strip()
    if _is_email(value):
        return db.query(User).filter(User.email == value).first()
    return db.query(User).filter(User.username == value).first()


def _get_demo_user(login_value: str) -> Optional[tuple[str, dict]]:
    value = login_value.strip().lower()
    for username, config in DEMO_USERS.items():
        if value in {username, config["email"]}:
            return username, config
    return None


def authenticate_user(db: Optional[Session], username: str, password: str, request: Optional[Request] = None) -> Optional[AuthUser]:
    if db is None:
        return None

    try:
        db_user = _find_user_by_login(db, username)
        if db_user is None:
            demo_match = _get_demo_user(username)
            if demo_match is not None:
                demo_username, demo_config = demo_match
                if password == demo_config["password"]:
                    log_audit(db, None, "login_success", f"Successful demo login for {demo_username}", request.client.host if request else None)
                    return AuthUser(
                        id=None,
                        username=demo_username,
                        email=demo_config["email"],
                        role=demo_config["role"],
                        police_station=demo_config["police_station"],
                    )
            log_audit(db, None, "login_failure", f"Unknown login: {username}", request.client.host if request else None)
            return None

        if db_user.is_active is False:
            log_audit(db, db_user.id, "login_failure", "Account inactive", request.client.host if request else None)
            return None

        if _is_account_locked(db_user):
            log_audit(db, db_user.id, "login_failure", "Account locked", request.client.host if request else None)
            return None

        if verify_password(password, db_user.hashed_password):
            _reset_failed_attempts(db, db_user)
            log_audit(db, db_user.id, "login_success", "Successful login", request.client.host if request else None)
            return _to_auth_user(db_user)

        _record_failed_attempt(db, db_user)
        log_audit(db, db_user.id, "login_failure", "Invalid password", request.client.host if request else None)
        return None
    except SQLAlchemyError:
        return None


def create_user(
    db: Optional[Session],
    username: str,
    email: str,
    password: str,
    role: str = "officer",
    full_name: Optional[str] = None,
    organization: Optional[str] = None,
    department: Optional[str] = None,
    reason: Optional[str] = None,
) -> AuthUser:
    if not username or not email or not password:
        raise ValueError("All fields are required")
    if not _is_strong_password(password):
        raise ValueError("Password must be at least 8 characters with uppercase, lowercase, number, and special character")

    normalized_role = _resolve_signup_role(role, email)

    if db is not None:
        try:
            existing = db.query(User).filter((User.username == username) | (User.email == email)).first()
            if existing:
                raise ValueError("Username or email already exists")
            user = User(
                username=username,
                email=email,
                full_name=full_name or None,
                hashed_password=hash_password(password),
                role=normalized_role,
                police_station=None,
                organization=organization,
                department=department,
                reason=reason,
                is_active=True,
                is_protected=normalized_role == "founder_admin",
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            log_audit(db, user.id, "signup_success", f"User created: {username} with role={normalized_role}")
            return _to_auth_user(user)
        except SQLAlchemyError:
            db.rollback()
            raise ValueError("Unable to create user")

    if username in MEMORY_USERS or any(u.email == email for u in MEMORY_USERS.values()):
        raise ValueError("Username or email already exists")

    user = AuthUser(username=username, email=email, role=normalized_role)
    MEMORY_USERS[username] = user
    return user


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[settings.algorithm])
    except Exception:
        return None


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> AuthUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Missing or invalid authentication credentials")

    payload = decode_token(credentials.credentials)
    if not payload or not payload.get("sub") or not payload.get("role"):
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    return AuthUser(
        id=payload.get("user_id"),
        username=payload["sub"],
        email=payload.get("email", ""),
        role=payload.get("role", ""),
        police_station=payload.get("police_station"),
    )


def require_roles(*roles: str):
    def dependency(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if current_user.role not in roles:
            raise HTTPException(status_code=403, detail="You do not have permission to access this resource")
        return current_user

    return dependency
