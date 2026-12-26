"""Movie discovery, languages, genres, and regional availability endpoints.

Uses the official TMDB API as the primary provider, with an optional OMDb API
fallback for movie search and details when TMDB is unreachable on a network.
"""

from fastapi import APIRouter, HTTPException, Path, Query, Request

from app.config import get_settings
from app.core.rate_limit import limiter
from app.schemas.movie import (
    GenreSchema,
    LanguageSchema,
    MovieAvailabilityResponse,
    MovieDetails,
    MovieListResponse,
)
from app.services import omdb, tmdb, watch_providers

router = APIRouter(prefix="/api", tags=["Movies & Discovery"])

SUPPORTED_LANGUAGES: list[LanguageSchema] = [
    LanguageSchema(code="ta", name="Tamil", native_name="தமிழ்"),
    LanguageSchema(code="te", name="Telugu", native_name="తెలుగు"),
    LanguageSchema(code="ml", name="Malayalam", native_name="മലയാളം"),
    LanguageSchema(code="kn", name="Kannada", native_name="ಕನ್ನಡ"),
    LanguageSchema(code="hi", name="Hindi", native_name="हिन्दी"),
    LanguageSchema(code="en", name="English", native_name="English"),
    LanguageSchema(code="ko", name="Korean", native_name="한국어"),
    LanguageSchema(code="ja", name="Japanese", native_name="日本語"),
    LanguageSchema(code="fr", name="French", native_name="Français"),
    LanguageSchema(code="es", name="Spanish", native_name="Español"),
]

STANDARD_GENRES: list[GenreSchema] = [
    GenreSchema(id=28, name="Action"),
    GenreSchema(id=35, name="Comedy"),
    GenreSchema(id=53, name="Thriller"),
    GenreSchema(id=10749, name="Romance"),
    GenreSchema(id=27, name="Horror"),
    GenreSchema(id=18, name="Drama"),
    GenreSchema(id=878, name="Science Fiction"),
    GenreSchema(id=12, name="Adventure"),
    GenreSchema(id=16, name="Animation"),
    GenreSchema(id=99, name="Documentary"),
]


def _raise_http_from_tmdb(exc: tmdb.TMDBError) -> None:
    raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


def _raise_http_from_omdb(exc: omdb.OMDbError) -> None:
    raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


def _no_metadata_configured_error() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail=(
            "No movie metadata API key is configured yet. Add TMDB_ACCESS_TOKEN "
            "(full discovery + watch providers) or OMDB_API_KEY (search + details, "
            "free from https://www.omdbapi.com/apikey.aspx) to cinefinder-backend/.env."
        ),
    )


def _omdb_browse_unavailable_error() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail=(
            "OMDb supports movie search and details only. Configure TMDB_ACCESS_TOKEN "
            "to enable trending, popular, language, and genre discovery."
        ),
    )


@router.get("/languages", response_model=list[LanguageSchema])
@limiter.limit("60/minute")
async def list_languages(request: Request) -> list[LanguageSchema]:
    """Return supported browsing languages."""
    return SUPPORTED_LANGUAGES


@router.get("/genres", response_model=list[GenreSchema])
@limiter.limit("60/minute")
async def list_genres(request: Request) -> list[GenreSchema]:
    """Return movie genres from TMDB when configured, otherwise standard TMDB genre IDs."""
    if not get_settings().tmdb_configured:
        return STANDARD_GENRES
    try:
        genres = await tmdb.fetch_genres()
        return genres or STANDARD_GENRES
    except tmdb.TMDBError:
        return STANDARD_GENRES


