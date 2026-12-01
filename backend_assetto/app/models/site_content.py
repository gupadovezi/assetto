from sqlalchemy import CheckConstraint, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class SiteContentRecord(Base):
    __tablename__ = "site_content"
    __table_args__ = (CheckConstraint("id = 1", name="ck_site_content_singleton"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320))
    phone: Mapped[str] = mapped_column(String(40))
    about: Mapped[str] = mapped_column(Text)
