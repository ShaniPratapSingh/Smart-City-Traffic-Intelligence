from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    app_name: str = Field(default="ParkWise AI")
    database_url: str = Field(default="postgresql://shanipratapsingh@/parkwise_ai", alias="DATABASE_URL")
    jwt_secret: str = Field(default="parkwise-dev-secret-change-in-production", alias="JWT_SECRET")
    secret_key: str = Field(default="parkwise-dev-secret-change-in-production", alias="SECRET_KEY")
    algorithm: str = Field(default="HS256", alias="ALGORITHM")
    access_token_expire_minutes: int = Field(default=480, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    csv_path: str = Field(default="../data/jan_to_may_police_violation.csv", alias="CSV_PATH")
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://localhost:3000"],
        alias="CORS_ORIGINS",
    )
    frontend_url: str = Field(default="http://localhost:5173", alias="FRONTEND_URL")
    openai_api_key: str | None = Field(default=None, alias="OPENAI_API_KEY")
    gemini_api_key: str | None = Field(default=None, alias="GEMINI_API_KEY")
    groq_api_key: str | None = Field(default=None, alias="GROQ_API_KEY")
    mapmyindia_api_key: str | None = Field(default=None, alias="MAPMYINDIA_API_KEY")
    mapmyindia_client_id: str | None = Field(default=None, alias="MAPMYINDIA_CLIENT_ID")
    mapmyindia_client_secret: str | None = Field(default=None, alias="MAPMYINDIA_CLIENT_SECRET")


@lru_cache
def get_settings() -> Settings:
    return Settings()
