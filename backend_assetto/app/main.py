"""FastAPI application entrypoint."""

import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import OperationalError
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response

from app.config import get_settings
from app.routers import (
    admin_auth,
    blog,
    booking,
    cases,
    cms,
    contact,
    discovery,
    health,
    media,
    newsletter,
    site,
)

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Backend API for the Assetto marketing site: lead capture, "
    "newsletter, blog/case-study CMS, and conversation booking.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    expose_headers=["X-CMS-State"],
    allow_headers=["Authorization", "Content-Type", "X-Image-Name", "X-CMS-Revision"] + (
        ["X-Admin-Api-Key"] if settings.development_admin_auth_enabled else []
    ),
)


@app.exception_handler(RequestValidationError)
async def hide_authentication_inputs(request: Request, error: RequestValidationError) -> Response:
    if request.url.path.startswith("/api/admin-auth/"):
        return JSONResponse(status_code=422, content={"detail": "Confira os dados informados."})
    return await request_validation_exception_handler(request, error)


@app.middleware("http")
async def prevent_private_response_caching(
    request: Request, call_next: RequestResponseEndpoint,
) -> Response:
    response = await call_next(request)
    path = request.url.path
    if (path.startswith(("/api/admin-auth/", "/api/cms/admin/")) or "/admin/" in path
            or (path.startswith("/api/") and ("authorization" in request.headers))):
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.exception_handler(OperationalError)
async def database_unavailable(request: Request, error: OperationalError) -> JSONResponse:
    message = str(error.orig).lower()
    reason = next(
        (
            label
            for marker, label in (
                ("password authentication failed", "password_rejected"),
                ("tenant or user not found", "pooler_user_not_found"),
                ("could not translate host", "dns_resolution"),
                ("timeout", "connection_timeout"),
                ("network is unreachable", "network_unreachable"),
                ("connection refused", "connection_refused"),
                ("max client", "pooler_client_limit"),
                ("maxclients", "pooler_client_limit"),
                ("too many connections", "connection_limit"),
                ("remaining connection slots", "connection_limit"),
                ("sorry, too many clients", "connection_limit"),
                ("idle-session timeout", "idle_session_timeout"),
                ("server closed the connection", "server_closed_connection"),
                ("ssl", "ssl_connection_error"),
                ("no route to host", "network_unreachable"),
            )
            if marker in message
        ),
        "database_connection_error",
    )
    sqlstate = getattr(error.orig, "sqlstate", None)
    safe_state = (
        sqlstate if isinstance(sqlstate, str) and sqlstate.isalnum() and len(sqlstate) == 5 else "-"
    )
    logging.getLogger("assetto.database").error(
        "Database unavailable: %s SQLSTATE=%s", reason, safe_state,
    )
    return JSONResponse(status_code=503, content={"detail": "Banco de dados indisponível."})


app.include_router(health.router)
app.include_router(contact.router)
app.include_router(newsletter.router)
app.include_router(blog.router)
app.include_router(cases.router)
app.include_router(booking.router)
app.include_router(site.router)
app.include_router(cms.router)
app.include_router(media.router)
app.include_router(admin_auth.router)

# Serve the website when running the API directly from the repository.
backend_root = Path(__file__).resolve().parents[1]
frontend = backend_root / "public"
if (frontend / "site-shell.html").is_file():
    app.include_router(discovery.router)
    @app.get("/admin-preview", include_in_schema=False)
    def preview_shell() -> HTMLResponse:
        source = (frontend / "site-shell.html").read_bytes().decode("utf-8")
        source = source.replace(
            '<script src="/api.js?v=521" defer>',
            '<script src="/preview-frame.js?v=538" defer></script>'
            '<script src="/api.js?v=521" defer>',
            1,
        )
        return HTMLResponse(source, headers={
            "Cache-Control": "private, no-store",
            "X-Robots-Tag": "noindex, nofollow",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": (
                "default-src 'none'; script-src 'self'; "
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                "font-src https://fonts.gstatic.com; img-src 'self' blob: data:; "
                "connect-src 'none'; "
                "form-action 'none'; base-uri 'none'; frame-ancestors 'self'; sandbox allow-scripts"
            ),
        })

    @app.get("/preview-modules/{filename}", include_in_schema=False)
    def preview_module(filename: str) -> FileResponse:
        if filename not in {
            "service-pages.js", "service-copy.js", "service-demos.js", "service-illustrations.js",
        }:
            raise HTTPException(status_code=404)
        return FileResponse(frontend / filename, headers={
            "Access-Control-Allow-Origin": "*",
            "X-Content-Type-Options": "nosniff",
        })

    app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
