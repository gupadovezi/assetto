"""Public site content and authenticated editing."""

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.site_content import SiteContentRecord

router = APIRouter(prefix="/api/site", tags=["site"])


class SiteContent(BaseModel):
    model_config = {"from_attributes": True, "str_strip_whitespace": True}

    email: EmailStr = "contato@assetto.com.br"
    phone: Annotated[str, StringConstraints(pattern=r"^[0-9+(). -]{0,40}$")] = ""
    about: str = Field(
        default=(
            "A ASSETTO desenvolve soluções de tecnologia, automação "
            "e inteligência artificial para empresas."
        ),
        min_length=1,
        max_length=5000,
    )


@router.get("", response_model=SiteContent)
def read_site(db: Session = Depends(get_db)) -> SiteContent:
    row = db.get(SiteContentRecord, 1)
    return SiteContent.model_validate(row) if row else SiteContent()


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
