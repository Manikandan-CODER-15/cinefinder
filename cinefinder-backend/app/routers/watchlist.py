"""Protected personal watchlist endpoints scoped to the authenticated user."""

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.watchlist import WatchlistItem
from app.schemas.watchlist import WatchlistCreateRequest, WatchlistItemResponse

router = APIRouter(prefix="/api/watchlist", tags=["Watchlist"])


@router.get("", response_model=list[WatchlistItemResponse])
def list_watchlist(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WatchlistItemResponse]:
    """Return the authenticated user's saved movies, newest first."""
    items = (
        db.execute(
            select(WatchlistItem)
            .where(WatchlistItem.user_id == current_user.id)
            .order_by(WatchlistItem.added_at.desc())
        )
        .scalars()
        .all()
    )
    return [WatchlistItemResponse.model_validate(item) for item in items]


@router.post("", response_model=WatchlistItemResponse, status_code=status.HTTP_201_CREATED)
def add_to_watchlist(
    payload: WatchlistCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistItemResponse:
    """Save a movie to the authenticated user's watchlist."""
    existing = db.execute(
        select(WatchlistItem).where(
            WatchlistItem.user_id == current_user.id,
            WatchlistItem.movie_id == payload.movie_id,
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This movie is already in your watchlist.",
        )

    item = WatchlistItem(
        user_id=current_user.id,
        movie_id=payload.movie_id,
        movie_title=payload.movie_title.strip(),
        poster_path=payload.poster_path,
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This movie is already in your watchlist.",
        ) from exc

    db.refresh(item)
    return WatchlistItemResponse.model_validate(item)


@router.delete("/{movie_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_watchlist(
    movie_id: int = Path(..., gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Remove a movie from the authenticated user's watchlist."""
    item = db.execute(
        select(WatchlistItem).where(
            WatchlistItem.user_id == current_user.id,
            WatchlistItem.movie_id == movie_id,
        )
    ).scalar_one_or_none()

    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Movie not found in your watchlist.",
        )

    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