@router.get("/movies/trending", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def get_trending_movies(
    request: Request,
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Fetch weekly trending movies from TMDB."""
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_trending_movies(page=page)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        raise _omdb_browse_unavailable_error()
    raise _no_metadata_configured_error()


@router.get("/movies/popular", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def get_popular_movies(
    request: Request,
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Fetch popular movies from TMDB."""
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_popular_movies(page=page)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        raise _omdb_browse_unavailable_error()
    raise _no_metadata_configured_error()


@router.get("/movies/search", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def search_movies(
    request: Request,
    query: str = Query(..., min_length=1, max_length=120),
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Search movies by title via TMDB, falling back to OMDb when configured."""
    cleaned = query.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Search query cannot be blank.")

    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.search_movies(query=cleaned, page=page)
        except tmdb.TMDBError as exc:
            if settings.omdb_configured and exc.status_code in (502, 504):
                try:
                    return await omdb.search_movies(query=cleaned, page=page)
                except omdb.OMDbError as omdb_exc:
                    _raise_http_from_omdb(omdb_exc)
            _raise_http_from_tmdb(exc)

    if settings.omdb_configured:
        try:
            return await omdb.search_movies(query=cleaned, page=page)
        except omdb.OMDbError as exc:
            _raise_http_from_omdb(exc)

    raise _no_metadata_configured_error()


@router.get("/movies/language/{language_code}", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def get_movies_by_language(
    request: Request,
    language_code: str = Path(..., min_length=2, max_length=10, pattern=r"^[a-zA-Z-]+$"),
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Discover movies by ISO original language code via TMDB."""
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_movies_by_language(language_code=language_code, page=page)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        raise _omdb_browse_unavailable_error()
    raise _no_metadata_configured_error()


@router.get("/movies/genre/{genre_id}", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def get_movies_by_genre(
    request: Request,
    genre_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Discover movies by TMDB genre ID."""
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_movies_by_genre(genre_id=genre_id, page=page)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        raise _omdb_browse_unavailable_error()
    raise _no_metadata_configured_error()


@router.get("/movies/{movie_id}", response_model=MovieDetails)
@limiter.limit("60/minute")
async def get_movie_details(
    request: Request,
    movie_id: int = Path(..., gt=0),
) -> MovieDetails:
    """Fetch full movie metadata via TMDB or OMDb (encoded IMDb ID)."""
    settings = get_settings()
    if omdb.is_omdb_movie_id(movie_id):
        if settings.omdb_configured:
            try:
                return await omdb.fetch_movie_details(movie_id=movie_id)
            except omdb.OMDbError as exc:
                _raise_http_from_omdb(exc)
        raise _no_metadata_configured_error()

    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_movie_details(movie_id=movie_id)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    raise _no_metadata_configured_error()


@router.get("/movies/{movie_id}/similar", response_model=MovieListResponse)
@limiter.limit("60/minute")
async def get_similar_movies(
    request: Request,
    movie_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1, le=500),
) -> MovieListResponse:
    """Fetch similar movies recommended by TMDB."""
    if omdb.is_omdb_movie_id(movie_id):
        return MovieListResponse(page=page, total_pages=1, total_results=0, results=[])
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await tmdb.fetch_similar_movies(movie_id=movie_id, page=page)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        return MovieListResponse(page=page, total_pages=1, total_results=0, results=[])
    raise _no_metadata_configured_error()


@router.get("/movies/{movie_id}/availability", response_model=MovieAvailabilityResponse)
@limiter.limit("60/minute")
async def get_movie_availability(
    request: Request,
    movie_id: int = Path(..., gt=0),
    region: str | None = Query(default=None, min_length=2, max_length=2, pattern=r"^[a-zA-Z]{2}$"),
) -> MovieAvailabilityResponse:
    """Fetch official regional streaming availability from TMDB Watch Providers."""
    target_region = (region or get_settings().default_region).upper()
    if omdb.is_omdb_movie_id(movie_id):
        return omdb.unavailable_availability(movie_id, target_region)
    settings = get_settings()
    if settings.tmdb_configured:
        try:
            return await watch_providers.fetch_movie_availability(movie_id=movie_id, region=target_region)
        except tmdb.TMDBError as exc:
            _raise_http_from_tmdb(exc)
    if settings.omdb_configured:
        return omdb.unavailable_availability(movie_id, target_region)
    raise _no_metadata_configured_error()
