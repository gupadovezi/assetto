import re
from html import escape, unescape

from pydantic import BaseModel, ConfigDict, Field


class SeoSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(default="", max_length=100)
    description: str = Field(default="", max_length=300)
    canonical: str = Field(
        default="",
        max_length=200,
        pattern=r"^(?:|/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*)?)$",
    )
    index: bool | None = None
    share_title: str = Field(default="", max_length=100)
    share_description: str = Field(default="", max_length=300)
    image_id: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")


def render_metadata(
    source: str,
    origin: str,
    path: str,
    base: dict,
    current: dict,
    index_default: bool,
    article: bool = False,
) -> tuple[str, bool]:
    settings = {**base, **{k: v for k, v in current.items() if v is not None and v != ""}}
    title = settings.get("title") or current.get("fallback") or "ASSETTO"
    existing = re.search(r'<meta name="description" content="([^"]*)"', source)
    description = settings.get("description") or (unescape(existing[1]) if existing else "")
    canonical = origin + (current.get("canonical") or path)
    allowed = index_default if settings.get("index") is None else settings["index"]
    image = settings.get("image_id")
    share_title = settings.get("share_title") or title
    share_description = settings.get("share_description") or description
    tags = [f'<link rel="canonical" href="{escape(canonical, quote=True)}">']
    if settings.get("title"):
        tags.append('<meta name="assetto-custom-title" content="true">')
    tags += [
        f'<meta {attribute}="{key}" content="{escape(value, quote=True)}">'
        for attribute, key, value in [
            ("name", "description", description),
            ("name", "robots", "index,follow" if allowed else "noindex,follow"),
            ("property", "og:type", "article" if article else "website"),
            ("property", "og:url", canonical),
            ("property", "og:title", share_title),
            ("property", "og:description", share_description),
            ("name", "twitter:card", "summary_large_image" if image else "summary"),
            ("name", "twitter:title", share_title),
            ("name", "twitter:description", share_description),
        ]
        if value
    ]
    if image:
        url = f"{origin}/api/cms/images/{image}"
        tags += [
            f'<meta property="og:image" content="{url}">',
            f'<meta name="twitter:image" content="{url}">',
        ]
    updated = re.sub(
        r"<title>.*?</title>", lambda _: f"<title>{escape(title)}</title>", source, count=1
    )
    if description:
        updated = re.sub(r'<meta name="description"[^>]*>', "", updated, count=1)
    return updated.replace("</head>", "\n".join(tags) + "\n</head>", 1), bool(allowed)
