"""Export all SQLAlchemy ORM models so metadata registration stays complete."""

from app.models.download import DownloadRecord
from app.models.user import User
from app.models.watchlist import WatchlistItem

__all__ = ["User", "WatchlistItem", "DownloadRecord"]
