"""Media references, bounded image processing and the existing CMS storage."""

import re
from collections.abc import Iterator
from io import BytesIO
from typing import Annotated, Literal

from fastapi import HTTPException
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models.cms import MediaImage

MEDIA_PREFIX = "media:"
MAX_UPLOAD = 2 * 1024 * 1024
MAX_LIBRARY = 100 * 1024 * 1024
FORMATS = {
    "JPEG": ("image/jpeg", {".jpg", ".jpeg"}),
    "PNG": ("image/png", {".png"}),
    "WEBP": ("image/webp", {".webp"}),
    "AVIF": ("image/avif", {".avif"}),
    "GIF": ("image/gif", {".gif"}),
}
ImageId = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]
Percent = Annotated[int, Field(strict=True, ge=0, le=100)]
Dimension = Annotated[int, Field(strict=True, ge=16, le=1920)]


class Crop(BaseModel):
    model_config = ConfigDict(extra="forbid")
    x: Percent = 0
    y: Percent = 0
    width: Annotated[int, Field(strict=True, ge=10, le=100)] = 100
    height: Annotated[int, Field(strict=True, ge=10, le=100)] = 100

    @model_validator(mode="after")
    def inside_image(self) -> "Crop":
        if self.x + self.width > 100 or self.y + self.height > 100:
            raise ValueError("O recorte deve ficar dentro da imagem.")
        return self


class MediaPlacement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    image_id: ImageId
    alt: str = Field(default="", max_length=350)
    decorative: bool = False
    caption: str = Field(default="", max_length=350)
    x: Percent = 50
    y: Percent = 50
    opacity: Percent = 100
    overlay_opacity: Percent = 35
    width: Dimension | None = None
    height: Dimension | None = None
    max_width: Dimension | None = None
    intrinsic_width: Annotated[int, Field(strict=True, ge=1, le=4096)] | None = None
    intrinsic_height: Annotated[int, Field(strict=True, ge=1, le=4096)] | None = None
    ratio: Literal["original", "free", "1/1", "4/3", "16/9", "3/4"] = "original"
    fit: Literal["cover", "contain", "original"] = "cover"
    repeat: Literal["no-repeat", "repeat", "repeat-x", "repeat-y"] = "no-repeat"
    crop: Crop | None = None
    radius: Percent = 0
    contrast: Annotated[int, Field(strict=True, ge=50, le=150)] = 100
    brightness: Annotated[int, Field(strict=True, ge=50, le=150)] = 100
    saturation: Annotated[int, Field(strict=True, ge=0, le=150)] = 100
    shadow: bool = False
    border: bool = False


def lock_media(db: Session) -> None:
    # Serialize CMS writes that may introduce or remove a reference.
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(430534080)"))


def image_references(content: dict) -> Iterator[tuple[str, str]]:
    if image_id := (content.get("seo") or {}).get("image_id"):
        yield image_id, "imagem de compartilhamento"
    for index, block in enumerate(content.get("blocks") or [], 1):
        if image_id := block.get("image_id"):
            yield image_id, f"bloco {index}"
    for key, style in (content.get("appearance") or {}).items():
        if style.get("media"):
            yield style["media"]["image_id"], key
    fields = content.get("fields") or content
    article_image = fields.get("seo_image_id")
    if isinstance(article_image, str) and re.fullmatch(r"[a-f0-9]{32}", article_image):
        yield article_image, "imagem de compartilhamento"
    match = re.fullmatch(
        r"\s*/api/cms/images/([a-f0-9]{32})(?:\?[^#]*)?\s*", fields.get("cover_image_url") or ""
    )
    if match:
        yield match[1], "capa"


def validate_image_references(db: Session, content: dict) -> None:
    ids = {image_id for image_id, _ in image_references(content)}
    if ids and set(db.scalars(select(MediaImage.id).where(MediaImage.id.in_(ids)))) != ids:
        raise HTTPException(422, "Imagem indisponível.")


def inspect_image(data: bytes, content_type: str, suffix: str) -> tuple[str, int, int]:
    try:
        with Image.open(BytesIO(data), formats=list(FORMATS)) as image:
            kind = image.format or ""
            mime, extensions = FORMATS[kind]
            if mime != content_type or suffix and suffix not in extensions:
                raise HTTPException(415, "O formato real deve corresponder ao tipo e à extensão.")
            if max(image.size) > 4096 or image.width * image.height > 12_000_000:
                raise HTTPException(422, "A imagem deve ter até 4096 px e 12 megapixels.")
            if getattr(image, "is_animated", False):
                raise HTTPException(422, "Envie uma imagem estática.")
            image.verify()
        with Image.open(BytesIO(data), formats=[kind]) as decoded:
            oriented = ImageOps.exif_transpose(decoded)
            oriented.load()
            return kind, oriented.width, oriented.height
    except (OSError, SyntaxError, ValueError, KeyError, Image.DecompressionBombError) as error:
        raise HTTPException(415, "Imagem inválida ou incompleta.") from error


def rendition(data: bytes, size: int) -> bytes:
    with Image.open(BytesIO(data), formats=list(FORMATS)) as source:
        if max(source.size) > 4096 or source.width * source.height > 12_000_000:
            raise ValueError("Imagem acima do limite de renderização.")
        normalized = ImageOps.exif_transpose(source).convert("RGBA")
        normalized.thumbnail((size, size), Image.Resampling.LANCZOS)
        normalized.info.clear()
        output = BytesIO()
        normalized.save(output, format="WEBP", quality=84, method=2)
        if output.tell() > MAX_UPLOAD:
            normalized.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
            output = BytesIO()
            normalized.save(output, format="WEBP", quality=78, method=2)
        return output.getvalue()
