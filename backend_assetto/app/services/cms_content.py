"""Content fields shared by the API and the administrative editor."""

import json
import re
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

SCHEMA = json.loads(
    (Path(__file__).resolve().parents[2] / "public" / "cms-content-schema.json").read_text(
        encoding="utf-8"
    )
)
HOME_PAGE: str = SCHEMA["page"]
FIELDS = {field["key"]: field for field in SCHEMA["fields"]}
LEGACY_KEYS = [field["legacyKey"] for field in FIELDS.values() if "legacyKey" in field]
if len(FIELDS) != len(SCHEMA["fields"]) or len(set(LEGACY_KEYS)) != len(LEGACY_KEYS):
    raise ValueError("Duplicate semantic field or ambiguous legacy alias in CMS schema")


def valid_destination(value: str, allowed: list[str]) -> bool:
    if not value or any(c.isspace() or not c.isprintable() or c == "\\" for c in value):
        return False
    if value.startswith("#"):
        return "fragment" in allowed and len(value) > 1
    if value.startswith("/"):
        return "path" in allowed and not value.startswith("//")
    try:
        url = urlsplit(value)
        if url.scheme == "https" and "https" in allowed:
            port = url.port
            return bool(value.lower().startswith("https://") and url.hostname
                        and url.username is None and port != 0)
    except ValueError:
        return False
    return (
        url.scheme == "mailto"
        and "mailto" in allowed
        and not url.netloc
        and not url.fragment
        and re.fullmatch(r"[^@/?#%]+@[^@/?#%]+\.[^@/?#%]+", url.path) is not None
        and not re.search(r"%0[ad]", url.query, re.IGNORECASE)
    )


def valid_field_value(key: str, value: str) -> bool:
    field = FIELDS.get(key)
    return bool(
        field and len(value) <= field["maxLength"]
        and (field["type"] != "url" or valid_destination(value, field["allowedDestinations"]))
    )


def add_semantic_content(content: dict[str, Any]) -> dict[str, Any]:
    """Project known legacy fields without mutating the snapshot or discarding legacy values."""
    semantic = dict(content.get("semantic_content") or {})
    legacy = content.get("layout_text") or {}
    for key, field in FIELDS.items():
        value = legacy.get(field.get("legacyKey"))
        if key not in semantic and isinstance(value, str) and valid_field_value(key, value):
            semantic[key] = value
    return {**content, "semantic_content": semantic}
