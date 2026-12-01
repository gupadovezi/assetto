import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class BlogPostCreate(BaseModel):
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=2, max_length=220)
    excerpt: str = Field(min_length=2, max_length=400)
    content_markdown: str = Field(min_length=1)
    cover_image_url: str | None = Field(default=None, max_length=500)
    author_name: str = Field(default="Equipe Assetto", max_length=120)
    published: bool = False


class BlogPostUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=220)
    excerpt: str | None = Field(default=None, max_length=400)
    content_markdown: str | None = None
    cover_image_url: str | None = Field(default=None, max_length=500)
    author_name: str | None = Field(default=None, max_length=120)
    published: bool | None = None


class BlogPostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    excerpt: str
    content_markdown: str
    cover_image_url: str | None
    author_name: str
    published: bool
    created_at: datetime
    updated_at: datetime


class BlogPostSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    excerpt: str
    cover_image_url: str | None
    author_name: str
    created_at: datetime
