from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="ParkWise AI")
    database_url: str = Field(default="postgresql://shanipratapsingh@/parkwise_ai", alias="DATABASE_URL")
    jwt_secret: str = Field(default="parkwise-dev-secret-change-in-production", alias="JWT_SECRET")
    secret_key: str = Field(default="parkwise-dev-secret-change-in-production", alias="SECRET_KEY")
    algorithm: str = Field(default="HS256", alias="ALGORITHM")
    access_token_expire_minutes: int = Field(default=480, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    csv_path: str = Field(default="../data/jan_to_may_police_violation.csv", alias="CSV_PATH")
    cors_origins: list[str] | str = Field(default=["http://localhost:5173", "http://localhost:3000"], alias="CORS_ORIGINS")
    openai_api_key: str | None = Field(default=None, alias="OPENAI_API_KEY")
    gemini_api_key: str | None = Field(default=None, alias="GEMINI_API_KEY")
    groq_api_key: str | None = Field(default=None, alias="GROQ_API_KEY")
    mapmyindia_api_key: str | None = Field(default=None, alias="MAPMYINDIA_API_KEY")
    mapmyindia_client_id: str | None = Field(default=None, alias="MAPMYINDIA_CLIENT_ID")
    mapmyindia_client_secret: str | None = Field(default=None, alias="MAPMYINDIA_CLIENT_SECRET")

    @field_validator("database_url", mode="before")
    @classmethod
    def parse_database_url(cls, v: Any) -> str:
        if isinstance(v, str) and v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql://", 1)
        return v

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> list[str]:
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("[") and v.endswith("]"):
                import json
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [x.strip() for x in v.split(",") if x.strip()]
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
