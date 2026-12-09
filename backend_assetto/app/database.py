"""SQLAlchemy engine/session setup."""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings

settings = get_settings()

# `pool_pre_ping` avoids stale-connection errors after DB idles/restarts.
database_url = make_url(settings.database_url)
if (
    settings.environment == "production"
    and (database_url.host or "").endswith(".pooler.supabase.com")
    and database_url.port in (None, 5432)
):
    # Use Supavisor's transaction endpoint for short-lived serverless requests.
    database_url = database_url.set(port=6543)
uses_transaction_pooler = database_url.port == 6543 and (
    database_url.host or ""
).endswith(".supabase.com")
if uses_transaction_pooler:
    engine = create_engine(
        database_url, poolclass=NullPool, connect_args={"prepare_threshold": None}
    )
elif database_url.get_backend_name() == "postgresql" and settings.environment == "production":
    # Serverless workers must release connections rather than retain idle sessions.
    engine = create_engine(database_url, poolclass=NullPool)
else:
    engine = create_engine(database_url, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a DB session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
