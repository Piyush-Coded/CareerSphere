"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Typed application settings. All secrets come from the environment."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CareerSphere API"
    app_version: str = "1.0.0"
    environment: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"

    secret_key: str = Field(min_length=32)
    access_token_expire_minutes: int = Field(default=30, ge=5, le=1440)
    refresh_token_expire_days: int = Field(default=7, ge=1, le=90)
    cookie_secure: bool = False
    cookie_domain: str | None = None
    refresh_cookie_name: str = "careersphere_refresh"

    database_url: str
    test_database_url: str | None = None

    cors_origins: str = "http://localhost:5173"
    frontend_url: str = "http://localhost:5173"
    enable_docs: bool = True
    log_level: str = "INFO"

    upload_dir: Path = Path("uploads")
    max_upload_mb: int = Field(default=5, ge=1, le=20)

    storage_backend: Literal["local", "r2"] = "local"
    r2_account_id: str | None = None
    r2_bucket: str | None = None
    r2_access_key_id: str | None = None
    r2_secret_access_key: str | None = None
    r2_endpoint_url: str | None = None

    rate_limit_per_minute: int = Field(default=10, ge=1, le=1000)

    ai_provider: Literal["local", "openai"] = "local"
    ai_api_key: str | None = None
    ai_base_url: str = "https://api.openai.com/v1"
    ai_model: str = "gpt-4o-mini"
    ai_timeout_seconds: float = Field(default=20.0, gt=0, le=120)

    seed_demo_password: str | None = None

    @field_validator("database_url", "test_database_url")
    @classmethod
    def normalize_database_url(cls, value: str | None) -> str | None:
        if not value:
            return value
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg://", 1)
        if value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        return value

    @field_validator("secret_key")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        weak_markers = ("change-me", "replace-with", "secret", "changeme")
        if any(marker in value.lower() for marker in weak_markers):
            raise ValueError("SECRET_KEY must be a unique random value, not a placeholder")
        return value

    @model_validator(mode="after")
    def validate_production(self) -> "Settings":
        if self.environment == "production":
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production")
            if "*" in self.cors_origins:
                raise ValueError("Wildcard CORS is not allowed in production")
            if self.ai_provider == "openai" and not self.ai_api_key:
                raise ValueError("AI_API_KEY is required when AI_PROVIDER=openai")
        return self

    @model_validator(mode="after")
    def validate_storage(self) -> "Settings":
        if self.storage_backend == "r2":
            if not self.r2_bucket:
                raise ValueError("R2_BUCKET is required when STORAGE_BACKEND=r2")
            if not self.r2_endpoint_url and not self.r2_account_id:
                raise ValueError("R2_ACCOUNT_ID is required when STORAGE_BACKEND=r2")
            if not self.r2_access_key_id or not self.r2_secret_access_key:
                raise ValueError("R2 credentials are required when STORAGE_BACKEND=r2")
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def upload_path(self) -> Path:
        return self.upload_dir if self.upload_dir.is_absolute() else BASE_DIR / self.upload_dir

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
