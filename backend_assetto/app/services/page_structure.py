from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SerializerFunctionWrapHandler,
    StringConstraints,
    model_serializer,
)

from app.services.visual_content import SERVICE_CARD_COUNTS, SERVICES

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
CATALOG = ["catalog.hero", "catalog.cards", "catalog.closing"]
Section = Annotated[str, StringConstraints(pattern=r"^[a-z0-9.-]{1,60}$")]


class Structure(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order: list[Section] = Field(default_factory=list, max_length=50)
    hidden: list[Section] = Field(default_factory=list, max_length=50)
    cards: list[Section] = Field(default_factory=list, max_length=12)

    @model_serializer(mode="wrap")
    def serialize(self, handler: SerializerFunctionWrapHandler) -> dict:
        result = handler(self)
        if not self.cards:
            result.pop("cards", None)
        return result


def structure_rules(slug: str, content: dict) -> tuple[list[str], set[str], set[str]]:
    managed = not content.get("visual_only")
    if slug == "inicio" and (not managed or content.get("layout_enabled")):
        cards = {"home.card." + item for item in SERVICES}
        return HOME, set(HOME[1:-1]), {"home.principles", "home.autonomy", "home.process"} | cards
    if slug == "site.catalogo" and not managed:
        cards = {"catalog.card." + item for item in SERVICES}
        return CATALOG, set(CATALOG[1:]), {"catalog.closing"} | cards
    service = slug.removeprefix("servico-")
    if slug.startswith("servico-") and service in SERVICES and not managed:
        first, last = ("argument", "approach") if service in EARLY else ("approach", "argument")
        order = ["service." + name for name in ("hero", first, "possibilities", last, "closing")]
        count = SERVICE_CARD_COUNTS[SERVICES.index(service)]
        cards = {f"service.card.{index}" for index in range(1, count + 1)}
        return order, set(order[1:-1]), {"service.possibilities"} | cards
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
    card_keys = {key for key in hideable if ".card." in key}
    if structure.cards and (
        len(structure.cards) != len(card_keys) or set(structure.cards) != card_keys
    ):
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
