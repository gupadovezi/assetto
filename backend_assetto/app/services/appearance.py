"""Typed, bounded CSS inputs. Stored values contain no CSS declarations."""

import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.services.media import MediaPlacement
from app.services.visual_content import VISUAL_FIELDS

IDENTITY = "site.identidade"
Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{8}$")]
Font = Literal["Sora", "IBM Plex Sans", "JetBrains Mono", "system-ui"]
Opacity = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
Spacing = Annotated[int, Field(ge=0, le=96, strict=True)]


class Stop(BaseModel):
    model_config = ConfigDict(extra="forbid")
    color: Color
    position: Annotated[int, Field(ge=0, le=100, strict=True)]


class Gradient(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["linear", "radial"]
    angle: Annotated[int, Field(ge=0, le=360, strict=True)] = 135
    stops: Annotated[list[Stop], Field(min_length=2, max_length=8)]

    @model_validator(mode="after")
    def ordered(self) -> "Gradient":
        if any(a.position > b.position for a, b in zip(self.stops, self.stops[1:], strict=False)):
            raise ValueError("As posições do gradiente devem estar em ordem.")
        return self


class Appearance(BaseModel):
    model_config = ConfigDict(extra="forbid")
    media: MediaPlacement | None = None
    color: Color | None = None
    background: Color | Gradient | None = None
    border_color: Color | None = None
    hover_background: Color | None = None
    glow: Color | None = None
    accent: Color | None = None
    primary: Color | None = None
    secondary: Color | None = None
    surface: Color | None = None
    institutional_gradient: Gradient | None = None
    description_color: Color | None = None
    title_color: Color | None = None
    font: Font | None = None
    font_size: Annotated[int, Field(ge=12, le=88, strict=True)] | None = None
    weight: Literal[400, 500, 600, 700, 800] | None = None
    align: Literal["start", "center", "end"] | None = None
    line_height: Annotated[float, Field(ge=1, le=2.5, allow_inf_nan=False)] | None = None
    tracking: Annotated[float, Field(ge=-2, le=8, allow_inf_nan=False)] | None = None
    font_style: Literal["normal", "italic"] | None = None
    decoration: Literal["none", "underline", "line-through"] | None = None
    padding: Spacing | None = None
    margin: Spacing | None = None
    gap: Spacing | None = None
    radius: Spacing | None = None
    border_width: Annotated[int, Field(ge=0, le=8, strict=True)] | None = None
    max_width: Annotated[int, Field(ge=240, le=1600, strict=True)] | None = None
    min_height: Annotated[int, Field(ge=0, le=480, strict=True)] | None = None
    shadow: Literal["none", "soft", "raised"] | None = None
    icon: Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9-]{0,32}$")] | None = None
    icon_color: Color | None = None
    icon_size: Annotated[int, Field(ge=12, le=64, strict=True)] | None = None
    icon_stroke: Annotated[float, Field(ge=0.5, le=4, allow_inf_nan=False)] | None = None
    icon_opacity: Opacity | None = None
    motion: Literal["on", "off"] | None = None
    speed: Annotated[float, Field(ge=0.5, le=3, allow_inf_nan=False)] | None = None
    intensity: Opacity | None = None


TEXT = {
    "color",
    "font",
    "font_size",
    "weight",
    "align",
    "line_height",
    "tracking",
    "font_style",
    "decoration",
}
LAYOUT = {
    "padding",
    "margin",
    "gap",
    "radius",
    "border_width",
    "border_color",
    "max_width",
    "min_height",
    "shadow",
    "align",
}
ICON = {"icon", "icon_color", "icon_size", "icon_stroke", "icon_opacity"}
SURFACE = LAYOUT | {"background", "media"}
EFFECTS = {"motion", "speed", "intensity", "glow"}
PROPERTIES = {
    "text": TEXT,
    "heading": TEXT,
    "button": TEXT | SURFACE | ICON | {"hover_background"},
    "card": SURFACE
    | ICON
    | EFFECTS
    | {"title_color", "description_color", "accent", "hover_background"},
    "section": SURFACE | TEXT | {"accent", "motion"},
    "page": SURFACE | TEXT,
    "effect": EFFECTS | {"media"},
    "icon": ICON,
    "image": {"media"},
    "body": {
        "font",
        "background",
        "color",
        "description_color",
        "accent",
        "border_color",
        "primary",
        "secondary",
        "surface",
        "institutional_gradient", "media",
    },
}
GLOBAL_TYPES = {
    "body": "body", "heading": "heading", "button": "button", "card": "card",
    "logo": "image", "logo-header": "image", "logo-footer": "image", "favicon": "image",
    "logo-admin": "image", "logo-login": "image",
}
TARGET = re.compile(
    r"(text|heading|button|card|section|page|effect|icon|image):([a-z0-9.-]{1,120})"
)


def style_role(route: str, key: str) -> str | None:
    if route == IDENTITY:
        return GLOBAL_TYPES.get(key)
    match = TARGET.fullmatch(key)
    if not match:
        return None
    role, name = match.groups()
    if role == "page" and name == "root":
        return role
    if role == "image" and (
        re.fullmatch(r"managed\.block\.[0-9a-f]{32}\.image", name)
        or (route, name) in {("cabecalho-site", "shared.logo"), ("rodape-site", "shared.logo")}
    ):
        return role
    known = VISUAL_FIELDS.get(route, set())
    if role in {"card", "icon"} and any(
        key.startswith(name + ".") for key in known if ".cards." in key or key.startswith("cards.")
    ):
        return role
    if role == "section" and name in {
        "home.hero",
        "home.principles",
        "home.services",
        "home.autonomy",
        "home.process",
        "home.about",
        "home.contact",
        "catalog.hero",
        "catalog.cards",
        "catalog.closing",
        "shared.header",
        "shared.mega",
        "shared.footer",
        "service.hero",
        "service.argument",
        "service.possibilities",
        "service.approach",
        "service.closing",
        "service.demo",
        "page.content",
        "page.form",
    }:
        return role
    if role == "effect" and name == "service.illustration" and route.startswith("servico-"):
        return role
    if role == "button" and (
        name in known
        or name.startswith("home.hero.cta_")
        or re.fullmatch(
            r"(?:hero|closing|contact|navigation|cards\.[a-z-]+)\.(?:whatsapp|options|form|contact)",
            name,
        )
    ):
        return role
    if role in {"text", "heading"} and (
        name in VISUAL_FIELDS.get(route, set())
        or (route == "inicio" and name.startswith("home.hero."))
        or re.fullmatch(r"managed\.(?:title|block\.[0-9a-f]{32}\.(?:heading|text))", name)
    ):
        return role
    return None


def validate_styles(route: str, styles: dict[str, Appearance], icons: set[str]) -> bool:
    for key, style in styles.items():
        role = style_role(route, key)
        if not role or set(style.model_dump(exclude_none=True)) - PROPERTIES[role]:
            return False
        if style.icon and style.icon not in icons:
            return False
    return True
