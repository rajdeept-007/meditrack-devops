import uuid
from typing import List, Optional, Tuple
from datetime import datetime
from fastapi import HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..models.expiry import ExpiryDate
from ..schemas.medicine import MedicineCreate, MedicineUpdate, MedicineResponse, ExpiryBatchRead
from .alert import check_and_generate_stock_alerts_and_reorders

def calculate_stock_status(quantity: int, threshold: int) -> str:
    """Helper to determine stock health status."""
    critical_threshold = threshold // 2
    if quantity <= critical_threshold:
        return "CRITICAL"
    elif quantity <= threshold:
        return "WARNING"
    return "NORMAL"

def serialize_medicine(med: Medicine) -> MedicineResponse:
    """Helper to serialize a Medicine ORM entity into MedicineResponse."""
    qty = med.stock_level.quantity if med.stock_level else 0
    thresh = med.min_threshold if med.min_threshold is not None else 20
    status_str = calculate_stock_status(qty, thresh)

    return MedicineResponse(
        id=med.id,
        name=med.name,
        generic_name=med.generic_name,
        category=med.category,
        department=med.department,
        dosage=med.dosage,
        unit=med.unit,
        supplier_name=med.supplier_name,
        supplier_contact=med.supplier_contact,
        min_threshold=thresh,
        description=med.description,
        storage_req=med.storage_req,
        is_active=med.is_active,
        current_stock=qty,
        stock_status=status_str,
        created_at=med.created_at,
        updated_at=med.updated_at,
        expiry_batches=[
            ExpiryBatchRead.model_validate(b) for b in (med.expiry_batches or [])
        ]
    )

async def list_medicines(
    db: AsyncSession,
    search: Optional[str] = None,
    department: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    include_inactive: bool = False
) -> List[MedicineResponse]:
    stmt = select(Medicine).options(
        selectinload(Medicine.stock_level),
        selectinload(Medicine.expiry_batches)
    )

    if not include_inactive:
        stmt = stmt.where(Medicine.is_active == True)

    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Medicine.name.ilike(term),
                Medicine.generic_name.ilike(term),
                Medicine.category.ilike(term),
                Medicine.supplier_name.ilike(term)
            )
        )

    if department and department != "All":
        stmt = stmt.where(Medicine.department == department)

    if category and category != "All":
        stmt = stmt.where(Medicine.category == category)

    stmt = stmt.order_by(Medicine.name)
    result = await db.execute(stmt)
    meds = result.scalars().all()

    items = []
    for m in meds:
        item = serialize_medicine(m)
        if status_filter and status_filter != "ALL" and item.stock_status != status_filter:
            continue
        items.append(item)

    return items

async def get_medicine_by_id(db: AsyncSession, med_id: str) -> MedicineResponse:
    stmt = select(Medicine).options(
        selectinload(Medicine.stock_level),
        selectinload(Medicine.expiry_batches)
    ).where(Medicine.id == med_id)
    
    result = await db.execute(stmt)
    m = result.scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    return serialize_medicine(m)

async def create_medicine(db: AsyncSession, med_in: MedicineCreate, user_id: str) -> MedicineResponse:
    med_id = str(uuid.uuid4())
    initial_qty = med_in.initial_stock if med_in.initial_stock is not None else 0
    if initial_qty < 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Initial stock cannot be negative")

    new_med = Medicine(
        id=med_id,
        name=med_in.name,
        generic_name=med_in.generic_name,
        category=med_in.category,
        department=med_in.department,
        dosage=med_in.dosage,
        unit=med_in.unit,
        supplier_name=med_in.supplier_name,
        supplier_contact=med_in.supplier_contact,
        min_threshold=med_in.min_threshold if med_in.min_threshold is not None else 20,
        description=med_in.description,
        storage_req=med_in.storage_req,
        is_active=True,
        created_by=user_id,
        created_at=datetime.utcnow()
    )
    db.add(new_med)

    stock = StockLevel(
        id=str(uuid.uuid4()),
        medicine_id=med_id,
        quantity=initial_qty,
        updated_by=user_id,
        updated_at=datetime.utcnow()
    )
    db.add(stock)

    if initial_qty > 0:
        history = StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            old_quantity=0,
            new_quantity=initial_qty,
            change_reason="Delivery received",
            changed_by=user_id,
            changed_at=datetime.utcnow(),
            notes="Initial stock upon creation"
        )
        db.add(history)

    if med_in.initial_batch_number and med_in.initial_expiry_date:
        batch = ExpiryDate(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            batch_number=med_in.initial_batch_number,
            quantity=initial_qty,
            expiry_date=med_in.initial_expiry_date,
            added_by=user_id,
            added_at=datetime.utcnow()
        )
        db.add(batch)

    await db.flush()
    await check_and_generate_stock_alerts_and_reorders(db, med_id, initial_qty, user_id)
    await db.commit()

    return await get_medicine_by_id(db, med_id)

async def update_medicine(db: AsyncSession, med_id: str, med_in: MedicineUpdate, user_id: str) -> MedicineResponse:
    stmt = select(Medicine).options(
        selectinload(Medicine.stock_level),
        selectinload(Medicine.expiry_batches)
    ).where(Medicine.id == med_id)
    res = await db.execute(stmt)
    m = res.scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    for field, val in med_in.model_dump(exclude_unset=True).items():
        setattr(m, field, val)

    m.updated_at = datetime.utcnow()
    await db.flush()

    if m.stock_level:
        await check_and_generate_stock_alerts_and_reorders(db, m.id, m.stock_level.quantity, user_id)

    await db.commit()
    return await get_medicine_by_id(db, med_id)

async def deactivate_medicine(db: AsyncSession, med_id: str) -> str:
    res = await db.execute(select(Medicine).where(Medicine.id == med_id))
    m = res.scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    m.is_active = False
    m.updated_at = datetime.utcnow()
    await db.commit()
    return f"Medicine '{m.name}' deactivated successfully"
