"""Asynchronous TMDB API client with timeouts, safe parsing, and TTL caching."""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from app.config import get_settings
from app.schemas.movie import (
    CastMember,
    GenreSchema,
    MovieDetails,
    MovieListResponse,
    MovieSummary,
    ProductionCompany,
)

logger = logging.getLogger("cinefinder.tmdb")

_CACHE_MAX_ENTRIES = 256
_DEFAULT_CACHE_TTL_SECONDS = 300.0
_GENRE_CACHE_TTL_SECONDS = 86400.0

_http_client: httpx.AsyncClient | None = None
_cache: dict[str, tuple[float, Any]] = {}


class TMDBError(Exception):
    """Base error raised by the TMDB service."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class TMDBNotConfiguredError(TMDBError):
    """Raised when TMDB_ACCESS_TOKEN is missing or still a placeholder."""

    def __init__(self) -> None:
        super().__init__(
            "TMDB_ACCESS_TOKEN is not configured. Add your official TMDB v4 Read Access Token "
            "to cinefinder-backend/.env and restart the server.",
            status_code=503,
        )


class TMDBNotFoundError(TMDBError):
    """Raised when TMDB reports a movie or resource does not exist."""

    def __init__(self, message: str = "The requested movie was not found on TMDB.") -> None:
        super().__init__(message, status_code=404)


def _get_http_client() -> httpx.AsyncClient:
    """Reuse a single pooled AsyncClient across requests."""
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, connect=5.0),
            headers={"Accept": "application/json"},
        )
    return _http_client


async def close_tmdb_client() -> None:
    """Close the shared HTTPX client cleanly during FastAPI shutdown."""
    global _http_client
    if _http_client is not None and not _http_client.is_closed:
        await _http_client.aclose()
    _http_client = None


def clear_tmdb_cache() -> None:
    """Clear cached TMDB responses (useful in tests or manual refresh)."""
    _cache.clear()


def _cache_key(endpoint: str, params: dict[str, Any] | None) -> str:
    sorted_items = sorted((params or {}).items())
    return f"{endpoint}?{sorted_items}"


def _cache_get(key: str) -> Any | None:
    entry = _cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _cache.pop(key, None)
        return None
    return value


def _cache_set(key: str, value: Any, ttl_seconds: float) -> None:
    if len(_cache) >= _CACHE_MAX_ENTRIES:
        now = time.monotonic()
        expired = [k for k, (exp, _v) in _cache.items() if now >= exp]
        for k in expired:
            _cache.pop(k, None)
        if len(_cache) >= _CACHE_MAX_ENTRIES:
            oldest_key = min(_cache, key=lambda k: _cache[k][0])
            _cache.pop(oldest_key, None)
    _cache[key] = (time.monotonic() + ttl_seconds, value)


async def tmdb_get(
    endpoint: str,
    params: dict[str, Any] | None = None,
    *,
    cache_ttl: float = _DEFAULT_CACHE_TTL_SECONDS,
) -> dict[str, Any]:
    """Perform an authenticated GET request against the official TMDB v3 API."""
    settings = get_settings()
    if not settings.tmdb_configured:
        raise TMDBNotConfiguredError()

    clean_params = {k: v for k, v in (params or {}).items() if v is not None and v != ""}
    key = _cache_key(endpoint, clean_params)
    if cache_ttl > 0:
        cached = _cache_get(key)
        if cached is not None:
            return cached

    url = f"{settings.tmdb_base_url.rstrip('/')}/{endpoint.lstrip('/')}"
    headers = {"Authorization": f"Bearer {settings.tmdb_access_token.strip()}"}
    client = _get_http_client()

    try:
        response = await client.get(url, params=clean_params, headers=headers)
    except httpx.TimeoutException as exc:
        logger.warning("TMDB request timed out for %s: %s", endpoint, exc)
        raise TMDBError("Movie metadata service timed out. Please try again.", 504) from exc
    except httpx.RequestError as exc:
        logger.warning("TMDB network error for %s: %s", endpoint, exc)
        raise TMDBError("Could not connect to TMDB movie metadata service.", 502) from exc

    if response.status_code == 404:
        raise TMDBNotFoundError()
    if response.status_code == 401:
        logger.error("TMDB rejected API credentials (HTTP 401).")
        raise TMDBError(
            "TMDB rejected the configured access token. Verify TMDB_ACCESS_TOKEN in .env.",
            502,
        )
    if response.status_code == 429:
        raise TMDBError("TMDB rate limit reached. Please retry in a moment.", 429)
    if response.status_code >= 400:
        logger.warning("TMDB returned HTTP %s for %s", response.status_code, endpoint)
        raise TMDBError("TMDB returned an unexpected error response.", 502)

    try:
        payload = response.json()
    except ValueError as exc:
        raise TMDBError("Received invalid JSON from TMDB.", 502) from exc

    if cache_ttl > 0:
        _cache_set(key, payload, cache_ttl)
    return payload


def parse_movie_summary(raw: dict[str, Any]) -> MovieSummary:
    """Safely map a TMDB list movie item into our MovieSummary schema."""
    genres = [
        GenreSchema(id=int(g["id"]), name=str(g["name"]))
        for g in (raw.get("genres") or [])
        if isinstance(g, dict) and "id" in g and "name" in g
    ]
    genre_ids = [int(gid) for gid in (raw.get("genre_ids") or []) if isinstance(gid, int)]
    if not genre_ids and genres:
        genre_ids = [g.id for g in genres]

    return MovieSummary(
        id=int(raw["id"]),
        title=str(raw.get("title") or raw.get("original_title") or "Untitled"),
        overview=str(raw.get("overview") or ""),
        poster_path=raw.get("poster_path"),
        backdrop_path=raw.get("backdrop_path"),
        release_date=raw.get("release_date") or None,
        original_language=raw.get("original_language") or None,
        vote_average=float(raw.get("vote_average") or 0.0),
        vote_count=int(raw.get("vote_count") or 0),
        genre_ids=genre_ids,
        genres=genres,
    )


def parse_movie_list(raw: dict[str, Any]) -> MovieListResponse:
    """Safely map a paginated TMDB movie response into MovieListResponse."""
    items = [
        parse_movie_summary(item)
        for item in (raw.get("results") or [])
        if isinstance(item, dict) and item.get("id") is not None
    ]
    total_pages = max(1, int(raw.get("total_pages") or 1))
    return MovieListResponse(
        page=max(1, int(raw.get("page") or 1)),
        total_pages=min(total_pages, 500),
        total_results=max(0, int(raw.get("total_results") or len(items))),
        results=items,
    )


def parse_movie_details(raw: dict[str, Any]) -> MovieDetails:
    """Safely map a TMDB /movie/{id}?append_to_response=credits payload."""
    summary = parse_movie_summary(raw)
    credits = raw.get("credits") or {}

    cast_members: list[CastMember] = []
    for person in (credits.get("cast") or [])[:12]:
        if isinstance(person, dict) and person.get("id") is not None and person.get("name"):
            cast_members.append(
                CastMember(
                    id=int(person["id"]),
                    name=str(person["name"]),
                    character=person.get("character") or None,
                    profile_path=person.get("profile_path"),
                )
            )

    director: str | None = None
    for crew_member in credits.get("crew") or []:
        if isinstance(crew_member, dict) and crew_member.get("job") == "Director":
            director = str(crew_member.get("name") or "") or None
            break

    companies = [
        ProductionCompany(
            id=int(c["id"]) if isinstance(c.get("id"), int) else None,
            name=str(c["name"]),
            logo_path=c.get("logo_path"),
        )
        for c in (raw.get("production_companies") or [])
        if isinstance(c, dict) and c.get("name")
    ]

    spoken_languages = [
        str(lang.get("english_name") or lang.get("name"))
        for lang in (raw.get("spoken_languages") or [])
        if isinstance(lang, dict) and (lang.get("english_name") or lang.get("name"))
    ]

    return MovieDetails(
        **summary.model_dump(),
        tagline=raw.get("tagline") or None,
        runtime=int(raw["runtime"]) if isinstance(raw.get("runtime"), int) else None,
        status=raw.get("status") or None,
        director=director,
        cast=cast_members,
        production_companies=companies,
        spoken_languages=spoken_languages,
    )


async def fetch_trending_movies(page: int = 1) -> MovieListResponse:
    data = await tmdb_get("/trending/movie/week", {"page": page})
    return parse_movie_list(data)


async def fetch_popular_movies(page: int = 1) -> MovieListResponse:
    data = await tmdb_get("/movie/popular", {"page": page})
    return parse_movie_list(data)


async def search_movies(query: str, page: int = 1) -> MovieListResponse:
    data = await tmdb_get(
        "/search/movie",
        {"query": query.strip(), "page": page, "include_adult": "false"},
        cache_ttl=120.0,
    )
    return parse_movie_list(data)


async def fetch_movie_details(movie_id: int) -> MovieDetails:
    data = await tmdb_get(
        f"/movie/{movie_id}",
        {"append_to_response": "credits"},
        cache_ttl=600.0,
    )
    return parse_movie_details(data)


async def fetch_similar_movies(movie_id: int, page: int = 1) -> MovieListResponse:
    data = await tmdb_get(f"/movie/{movie_id}/similar", {"page": page}, cache_ttl=600.0)
    return parse_movie_list(data)


async def fetch_movies_by_language(language_code: str, page: int = 1) -> MovieListResponse:
    data = await tmdb_get(
        "/discover/movie",
        {
            "with_original_language": language_code.lower(),
            "sort_by": "popularity.desc",
            "include_adult": "false",
            "page": page,
        },
    )
    return parse_movie_list(data)


async def fetch_movies_by_genre(genre_id: int, page: int = 1) -> MovieListResponse:
    data = await tmdb_get(
        "/discover/movie",
        {
            "with_genres": genre_id,
            "sort_by": "popularity.desc",
            "include_adult": "false",
            "page": page,
        },
    )
    return parse_movie_list(data)


async def fetch_genres() -> list[GenreSchema]:
    data = await tmdb_get("/genre/movie/list", {"language": "en"}, cache_ttl=_GENRE_CACHE_TTL_SECONDS)
    return [
        GenreSchema(id=int(g["id"]), name=str(g["name"]))
        for g in (data.get("genres") or [])
        if isinstance(g, dict) and g.get("id") is not None and g.get("name")
    ]
