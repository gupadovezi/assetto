"""Commercial channel settings stored separately from editable pages."""

import re
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from app.config import DEFAULT_CONTACT_EMAIL, get_settings
from app.models.cms import ManagedPage
from app.models.site_content import SiteContentRecord

COMMERCIAL_KEY = "settings:commercial"
DEFAULT_MESSAGE = "Olá! Conheci a ASSETTO pelo site e gostaria de conversar sobre {servico}."
Service = Literal[
    "sites",
    "sistemas",
    "aplicativos",
    "ia",
    "automacao",
    "integracoes",
    "dados",
    "cloud",
    "consultoria",
]
Message = Annotated[str, Field(min_length=1, max_length=500)]
FormLabel = Annotated[str, Field(max_length=100)]
FormField = Literal[
    "name", "email", "company", "phone", "message", "preferred_datetime_text", "notes"
]
OptionalContactField = Literal["company", "phone"]
OptionalBookingField = Literal["company", "phone", "preferred_datetime_text", "notes"]


def effective_contact_email(email: str) -> str:
    if email.strip().casefold() == "contato@assetto.com.br":
        return DEFAULT_CONTACT_EMAIL
    return email


class CommercialChannels(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    whatsapp_enabled: bool = True
    whatsapp_country: str = "55"
    whatsapp_area: str = "11"
    whatsapp_number: str = "972915771"
    whatsapp_message: str = Field(default=DEFAULT_MESSAGE, min_length=1, max_length=500)
    whatsapp_service_messages: dict[Service, Message] = Field(default_factory=dict, max_length=9)
    email_enabled: bool = True
    email: EmailStr = DEFAULT_CONTACT_EMAIL
    email_subject: str = Field(default="", max_length=180, pattern=r"^[^\r\n]*$")
    instagram_enabled: bool = True
    instagram_url: str = Field(default="", max_length=100)
    form_enabled: bool = True
    form_label: str = Field(default="Formulário de contato", min_length=1, max_length=80)
    form_destination: Literal["/#contato", "/#agendar"] = "/#contato"
    form_recipient: EmailStr | None = None
    form_instructions: str = Field(default="", max_length=400)
    form_success: str = Field(
        default="Solicitação recebida. Vamos retornar por e-mail.", max_length=220
    )
    form_error: str = Field(default="Não foi possível enviar. Tente novamente.", max_length=220)
    form_field_labels: dict[FormField, FormLabel] = Field(default_factory=dict)
    form_required_fields: list[OptionalContactField] = Field(default_factory=list, max_length=2)
    form_hidden_fields: list[OptionalContactField] = Field(default_factory=list, max_length=2)
    booking_enabled: bool = True
    booking_instructions: str = Field(default="", max_length=400)
    booking_success: str = Field(
        default="Solicitação recebida. Vamos retornar por e-mail.", max_length=220
    )
    booking_error: str = Field(default="Não foi possível enviar. Tente novamente.", max_length=220)
    booking_recipient: EmailStr | None = None
    booking_url: str = Field(default="", max_length=500)
    booking_field_labels: dict[FormField, FormLabel] = Field(default_factory=dict)
    booking_required_fields: list[OptionalBookingField] = Field(default_factory=list, max_length=4)
    booking_hidden_fields: list[OptionalBookingField] = Field(default_factory=list, max_length=4)

    @model_validator(mode="after")
    def validate_visible_fields(self) -> "CommercialChannels":
        if (
            set(self.form_required_fields).intersection(self.form_hidden_fields)
            or set(self.booking_required_fields).intersection(self.booking_hidden_fields)
        ):
            raise ValueError("Um campo obrigatório precisa estar visível.")
        return self

    @field_validator("booking_url")
    @classmethod
    def safe_booking_url(cls, value: str) -> str:
        if value:
            parsed = urlsplit(value)
            if (
                parsed.scheme != "https"
                or not parsed.hostname
                or "." not in parsed.hostname
                or parsed.username
                or parsed.password
                or re.search(r"[\s\\]", value)
            ):
                raise ValueError("Informe um endereço HTTPS válido para a agenda.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_contact_email(cls, value: str) -> str:
        return effective_contact_email(value)

    @field_validator("whatsapp_country", "whatsapp_area", "whatsapp_number")
    @classmethod
    def clean_number_part(cls, value: str) -> str:
        if not re.fullmatch(r"[0-9+(). -]+", value):
            raise ValueError("Informe apenas algarismos e separadores de telefone.")
        return re.sub(r"[^0-9]", "", value)

    @field_validator("instagram_url")
    @classmethod
    def instagram_profile(cls, value: str) -> str:
        if value and not re.fullmatch(
            r"https://(?:www\.)?instagram\.com/[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?/?",
            value,
        ):
            raise ValueError("Use a URL HTTPS do perfil em instagram.com.")
        if value.rstrip("/").rsplit("/", 1)[-1].lower() in {
            "accounts",
            "direct",
            "explore",
            "p",
            "reel",
            "reels",
            "stories",
            "tv",
        }:
            raise ValueError("Informe a URL de um perfil institucional.")
        return value

    @model_validator(mode="after")
    def validate_number(self) -> "CommercialChannels":
        if not (
            re.fullmatch(r"[1-9][0-9]{0,2}", self.whatsapp_country)
            and re.fullmatch(r"[0-9]{1,5}", self.whatsapp_area)
            and re.fullmatch(r"[0-9]{4,13}", self.whatsapp_number)
            and 8 <= len(self.whatsapp_country + self.whatsapp_area + self.whatsapp_number) <= 15
        ):
            raise ValueError("Confira o código do país, o DDD e o número de WhatsApp.")
        if self.whatsapp_country == "55" and not re.fullmatch(
            r"[1-9][1-9](?:[2-5][0-9]{7}|9[0-9]{8})",
            self.whatsapp_area + self.whatsapp_number,
        ):
            raise ValueError("Informe um DDD e um número brasileiro válidos.")
        return self

    def for_public(self) -> dict:
        return self.model_dump(exclude={"form_recipient", "booking_recipient"})


def default_channels(db: Session) -> CommercialChannels:
    old = db.get(SiteContentRecord, 1)
    phone = (old.phone or "") if old else ""
    digits = re.sub(r"[^0-9]", "", phone)
    national = digits[2:] if digits.startswith("55") and len(digits) in (12, 13) else digits
    number: dict[str, str] = {}
    if re.fullmatch(r"[1-9][1-9](?:[2-5][0-9]{7}|9[0-9]{8})", national):
        number = {
            "whatsapp_country": "55",
            "whatsapp_area": national[:2],
            "whatsapp_number": national[2:],
        }
    elif phone.startswith("+") and re.fullmatch(r"[1-9][0-9]{7,14}", digits):
        explicit = re.match(r"\+([1-9][0-9]{0,2})[ .-]+\(?([0-9]{1,5})\)?[ .-]+", phone)
        offset, area = 1, 2
        if explicit and explicit[1] != "55" and len(digits) - len(explicit[1] + explicit[2]) >= 4:
            offset, area = len(explicit[1]), len(explicit[2])
        number = {
            "whatsapp_country": digits[:offset],
            "whatsapp_area": digits[offset : offset + area],
            "whatsapp_number": digits[offset + area :],
        }
    values = {
        "email": old.email if old else DEFAULT_CONTACT_EMAIL,
        "instagram_url": get_settings().public_instagram_url.strip(),
        **number,
    }
    try:
        values["instagram_url"] = CommercialChannels.instagram_profile(values["instagram_url"])
    except ValueError:
        values["instagram_url"] = ""
    return CommercialChannels.model_validate(values)


def published_channels(db: Session) -> CommercialChannels:
    row = db.get(ManagedPage, COMMERCIAL_KEY)
    if row and row.published:
        return CommercialChannels.model_validate(row.published)
    return default_channels(db)
