import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.blog import BlogPost
from app.schemas.blog import BlogPostCreate, BlogPostOut, BlogPostSummaryOut, BlogPostUpdate
from app.services.media import lock_media, validate_image_references

router = APIRouter(prefix="/api/blog", tags=["blog"])


# --- Public read endpoints ---


@router.get("", response_model=list[BlogPostSummaryOut])
def list_published_posts(db: Session = Depends(get_db)) -> list[BlogPost]:
    stmt = select(BlogPost).where(BlogPost.published.is_(True)).order_by(BlogPost.created_at.desc())
    return list(db.scalars(stmt).all())


@router.get("/{slug}", response_model=BlogPostOut)
def get_post_by_slug(slug: str, db: Session = Depends(get_db)) -> BlogPost:
    post = db.scalar(select(BlogPost).where(BlogPost.slug == slug, BlogPost.published.is_(True)))
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post não encontrado.")
    return post


# --- Admin (CMS) endpoints, protected by X-Admin-Api-Key ---


@router.post(
    "/admin",
    response_model=BlogPostOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def create_post(payload: BlogPostCreate, db: Session = Depends(get_db)) -> BlogPost:
    lock_media(db)
    validate_image_references(db, payload.model_dump())
    if db.scalar(select(BlogPost).where(BlogPost.slug == payload.slug)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug já existe.")
    post = BlogPost(**payload.model_dump())
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@router.get("/admin/all", response_model=list[BlogPostOut], dependencies=[Depends(require_admin)])
def list_all_posts(db: Session = Depends(get_db)) -> list[BlogPost]:
    return list(db.scalars(select(BlogPost).order_by(BlogPost.created_at.desc())).all())


@router.patch("/admin/{post_id}", response_model=BlogPostOut, dependencies=[Depends(require_admin)])
def update_post(
    post_id: uuid.UUID, payload: BlogPostUpdate, db: Session = Depends(get_db)
) -> BlogPost:
    lock_media(db)
    validate_image_references(db, payload.model_dump(exclude_unset=True))
    post = db.get(BlogPost, post_id)
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post não encontrado.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(post, field, value)
    db.commit()
    db.refresh(post)
    return post


@router.delete(
    "/admin/{post_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)],
)
def delete_post(post_id: uuid.UUID, db: Session = Depends(get_db)) -> None:
    post = db.get(BlogPost, post_id)
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post não encontrado.")
    db.delete(post)
    db.commit()
