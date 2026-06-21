from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config import get_settings

settings = get_settings()

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def _seed_demo_users() -> None:
    from app.auth.auth import hash_password
    from app.models.models import User

    demo_accounts = {
        "admin": {
            "password": "admin123",
            "role": "admin",
            "email": "admin@parkwise.gov",
            "police_station": None,
        },
        "analyst": {
            "password": "analyst123",
            "role": "analyst",
            "email": "analyst@parkwise.gov",
            "police_station": None,
        },
        "officer": {
            "password": "officer123",
            "role": "officer",
            "email": "officer@parkwise.gov",
            "police_station": "Madiwala",
        },
        "guest": {
            "password": "guest123",
            "role": "guest",
            "email": "guest@parkwise.gov",
            "police_station": None,
        },
    }

    with SessionLocal() as db:
        existing_usernames = {u.username for u in db.query(User.username).filter(User.username.in_(demo_accounts.keys())).all()}
        if len(existing_usernames) == len(demo_accounts):
            return

        for username, config in demo_accounts.items():
            if db.query(User).filter((User.username == username) | (User.email == config["email"])).first():
                continue
            db.add(
                User(
                    username=username,
                    email=config["email"],
                    hashed_password=hash_password(config["password"]),
                    role=config["role"],
                    police_station=config["police_station"],
                    is_active=True,
                    is_protected=False,
                )
            )
        db.commit()


def _ensure_auth_schema() -> None:
    inspector = inspect(engine)
    if not inspector.has_table("users"):
        return

    with engine.begin() as conn:
        user_columns = {col["name"] for col in inspector.get_columns("users")}
        if "full_name" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN full_name VARCHAR(128)"))
        if "organization" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN organization VARCHAR(128)"))
        if "department" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN department VARCHAR(128)"))
        if "reason" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN reason TEXT"))
        if "is_protected" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN is_protected BOOLEAN DEFAULT FALSE"))
        if "failed_login_attempts" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0"))
        if "locked_until" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN locked_until TIMESTAMPTZ"))
        if "created_at" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW()"))
        if "updated_at" not in user_columns:
            conn.execute(text("ALTER TABLE users ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW()"))

        session_columns = {col["name"] for col in inspector.get_columns("sessions")}
        if "logout_time" not in session_columns:
            conn.execute(text("ALTER TABLE sessions ADD COLUMN logout_time TIMESTAMPTZ"))
        if "device" not in session_columns:
            conn.execute(text("ALTER TABLE sessions ADD COLUMN device TEXT"))
        elif inspector.dialect.name != "sqlite":
            # Some existing databases may still use a short VARCHAR limit that
            # truncates long browser user-agent strings during signup/login.
            conn.execute(text("ALTER TABLE sessions ALTER COLUMN device TYPE TEXT"))


def _ensure_model_schema() -> None:
    inspector = inspect(engine)

    model_columns = {
        "model_metrics": [
            ("mape", "FLOAT"),
            ("cluster_count", "INTEGER"),
            ("noise_count", "INTEGER"),
            ("silhouette_score", "FLOAT"),
        ],
        "model_registry": [
            ("mape", "FLOAT"),
            ("cluster_count", "INTEGER"),
            ("noise_count", "INTEGER"),
            ("silhouette_score", "FLOAT"),
        ],
    }

    for table_name, columns in model_columns.items():
        if not inspector.has_table(table_name):
            continue
        existing_columns = {col["name"] for col in inspector.get_columns(table_name)}
        with engine.begin() as conn:
            for column_name, column_type in columns:
                if column_name not in existing_columns:
                    conn.execute(
                        text(
                            f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_type}"
                        )
                    )


def initialize_db():
    with engine.begin() as conn:
        Base.metadata.create_all(bind=conn)
    _ensure_auth_schema()
    _ensure_model_schema()
    _seed_demo_users()


def get_db():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        yield db
    finally:
        db.close()
