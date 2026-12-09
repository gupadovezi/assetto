from json import dumps
from typing import Annotated, Any
from uuid import UUID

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
from app.models.cms import ManagedPage
from app.schemas.blog import BlogPostCreate
from app.schemas.case_study import CaseStudyCreate
from app.services.appearance import IDENTITY, PROPERTIES, Appearance, validate_styles
from app.services.appearance_icons import ICON_NAMES
from app.services.cms_content import HOME_PAGE, SCHEMA, add_semantic_content, valid_field_value
from app.services.commercial import COMMERCIAL_KEY
from app.services.form_limits import FORM_GUARD
from app.services.media import MEDIA_PREFIX, lock_media, validate_image_references
from app.services.page_structure import Structure, structure_rules, validate_structure
from app.services.seo import SeoSettings
from app.services.versions import (
    VERSION_PREFIX,
    check_revision,
    compare,
    journal,
    record,
    remember_previous,
    state,
)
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
    structure: Structure | None = None
    seo: SeoSettings | None = None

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
    fields: dict[str, Annotated[str, StringConstraints(max_length=100000)]] = Field(max_length=24)

    @model_validator(mode="after")
    def check_seo(self) -> "ArticleDraft":
        parts = {
            key[4:]: value for key, value in self.fields.items() if key.startswith("seo_") and value
        }
        SeoSettings.model_validate(parts)
        return self


def store_article_draft(
    db: Session, kind: str, draft_id: str, payload: ArticleDraft,
) -> ManagedPage:
    lock_media(db)
    validate_image_references(db, payload.model_dump())
    key = f"article:{kind}:{draft_id}"
    row = db.get(ManagedPage, key)
    if row is None:
        row = ManagedPage(slug=key)
        db.add(row)
    row.draft = payload.model_dump()
    return row


@router.get("/admin/article-drafts/{kind}", dependencies=admin)
def article_drafts(kind: ArticleKind, db: Session = Depends(get_db)) -> dict[str, ArticleDraft]:
    prefix = f"article:{kind}:"
    rows = db.scalars(select(ManagedPage).where(ManagedPage.slug.startswith(prefix)))
    return {row.slug.removeprefix(prefix): ArticleDraft.model_validate(row.draft) for row in rows}


@router.put("/admin/article-drafts/{kind}/{draft_id}", dependencies=admin)
def save_article_draft(
    kind: ArticleKind,
    draft_id: ImageId,
    payload: ArticleDraft,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> ArticleDraft:
    scope = f"article:{kind}:{draft_id}"
    lock_media(db)
    check_revision(request, state(db.get(ManagedPage, scope), journal(db, scope)))
    store_article_draft(db, kind, draft_id, payload)
    record(db, scope, actor, "save")
    db.commit()
    response.headers["X-CMS-State"] = dumps(state(db.get(ManagedPage, scope), journal(db, scope)))
    return payload


@router.put("/admin/article-publications/{kind}/{draft_id}", dependencies=admin)
def publish_article(
    kind: ArticleKind,
    draft_id: ImageId,
    payload: ArticleDraft,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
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
    lock_media(db)
    article: BlogPost | CaseStudy | None = (
        db.get(BlogPost, article_id) if model is BlogPost else db.get(CaseStudy, article_id)
    )
    data = fields.model_dump(exclude={"published"})
    scope = f"article:{kind}:{draft_id}"
    row = db.get(ManagedPage, scope)
    check_revision(request, state(row, journal(db, scope)))
    validate_image_references(db, data)
    if article is None:
        article = model(id=article_id, **data, published=True)
        db.add(article)
    else:
        data.pop("slug")
        for name, value in data.items():
            setattr(article, name, value)
        article.published = True
    try:
        row = store_article_draft(db, kind, draft_id, payload)
        remember_previous(db, scope, row.published)
        row.published = payload.model_dump()
        record(db, scope, actor, "publish", row.published)
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Já existe um conteúdo com esse endereço.") from error
    response.headers["X-CMS-State"] = dumps(state(row, journal(db, scope)))
    return {"id": str(article_id)}


@router.delete("/admin/article-publications/{kind}/{draft_id}")
def withdraw_article(
    kind: ArticleKind, draft_id: ImageId, request: Request, response: Response,
    db: Session = Depends(get_db), actor: str = Depends(require_admin),
) -> dict[str, bool]:
    lock_media(db)
    scope = f"article:{kind}:{draft_id}"
    row = db.get(ManagedPage, scope)
    check_revision(request, state(row, journal(db, scope)))
    article_id = UUID(draft_id)
    article = db.get(BlogPost, article_id) if kind == "blog" else db.get(CaseStudy, article_id)
    if article is None:
        raise HTTPException(404, "Conteúdo indisponível.")
    article.published = False
    if row and row.published:
        record(db, scope, actor, "withdraw", row.published)
        row.published = None
    else:
        record(db, scope, actor, "withdraw")
    db.commit()
    response.headers["X-CMS-State"] = dumps(state(row, journal(db, scope)))
    return {"published": False}


@router.get("/schema")
def content_schema() -> dict[str, Any]:
    return {
        **SCHEMA,
        "visual": visual_schema(),
        "structure": {
            slug: {"order": order, "movable": sorted(movable), "hideable": sorted(hideable)}
            for slug in VISUAL_FIELDS
            for order, movable, hideable in [structure_rules(slug, {"visual_only": True})]
            if order
        },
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
                ~ManagedPage.slug.startswith(MEDIA_PREFIX),
                ~ManagedPage.slug.startswith(VERSION_PREFIX),
                ManagedPage.slug != COMMERCIAL_KEY,
                ManagedPage.slug != FORM_GUARD,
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
            "published_in_menu": bool(
                page.published
                and page.published.get("show_in_menu")
                and not page.published.get("visual_only")
                and page.slug not in {"cabecalho-site", "rodape-site", "site.catalogo",
                                      "site.identidade", "blog"}
            ),
            "state": state(page, journal(db, page.slug)),
        }
        for page in db.scalars(
            select(ManagedPage)
            .where(
                ~ManagedPage.slug.startswith("article:"),
                ~ManagedPage.slug.startswith(MEDIA_PREFIX),
                ~ManagedPage.slug.startswith(VERSION_PREFIX),
                ManagedPage.slug != COMMERCIAL_KEY,
                ManagedPage.slug != FORM_GUARD,
            )
            .order_by(ManagedPage.slug)
        )
    }


@router.put("/admin/pages/{slug}", dependencies=admin)
def save_page(
    slug: Slug,
    payload: PageUpdate,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> PageContent:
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
    lock_media(db)
    content = payload.model_dump(exclude={"publish"})
    page = db.get(ManagedPage, slug)
    check_revision(request, state(page, journal(db, slug)))
    previous = page.draft if page is not None else {}
    for key in ("visual_content", "visual_only", "appearance", "structure", "seo"):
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
    active_images = {
        f"image:managed.block.{block['visual_id']}.image" for block in content["blocks"]
    }
    if content.get("appearance"):
        content["appearance"] = {
            key: style
            for key, style in content["appearance"].items()
            if not key.startswith("image:managed.") or key in active_images
        }
    if content.get("structure"):
        structure = Structure.model_validate(content["structure"])
        if not validate_structure(slug, content, structure):
            raise HTTPException(422, "A estrutura inclui seções protegidas ou inválidas.")
    validate_image_references(db, content)
    if payload.publish:
        remember_previous(db, slug, page.published if page else None)
        for key, style in (payload.appearance or {}).items():
            if (
                key.startswith("image:managed.")
                and style.media
                and not (style.media.decorative or style.media.alt.strip())
            ):
                raise HTTPException(422, "Informe o texto alternativo da imagem.")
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
                if block["heading"].strip()
                or block["text"].strip()
                or block["image_id"]
                or (content.get("appearance") or {})
                .get(f"image:managed.block.{block['visual_id']}.image", {})
                .get("media")
            ],
        }
    record(
        db,
        slug,
        actor,
        "publish" if payload.publish else "save",
        page.published if payload.publish else None,
    )
    db.commit()
    response.headers["X-CMS-State"] = dumps(state(page, journal(db, slug)))
    return saved


