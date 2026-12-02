"""Content fields shared by the API and the administrative editor."""

import re
from typing import Any
from urllib.parse import urlsplit

SCHEMA: dict[str, Any] = {
    "page": "inicio",
    "pageLabel": "Início",
    "section": "hero",
    "sectionLabel": "Banner principal",
    "fields": [
        {
            "key": "home.hero.badge",
            "label": "Slogan",
            "type": "text",
            "default": "WE BUILD INTELLIGENT SYSTEMS.",
            "help": "Texto exibido acima do título.",
            "maxLength": 100,
            "legacyKey": "114ofrq-1",
        },
        {
            "key": "home.hero.title.first",
            "label": "Título · primeira linha",
            "type": "text",
            "default": "Tecnologia não deveria",
            "help": "Primeiro trecho do título.",
            "maxLength": 100,
            "legacyKey": "vw4xgd-1",
        },
        {
            "key": "home.hero.title.middle",
            "label": "Título · segunda linha",
            "type": "text",
            "default": "limitar o que você",
            "help": "Trecho que antecede o destaque em gradiente.",
            "maxLength": 100,
            "legacyKey": "1wbcw66-1",
        },
        {
            "key": "home.hero.title.highlight",
            "label": "Título · destaque",
            "type": "text",
            "default": "quer construir",
            "help": "Trecho exibido em gradiente.",
            "maxLength": 100,
            "legacyKey": "j9u26f-1",
        },
        {
            "key": "home.hero.title.last",
            "label": "Título · última linha",
            "type": "text",
            "default": ".",
            "help": "Trecho ou pontuação depois do destaque.",
            "maxLength": 100,
            "legacyKey": "10f9v9d-1",
        },
        {
            "key": "home.hero.description",
            "label": "Descrição",
            "type": "textarea",
            "default": "De uma primeira presença digital a sistemas que sustentam "
            "operações inteiras. "
            "Projetamos e desenvolvemos tecnologia que faz sentido para o seu negócio, "
            "para as suas necessidades e para o que você ainda pretende alcançar.",
            "help": "Parágrafo abaixo do título.",
            "maxLength": 400,
            "legacyKey": "11gcgfn-1",
        },
        {
            "key": "home.hero.cta_primary.label",
            "label": "Botão principal · texto",
            "type": "text",
            "default": "Vamos conversar",
            "help": "Rótulo do botão principal.",
            "maxLength": 80,
            "legacyKey": "hfduhl-1",
        },
        {
            "key": "home.hero.cta_primary.href",
            "label": "Botão principal · destino",
            "type": "url",
            "default": "#vamos-conversar",
            "help": "Use #seção, caminho /interno, URL HTTPS ou mailto:.",
            "maxLength": 500,
            "allowedDestinations": ["fragment", "path", "https", "mailto"],
        },
        {
            "key": "home.hero.cta_secondary.label",
            "label": "Botão secundário · texto",
            "type": "text",
            "default": "Conheça nossas soluções",
            "help": "Rótulo do botão secundário.",
            "maxLength": 80,
            "legacyKey": "drxp99-1",
        },
        {
            "key": "home.hero.cta_secondary.href",
            "label": "Botão secundário · destino",
            "type": "url",
            "default": "#solucoes",
            "help": "Use #seção, caminho /interno, URL HTTPS ou mailto:.",
            "maxLength": 500,
            "allowedDestinations": ["fragment", "path", "https", "mailto"],
        },
        {
            "key": "home.hero.visual.caption",
            "label": "Ilustração · legenda",
            "type": "text",
            "default": "Engenharia de software · Inteligência artificial · Automação",
            "help": "Legenda da ilustração animada.",
            "maxLength": 120,
            "legacyKey": "gqf5tq-1",
        },
        {
            "key": "home.hero.visual.status",
            "label": "Ilustração · rótulo",
            "type": "text",
            "default": "SISTEMAS CONECTADOS",
            "help": "Rótulo acima do diagrama conceitual.",
            "maxLength": 80,
            "legacyKey": "164hc5z-1",
        },
    ],
}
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
            return bool(
                value.lower().startswith("https://")
                and url.hostname
                and url.username is None
                and port != 0
            )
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
        field
        and len(value) <= field["maxLength"]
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
