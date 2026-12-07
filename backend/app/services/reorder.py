import uuid
from typing import List, Optional
from datetime import datetime, date
from fastapi import HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.reorder import ReorderRequest
from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..schemas.reorder import ReorderCreate, ReorderUpdateStatus, ReorderResponse
from .alert import check_and_generate_stock_alerts_and_reorders

VALID_TRANSITIONS = {
    "pending": ["ordered", "cancelled"],
    "ordered": ["received", "cancelled"],
    "received": [],
    "cancelled": []
}

def serialize_reorder(r: ReorderRequest) -> ReorderResponse:
    return ReorderResponse(
        id=r.id,
        medicine_id=r.medicine_id,
        medicine_name=r.medicine.name if r.medicine else "Unknown",
        generic_name=r.medicine.generic_name if r.medicine else None,
        supplier_name=r.medicine.supplier_name if r.medicine else None,
        supplier_contact=r.medicine.supplier_contact if r.medicine else None,
        requested_qty=r.requested_qty,
        current_stock=r.current_stock,
        status=r.status,
        priority=r.priority,
        created_by_name=r.user.name if r.user else "System",
        created_at=r.created_at,
        ordered_at=r.ordered_at,
        expected_date=r.expected_date,
        received_at=r.received_at,
        cancelled_reason=r.cancelled_reason,
        notes=r.notes
    )

async def list_reorders(
    db: AsyncSession,
    status_filter: Optional[str] = None
) -> List[ReorderResponse]:
    stmt = (
        select(ReorderRequest)
        .options(
            selectinload(ReorderRequest.medicine),
            selectinload(ReorderRequest.user)
        )
        .order_by(
            ReorderRequest.status.asc(),
            desc(ReorderRequest.created_at)
        )
    )
    if status_filter and status_filter != "ALL":
        stmt = stmt.where(ReorderRequest.status == status_filter.lower())

    result = await db.execute(stmt)
    reorders = result.scalars().all()
    return [serialize_reorder(r) for r in reorders]

async def create_reorder_request(
    db: AsyncSession,
    reorder_in: ReorderCreate,
    user_id: str
) -> ReorderResponse:
    if reorder_in.requested_qty <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Requested quantity must be greater than zero"
        )

    stmt = (
        select(Medicine)
        .where(Medicine.id == reorder_in.medicine_id)
        .options(selectinload(Medicine.stock_level))
    )
    res = await db.execute(stmt)
    med = res.scalar_one_or_none()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    current_qty = med.stock_level.quantity if med.stock_level else 0

    reorder = ReorderRequest(
        id=str(uuid.uuid4()),
        medicine_id=med.id,
        requested_qty=reorder_in.requested_qty,
        current_stock=current_qty,
        status="pending",
        priority=reorder_in.priority or "medium",
        created_by=user_id,
        created_at=datetime.utcnow(),
        notes=reorder_in.notes
    )
    db.add(reorder)
    await db.commit()
    await db.refresh(reorder)

    return serialize_reorder(reorder)

async def update_reorder_status(
    db: AsyncSession,
    reorder_id: str,
    update_in: ReorderUpdateStatus,
    user_id: str
) -> ReorderResponse:
    stmt = (
        select(ReorderRequest)
        .where(ReorderRequest.id == reorder_id)
        .options(
            selectinload(ReorderRequest.medicine).selectinload(Medicine.stock_level),
            selectinload(ReorderRequest.user)
        )
    )
    res = await db.execute(stmt)
    reorder = res.scalar_one_or_none()
    if not reorder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reorder request not found")

    current_status = reorder.status.lower()
    new_status = update_in.status.lower()

    # DATA INTEGRITY: Validate state transitions
    if current_status in ["received", "cancelled"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Reorder #{reorder_id[:8]} is already finalized as '{current_status}' and cannot be altered."
        )

    allowed = VALID_TRANSITIONS.get(current_status, [])
    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid state transition: cannot change status from '{current_status}' to '{new_status}'. Allowed transitions: {allowed}"
        )

    now = datetime.utcnow()
    try:
        reorder.status = new_status
        custom_qty = update_in.quantity_requested if update_in.quantity_requested is not None else update_in.requested_qty
        if custom_qty is not None:
            if custom_qty <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Reorder quantity must be greater than zero"
                )
            reorder.requested_qty = custom_qty

        if update_in.notes:
            reorder.notes = update_in.notes

        if new_status == "ordered":
            reorder.ordered_at = now
            exp_dt = update_in.expected_delivery_date or update_in.expected_date
            if exp_dt:
                reorder.expected_date = exp_dt
            elif not reorder.expected_date:
                reorder.expected_date = date.fromordinal(now.date().toordinal() + 3)

        elif new_status == "cancelled":
            reorder.cancelled_reason = update_in.cancelled_reason or "Cancelled by pharmacist"

        elif new_status == "received":
            reorder.received_at = now
            med = reorder.medicine
            if med:
                old_qty = med.stock_level.quantity if med.stock_level else 0
                new_qty = old_qty + reorder.requested_qty
                if not med.stock_level:
                    med.stock_level = StockLevel(
                        id=str(uuid.uuid4()),
                        medicine_id=med.id,
                        quantity=new_qty,
                        updated_by=user_id,
                        updated_at=now
                    )
                    db.add(med.stock_level)
                else:
                    med.stock_level.quantity = new_qty
                    med.stock_level.updated_by = user_id
                    med.stock_level.updated_at = now
                med.updated_at = now

                history = StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=med.id,
                    old_quantity=old_qty,
                    new_quantity=new_qty,
                    change_reason="Delivery received",
                    changed_by=user_id,
                    changed_at=now,
                    notes=f"Reorder #{reorder.id[:8]} delivery fulfilled ({reorder.requested_qty} units received)"
                )
                db.add(history)
                await db.flush()

                # Re-evaluate alerts with new stock level
                await check_and_generate_stock_alerts_and_reorders(db, med.id, new_qty, user_id)

        await db.commit()
        await db.refresh(reorder)
    except Exception as exc:
        await db.rollback()
        if isinstance(exc, HTTPException):
            raise exc
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update reorder status: {str(exc)}"
        )

    return serialize_reorder(reorder)

async def list_reorder_history(db: AsyncSession) -> List[ReorderResponse]:
    stmt = (
        select(ReorderRequest)
        .options(
            selectinload(ReorderRequest.medicine),
            selectinload(ReorderRequest.user)
        )
        .where(ReorderRequest.status.in_(["received", "cancelled"]))
        .order_by(desc(ReorderRequest.created_at))
        .limit(100)
    )
    result = await db.execute(stmt)
    reorders = result.scalars().all()
    return [serialize_reorder(r) for r in reorders]
