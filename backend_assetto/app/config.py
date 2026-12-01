"""Application settings, loaded from environment variables / .env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Assetto Backend"
    environment: str = "development"
    debug: bool = True

    cors_origins: str = "http://localhost:3000"

    database_url: str = "postgresql+psycopg://assetto:assetto@localhost:5432/assetto"

    admin_api_key: str = "change-me"

    email_provider: str = "console"  # "console" | "resend"
    resend_api_key: str = ""
    notify_to_email: str = "contato@assetto.com.br"
    notify_from_email: str = "no-reply@assetto.com.br"

    booking_scheduling_link: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
