"""Pydantic schemas for user registration, authentication, and profiles."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserRegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: str = Field(default="en", min_length=2, max_length=10)
    preferred_region: str = Field(default="IN", min_length=2, max_length=10)

    @field_validator("preferred_language")
    @classmethod
    def normalize_language(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("preferred_region")
    @classmethod
    def normalize_region(cls, value: str) -> str:
        return value.strip().upper()


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    preferred_language: str | None = Field(default=None, min_length=2, max_length=10)
    preferred_region: str | None = Field(default=None, min_length=2, max_length=10)

    @field_validator("preferred_language")
    @classmethod
    def normalize_language(cls, value: str | None) -> str | None:
        return value.strip().lower() if value is not None else None

    @field_validator("preferred_region")
    @classmethod
    def normalize_region(cls, value: str | None) -> str | None:
        return value.strip().upper() if value is not None else None


class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    preferred_language: str
    preferred_region: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
