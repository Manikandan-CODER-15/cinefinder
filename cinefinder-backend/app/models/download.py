"""Authorized download tracking SQLAlchemy ORM model."""

from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DownloadRecord(Base):
    """Tracks only explicitly authorized, licensed downloadable assets."""

    __tablename__ = "downloads"
    __table_args__ = (
        CheckConstraint("progress >= 0 AND progress <= 100", name="ck_downloads_progress_range"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    movie_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    movie_title: Mapped[str] = mapped_column(String(255), nullable=False)
    authorized_asset_reference: Mapped[str] = mapped_column(String(255), nullable=False)
    file_size: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)
    progress: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, nullable=False
    )

    user: Mapped["User"] = relationship("User", back_populates="downloads")
