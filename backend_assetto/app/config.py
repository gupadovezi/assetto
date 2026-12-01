"""Application settings, loaded from environment variables / .env."""

from functools import lru_cache

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Assetto Backend"
    environment: str = "development"
    debug: bool = True

    cors_origins: str = "http://localhost:3000"

    database_url: str = Field(
        default="postgresql+psycopg://assetto:assetto@localhost:5432/assetto",
        validation_alias=AliasChoices("DATABASE_URL", "POSTGRES_URL"),
    )

    admin_api_key: str = "change-me"
    supabase_url: str = "https://lylghepdaxowlvwrkrtv.supabase.co"
    supabase_publishable_key: str = ""
    supabase_secret_key: str = ""
    admin_redirect_url: str = "https://assetto-three.vercel.app/admin"

    email_provider: str = "console"  # "console" | "resend"
    resend_api_key: str = ""
    notify_to_email: str = "contato@assetto.com.br"
    notify_from_email: str = "no-reply@assetto.com.br"

    booking_scheduling_link: str = ""

    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, url: str) -> str:
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                url = "postgresql+psycopg://" + url.removeprefix(prefix)
                break
        parsed = make_url(url)
        if parsed.query.get("workaround") == "supabase-pooler.vercel":
            return parsed.difference_update_query(["workaround"]).render_as_string(
                hide_password=False
            )
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
