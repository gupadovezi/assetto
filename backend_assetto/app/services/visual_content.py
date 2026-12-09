"""Allowlisted content properties rendered on the public site."""

from urllib.parse import urlsplit

from app.services.cms_content import valid_destination

SERVICES = (
    "sites", "sistemas", "aplicativos", "ia", "automacao", "integracoes", "dados", "cloud",
    "consultoria",
)
SERVICE_CARD_COUNTS = (6, 8, 7, 7, 7, 6, 7, 7, 7)


def group(prefix: str, keys: str) -> set[str]:
    return {f"{prefix}.{key}" for key in keys.split()}


def cards(prefix: str, names: tuple[str, ...], keys: str = "title description") -> set[str]:
    return {key for name in names for key in group(f"{prefix}.{name}", keys)}


HOME = (
    group("principles", "title accent description")
    | cards("principles.cards", ("identity", "engineering", "experience", "evolution"))
    | group("services", "eyebrow title accent description link")
    | cards("services.cards", SERVICES, "title description link")
    | group("autonomy", "eyebrow title accent description note emphasis")
    | cards(
        "autonomy.cards", ("essential", "admin"),
        "title description feature1 feature2 feature3 feature4",
    )
    | group("process", "eyebrow title accent description")
    | cards("process.steps", ("understand", "choose", "build", "test", "continue"))
    | group("about", "eyebrow title accent description belief purpose signature")
    | group("about", "manifesto1 manifesto2 manifesto3")
    | group("contact", "eyebrow title accent description")
)
SERVICE = (
    group("hero", "label title intro")
    | group("argument", "headline description")
    | group("possibilities", "headline")
    | group("approach", "headline description principle")
    | group("closing", "kicker headline")
    | group("demo", "caption run exception introduction")
    | cards("demo.states", ("1", "2", "3", "4"), "label description status context activity")
)
VISUAL_FIELDS = {
    "inicio": HOME,
    "site.catalogo": group("hero", "eyebrow title description")
    | group("closing", "title description")
    | cards("cards", SERVICES, "title description needs link"),
    "cabecalho-site": group("navigation", "work work.href about about.href contact")
    | group("mega", "title description all all.href")
    | cards("mega.cards", SERVICES, "title description href"),
    "rodape-site": group("footer", "description explore legal")
    | cards("footer.links", ("solutions", "about", "sectors", "contact", "booking"), "label"),
    **{
        f"servico-{slug}": SERVICE | cards(
            "possibilities.cards", tuple(str(i) for i in range(1, count + 1)),
        )
        for slug, count in zip(SERVICES, SERVICE_CARD_COUNTS, strict=True)
    },
    **{slug: group("page", "title intro") for slug in ("sobre", "setores", "contato", "agendar")},
    **{slug: {"page.title"} for slug in ("blog", "cases")},
}


def visual_type(key: str) -> str:
    if key.endswith(".href"):
        return "url"
    if key.rsplit(".", 1)[-1] in {"description", "intro", "belief", "purpose", "note"}:
        return "textarea"
    return "text"


def visual_limit(key: str) -> int:
    return {"text": 180, "textarea": 4000, "url": 500}[visual_type(key)]


def visual_schema() -> dict:
    return {
        route: {
            key: {"type": visual_type(key), "maxLength": visual_limit(key)}
            for key in sorted(keys)
        }
        for route, keys in VISUAL_FIELDS.items()
    }


def valid_visual_value(route: str, key: str, value: str) -> bool:
    if key not in VISUAL_FIELDS.get(route, set()) or len(value) > visual_limit(key):
        return False
    if visual_type(key) != "url":
        return True
    if not valid_destination(value, ["fragment", "path", "https"]):
        return False
    return value.lstrip("/") not in {"#contato", "#agendar"} and urlsplit(value).hostname not in {
        "wa.me", "whatsapp.com", "www.whatsapp.com", "api.whatsapp.com", "web.whatsapp.com",
        "instagram.com", "www.instagram.com",
    }
