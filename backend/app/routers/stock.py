from typing import List
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.stock import StockUpdate, StockAdjustRequest, StockHistoryResponse, StockLevelItem
from ..services.auth import get_current_user, require_roles
from ..services import stock as stock_service

router = APIRouter(prefix="/api/stock", tags=["Stock Management"])

@router.get("/", response_model=List[StockLevelItem])
async def list_stock_levels(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.list_stock_levels(db)

@router.get("/history", response_model=List[StockHistoryResponse])
async def list_recent_stock_history(
    limit: int = 12,
    mine_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user_filter = current_user.id if mine_only else None
    return await stock_service.get_recent_audit_history(db, limit=limit, user_id=user_filter)

@router.get("/{medicine_id}", response_model=StockLevelItem)
async def get_stock_level(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.get_stock_level(db, medicine_id)

@router.post("/adjust", response_model=StockLevelItem)
async def adjust_stock_endpoint(
    adjust_in: StockAdjustRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    return await stock_service.update_stock_level(
        db=db,
        medicine_id=adjust_in.medicine_id,
        new_quantity=adjust_in.new_quantity,
        change_reason=adjust_in.change_reason,
        user_id=current_user.id,
        notes=adjust_in.notes,
        background_tasks=background_tasks,
    )

@router.put("/{medicine_id}", response_model=StockLevelItem)
async def update_stock(
    medicine_id: str,
    stock_in: StockUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    return await stock_service.update_stock_level(
        db=db,
        medicine_id=medicine_id,
        new_quantity=stock_in.new_quantity,
        change_reason=stock_in.change_reason,
        user_id=current_user.id,
        notes=stock_in.notes,
        background_tasks=background_tasks,
    )

@router.get("/{medicine_id}/history", response_model=List[StockHistoryResponse])
async def get_stock_history(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.get_stock_history(db, medicine_id)
