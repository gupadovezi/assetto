import re
from typing import Annotated, Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import (
    BaseModel,
    Field,
    StringConstraints,
    ValidationError,
    field_serializer,
    model_validator,
)
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.blog import BlogPost
from app.models.case_study import CaseStudy
from app.models.cms import ManagedPage, MediaImage
from app.schemas.blog import BlogPostCreate
from app.schemas.case_study import CaseStudyCreate
from app.services.appearance import IDENTITY, PROPERTIES, Appearance, validate_styles
from app.services.appearance_icons import ICON_NAMES
from app.services.cms_content import HOME_PAGE, SCHEMA, add_semantic_content, valid_field_value
from app.services.commercial import COMMERCIAL_KEY
from app.services.visual_content import VISUAL_FIELDS, valid_visual_value, visual_schema

router = APIRouter(prefix="/api/cms", tags=["cms"])
admin = [Depends(require_admin)]
Slug = Annotated[
    str,
    StringConstraints(
        pattern=r"^(?:[a-z0-9]+(?:-[a-z0-9]+)*|site\.(?:catalogo|identidade))$", max_length=100
    ),
]
ImageId = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]
ArticleKind = Annotated[str, StringConstraints(pattern=r"^(blog|cases)$")]


class Block(BaseModel):
    visual_id: ImageId | None = None
    heading: str = Field(default="", max_length=180)
    text: str = Field(default="", max_length=10000)
    image_id: ImageId | None = None
    alt: str = Field(default="", max_length=350)


