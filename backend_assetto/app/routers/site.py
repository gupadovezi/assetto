"""Public site content and authenticated editing."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import DEFAULT_CONTACT_EMAIL, get_settings
from app.database import get_db
from app.dependencies import require_admin
from app.models.cms import ManagedPage
from app.models.site_content import SiteContentRecord
from app.services.commercial import (
    COMMERCIAL_KEY,
    CommercialChannels,
    published_channels,
)
from app.services.media import lock_media
from app.services.versions import check_revision, journal, record, remember_previous, state

router = APIRouter(prefix="/api/site", tags=["site"])


class SiteContent(BaseModel):
    model_config = {"from_attributes": True, "str_strip_whitespace": True}

    email: EmailStr = DEFAULT_CONTACT_EMAIL
    phone: Annotated[str, StringConstraints(pattern=r"^[0-9+(). -]{0,40}$")] = ""
    about: str = Field(
        default=(
            "A ASSETTO desenvolve soluções de tecnologia, automação "
            "e inteligência artificial para empresas."
        ),
        min_length=1,
        max_length=5000,
    )


class PublicSiteContent(SiteContent):
    instagram: str | None = None
    channels: dict
    channels_published: bool = False


class CommercialUpdate(BaseModel):
    settings: CommercialChannels
    publish: bool = False


@router.get("", response_model=PublicSiteContent, response_model_exclude_none=True)
def read_site(db: Session = Depends(get_db)) -> PublicSiteContent:
    row = db.get(SiteContentRecord, 1)
    content = SiteContent.model_validate(row) if row else SiteContent()
    channels = published_channels(db)
    instagram = channels.instagram_url if channels.instagram_enabled else ""
    values = content.model_dump()
    record = db.get(ManagedPage, COMMERCIAL_KEY)
    configured = bool(record and record.published)
    public_channels = channels.for_public()
    legacy_email = "contato@assetto.com.br"
    if public_channels["email"].casefold() == legacy_email:
        public_channels["email"] = DEFAULT_CONTACT_EMAIL
    if configured:
        values["email"] = public_channels["email"]
        values["phone"] = (
            f"+{channels.whatsapp_country}{channels.whatsapp_area}{channels.whatsapp_number}"
            if channels.whatsapp_enabled
            else ""
        )
    elif values["email"].casefold() == legacy_email:
        values["email"] = DEFAULT_CONTACT_EMAIL
    return PublicSiteContent(
        **values,
        instagram=instagram or None,
        channels=public_channels,
        channels_published=configured,
    )


@router.get("/admin/channels", dependencies=[Depends(require_admin)])
def read_channels(response: Response, db: Session = Depends(get_db)) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    row = db.get(ManagedPage, COMMERCIAL_KEY)
    settings = get_settings()
    return {
        "published": published_channels(db),
        "draft": row.draft if row and row.draft != row.published else None,
        "state": state(row, journal(db, COMMERCIAL_KEY)),
        "notification_configured": (
            settings.email_provider == "resend" and bool(settings.resend_api_key)
        ),
    }


@router.put("/admin/channels", dependencies=[Depends(require_admin)])
def write_channels(
    payload: CommercialUpdate,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> dict:
    values = payload.settings.model_dump()
    lock_media(db)
    row = db.get(ManagedPage, COMMERCIAL_KEY)
    check_revision(request, state(row, journal(db, COMMERCIAL_KEY)))
    if row is None:
        row = ManagedPage(slug=COMMERCIAL_KEY, draft=values)
        db.add(row)
    row.draft = values
    if payload.publish:
        remember_previous(db, COMMERCIAL_KEY, row.published)
        row.published = values
    record(
        db,
        COMMERCIAL_KEY,
        actor,
        "publish" if payload.publish else "save",
        values if payload.publish else None,
    )
    db.commit()
    return read_channels(response, db)


@router.put("", response_model=SiteContent, dependencies=[Depends(require_admin)])
def update_site(payload: SiteContent, db: Session = Depends(get_db)) -> SiteContent:
    db.execute(
        text(
            "INSERT INTO site_content (id, email, phone, about) VALUES (1, :email, :phone, :about) "
            "ON CONFLICT (id) DO UPDATE SET email = excluded.email, "
            "phone = excluded.phone, about = excluded.about"
        ),
        payload.model_dump(),
    )
    db.commit()
    return payload
