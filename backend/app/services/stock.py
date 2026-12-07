import uuid
from typing import List, Optional
from datetime import datetime
from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..schemas.stock import StockLevelItem, StockHistoryResponse
from .alert import (
    check_and_generate_stock_alerts_and_reorders,
    prepare_alert_email_payload,
    dispatch_prepared_alert_email,
)
from .medicine import calculate_stock_status

VALID_CHANGE_REASONS = [
    "Delivery received",
    "Stock count correction",
    "Damaged / expired removal",
    "Returned to supplier",
    "Emergency use"
]

def serialize_stock_level(med: Medicine) -> StockLevelItem:
    qty = med.stock_level.quantity if med.stock_level else 0
    thresh = med.min_threshold if med.min_threshold is not None else 20
    status_str = calculate_stock_status(qty, thresh)

    return StockLevelItem(
        medicine_id=med.id,
        medicine_name=med.name,
        generic_name=med.generic_name,
        category=med.category,
        department=med.department,
        unit=med.unit,
        quantity=qty,
        min_threshold=thresh,
        status=status_str,
        updated_at=med.stock_level.updated_at if med.stock_level else med.updated_at,
        updated_by_name=med.stock_level.user.name if (med.stock_level and med.stock_level.user) else "System"
    )

async def list_stock_levels(db: AsyncSession) -> List[StockLevelItem]:
    stmt = (
        select(Medicine)
        .where(Medicine.is_active == True)
        .options(selectinload(Medicine.stock_level).selectinload(StockLevel.user))
        .order_by(Medicine.name)
    )
    result = await db.execute(stmt)
    medicines = result.scalars().all()
    return [serialize_stock_level(med) for med in medicines]

async def get_stock_level(db: AsyncSession, medicine_id: str) -> StockLevelItem:
    stmt = (
        select(Medicine)
        .where(Medicine.id == medicine_id)
        .options(selectinload(Medicine.stock_level).selectinload(StockLevel.user))
    )
    res = await db.execute(stmt)
    med = res.scalar_one_or_none()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    return serialize_stock_level(med)

async def update_stock_level(
    db: AsyncSession,
    medicine_id: str,
    new_quantity: int,
    change_reason: str,
    user_id: str,
    notes: Optional[str] = None,
    background_tasks: Optional[BackgroundTasks] = None,
) -> StockLevelItem:
    # DATA INTEGRITY: Inventory quantity cannot be negative
    if new_quantity < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock quantity cannot be negative"
        )

    stmt = (
        select(Medicine)
        .where(Medicine.id == medicine_id)
        .options(selectinload(Medicine.stock_level))
    )
    res = await db.execute(stmt)
    med = res.scalar_one_or_none()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    old_qty = 0
    now = datetime.utcnow()

    try:
        if not med.stock_level:
            med.stock_level = StockLevel(
                id=str(uuid.uuid4()),
                medicine_id=medicine_id,
                quantity=new_quantity,
                updated_by=user_id,
                updated_at=now
            )
            db.add(med.stock_level)
        else:
            old_qty = med.stock_level.quantity
            med.stock_level.quantity = new_quantity
            med.stock_level.updated_by = user_id
            med.stock_level.updated_at = now
        med.updated_at = now

        history = StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=medicine_id,
            old_quantity=old_qty,
            new_quantity=new_quantity,
            change_reason=change_reason,
            changed_by=user_id,
            changed_at=now,
            notes=notes
        )
        db.add(history)
        await db.flush()

        # Evaluate threshold alerts and auto-reorder triggers
        created_alerts = await check_and_generate_stock_alerts_and_reorders(
            db, medicine_id, new_quantity, user_id
        )

        email_payload = await prepare_alert_email_payload(db, created_alerts)
        await db.commit()
        await dispatch_prepared_alert_email(email_payload, background_tasks=background_tasks)
    except Exception as exc:
        await db.rollback()
        if isinstance(exc, HTTPException):
            raise exc
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update stock: {str(exc)}"
        )

    return await get_stock_level(db, medicine_id)

async def get_recent_audit_history(
    db: AsyncSession,
    limit: int = 12,
    user_id: Optional[str] = None,
) -> List[StockHistoryResponse]:
    stmt = (
        select(StockHistory)
        .options(selectinload(StockHistory.user), selectinload(StockHistory.medicine))
        .order_by(desc(StockHistory.changed_at))
        .limit(max(1, min(limit, 50)))
    )
    if user_id:
        stmt = stmt.where(StockHistory.changed_by == user_id)

    result = await db.execute(stmt)
    histories = result.scalars().all()
    return [
        StockHistoryResponse(
            id=h.id,
            medicine_id=h.medicine_id,
            medicine_name=h.medicine.name if h.medicine else None,
            old_quantity=h.old_quantity,
            new_quantity=h.new_quantity,
            change_reason=h.change_reason,
            changed_by_name=h.user.name if h.user else "System",
            changed_at=h.changed_at,
            notes=h.notes,
        )
        for h in histories
    ]


async def get_stock_history(db: AsyncSession, medicine_id: str) -> List[StockHistoryResponse]:
    stmt = (
        select(StockHistory)
        .where(StockHistory.medicine_id == medicine_id)
        .options(selectinload(StockHistory.user), selectinload(StockHistory.medicine))
        .order_by(desc(StockHistory.changed_at))
    )
    result = await db.execute(stmt)
    histories = result.scalars().all()

    return [
        StockHistoryResponse(
            id=h.id,
            medicine_id=h.medicine_id,
            medicine_name=h.medicine.name if h.medicine else None,
            old_quantity=h.old_quantity,
            new_quantity=h.new_quantity,
            change_reason=h.change_reason,
            changed_by_name=h.user.name if h.user else "System",
            changed_at=h.changed_at,
            notes=h.notes
        )
        for h in histories
    ]
