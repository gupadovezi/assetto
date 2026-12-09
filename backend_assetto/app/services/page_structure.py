from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.services.visual_content import SERVICES

HOME = [
    "home." + key
    for key in (
        "hero",
        "principles",
        "services",
        "autonomy",
        "process",
        "about",
        "contact",
    )
]
EARLY = {"sites", "aplicativos", "ia", "integracoes", "cloud"}
Section = Annotated[str, StringConstraints(pattern=r"^[a-z0-9.-]{1,60}$")]


class Structure(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order: list[Section] = Field(default_factory=list, max_length=50)
    hidden: list[Section] = Field(default_factory=list, max_length=50)


def structure_rules(slug: str, content: dict) -> tuple[list[str], set[str], set[str]]:
    managed = not content.get("visual_only")
    if slug == "inicio" and (not managed or content.get("layout_enabled")):
        return HOME, set(HOME[1:-1]), {"home.principles", "home.autonomy", "home.process"}
    service = slug.removeprefix("servico-")
    if slug.startswith("servico-") and service in SERVICES and not managed:
        first, last = ("argument", "approach") if service in EARLY else ("approach", "argument")
        order = ["service." + name for name in ("hero", first, "possibilities", last, "closing")]
        return order, set(order[1:-1]), {"service.possibilities"}
    if managed and slug not in {
        "cabecalho-site",
        "rodape-site",
        "site.identidade",
        "site.catalogo",
    }:
        order = [
            "block." + block["visual_id"]
            for block in content.get("blocks", [])
            if block["visual_id"]
        ]
        return order, set(order), set(order)
    return [], set(), set()


def validate_structure(slug: str, content: dict, structure: Structure) -> bool:
    original, movable, hideable = structure_rules(slug, content)
    if len(set(structure.hidden)) != len(structure.hidden) or set(structure.hidden) - hideable:
        return False
    if not structure.order:
        return True
    return (
        len(set(structure.order)) == len(original)
        and set(structure.order) == set(original)
        and all(
            key in movable or structure.order[index] == key for index, key in enumerate(original)
        )
    )
