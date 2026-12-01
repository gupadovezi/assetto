import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class NewsletterSubscribeIn(BaseModel):
    email: EmailStr


class NewsletterSubscriberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    is_active: bool
    created_at: datetime
