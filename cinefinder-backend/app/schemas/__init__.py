"""Shared Pydantic schema exports."""

from app.schemas.movie import (
    GenreSchema,
    LanguageSchema,
    MovieAvailabilityResponse,
    MovieDetails,
    MovieListResponse,
    MovieSummary,
    WatchProviderItem,
)
from app.schemas.user import (
    AuthTokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
    UserUpdateRequest,
)
from app.schemas.watchlist import (
    DownloadCreateRequest,
    DownloadRecordResponse,
    WatchlistCreateRequest,
    WatchlistItemResponse,
)

__all__ = [
    "LanguageSchema",
    "GenreSchema",
    "MovieSummary",
    "MovieDetails",
    "MovieListResponse",
    "WatchProviderItem",
    "MovieAvailabilityResponse",
    "UserRegisterRequest",
    "UserLoginRequest",
    "UserUpdateRequest",
    "UserResponse",
    "AuthTokenResponse",
    "WatchlistCreateRequest",
    "WatchlistItemResponse",
    "DownloadCreateRequest",
    "DownloadRecordResponse",
]
