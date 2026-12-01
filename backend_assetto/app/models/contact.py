"""Contact / lead capture (the site's contact form and 'Agendar conversa' CTA)."""

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPkMixin


class ContactLead(Base, UUIDPkMixin, TimestampMixin):
    __tablename__ = "contact_leads"

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    company: Mapped[str | None] = mapped_column(String(160), nullable=True)
    # e.g. "Soluções com IA", "Criação de Sites" — matches the services mega-menu.
    service_interest: Mapped[str | None] = mapped_column(String(160), nullable=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    # Which CTA/source triggered this lead: "contact_form" | "schedule_cta" etc.
    source: Mapped[str] = mapped_column(String(60), default="contact_form", nullable=False)
    notified: Mapped[bool] = mapped_column(default=False, nullable=False)
