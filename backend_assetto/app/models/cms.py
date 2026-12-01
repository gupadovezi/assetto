from sqlalchemy import JSON, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class ManagedPage(Base):
    __tablename__ = "managed_pages"

    slug: Mapped[str] = mapped_column(String(100), primary_key=True)
    draft: Mapped[dict] = mapped_column(JSON)
    published: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class MediaImage(Base):
    __tablename__ = "media_images"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    content_type: Mapped[str] = mapped_column(String(30))
    content: Mapped[bytes] = mapped_column(LargeBinary)
