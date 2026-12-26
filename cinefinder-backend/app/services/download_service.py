"""Authorized download tracking service with strict compliance guards.

CineFinder never scrapes streaming sites, bypasses DRM, or stores unauthorized
movie URLs. Download records are accepted only when an explicit authorized
provider integration is enabled and the asset reference is an opaque licensed
identifier (not a raw web, streaming, or magnet link).
"""

from __future__ import annotations

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.download import DownloadRecord
from app.schemas.watchlist import DownloadCreateRequest

_URL_SCHEME_PATTERN = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:|//")
_ASSET_REF_PATTERN = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._:/-]{2,254}$")


class DownloadComplianceError(Exception):
    """Raised when a download request violates authorization or reference rules."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_authorized_provider_configured() -> bool:
    """Return True only when an official licensed download provider is integrated."""
    return False


def validate_authorized_asset_reference(reference: str) -> str:
    """Ensure the asset reference is an opaque licensed identifier, never a raw URL."""
    cleaned = reference.strip()
    lowered = cleaned.lower()

    if (
        lowered.startswith(("http://", "https://", "ftp://", "magnet:", "javascript:", "file:"))
        or "://" in lowered
        or _URL_SCHEME_PATTERN.match(cleaned)
    ):
        raise DownloadComplianceError(
            "Streaming or web URLs are not accepted as downloadable assets. "
            "Provide only an opaque reference issued by an authorized licensed provider.",
            status_code=400,
        )

    if not _ASSET_REF_PATTERN.match(cleaned):
        raise DownloadComplianceError(
            "Invalid authorized asset reference format. Use alphanumeric characters "
            "and '.', '_', '-', ':', or '/' only.",
            status_code=400,
        )

    return cleaned


def list_user_downloads(db: Session, user_id: int) -> list[DownloadRecord]:
    """Return all authorized download records belonging to a specific user."""
    return (
        db.execute(
            select(DownloadRecord)
            .where(DownloadRecord.user_id == user_id)
            .order_by(DownloadRecord.created_at.desc())
        )
        .scalars()
        .all()
    )


def get_user_download(db: Session, user_id: int, download_id: int) -> DownloadRecord | None:
    """Fetch a single download record strictly scoped to its owner."""
    return db.execute(
        select(DownloadRecord).where(
            DownloadRecord.id == download_id,
            DownloadRecord.user_id == user_id,
        )
    ).scalar_one_or_none()


def create_authorized_download(
    db: Session,
    user_id: int,
    payload: DownloadCreateRequest,
) -> DownloadRecord:
    """Validate and register an authorized downloadable asset record."""
    cleaned_ref = validate_authorized_asset_reference(payload.authorized_asset_reference)

    if not is_authorized_provider_configured():
        raise DownloadComplianceError(
            "No authorized downloadable-content provider integration is currently active. "
            "Watch movies directly through the official streaming platform listed under "
            "Where to Watch.",
            status_code=403,
        )

    record = DownloadRecord(
        user_id=user_id,
        movie_id=payload.movie_id,
        movie_title=payload.movie_title.strip(),
        authorized_asset_reference=cleaned_ref,
        file_size=payload.file_size.strip() if payload.file_size else None,
        status="pending",
        progress=0,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def delete_user_download(db: Session, record: DownloadRecord) -> None:
    """Remove an existing download record owned by the requesting user."""
    db.delete(record)
    db.commit()
