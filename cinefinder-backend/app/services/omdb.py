"""Optional OMDb API metadata fallback (search & movie details only).

OMDb provides legitimate movie metadata (title, year, poster, plot, cast,
director, ratings, genres, runtime), though unlike TMDB it does not provide
trending/discover lists or regional Watch Providers.
"""

from __future__ import annotations

import logging
import math
import re
import time
from typing import Any

import httpx

from app.config import get_settings
from app.schemas.movie import (
    CastMember,
    GenreSchema,
    MovieAvailabilityResponse,
    MovieDetails,
    MovieListResponse,
    MovieSummary,
    ProductionCompany,
)

logger = logging.getLogger("cinefinder.omdb")

_IMDB_OFFSET = 1_000_000_000
_CACHE_TTL_SECONDS = 300.0
_CACHE_MAX_ENTRIES = 256

_http_client: httpx.AsyncClient | None = None
_cache: dict[str, tuple[float, Any]] = {}


class OMDbError(Exception):
    """Base error raised by the OMDb service."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def imdb_id_to_movie_id(imdb_id: str) -> int:
    """Bijectively encode an IMDb ID (e.g. 'tt0133093') into a positive int."""
    digits = imdb_id.strip().lower().removeprefix("tt")
    if not digits.isdigit():
        raise OMDbError("Received invalid IMDb identifier from OMDb.", 502)
    return _IMDB_OFFSET + int(digits)


def is_omdb_movie_id(movie_id: int) -> bool:
    """Return True if an integer movie_id belongs to the encoded IMDb ID range."""
    return movie_id >= _IMDB_OFFSET


def movie_id_to_imdb_id(movie_id: int) -> str:
    """Decode an encoded integer movie_id back into an IMDb ID string."""
    digits = movie_id - _IMDB_OFFSET
    if digits < 0:
        raise OMDbError("Invalid OMDb movie identifier.", 400)
    return f"tt{digits:07d}"


def _get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, connect=5.0),
            headers={"Accept": "application/json"},
        )
    return _http_client


async def close_omdb_client() -> None:
    """Close the shared OMDb HTTPX client cleanly on shutdown."""
    global _http_client
    if _http_client is not None and not _http_client.is_closed:
        await _http_client.aclose()
    _http_client = None


def clear_omdb_cache() -> None:
    _cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _cache.pop(key, None)
        return None
    return value


def _cache_set(key: str, value: Any) -> None:
    if len(_cache) >= _CACHE_MAX_ENTRIES:
        oldest_key = min(_cache, key=lambda k: _cache[k][0])
        _cache.pop(oldest_key, None)
    _cache[key] = (time.monotonic() + _CACHE_TTL_SECONDS, value)


def _clean_poster(url: str | None) -> str | None:
    if not url or url == "N/A":
        return None
    if url.startswith("https://") or url.startswith("http://"):
        return url
    return None


def _parse_runtime(raw_runtime: str | None) -> int | None:
    if not raw_runtime or raw_runtime == "N/A":
        return None
    match = re.search(r"(\d+)", raw_runtime)
    return int(match.group(1)) if match else None


def _parse_rating(raw_rating: str | None) -> float:
    if not raw_rating or raw_rating == "N/A":
        return 0.0
    try:
        return float(raw_rating)
    except ValueError:
        return 0.0


def _parse_year(raw_year: str | None) -> str | None:
    if not raw_year or raw_year == "N/A":
        return None
    match = re.search(r"(\d{4})", raw_year)
    return match.group(1) if match else None


async def omdb_get(params: dict[str, Any]) -> dict[str, Any]:
    """Perform an authenticated GET request against the official OMDb API."""
    settings = get_settings()
    if not settings.omdb_configured:
        raise OMDbError(
            "OMDB_API_KEY is not configured. Add a free key from https://www.omdbapi.com/apikey.aspx "
            "to cinefinder-backend/.env.",
            status_code=503,
        )

    cache_key = str(sorted(params.items()))
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    query_params = {**params, "apikey": settings.omdb_api_key.strip()}
    client = _get_http_client()

    try:
        response = await client.get(settings.omdb_base_url, params=query_params)
    except httpx.TimeoutException as exc:
        logger.warning("OMDb request timed out: %s", exc)
        raise OMDbError("Movie metadata service timed out. Please try again.", 504) from exc
    except httpx.RequestError as exc:
        logger.warning("OMDb network error: %s", exc)
        raise OMDbError("Could not connect to OMDb movie metadata service.", 502) from exc

    if response.status_code == 401:
        logger.error("OMDb rejected API key (HTTP 401).")
        raise OMDbError("OMDb rejected the configured API key. Verify OMDB_API_KEY in .env.", 502)
    if response.status_code >= 400:
        raise OMDbError("OMDb returned an unexpected error response.", 502)

    try:
        payload = response.json()
    except ValueError as exc:
        raise OMDbError("Received invalid JSON from OMDb.", 502) from exc

    _cache_set(cache_key, payload)
    return payload


async def search_movies(query: str, page: int = 1) -> MovieListResponse:
    """Search movies by title via OMDb."""
    data = await omdb_get({"s": query.strip(), "type": "movie", "page": page})
    if data.get("Response") == "False":
        err_msg = str(data.get("Error") or "")
        if "not found" in err_msg.lower():
            return MovieListResponse(page=page, total_pages=1, total_results=0, results=[])
        raise OMDbError(err_msg or "OMDb search failed.", 502)

    raw_items = data.get("Search") or []
    results: list[MovieSummary] = []
    for item in raw_items:
        imdb_id = item.get("imdbID")
        if not isinstance(imdb_id, str):
            continue
        results.append(
            MovieSummary(
                id=imdb_id_to_movie_id(imdb_id),
                title=str(item.get("Title") or "Untitled"),
                poster_path=_clean_poster(item.get("Poster")),
                release_date=_parse_year(item.get("Year")),
            )
        )

    total_results = int(data.get("totalResults") or len(results))
    total_pages = max(1, math.ceil(total_results / 10))
    return MovieListResponse(
        page=page,
        total_pages=total_pages,
        total_results=total_results,
        results=results,
    )


async def fetch_movie_details(movie_id: int) -> MovieDetails:
    """Fetch full movie details via OMDb by encoded IMDb integer ID."""
    imdb_id = movie_id_to_imdb_id(movie_id)
    data = await omdb_get({"i": imdb_id, "plot": "full"})
    if data.get("Response") == "False":
        raise OMDbError("The requested movie was not found on OMDb.", 404)

    genre_names = [g.strip() for g in str(data.get("Genre") or "").split(",") if g.strip() and g.strip() != "N/A"]
    genres = [GenreSchema(id=index + 1, name=name) for index, name in enumerate(genre_names)]

    cast_names = [c.strip() for c in str(data.get("Actors") or "").split(",") if c.strip() and c.strip() != "N/A"]
    cast = [CastMember(id=index + 1, name=name) for index, name in enumerate(cast_names)]

    director = data.get("Director")
    if director == "N/A":
        director = None

    spoken_languages = [
        lang.strip()
        for lang in str(data.get("Language") or "").split(",")
        if lang.strip() and lang.strip() != "N/A"
    ]

    production = data.get("Production")
    companies = (
        [ProductionCompany(name=production.strip())]
        if isinstance(production, str) and production.strip() and production.strip() != "N/A"
        else []
    )

    votes_raw = str(data.get("imdbVotes") or "0").replace(",", "")
    vote_count = int(votes_raw) if votes_raw.isdigit() else 0

    return MovieDetails(
        id=movie_id,
        title=str(data.get("Title") or "Untitled"),
        overview="" if data.get("Plot") in (None, "N/A") else str(data["Plot"]),
        poster_path=_clean_poster(data.get("Poster")),
        release_date=(
            _parse_year(data.get("Year"))
            if data.get("Released") in (None, "N/A")
            else str(data["Released"])
        ),
        original_language=spoken_languages[0] if spoken_languages else None,
        vote_average=_parse_rating(data.get("imdbRating")),
        vote_count=vote_count,
        genres=genres,
        runtime=_parse_runtime(data.get("Runtime")),
        director=director,
        cast=cast,
        production_companies=companies,
        spoken_languages=spoken_languages,
    )


def unavailable_availability(movie_id: int, region: str) -> MovieAvailabilityResponse:
    """Honest empty provider response when metadata is served by OMDb."""
    return MovieAvailabilityResponse(
        movie_id=movie_id,
        region=region.strip().upper(),
        attribution=(
            "Regional streaming provider availability requires TMDB Watch Providers. "
            "OMDb provides movie metadata only."
        ),
    )
