from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.contact import ContactLead
from app.schemas.contact import ContactLeadCreate, ContactLeadOut
from app.services.email import send_notification_email

router = APIRouter(prefix="/api/contact", tags=["contact"])


@router.post("", response_model=ContactLeadOut, status_code=status.HTTP_201_CREATED)
def create_contact_lead(payload: ContactLeadCreate, db: Session = Depends(get_db)) -> ContactLead:
    lead = ContactLead(**payload.model_dump())
    db.add(lead)
    db.commit()
    db.refresh(lead)

    notified = send_notification_email(
        subject=f"Novo contato pelo site: {lead.name}",
        body=(
            f"Nome: {lead.name}\n"
            f"E-mail: {lead.email}\n"
            f"Telefone: {lead.phone or '-'}\n"
            f"Empresa: {lead.company or '-'}\n"
            f"Interesse: {lead.service_interest or '-'}\n"
            f"Origem: {lead.source}\n\n"
            f"Mensagem:\n{lead.message}"
        ),
    )
    if notified:
        lead.notified = True
        db.commit()
        db.refresh(lead)

    return lead
