from hashlib import sha256
from time import time

from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from app.models.cms import ManagedPage
from app.services.media import lock_media

FORM_GUARD = "settings:form-guard"


def limit_submission(db: Session, request: Request, email: str, trap: str) -> None:
    if trap:
        raise HTTPException(422, "Não foi possível validar a solicitação.")
    lock_media(db)
    now = int(time())
    row = db.get(ManagedPage, FORM_GUARD)
    records = [item for item in (row.draft.get("recent", []) if row else [])
               if now - item[0] < 600]
    address = request.client.host if request.client else "unknown"
    ip = sha256(address.encode()).hexdigest()
    inbox = sha256(email.lower().encode()).hexdigest()
    if (len(records) >= 120 or sum(item[1] == ip for item in records) >= 12
            or sum(item[2] == inbox for item in records) >= 4):
        raise HTTPException(429, "Aguarde alguns minutos para tentar novamente.",
                            headers={"Retry-After": "600"})
    if row is None:
        row = ManagedPage(slug=FORM_GUARD)
        db.add(row)
    row.draft = {"recent": [*records, [now, ip, inbox]]}
