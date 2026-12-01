import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CaseStudyCreate(BaseModel):
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=2, max_length=220)
    client_name: str | None = Field(default=None, max_length=160)
    service_category: str = Field(min_length=2, max_length=160)
    summary: str = Field(min_length=2, max_length=400)
    content_markdown: str = Field(min_length=1)
    cover_image_url: str | None = Field(default=None, max_length=500)
    result_metric_label: str | None = Field(default=None, max_length=120)
    result_metric_value: str | None = Field(default=None, max_length=60)
    published: bool = False


class CaseStudyUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=220)
    client_name: str | None = Field(default=None, max_length=160)
    service_category: str | None = Field(default=None, max_length=160)
    summary: str | None = Field(default=None, max_length=400)
    content_markdown: str | None = None
    cover_image_url: str | None = Field(default=None, max_length=500)
    result_metric_label: str | None = Field(default=None, max_length=120)
    result_metric_value: str | None = Field(default=None, max_length=60)
    published: bool | None = None


class CaseStudyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    client_name: str | None
    service_category: str
    summary: str
    content_markdown: str
    cover_image_url: str | None
    result_metric_label: str | None
    result_metric_value: str | None
    published: bool
    created_at: datetime
    updated_at: datetime


class CaseStudySummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    client_name: str | None
    service_category: str
    summary: str
    cover_image_url: str | None
    result_metric_label: str | None
    result_metric_value: str | None
