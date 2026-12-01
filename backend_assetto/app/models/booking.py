"""'Agendar conversa' booking requests."""

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPkMixin


class BookingRequest(Base, UUIDPkMixin, TimestampMixin):
    __tablename__ = "booking_requests"

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    company: Mapped[str | None] = mapped_column(String(160), nullable=True)
    preferred_datetime_text: Mapped[str | None] = mapped_column(String(200), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    # "pending" | "contacted" | "scheduled" | "cancelled"
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    notified: Mapped[bool] = mapped_column(default=False, nullable=False)
