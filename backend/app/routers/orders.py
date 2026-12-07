from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.order import (
    OrderCreate,
    OrderStatusUpdate,
    OrderFullUpdate,
    OrderResponse,
    OrderListResponse,
)
from ..services.auth import get_current_user, require_roles
from ..services import order as order_service

router = APIRouter(prefix="/api/orders", tags=["Customer Orders"])


@router.get("/", response_model=OrderListResponse)
async def list_orders(
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    timeframe: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return await order_service.list_orders(
        db=db,
        search=search,
        status_filter=status_filter,
        timeframe=timeframe,
    )


@router.post("/", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    order_in: OrderCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await order_service.create_order(
        db=db,
        order_in=order_in,
        user_id=current_user.id,
        background_tasks=background_tasks,
    )


@router.put("/{order_id}", response_model=OrderResponse)
async def update_order_full(
    order_id: str,
    order_in: OrderFullUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await order_service.update_order_full(
        db=db,
        order_id=order_id,
        order_in=order_in,
        user_id=current_user.id,
        background_tasks=background_tasks,
    )


@router.patch("/{order_id}", response_model=OrderResponse)
async def update_order_status(
    order_id: str,
    status_in: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await order_service.update_order_status(db=db, order_id=order_id, status_in=status_in)


@router.delete("/{order_id}")
async def delete_order(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    msg = await order_service.delete_order(db=db, order_id=order_id, user_id=current_user.id)
    return {"message": msg}
