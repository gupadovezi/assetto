"""FastAPI application entrypoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import blog, booking, cases, contact, health, newsletter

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
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(contact.router)
app.include_router(newsletter.router)
app.include_router(blog.router)
app.include_router(cases.router)
app.include_router(booking.router)
