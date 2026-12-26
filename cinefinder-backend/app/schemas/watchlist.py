"""Pydantic schemas for personal watchlist and authorized download records."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class WatchlistCreateRequest(BaseModel):
    movie_id: int = Field(..., gt=0)
    movie_title: str = Field(..., min_length=1, max_length=255)
    poster_path: str | None = Field(default=None, max_length=500)


class WatchlistItemResponse(BaseModel):
    id: int
    user_id: int
    movie_id: int
    movie_title: str
    poster_path: str | None = None
    added_at: datetime

    model_config = ConfigDict(from_attributes=True)


DownloadStatus = Literal["pending", "authorized", "downloading", "completed", "failed", "cancelled"]


class DownloadCreateRequest(BaseModel):
    movie_id: int = Field(..., gt=0)
    movie_title: str = Field(..., min_length=1, max_length=255)
    authorized_asset_reference: str = Field(..., min_length=3, max_length=255)
    file_size: str | None = Field(default=None, max_length=64)


class DownloadRecordResponse(BaseModel):
    id: int
    user_id: int
    movie_id: int
    movie_title: str
    authorized_asset_reference: str
    file_size: str | None = None
    status: str
    progress: int = Field(..., ge=0, le=100)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
