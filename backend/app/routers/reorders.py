from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..schemas.reorder import ReorderCreate, ReorderUpdateStatus, ReorderResponse
from ..services.auth import get_current_user, require_roles
from ..services import reorder as reorder_service

router = APIRouter(prefix="/api/reorders", tags=["Reorder Requests"])

@router.get("/", response_model=List[ReorderResponse])
async def list_reorders(
    status_filter: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await reorder_service.list_reorders(db, status_filter)

@router.post("/", response_model=ReorderResponse, status_code=status.HTTP_201_CREATED)
async def create_reorder_request(
    reorder_in: ReorderCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles(["admin", "pharmacist"]))
):
    return await reorder_service.create_reorder_request(
        db=db,
        reorder_in=reorder_in,
        user_id=current_user.id
    )

@router.put("/{reorder_id}", response_model=ReorderResponse)
@router.patch("/{reorder_id}", response_model=ReorderResponse)
async def update_reorder_status(
    reorder_id: str,
    update_in: ReorderUpdateStatus,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles(["admin", "pharmacist"]))
):
    return await reorder_service.update_reorder_status(
        db=db,
        reorder_id=reorder_id,
        update_in=update_in,
        user_id=current_user.id
    )

@router.get("/history", response_model=List[ReorderResponse])
async def list_reorder_history(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await reorder_service.list_reorder_history(db)
