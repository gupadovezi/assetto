import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.case_study import CaseStudy
from app.schemas.case_study import (
    CaseStudyCreate,
    CaseStudyOut,
    CaseStudySummaryOut,
    CaseStudyUpdate,
)
from app.services.media import lock_media, validate_image_references

router = APIRouter(prefix="/api/cases", tags=["cases"])


# --- Public read endpoints ---


@router.get("", response_model=list[CaseStudySummaryOut])
def list_published_cases(
    service_category: str | None = None, db: Session = Depends(get_db)
) -> list[CaseStudy]:
    stmt = select(CaseStudy).where(CaseStudy.published.is_(True))
    if service_category:
        stmt = stmt.where(CaseStudy.service_category == service_category)
    stmt = stmt.order_by(CaseStudy.created_at.desc())
    return list(db.scalars(stmt).all())


@router.get("/{slug}", response_model=CaseStudyOut)
def get_case_by_slug(slug: str, db: Session = Depends(get_db)) -> CaseStudy:
    case = db.scalar(select(CaseStudy).where(CaseStudy.slug == slug, CaseStudy.published.is_(True)))
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case não encontrado.")
    return case


# --- Admin (CMS) endpoints, protected by X-Admin-Api-Key ---


@router.post(
    "/admin",
    response_model=CaseStudyOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def create_case(payload: CaseStudyCreate, db: Session = Depends(get_db)) -> CaseStudy:
    lock_media(db)
    validate_image_references(db, payload.model_dump())
    if db.scalar(select(CaseStudy).where(CaseStudy.slug == payload.slug)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug já existe.")
    case = CaseStudy(**payload.model_dump())
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


@router.get("/admin/all", response_model=list[CaseStudyOut], dependencies=[Depends(require_admin)])
def list_all_cases(db: Session = Depends(get_db)) -> list[CaseStudy]:
    return list(db.scalars(select(CaseStudy).order_by(CaseStudy.created_at.desc())).all())


@router.patch(
    "/admin/{case_id}", response_model=CaseStudyOut, dependencies=[Depends(require_admin)]
)
def update_case(
    case_id: uuid.UUID, payload: CaseStudyUpdate, db: Session = Depends(get_db)
) -> CaseStudy:
    lock_media(db)
    validate_image_references(db, payload.model_dump(exclude_unset=True))
    case = db.get(CaseStudy, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case não encontrado.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(case, field, value)
    db.commit()
    db.refresh(case)
    return case


@router.delete(
    "/admin/{case_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)],
)
def delete_case(case_id: uuid.UUID, db: Session = Depends(get_db)) -> None:
    case = db.get(CaseStudy, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case não encontrado.")
    db.delete(case)
    db.commit()
