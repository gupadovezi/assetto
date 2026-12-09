from pathlib import Path
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models.blog import BlogPost
from app.models.case_study import CaseStudy
from app.models.cms import ManagedPage
from app.services.seo import SeoSettings, render_metadata
from app.services.visual_content import SERVICES

router = APIRouter(include_in_schema=False)
HTML = Path(__file__).resolve().parents[2] / "public" / "site-shell.html"
LANDINGS = {
    "inicio": ("/", "ASSETTO | Engenharia de software, IA e automação"),
    "site.catalogo": ("/solucoes", "Soluções | ASSETTO"),
    **{
        f"servico-{slug}": (f"/solucoes/{slug}", f"{slug.capitalize()} | ASSETTO")
        for slug in SERVICES
    },
}
INSTITUTIONAL = {"sobre", "setores", "contato", "agendar"}


def origin() -> str:
    return get_settings().public_site_url.rstrip("/")


def published(db: Session, key: str) -> dict:
    row = db.get(ManagedPage, key)
    return (row.published or {}) if row else {}


def seo_page(
    db: Session,
    key: str,
    path: str,
    fallback: str,
    *,
    index: bool = True,
    article: bool = False,
    route: str = "",
) -> HTMLResponse:
    degraded = False
    try:
        body = published(db, key)
        identity = published(db, "site.identidade")
        base = identity.get("seo") or {}
        if not base.get("image_id"):
            logo = (identity.get("appearance") or {}).get("logo", {}).get("media") or {}
            base = {**base, "image_id": logo.get("image_id")}
    except OperationalError:
        if key not in LANDINGS:
            raise
        degraded = True
        body, base = {}, {}
    values = body.get("seo") or {}
    if article:
        fields = body.get("fields") or {}
        values = SeoSettings.model_validate(
            {name[4:]: value for name, value in fields.items() if name.startswith("seo_") and value}
        ).model_dump()
    html, indexable = render_metadata(
        HTML.read_text(encoding="utf-8"),
        origin(),
        path,
        base,
        {**values, "fallback": body.get("title") or fallback},
        index,
        article,
    )
    if route:
        html = html.replace("<body>", f'<body data-public-route="{escape(route)}">', 1)
    if path.startswith("/solucoes/"):
        html = html.replace("<body>", '<body data-service-pending="">', 1)
    headers = {"X-Robots-Tag": "noindex, follow"} if not indexable else {}
    if degraded:
        headers["Cache-Control"] = "no-store"
    return HTMLResponse(html, headers=headers)


@router.get("/")
@router.get("/public-render/home")
def home(db: Session = Depends(get_db)) -> HTMLResponse:
    return seo_page(db, "inicio", *LANDINGS["inicio"])


@router.get("/solucoes")
@router.get("/public-render/catalog")
def catalog(db: Session = Depends(get_db)) -> HTMLResponse:
    return seo_page(db, "site.catalogo", *LANDINGS["site.catalogo"])


@router.get("/solucoes/{slug}")
@router.get("/public-render/service/{slug}")
def service(slug: str, db: Session = Depends(get_db)) -> HTMLResponse:
    key = "servico-" + slug
    if key not in LANDINGS:
        raise HTTPException(404)
    return seo_page(db, key, *LANDINGS[key])


@router.get("/paginas/{slug}")
def managed_page(slug: str, db: Session = Depends(get_db)) -> HTMLResponse:
    data = published(db, slug)
    if slug not in INSTITUTIONAL and (not data or "title" not in data or data.get("visual_only")):
        raise HTTPException(404)
    route = slug if slug in INSTITUTIONAL else "pagina/" + slug
    return seo_page(
        db,
        slug,
        "/paginas/" + slug,
        (data.get("title") or slug) + " | ASSETTO",
        index=slug not in {"contato", "agendar"},
        route=route,
    )


@router.get("/blog/{slug}")
def article(slug: str, db: Session = Depends(get_db)) -> HTMLResponse:
    return article_page("blog", slug, db)


@router.get("/cases/{slug}")
def case(slug: str, db: Session = Depends(get_db)) -> HTMLResponse:
    return article_page("cases", slug, db)


def article_page(kind: str, slug: str, db: Session) -> HTMLResponse:
    model: type[BlogPost] | type[CaseStudy]
    model = BlogPost if kind == "blog" else CaseStudy
    row = db.execute(
        select(model.id, model.slug, model.title).where(
            model.slug == slug, model.published.is_(True)
        )
    ).first()
    if row is None:
        raise HTTPException(404)
    route = kind + "/" + row.slug
    return seo_page(
        db,
        f"article:{kind}:{row.id.hex}",
        "/" + route,
        row.title + " | ASSETTO",
        index=False,
        article=True,
        route=route,
    )


@router.get("/robots.txt", response_class=PlainTextResponse)
def robots() -> str:
    return (
        "User-agent: *\nDisallow: /api/\nAllow: /api/cms/images/\n"
        f"Disallow: /preview-modules/\nDisallow: /public-render/\nSitemap: {origin()}/sitemap.xml\n"
    )


@router.get("/sitemap.xml")
def sitemap(db: Session = Depends(get_db)) -> Response:
    global_seo = published(db, "site.identidade").get("seo") or {}
    paths = []
    for key, (path, _) in LANDINGS.items():
        settings = published(db, key).get("seo") or {}
        if (
            settings.get("index") is not False
            and (settings.get("index") is True or global_seo.get("index") is not False)
            and (settings.get("canonical") or path) == path
        ):
            paths.append(path)
    for slug in sorted(INSTITUTIONAL - {"contato", "agendar"}):
        seo = published(db, slug).get("seo") or {}
        path = "/paginas/" + slug
        if (
            seo.get("index") is True
            or (seo.get("index") is not False and global_seo.get("index") is not False)
        ) and (not seo.get("canonical") or seo["canonical"] == path):
            paths.append(path)
    for row in db.scalars(select(ManagedPage).where(ManagedPage.published.is_not(None))):
        if row.slug in INSTITUTIONAL or row.slug in LANDINGS or not row.published:
            continue
        if not row.slug.startswith("article:"):
            seo = row.published.get("seo") or {}
            path = "/paginas/" + row.slug
            if (
                seo.get("index") is True
                and not row.published.get("visual_only")
                and (seo.get("canonical") or path) == path
                and "title" in row.published
            ):
                paths.append(path)
    for kind, model in (("blog", BlogPost), ("cases", CaseStudy)):
        for item_id, slug in db.execute(
            select(model.id, model.slug).where(model.published.is_(True))
        ):
            fields = published(db, f"article:{kind}:{item_id.hex}").get("fields") or {}
            path = f"/{kind}/{slug}"
            if fields.get("seo_index") == "true" and (fields.get("seo_canonical") or path) == path:
                paths.append(path)
    items = "".join(
        f"<url><loc>{escape(origin() + path)}</loc></url>" for path in dict.fromkeys(paths)
    )
    return Response(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + items + "</urlset>",
        media_type="application/xml",
    )
