"""Authenticated user profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.user import UserResponse, UserUpdateRequest

router = APIRouter(prefix="/api/users", tags=["User Profile"])


@router.get("/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Get the authenticated user's profile and preferences."""
    return UserResponse.model_validate(current_user)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update allowed user profile settings (username, preferred language, region)."""
    if payload.username is not None:
        new_username = payload.username.strip()
        if new_username != current_user.username:
            conflict = db.execute(
                select(User).where(User.username == new_username, User.id != current_user.id)
            ).scalar_one_or_none()
            if conflict is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This username is already taken.",
                )
            current_user.username = new_username

    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language

    if payload.preferred_region is not None:
        current_user.preferred_region = payload.preferred_region

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)
