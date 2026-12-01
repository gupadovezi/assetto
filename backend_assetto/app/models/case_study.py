"""Case studies (the 'Cases' section — e.g. 'Agente de agendamento no WhatsApp')."""

from sqlalchemy import Boolean, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampMixin, UUIDPkMixin


class CaseStudy(Base, UUIDPkMixin, TimestampMixin):
    __tablename__ = "case_studies"

    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    client_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    # Matches the services taxonomy shown in the mega menu, e.g. "Automações de Processos".
    service_category: Mapped[str] = mapped_column(String(160), nullable=False)
    summary: Mapped[str] = mapped_column(String(400), nullable=False)
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    result_metric_label: Mapped[str | None] = mapped_column(String(120), nullable=True)
    result_metric_value: Mapped[str | None] = mapped_column(String(60), nullable=True)
    published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
