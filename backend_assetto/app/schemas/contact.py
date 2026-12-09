import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ContactLeadCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    website: str = Field(default="", max_length=200)
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    company: str | None = Field(default=None, max_length=160)
    service_interest: str | None = Field(default=None, max_length=160)
    message: str = Field(min_length=5, max_length=5000)
    source: str = Field(default="contact_form", max_length=60)


class ContactLeadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: EmailStr
    phone: str | None
    company: str | None
    service_interest: str | None
    message: str
    source: str
    created_at: datetime
