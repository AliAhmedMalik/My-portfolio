"""Runtime configuration. Every value can be set through an environment variable or backend/.env."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

INSECURE_SECRET = "change-me-in-production-this-is-not-a-secret"


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"  # "production" turns on the start-up safety checks
    database_url: str = "postgresql+psycopg://supplier360:supplier360@localhost:5432/supplier360"
    secret_key: str = INSECURE_SECRET
    session_hours: int = 8
    cookie_secure: bool = False  # must be true behind HTTPS
    allowed_origins: str = ""  # comma separated; empty when the API serves the frontend itself
    upload_dir: Path = Path("storage")
    max_upload_mb: int = 10
    frontend_dist: Path = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    alert_interval_minutes: int = 60  # 0 disables the background alert scan

    max_failed_logins: int = 5
    lockout_minutes: int = 15

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "supplier360@localhost"
    smtp_starttls: bool = True
    public_url: str = "http://localhost:8000"

    anthropic_api_key: str = ""
    ai_model: str = "claude-opus-5-6"

    def check(self) -> None:
        if self.environment == "production":
            if self.secret_key == INSECURE_SECRET or len(self.secret_key) < 32:
                raise RuntimeError("SECRET_KEY must be a random value of at least 32 characters in production.")
            if not self.cookie_secure:
                raise RuntimeError("COOKIE_SECURE must be true in production; serve the application over HTTPS.")


config = Config()
