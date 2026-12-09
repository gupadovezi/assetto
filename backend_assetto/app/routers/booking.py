from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin
from app.models.booking import BookingRequest
from app.schemas.booking import BookingRequestCreate, BookingRequestOut, BookingRequestResponse
from app.services.booking import get_scheduling_link
from app.services.commercial import published_channels
from app.services.email import send_notification_email
from app.services.form_limits import limit_submission

router = APIRouter(prefix="/api/booking", tags=["booking"])


@router.post("", response_model=BookingRequestResponse, status_code=status.HTTP_201_CREATED)
def create_booking_request(
    payload: BookingRequestCreate, request: Request, db: Session = Depends(get_db)
) -> BookingRequestResponse:
    channels = published_channels(db)
    if not channels.booking_enabled:
        raise HTTPException(403, "Agendamento indisponível.")
    fields = payload.model_dump(exclude={"website"})
    for key in channels.booking_hidden_fields:
        fields.pop(key, None)
    if any(not fields[key] for key in channels.booking_required_fields):
        raise HTTPException(422, "Preencha todos os campos obrigatórios do formulário.")
    limit_submission(db, request, payload.email, payload.website)
    booking = BookingRequest(**fields)
    db.add(booking)
    db.commit()
    db.refresh(booking)

    notified = send_notification_email(
        recipient=channels.booking_recipient or channels.form_recipient,
        subject=f"Nova solicitação de conversa: {booking.name}",
        body=(
            f"Nome: {booking.name}\n"
            f"E-mail: {booking.email}\n"
            f"Telefone: {booking.phone or '-'}\n"
            f"Empresa: {booking.company or '-'}\n"
            f"Horário preferido: {booking.preferred_datetime_text or '-'}\n\n"
            f"Notas:\n{booking.notes or '-'}"
        ),
    )
    if notified:
        booking.notified = True
        db.commit()
        db.refresh(booking)

    return BookingRequestResponse(
        booking=BookingRequestOut.model_validate(booking),
        scheduling_link=channels.booking_url or get_scheduling_link(),
    )


@router.get("", response_model=list[BookingRequestOut], dependencies=[Depends(require_admin)])
def list_booking_requests(db: Session = Depends(get_db)) -> list[BookingRequest]:
    return list(db.query(BookingRequest).order_by(BookingRequest.created_at.desc()).all())
