from collections import defaultdict
from datetime import UTC, datetime
from hashlib import sha256
from pathlib import PurePath
from typing import Literal
from urllib.parse import unquote
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.database import get_db
from app.dependencies import require_admin
from app.models.blog import BlogPost
from app.models.case_study import CaseStudy
from app.models.cms import ManagedPage, MediaImage
from app.services.media import (
    MAX_LIBRARY,
    MAX_UPLOAD,
    MEDIA_PREFIX,
    ImageId,
    image_references,
    inspect_image,
    lock_media,
    rendition,
)
from app.services.versions import VERSION_PREFIX
from app.services.versions import record as record_version

router = APIRouter(prefix="/api/cms", tags=["media"])
admin = [Depends(require_admin)]
Variant = Literal["display", "thumbnail"]
PUBLIC_IMAGE_CACHE = "public, max-age=86400"
# Vercel strips s-maxage from Cache-Control, so the CDN rule travels separately.
PUBLIC_IMAGE_CDN_CACHE = "max-age=604800, stale-while-revalidate=86400"


class Metadata(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    category: str = Field(default="", max_length=60)
    alt: str = Field(default="", max_length=350)
    description: str = Field(default="", max_length=500)


def used_images(db: Session, *, public_only: bool = False) -> dict[str, list[dict]]:
    uses: dict[str, list[dict]] = defaultdict(list)
    columns = (
        (ManagedPage.slug, ManagedPage.published)
        if public_only
        else (
            ManagedPage.slug,
            ManagedPage.published,
            ManagedPage.draft,
        )
    )
    for row in db.execute(select(*columns).where(~ManagedPage.slug.startswith(MEDIA_PREFIX))):
        if public_only and row[0].startswith("article:"):
            continue
        if row[0].startswith(VERSION_PREFIX):
            if not public_only:
                for version in (row[2] or {}).get("versions", []):
                    for image_id, target in image_references(version["snapshot"]):
                        uses[image_id].append(
                            {
                                "page": row[2]["scope"],
                                "target": target,
                                "version": "history",
                            }
                        )
            continue
        for version, record in zip(("published", "draft"), row[1:], strict=False):
            for image_id, target in image_references(record or {}):
                uses[image_id].append({"page": row[0], "target": target, "version": version})
    for model, kind in ((BlogPost, "blog"), (CaseStudy, "cases")):
        query = select(model.id, model.slug, model.cover_image_url, model.published)
        if public_only:
            query = query.where(model.published.is_(True))
        for item_id, slug, cover, published in db.execute(query):
            refs = {"cover_image_url": cover}
            if public_only:
                article = db.get(ManagedPage, f"article:{kind}:{item_id.hex}")
                if article and article.published:
                    refs["seo_image_id"] = (article.published.get("fields") or {}).get(
                        "seo_image_id"
                    )
            for image_id, target in image_references(refs):
                uses[image_id].append(
                    {
                        "page": f"{kind}/{slug}",
                        "target": target,
                        "version": "published" if published else "draft",
                    }
                )
    return uses


def metadata_row(db: Session, image_id: str) -> ManagedPage | None:
    return db.get(ManagedPage, MEDIA_PREFIX + image_id)


def metadata_dict(record: ManagedPage | None) -> dict:
    return record.draft if record is not None else {}


@router.get("/admin/images", dependencies=admin)
def library(response: Response, db: Session = Depends(get_db)) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    records = {
        record.slug.removeprefix(MEDIA_PREFIX): record.draft
        for record in db.scalars(
            select(ManagedPage).where(ManagedPage.slug.startswith(MEDIA_PREFIX))
        )
    }
    uses = used_images(db)
    images = []
    total = 0
    for image_id, mime, size in db.execute(
        select(MediaImage.id, MediaImage.content_type, func.length(MediaImage.content))
    ):
        metadata = records.get(image_id, {})
        references = uses.get(image_id, [])
        statuses = {ref["version"] for ref in references}
        images.append(
            {
                "id": image_id,
                "mime": mime,
                "size": size,
                "name": metadata.get("name", image_id),
                "category": metadata.get("category", ""),
                "alt": metadata.get("alt", ""),
                "description": metadata.get("description", ""),
                "created": metadata.get("created"),
                "width": metadata.get("width"),
                "height": metadata.get("height"),
                "references": references,
                "state": next(
                    (name for name in ("published", "draft", "history") if name in statuses),
                    "private",
                ),
            }
        )
        total += size
    return {"images": images, "used_bytes": total, "limit_bytes": MAX_LIBRARY}


@router.post("/admin/images", status_code=201, dependencies=admin)
async def upload_image(request: Request, db: Session = Depends(get_db)) -> dict:
    mime = request.headers.get("content-type", "")
    header = request.headers.get("x-image-name", "")
    filename = unquote(header).replace("\\", "/").split("/")[-1]
    filename = "".join(char for char in filename if char.isprintable()).strip()[:180]
    suffix = PurePath(filename).suffix.lower()
    if filename and not suffix:
        raise HTTPException(415, "Informe um arquivo com extensão de imagem.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_UPLOAD:
            raise HTTPException(413, "A imagem deve ter até 2 MiB.")
        data.extend(chunk)
    content = bytes(data)
    kind, width, height = await run_in_threadpool(inspect_image, content, mime, suffix)
    return await run_in_threadpool(store_image, db, content, mime, filename, kind, width, height)


def store_image(
    db: Session,
    data: bytes,
    mime: str,
    name: str,
    kind: str,
    width: int,
    height: int,
) -> dict:
    digest = sha256(data).hexdigest()
    lock_media(db)
    records = db.scalars(select(ManagedPage).where(ManagedPage.slug.startswith(MEDIA_PREFIX)))
    for record in records:
        if record.draft.get("digest") == digest:
            return {"id": record.slug.removeprefix(MEDIA_PREFIX), "reused": True}
    size = db.scalar(select(func.sum(func.length(MediaImage.content)))) or 0
    if size + len(data) > MAX_LIBRARY:
        raise HTTPException(409, "A biblioteca atingiu seu limite de 100 MiB.")
    image_id = uuid4().hex
    db.add(MediaImage(id=image_id, content_type=mime, content=data))
    db.add(
        ManagedPage(
            slug=MEDIA_PREFIX + image_id,
            draft={
                "name": name or image_id + "." + kind.lower(),
                "width": width,
                "height": height,
                "digest": digest,
                "created": datetime.now(UTC).isoformat(),
            },
        )
    )
    db.commit()
    return {"id": image_id, "reused": False}


@router.put("/admin/images/{image_id}", dependencies=admin)
def update_metadata(image_id: ImageId, payload: Metadata, db: Session = Depends(get_db)) -> dict:
    lock_media(db)
    if db.get(MediaImage, image_id) is None:
        raise HTTPException(404, "Imagem não encontrada.")
    if not payload.name.strip():
        raise HTTPException(422, "Informe um nome para a imagem.")
    record = metadata_row(db, image_id)
    if record is None:
        record = ManagedPage(slug=MEDIA_PREFIX + image_id, draft={})
        db.add(record)
    record.draft = {**record.draft, **payload.model_dump()}
    db.commit()
    return {"id": image_id}


@router.delete("/admin/images/{image_id}", dependencies=admin)
def delete_image(
    image_id: ImageId,
    db: Session = Depends(get_db),
    actor: str = Depends(require_admin),
) -> dict:
    lock_media(db)
    image = db.get(MediaImage, image_id)
    if image is None:
        raise HTTPException(404, "Imagem não encontrada.")
    if used_images(db).get(image_id):
        raise HTTPException(409, "Remova as referências da imagem antes de excluir o arquivo.")
    if record := metadata_row(db, image_id):
        db.delete(record)
    db.delete(image)
    record_version(db, "media-deletions", actor, "delete", {"id": image_id})
    db.commit()
    return {"deleted": True}


def image_response(
    image_id: str,
    db: Session,
    cache: str,
    variant: Variant | None,
    *,
    private: bool,
) -> Response:
    image = db.get(MediaImage, image_id)
    if image is None:
        raise HTTPException(404, "Imagem não encontrada.")
    metadata = metadata_dict(metadata_row(db, image_id))
    data, mime = image.content, image.content_type
    if variant or (not private and "digest" in metadata):
        try:
            data = rendition(data, 320 if variant == "thumbnail" else 1920)
            mime = "image/webp"
        except (OSError, ValueError) as error:
            if "digest" in metadata:
                raise HTTPException(422, "Não foi possível gerar a versão da imagem.") from error
    return Response(
        data,
        media_type=mime,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": cache,
            **({} if private else {"CDN-Cache-Control": PUBLIC_IMAGE_CDN_CACHE}),
        },
    )


@router.get("/admin/images/{image_id}", dependencies=admin)
def admin_image(
    image_id: ImageId, db: Session = Depends(get_db), variant: Variant | None = None
) -> Response:
    return image_response(image_id, db, "private, no-store", variant, private=True)


@router.get("/images/{image_id}")
def read_image(
    image_id: ImageId, db: Session = Depends(get_db), variant: Variant | None = None
) -> Response:
    if image_id not in used_images(db, public_only=True):
        raise HTTPException(404, "Imagem não encontrada.")
    # Image ids are immutable: a replaced logo gets a new id, so caching is safe.
    return image_response(image_id, db, PUBLIC_IMAGE_CACHE, variant, private=False)
