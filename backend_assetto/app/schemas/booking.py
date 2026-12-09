import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class BookingRequestCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    website: str = Field(default="", max_length=200)
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    company: str | None = Field(default=None, max_length=160)
    preferred_datetime_text: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=2000)


class BookingRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: EmailStr
    phone: str | None
    company: str | None
    preferred_datetime_text: str | None
    notes: str | None
    status: str
    created_at: datetime


class BookingRequestResponse(BaseModel):
    booking: BookingRequestOut
    scheduling_link: str | None = None
