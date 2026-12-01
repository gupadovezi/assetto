from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.newsletter import NewsletterSubscriber
from app.schemas.newsletter import NewsletterSubscribeIn, NewsletterSubscriberOut

router = APIRouter(prefix="/api/newsletter", tags=["newsletter"])


@router.post(
    "/subscribe", response_model=NewsletterSubscriberOut, status_code=status.HTTP_201_CREATED
)
def subscribe(
    payload: NewsletterSubscribeIn, db: Session = Depends(get_db)
) -> NewsletterSubscriber:
    existing = db.scalar(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == payload.email)
    )
    if existing:
        if not existing.is_active:
            existing.is_active = True
            db.commit()
            db.refresh(existing)
        return existing

    subscriber = NewsletterSubscriber(email=payload.email)
    db.add(subscriber)
    db.commit()
    db.refresh(subscriber)
    return subscriber


@router.post("/unsubscribe", status_code=status.HTTP_200_OK)
def unsubscribe(payload: NewsletterSubscribeIn, db: Session = Depends(get_db)) -> dict[str, str]:
    existing = db.scalar(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == payload.email)
    )
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="E-mail não encontrado.")

    existing.is_active = False
    db.commit()
    return {"detail": "E-mail removido da newsletter."}
