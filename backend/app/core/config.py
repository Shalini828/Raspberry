
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DB_HOST: str
    DB_PORT: int = 5432
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str
     # --- Auth / JWT ---
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "campus-pantry-api"
    JWT_AUDIENCE: str = "campus-pantry-app"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # --- Payment webhook security ---
    PAYMENT_WEBHOOK_SECRET: str | None = None

    # --- Student verification ---
    OTP_EXPIRE_MINUTES: int = 10
    OTP_MAX_ATTEMPTS: int = 5
    MAX_VERIFICATION_ATTEMPTS: int = 5
    VERIFICATION_VALID_DAYS: int = 365
    UPLOAD_DIR: str = "uploads/id_cards"
    MAX_UPLOAD_MB: int = 5
    EMAIL_DEBUG: bool = True   # prototype: return the OTP in the response instead of emailing it
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    TESSERACT_CMD: str | None = None   # full path to tesseract.exe; None = use PATH
    # --- Frontend ---
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
