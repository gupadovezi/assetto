import re
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.cms import ManagedPage, MediaImage

router = APIRouter(prefix="/api/cms", tags=["cms"])
admin = [Depends(require_admin)]
Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=100)]
ImageId = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]


class Block(BaseModel):
    heading: str = Field(default="", max_length=180)
    text: str = Field(default="", max_length=10000)
    image_id: ImageId | None = None
    alt: str = Field(default="", max_length=350)

    @model_validator(mode="after")
    def check_content(self) -> "Block":
        if not (self.heading.strip() or self.text.strip() or self.image_id):
            raise ValueError("Preencha o bloco antes de salvar.")
        if self.image_id and not self.alt.strip():
            raise ValueError("Informe a descrição da imagem.")
        return self


class PageContent(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    show_in_menu: bool = False
    blocks: list[Block] = Field(default_factory=list, max_length=50)


class PageUpdate(PageContent):
    publish: bool = False


@router.get("/pages")
def public_pages(db: Session = Depends(get_db)) -> dict[str, PageContent]:
    return {
        page.slug: PageContent.model_validate(page.published)
        for page in db.scalars(select(ManagedPage).order_by(ManagedPage.slug))
        if page.published is not None
    }


@router.get("/admin/pages", dependencies=admin)
def admin_pages(db: Session = Depends(get_db)) -> dict[str, dict]:
    return {
        page.slug: {"draft": page.draft, "published": page.published is not None}
        for page in db.scalars(select(ManagedPage).order_by(ManagedPage.slug))
    }


@router.put("/admin/pages/{slug}", dependencies=admin)
def save_page(slug: Slug, payload: PageUpdate, db: Session = Depends(get_db)) -> PageContent:
    for block in payload.blocks:
        if block.image_id and db.get(MediaImage, block.image_id) is None:
            raise HTTPException(422, "Imagem indisponível.")
    content = payload.model_dump(exclude={"publish"})
    page = db.get(ManagedPage, slug)
    if page is None:
        page = ManagedPage(slug=slug)
        db.add(page)
    page.draft = content
    if payload.publish:
        page.published = content
    db.commit()
    return payload


@router.post("/admin/pages/{slug}/unpublish", dependencies=admin)
def unpublish_page(slug: Slug, db: Session = Depends(get_db)) -> dict[str, bool]:
    page = db.get(ManagedPage, slug)
    if page is None:
        raise HTTPException(404, "Página não encontrada.")
    page.published = None
    db.commit()
    return {"published": False}


@router.post("/admin/images", status_code=201, dependencies=admin)
async def upload_image(request: Request, db: Session = Depends(get_db)) -> dict[str, str]:
    content_type = request.headers.get("content-type", "")
    signatures = {
        "image/png": rb"\x89PNG\r\n\x1a\n",
        "image/jpeg": rb"\xff\xd8\xff",
        "image/webp": rb"RIFF....WEBP",
    }
    if content_type not in signatures:
        raise HTTPException(415, "Use PNG, JPEG ou WebP.")
    content = bytearray()
    async for chunk in request.stream():
        if len(content) + len(chunk) > 2 * 1024 * 1024:
            raise HTTPException(413, "A imagem deve ter até 2 MB.")
        content.extend(chunk)
    if not re.match(signatures[content_type], content, re.DOTALL):
        raise HTTPException(415, "Arquivo de imagem inválido.")
    image = MediaImage(id=uuid4().hex, content_type=content_type, content=bytes(content))
    db.add(image)
    db.commit()
    return {"id": image.id}


@router.get("/images/{image_id}")
def read_image(image_id: ImageId, db: Session = Depends(get_db)) -> Response:
    image = db.get(MediaImage, image_id)
    if image is None:
        raise HTTPException(404, "Imagem não encontrada.")
    return Response(
        image.content,
        media_type=image.content_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=31536000, immutable",
        },
    )