@router.post("/admin/pages/{slug}/unpublish", dependencies=admin)
def unpublish_page(
    slug: Slug,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> dict[str, bool]:
    lock_media(db)
    page = db.get(ManagedPage, slug)
    if page is None:
        raise HTTPException(404, "Página não encontrada.")
    check_revision(request, state(page, journal(db, slug)))
    if page.published:
        record(db, slug, actor, "withdraw", page.published)
    page.published = None
    db.commit()
    response.headers["X-CMS-State"] = dumps(state(page, journal(db, slug)))
    return {"published": False}


Scope = Annotated[str, StringConstraints(pattern=r"^[a-z0-9.:-]{1,100}$")]


@router.get("/admin/history/{scope}", dependencies=admin)
def read_history(scope: Scope, response: Response, db: Session = Depends(get_db)) -> dict:
    if scope == FORM_GUARD or scope.startswith((VERSION_PREFIX, MEDIA_PREFIX)):
        raise HTTPException(404)
    response.headers["Cache-Control"] = "private, no-store"
    row = db.get(ManagedPage, scope)
    log = journal(db, scope)
    current = row.draft if row else {}
    versions = log.draft.get("versions", []) if log else []
    return {
        "state": state(row, log),
        "draft": current,
        "changes": compare((row.published or {}) if row else {}, current),
        "versions": [{**item, "changes": compare(item["snapshot"], current)} for item in versions],
    }


@router.post("/admin/history/{scope}/{action}")
def restore_history(
    scope: Scope,
    action: str,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> dict:
    if scope == FORM_GUARD or scope.startswith((VERSION_PREFIX, MEDIA_PREFIX)):
        raise HTTPException(404)
    lock_media(db)
    row = db.get(ManagedPage, scope)
    log = journal(db, scope)
    if row is None:
        raise HTTPException(404)
    check_revision(request, state(row, log))
    if action == "discard":
        if row.published is None:
            raise HTTPException(422, "Não há edição publicada para substituir este rascunho.")
        snapshot = row.published
    else:
        version = next(
            (
                item
                for item in (log.draft.get("versions", []) if log else [])
                if item["id"] == action
            ),
            None,
        )
        if not version:
            raise HTTPException(404, "Versão indisponível.")
        snapshot = version["snapshot"]
    validate_image_references(db, snapshot)
    if row.draft != snapshot:
        record(db, scope, actor, "draft-backup", row.draft)
    row.draft = snapshot
    record(db, scope, actor, "discard" if action == "discard" else "restore", snapshot)
    db.commit()
    response.headers["Cache-Control"] = "private, no-store"
    return {
        "draft": row.draft,
        "state": state(row, journal(db, scope)),
        "published": row.published is not None,
    }
