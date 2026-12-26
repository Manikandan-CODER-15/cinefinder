"""Protected endpoints for tracking explicitly authorized downloads."""

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.watchlist import DownloadCreateRequest, DownloadRecordResponse
from app.services import download_service

router = APIRouter(prefix="/api/downloads", tags=["Authorized Downloads"])


@router.get("", response_model=list[DownloadRecordResponse])
def list_downloads(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DownloadRecordResponse]:
    """List authorized download records belonging to the authenticated user."""
    records = download_service.list_user_downloads(db, current_user.id)
    return [DownloadRecordResponse.model_validate(item) for item in records]


@router.post("", response_model=DownloadRecordResponse, status_code=status.HTTP_201_CREATED)
def create_download(
    payload: DownloadCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DownloadRecordResponse:
    """Register an explicitly authorized downloadable asset (rejects raw/streaming URLs)."""
    try:
        record = download_service.create_authorized_download(db, current_user.id, payload)
    except download_service.DownloadComplianceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    return DownloadRecordResponse.model_validate(record)


@router.get("/{download_id}", response_model=DownloadRecordResponse)
def get_download(
    download_id: int = Path(..., gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DownloadRecordResponse:
    """Retrieve a single download record owned by the authenticated user."""
    record = download_service.get_user_download(db, current_user.id, download_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Download record not found.",
        )
    return DownloadRecordResponse.model_validate(record)


@router.delete("/{download_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_download(
    download_id: int = Path(..., gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a download record owned by the authenticated user."""
    record = download_service.get_user_download(db, current_user.id, download_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Download record not found.",
        )
    download_service.delete_user_download(db, record)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