class PageContent(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    show_in_menu: bool = False
    blocks: list[Block] = Field(default_factory=list, max_length=50)
    layout_text: dict[str, Annotated[str, StringConstraints(max_length=4000)]] | None = Field(
        default=None, max_length=500
    )
    semantic_content: dict[str, str] | None = Field(default=None, max_length=100)
    layout_enabled: bool | None = None
    visual_content: dict[str, str] | None = Field(default=None, max_length=250)
    visual_only: bool | None = None
    appearance: dict[str, Appearance] | None = Field(default=None, max_length=400)

    @field_serializer("appearance")
    def serialize_appearance(self, value: dict[str, Appearance] | None) -> dict | None:
        if value is None:
            return None
        return {key: style.model_dump(exclude_none=True) for key, style in value.items()}


class PageUpdate(PageContent):
    publish: bool = False

    @model_validator(mode="after")
    def check_publication(self) -> "PageUpdate":
        if self.publish and any(block.image_id and not block.alt.strip() for block in self.blocks):
            raise ValueError("Informe a descrição da imagem.")
        ids = [block.visual_id for block in self.blocks if block.visual_id]
        if len(ids) != len(set(ids)):
            raise ValueError("Cada bloco deve ter seu próprio identificador.")
        return self


class ArticleDraft(BaseModel):
    fields: dict[str, Annotated[str, StringConstraints(max_length=100000)]] = Field(max_length=12)


def store_article_draft(db: Session, kind: str, draft_id: str, payload: ArticleDraft) -> None:
    key = f"article:{kind}:{draft_id}"
    row = db.get(ManagedPage, key)
    if row is None:
        row = ManagedPage(slug=key)
        db.add(row)
    row.draft = payload.model_dump()


@router.get("/admin/article-drafts/{kind}", dependencies=admin)
def article_drafts(kind: ArticleKind, db: Session = Depends(get_db)) -> dict[str, ArticleDraft]:
    prefix = f"article:{kind}:"
    rows = db.scalars(select(ManagedPage).where(ManagedPage.slug.startswith(prefix)))
    return {row.slug.removeprefix(prefix): ArticleDraft.model_validate(row.draft) for row in rows}


@router.put("/admin/article-drafts/{kind}/{draft_id}", dependencies=admin)
def save_article_draft(
    kind: ArticleKind, draft_id: ImageId, payload: ArticleDraft, db: Session = Depends(get_db)
) -> ArticleDraft:
    store_article_draft(db, kind, draft_id, payload)
    db.commit()
    return payload


@router.put("/admin/article-publications/{kind}/{draft_id}", dependencies=admin)
def publish_article(
    kind: ArticleKind, draft_id: ImageId, payload: ArticleDraft, db: Session = Depends(get_db)
) -> dict[str, str]:
    schema: type[BlogPostCreate] | type[CaseStudyCreate]
    model: type[BlogPost | CaseStudy]
    if kind == "blog":
        model, schema = BlogPost, BlogPostCreate
    else:
        model, schema = CaseStudy, CaseStudyCreate
    values = {name: value.strip() for name, value in payload.fields.items()}
    try:
        fields = schema.model_validate({name: value for name, value in values.items() if value})
    except ValidationError as error:
        raise HTTPException(422, "Confira os campos obrigatórios e o endereço.") from error
    article_id = UUID(draft_id)
    article: BlogPost | CaseStudy | None = (
        db.get(BlogPost, article_id) if model is BlogPost else db.get(CaseStudy, article_id)
    )
    data = fields.model_dump(exclude={"published"})
    if article is None:
        article = model(id=article_id, **data, published=True)
        db.add(article)
    else:
        data.pop("slug")
        for name, value in data.items():
            setattr(article, name, value)
        article.published = True
    try:
        store_article_draft(db, kind, draft_id, payload)
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Já existe um conteúdo com esse endereço.") from error
    return {"id": str(article_id)}


@router.get("/schema")
def content_schema() -> dict[str, Any]:
    return {
        **SCHEMA,
        "visual": visual_schema(),
        "appearance": {
            "properties": {key: sorted(values) for key, values in PROPERTIES.items()},
        },
    }


@router.get("/pages")
def public_pages(db: Session = Depends(get_db)) -> dict[str, PageContent]:
    return {
        page.slug: PageContent.model_validate(
            add_semantic_content(page.published) if page.slug == HOME_PAGE else page.published
        )
        for page in db.scalars(
            select(ManagedPage)
            .where(
                ~ManagedPage.slug.startswith("article:"),
                ManagedPage.slug != COMMERCIAL_KEY,
            )
            .order_by(ManagedPage.slug)
        )
        if page.published is not None
    }


@router.get("/admin/pages", dependencies=admin)
def admin_pages(response: Response, db: Session = Depends(get_db)) -> dict[str, dict]:
    response.headers["Cache-Control"] = "private, no-store"
    return {
        page.slug: {
            "draft": add_semantic_content(page.draft) if page.slug == HOME_PAGE else page.draft,
            "published": page.published is not None,
        }
        for page in db.scalars(
            select(ManagedPage)
            .where(
                ~ManagedPage.slug.startswith("article:"),
                ManagedPage.slug != COMMERCIAL_KEY,
            )
            .order_by(ManagedPage.slug)
        )
    }


@router.put("/admin/pages/{slug}", dependencies=admin)
def save_page(slug: Slug, payload: PageUpdate, db: Session = Depends(get_db)) -> PageContent:
    if slug != HOME_PAGE and (
        payload.semantic_content is not None or payload.layout_enabled is not None
    ):
        raise HTTPException(422, "Os campos semânticos estão disponíveis apenas na página Início.")
    for key, value in (payload.semantic_content or {}).items():
        if not valid_field_value(key, value):
            raise HTTPException(422, f"Valor inválido para o campo {key[:100]}.")
    if payload.visual_only and slug not in VISUAL_FIELDS and slug != IDENTITY:
        raise HTTPException(422, "A página não possui conteúdo padrão para edição visual.")
    if slug in {"site.catalogo", IDENTITY} and not payload.visual_only:
        raise HTTPException(422, "Este registro aceita apenas edição visual.")
    if payload.appearance is not None and not validate_styles(slug, payload.appearance, ICON_NAMES):
        raise HTTPException(422, "Propriedade inaplicável ou identificador visual inválido.")
    for key, value in (payload.visual_content or {}).items():
        if not valid_visual_value(slug, key, value):
            raise HTTPException(422, f"Valor inválido para o campo visual {key[:100]}.")
    for block in payload.blocks:
        if block.image_id and db.get(MediaImage, block.image_id) is None:
            raise HTTPException(422, "Imagem indisponível.")
    content = payload.model_dump(exclude={"publish"})
    page = db.get(ManagedPage, slug)
    previous = page.draft if page is not None else {}
    for key in ("visual_content", "visual_only", "appearance"):
        if key not in payload.model_fields_set and key in previous:
            content[key] = previous[key]
    if slug == HOME_PAGE:
        legacy = {**(previous.get("layout_text") or {}), **(payload.layout_text or {})}
        if len(legacy) > 500:
            raise HTTPException(422, "Limite de campos legados atingido.")
        layout_enabled = payload.layout_enabled
        if layout_enabled is None:
            if "layout_text" in payload.model_fields_set:
                layout_enabled = payload.layout_text is not None
            else:
                layout_enabled = previous.get("layout_enabled")
                if layout_enabled is None:
                    layout_enabled = previous.get("layout_text") is not None or page is None
        content = add_semantic_content(
            {
                **content,
                "layout_enabled": layout_enabled,
                "layout_text": legacy,
                "semantic_content": {
                    **(previous.get("semantic_content") or {}),
                    **(payload.semantic_content or {}),
                },
            }
        )
    saved = PageContent.model_validate(content)
    if page is None:
        page = ManagedPage(slug=slug)
        db.add(page)
    page.draft = content
    if payload.publish:
        page.published = {
            **content,
            "blocks": [
                block
                for block in content["blocks"]
                if block["heading"].strip() or block["text"].strip() or block["image_id"]
            ],
        }
    db.commit()
    return saved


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


def image_response(image_id: ImageId, db: Session, cache: str) -> Response:
    image = db.get(MediaImage, image_id)
    if image is None:
        raise HTTPException(404, "Imagem não encontrada.")
    return Response(
        image.content,
        media_type=image.content_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": cache,
        },
    )


@router.get("/admin/images/{image_id}", dependencies=admin)
def admin_image(image_id: ImageId, db: Session = Depends(get_db)) -> Response:
    return image_response(image_id, db, "private, no-store")


@router.get("/images/{image_id}")
def read_image(image_id: ImageId, db: Session = Depends(get_db)) -> Response:
    published = db.scalars(select(ManagedPage.published).where(ManagedPage.published.is_not(None)))
    if not any(
        block.get("image_id") == image_id
        for page in published
        if page
        for block in page.get("blocks", [])
    ):
        raise HTTPException(404, "Imagem não encontrada.")
    return image_response(image_id, db, "public, no-cache")
