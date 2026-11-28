from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.stock import StockUpdate, StockHistoryResponse, StockLevelItem
from ..services.auth import get_current_user, require_roles
from ..services import stock as stock_service

router = APIRouter(prefix="/api/stock", tags=["Stock Management"])

@router.get("/", response_model=List[StockLevelItem])
async def list_stock_levels(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.list_stock_levels(db)

@router.get("/{medicine_id}", response_model=StockLevelItem)
async def get_stock_level(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.get_stock_level(db, medicine_id)

@router.put("/{medicine_id}", response_model=StockLevelItem)
async def update_stock(
    medicine_id: str,
    stock_in: StockUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    return await stock_service.update_stock_level(
        db=db,
        medicine_id=medicine_id,
        new_quantity=stock_in.new_quantity,
        change_reason=stock_in.change_reason,
        user_id=current_user.id,
        notes=stock_in.notes
    )

@router.get("/{medicine_id}/history", response_model=List[StockHistoryResponse])
async def get_stock_history(
    medicine_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await stock_service.get_stock_history(db, medicine_id)
