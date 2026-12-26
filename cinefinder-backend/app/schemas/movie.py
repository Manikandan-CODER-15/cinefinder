"""Pydantic schemas for movies, genres, languages, and watch providers."""

from pydantic import BaseModel, Field


class LanguageSchema(BaseModel):
    code: str
    name: str
    native_name: str | None = None


class GenreSchema(BaseModel):
    id: int
    name: str


class CastMember(BaseModel):
    id: int
    name: str
    character: str | None = None
    profile_path: str | None = None


class ProductionCompany(BaseModel):
    id: int | None = None
    name: str
    logo_path: str | None = None


class MovieSummary(BaseModel):
    id: int
    title: str
    overview: str = ""
    poster_path: str | None = None
    backdrop_path: str | None = None
    release_date: str | None = None
    original_language: str | None = None
    vote_average: float = 0.0
    vote_count: int = 0
    genre_ids: list[int] = Field(default_factory=list)
    genres: list[GenreSchema] = Field(default_factory=list)


class MovieDetails(MovieSummary):
    tagline: str | None = None
    runtime: int | None = None
    status: str | None = None
    director: str | None = None
    cast: list[CastMember] = Field(default_factory=list)
    production_companies: list[ProductionCompany] = Field(default_factory=list)
    spoken_languages: list[str] = Field(default_factory=list)


class MovieListResponse(BaseModel):
    page: int = 1
    total_pages: int = 1
    total_results: int = 0
    results: list[MovieSummary] = Field(default_factory=list)


class WatchProviderItem(BaseModel):
    provider_id: int
    provider_name: str
    logo_path: str | None = None
    type: str
    link: str | None = None


class MovieAvailabilityResponse(BaseModel):
    movie_id: int
    region: str
    link: str | None = None
    flatrate: list[WatchProviderItem] = Field(default_factory=list)
    rent: list[WatchProviderItem] = Field(default_factory=list)
    buy: list[WatchProviderItem] = Field(default_factory=list)
    free: list[WatchProviderItem] = Field(default_factory=list)
    ads: list[WatchProviderItem] = Field(default_factory=list)
    providers: list[WatchProviderItem] = Field(default_factory=list)
    attribution: str = "Streaming availability data sourced from TMDB / JustWatch."
