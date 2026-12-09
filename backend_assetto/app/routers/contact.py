from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.contact import ContactLead
from app.schemas.contact import ContactLeadCreate, ContactLeadOut
from app.services.commercial import published_channels
from app.services.email import send_notification_email
from app.services.form_limits import limit_submission

router = APIRouter(prefix="/api/contact", tags=["contact"])


@router.post("", response_model=ContactLeadOut, status_code=status.HTTP_201_CREATED)
def create_contact_lead(payload: ContactLeadCreate, request: Request,
                        db: Session = Depends(get_db)) -> ContactLead:
    channels = published_channels(db)
    if not channels.form_enabled:
        raise HTTPException(403, "Formulário de contato indisponível.")
    fields = payload.model_dump(exclude={"website"})
    for key in channels.form_hidden_fields:
        fields.pop(key, None)
    if any(not fields[key] for key in channels.form_required_fields):
        raise HTTPException(422, "Preencha todos os campos obrigatórios do formulário.")
    limit_submission(db, request, payload.email, payload.website)
    lead = ContactLead(**fields)
    db.add(lead)
    db.commit()
    db.refresh(lead)

    notified = send_notification_email(
        recipient=channels.form_recipient,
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
