"""CineFinder FastAPI application entry point."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.core.rate_limit import limiter
from app.database import check_db_connection, init_db
from app.routers import auth, downloads, movies, users, watchlist
from app.services.omdb import close_omdb_client
from app.services.tmdb import close_tmdb_client

logger = logging.getLogger("cinefinder")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database schema on startup and close HTTP clients on shutdown."""
    if (
        settings.environment.lower() == "production"
        and settings.jwt_secret_key == "change-me-in-env-before-production"
    ):
        logger.warning(
            "SECURITY WARNING: JWT_SECRET_KEY is using the default placeholder in production!"
        )
    init_db()
    yield
    await close_tmdb_client()
    await close_omdb_client()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Backend API for CineFinder — movie discovery, official regional streaming "
        "availability, user watchlists, and authorized download tracking."
    ),
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Return a safe generic error response without exposing internal stack traces."""
    logger.exception("Unhandled backend error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/", tags=["Root"])
async def read_root() -> dict[str, str]:
    """Basic welcome endpoint identifying the API."""
    return {
        "name": settings.app_name,
        "version": app.version,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str | bool]:
    """Health check reporting API, database, and TMDB configuration status."""
    db_ok = check_db_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": app.version,
        "environment": settings.environment,
        "database": "connected" if db_ok else "error",
        "tmdb_configured": settings.tmdb_configured,
        "omdb_configured": settings.omdb_configured,
        "metadata_provider": settings.movie_metadata_provider,
        "default_region": settings.default_region,
    }


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(watchlist.router)
app.include_router(downloads.router)
app.include_router(movies.router)
