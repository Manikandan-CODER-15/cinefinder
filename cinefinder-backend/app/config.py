"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Central settings for the CineFinder backend."""

    app_name: str = "CineFinder API"
    app_version: str = "0.1.0"
    environment: str = "development"

    # Database: SQLite for local dev, PostgreSQL URL for production
    database_url: str = "sqlite:///./cinefinder.db"

    # JWT Authentication
    jwt_secret_key: str = "change-me-in-env-before-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # TMDB Official API (never expose this token to the frontend)
    tmdb_access_token: str = ""
    tmdb_base_url: str = "https://api.themoviedb.org/3"
    default_region: str = "IN"

    # Optional OMDb API fallback (useful when TMDB is unreachable on your network)
    omdb_api_key: str = ""
    omdb_base_url: str = "https://www.omdbapi.com/"

    # CORS allowed origins (comma-separated string in .env)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def tmdb_configured(self) -> bool:
        """Return True when a non-placeholder TMDB access token is configured."""
        token = self.tmdb_access_token.strip()
        return bool(token) and token != "your_tmdb_read_access_token_here"

    @property
    def omdb_configured(self) -> bool:
        """Return True when a non-placeholder OMDb API key is configured."""
        key = self.omdb_api_key.strip()
        return bool(key) and key != "your_omdb_api_key_here"

    @property
    def movie_metadata_provider(self) -> str:
        """Return the active movie metadata provider name."""
        if self.tmdb_configured:
            return "tmdb"
        if self.omdb_configured:
            return "omdb"
        return "none"


@lru_cache
def get_settings() -> Settings:
    """Cache settings so .env is parsed once per process."""
    return Settings()
