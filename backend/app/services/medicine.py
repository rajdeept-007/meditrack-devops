import csv
import io
import uuid
from typing import List, Optional
from datetime import datetime, date
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select, or_, func
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..models.expiry import ExpiryDate
from ..models.alert import Alert
from ..schemas.medicine import (
    MedicineCreate,
    MedicineUpdate,
    MedicineResponse,
    ExpiryBatchRead,
    CSVImportResponse,
)
from .alert import check_and_generate_stock_alerts_and_reorders, check_low_stock_alerts

CSV_TEMPLATE_HEADERS = [
    "name",
    "generic_name",
    "category",
    "department",
    "schedule_type",
    "batch_number",
    "quantity",
    "unit",
    "unit_price",
    "min_threshold",
    "expiry_date",
    "supplier_name",
]

CSV_TEMPLATE_ROWS = [
    ["Dolo 650mg", "Paracetamol", "Pain Relievers", "General Medicine", "OTC", "IND-DOLO-2026", "150", "tablets", "32.50", "40", "2027-08-15", "Micro Labs Ltd"],
    ["Pan-D Capsule", "Pantoprazole + Domperidone", "Allergy Medication", "General Medicine", "Schedule H", "IND-PAND-2026", "90", "capsules", "195.00", "30", "2027-06-30", "Alkem Laboratories"],
    ["Augmentin 625 Duo", "Amoxicillin + Clavulanic Acid", "Antibiotics", "Emergency", "Schedule H1", "IND-AUG-2026", "75", "tablets", "225.00", "25", "2027-05-20", "GlaxoSmithKline India"],
    ["Telma 40", "Telmisartan", "Cardiovascular", "Cardiology", "Schedule H", "IND-TEL-2026", "120", "tablets", "184.00", "35", "2027-11-10", "Glenmark Pharmaceuticals"],
    ["Azithral 500", "Azithromycin", "Antibiotics", "Pediatrics", "Schedule H1", "IND-AZI-2026", "60", "tablets", "119.00", "25", "2027-09-05", "Alembic Pharmaceuticals"],
]


