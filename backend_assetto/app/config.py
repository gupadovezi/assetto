"""Application settings, loaded from environment variables / .env."""

from functools import lru_cache
from urllib.parse import urlsplit

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

DEFAULT_CONTACT_EMAIL = "contato@assettotech.com.br"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Assetto Backend"
    environment: str = "production"
    vercel: bool = False

    cors_origins: str = ""

    database_url: str = Field(
        default="postgresql+psycopg://assetto:assetto@localhost:5432/assetto",
        validation_alias=AliasChoices("DATABASE_URL", "POSTGRES_URL"),
    )

    admin_api_key: str = Field(default="", repr=False)
    supabase_url: str = "https://lylghepdaxowlvwrkrtv.supabase.co"
    supabase_publishable_key: str = ""
    supabase_secret_key: str = ""
    admin_redirect_url: str = "https://assetto-three.vercel.app/admin"

    email_provider: str = "console"  # "console" | "resend"
    resend_api_key: str = ""
    notify_to_email: str = DEFAULT_CONTACT_EMAIL
    notify_from_email: str = "no-reply@assettotech.com.br"

    booking_scheduling_link: str = ""
    public_instagram_url: str = ""
    public_site_url: str = "https://assettotech.com.br"

    @property
    def development_admin_auth_enabled(self) -> bool:
        return (
            self.environment == "development"
            and not self.vercel
            and len(self.admin_api_key.strip()) >= 32
            and self.admin_api_key != "change-me-to-a-long-random-secret"
        )

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        for origin in filter(None, (item.strip() for item in value.split(","))):
            url = urlsplit(origin)
            if (
                url.scheme not in ("http", "https")
                or not url.hostname
                or url.username is not None
                or url.path
                or any(char.isspace() or char in "*?#\\" for char in origin)
            ):
                raise ValueError("CORS_ORIGINS must contain explicit HTTP(S) origins.")
        return value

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