def generate_csv_template_content() -> str:
    """Return CSV string with headers and 5 sample Indian pharmacy rows priced in INR."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(CSV_TEMPLATE_HEADERS)
    writer.writerows(CSV_TEMPLATE_ROWS)
    return buf.getvalue()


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
    sorted_batches = sorted(
        (med.expiry_batches or []),
        key=lambda b: b.expiry_date,
    )
    earliest_batch = sorted_batches[0] if sorted_batches else None

    return MedicineResponse(
        id=med.id,
        name=med.name,
        generic_name=med.generic_name,
        category=med.category or "General",
        department=med.department,
        dosage=med.dosage,
        unit=med.unit,
        unit_price=round(float(med.unit_price or 0.0), 2),
        supplier_name=med.supplier_name,
        supplier_contact=med.supplier_contact,
        min_threshold=thresh,
        schedule_type=med.schedule_type or "OTC",
        batch_number=med.batch_number or (earliest_batch.batch_number if earliest_batch else None),
        description=med.description,
        storage_req=med.storage_req,
        is_active=med.is_active,
        current_stock=qty,
        stock_status=status_str,
        created_at=med.created_at,
        updated_at=med.updated_at,
        expiry_batches=[
            ExpiryBatchRead.model_validate(b) for b in sorted_batches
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
        category=med_in.category or "General",
        department=med_in.department,
        dosage=med_in.dosage,
        unit=med_in.unit,
        unit_price=float(med_in.unit_price or 0.0),
        supplier_name=med_in.supplier_name,
        supplier_contact=med_in.supplier_contact,
        min_threshold=med_in.min_threshold if med_in.min_threshold is not None else 20,
        schedule_type=med_in.schedule_type or "OTC",
        batch_number=med_in.batch_number or med_in.initial_batch_number,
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

    now = datetime.utcnow()
    m.is_active = False
    m.updated_at = now

    alerts_res = await db.execute(
        select(Alert).where(Alert.medicine_id == med_id, Alert.is_active == True)
    )
    for alert in alerts_res.scalars().all():
        alert.is_active = False
        alert.acknowledged_at = now

    await db.commit()
    return f"Medicine '{m.name}' deleted successfully"


async def import_medicines_csv(
    db: AsyncSession,
    file: UploadFile,
    user_id: str
) -> CSVImportResponse:
    """
    Parse uploaded CSV file inside an atomic transaction to create new medicines
    or restock existing medicines (matched case-insensitively by name).
    """
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file format. Please upload a .csv file."
        )

    raw_bytes = await file.read()
    try:
        text_content = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text_content = raw_bytes.decode("latin-1")

    if not text_content.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV file is empty")

    reader = csv.DictReader(io.StringIO(text_content))
    if not reader.fieldnames:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV header row is missing")

    normalized_headers = {h.strip().lower() for h in reader.fieldnames if h}
    required_headers = {"name", "quantity"}
    missing = required_headers - normalized_headers
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"CSV is missing required columns: {', '.join(sorted(missing))}"
        )

    created_count = 0
    updated_count = 0
    total_processed = 0
    errors: List[str] = []

    try:
        for row_idx, raw_row in enumerate(reader, start=2):
            row = {(k.strip().lower() if k else ""): (v.strip() if isinstance(v, str) else "") for k, v in raw_row.items()}
            med_name = row.get("name", "")
            if not med_name:
                errors.append(f"Row {row_idx}: Missing medicine name; skipped.")
                continue

            qty_str = row.get("quantity", "")
            try:
                qty_val = int(float(qty_str)) if qty_str else 0
                if qty_val < 0:
                    raise ValueError("negative quantity")
            except ValueError:
                errors.append(f"Row {row_idx} ({med_name}): Invalid quantity '{qty_str}'; skipped.")
                continue

            unit_price_val: Optional[float] = None
            price_str = row.get("unit_price", "")
            if price_str:
                try:
                    unit_price_val = float(price_str)
                    if unit_price_val < 0:
                        raise ValueError("negative price")
                except ValueError:
                    errors.append(f"Row {row_idx} ({med_name}): Invalid unit_price '{price_str}'; skipped.")
                    continue

            min_thresh_val: Optional[int] = None
            thresh_str = row.get("min_threshold", "")
            if thresh_str:
                try:
                    min_thresh_val = int(float(thresh_str))
                    if min_thresh_val < 0:
                        raise ValueError("negative threshold")
                except ValueError:
                    errors.append(f"Row {row_idx} ({med_name}): Invalid min_threshold '{thresh_str}'; skipped.")
                    continue

            parsed_expiry: Optional[date] = None
            exp_str = row.get("expiry_date", "")
            if exp_str:
                try:
                    parsed_expiry = date.fromisoformat(exp_str)
                except ValueError:
                    errors.append(f"Row {row_idx} ({med_name}): Invalid expiry_date '{exp_str}' (expected YYYY-MM-DD); skipped.")
                    continue

            now = datetime.utcnow()
            existing_res = await db.execute(
                select(Medicine)
                .options(selectinload(Medicine.stock_level))
                .where(func.lower(Medicine.name) == med_name.lower())
            )
            existing_med = existing_res.scalar_one_or_none()

            if existing_med:
                existing_med.is_active = True
                if unit_price_val is not None:
                    existing_med.unit_price = unit_price_val
                if row.get("category"):
                    existing_med.category = row["category"]
                if row.get("schedule_type"):
                    existing_med.schedule_type = row["schedule_type"]
                if row.get("batch_number"):
                    existing_med.batch_number = row["batch_number"]
                if row.get("supplier_name"):
                    existing_med.supplier_name = row["supplier_name"]
                if row.get("generic_name"):
                    existing_med.generic_name = row["generic_name"]
                if row.get("department"):
                    existing_med.department = row["department"]
                if row.get("unit"):
                    existing_med.unit = row["unit"]
                if min_thresh_val is not None:
                    existing_med.min_threshold = min_thresh_val
                existing_med.updated_at = now

                old_qty = existing_med.stock_level.quantity if existing_med.stock_level else 0
                new_qty = old_qty + qty_val
                if existing_med.stock_level:
                    existing_med.stock_level.quantity = new_qty
                    existing_med.stock_level.updated_by = user_id
                    existing_med.stock_level.updated_at = now
                else:
                    db.add(StockLevel(
                        id=str(uuid.uuid4()),
                        medicine_id=existing_med.id,
                        quantity=new_qty,
                        updated_by=user_id,
                        updated_at=now
                    ))

                db.add(StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=existing_med.id,
                    old_quantity=old_qty,
                    new_quantity=new_qty,
                    change_reason="CSV Bulk Restock",
                    changed_by=user_id,
                    changed_at=now,
                    notes=f"Bulk CSV restock (+{qty_val}) from {file.filename}"
                ))

                if parsed_expiry:
                    db.add(ExpiryDate(
                        id=str(uuid.uuid4()),
                        medicine_id=existing_med.id,
                        batch_number=row.get("batch_number") or f"CSV-{now.strftime('%Y%m%d')}-{row_idx}",
                        quantity=qty_val,
                        expiry_date=parsed_expiry,
                        added_by=user_id,
                        added_at=now
                    ))

                updated_count += 1
                total_processed += 1
            else:
                new_med_id = str(uuid.uuid4())
                new_med = Medicine(
                    id=new_med_id,
                    name=med_name,
                    generic_name=row.get("generic_name") or None,
                    category=row.get("category") or "General",
                    department=row.get("department") or "General Medicine",
                    schedule_type=row.get("schedule_type") or "Schedule H",
                    batch_number=row.get("batch_number") or f"CSV-{now.strftime('%Y%m%d')}-{row_idx}",
                    unit=row.get("unit") or "units",
                    unit_price=unit_price_val if unit_price_val is not None else 0.0,
                    supplier_name=row.get("supplier_name") or None,
                    min_threshold=min_thresh_val if min_thresh_val is not None else 20,
                    is_active=True,
                    created_by=user_id,
                    created_at=now,
                    updated_at=now,
                )
                db.add(new_med)
                db.add(StockLevel(
                    id=str(uuid.uuid4()),
                    medicine_id=new_med_id,
                    quantity=qty_val,
                    updated_by=user_id,
                    updated_at=now
                ))
                db.add(StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=new_med_id,
                    old_quantity=0,
                    new_quantity=qty_val,
                    change_reason="CSV Initial Stock Import",
                    changed_by=user_id,
                    changed_at=now,
                    notes=f"Initial CSV import from {file.filename}"
                ))

                if parsed_expiry:
                    db.add(ExpiryDate(
                        id=str(uuid.uuid4()),
                        medicine_id=new_med_id,
                        batch_number=row.get("batch_number") or f"CSV-{now.strftime('%Y%m%d')}-{row_idx}",
                        quantity=qty_val,
                        expiry_date=parsed_expiry,
                        added_by=user_id,
                        added_at=now
                    ))

                created_count += 1
                total_processed += 1

        await db.flush()
        await check_low_stock_alerts(db)
        await db.commit()
    except HTTPException:
        await db.rollback()
        raise
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"CSV import failed: {str(exc)}"
        )

    return CSVImportResponse(
        created=created_count,
        updated=updated_count,
        total_processed=total_processed,
        errors=errors
    )
