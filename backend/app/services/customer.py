import uuid
from typing import List, Optional
from datetime import datetime
from fastapi import HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.customer import Customer
from ..models.order import CustomerOrder
from ..models.payment import Payment
from ..schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse


async def _next_customer_code(db: AsyncSession) -> str:
    res = await db.execute(select(Customer.customer_code))
    max_num = 0
    for (code,) in res.all():
        if code and code.startswith("#CUS"):
            try:
                max_num = max(max_num, int(code[4:]))
            except ValueError:
                pass
    return f"#CUS{max_num + 1:03d}"


async def _next_uhid(db: AsyncSession, patient_type: str) -> str:
    prefix = "WARD-" if patient_type == "Hospital Ward" else "UHID-"
    res = await db.execute(select(Customer.uhid))
    max_num = 4000
    for (u,) in res.all():
        if u and u.startswith(prefix):
            try:
                max_num = max(max_num, int(u[len(prefix):]))
            except ValueError:
                pass
    return f"{prefix}{max_num + 1}"


def serialize_customer(c: Customer) -> CustomerResponse:
    orders = c.orders or []
    total_spent = sum(
        float(o.total_amount or 0.0) for o in orders if o.order_status != "Cancelled"
    )
    return CustomerResponse(
        id=c.id,
        customer_code=c.customer_code,
        uhid=c.uhid,
        patient_type=c.patient_type or "OPD Patient",
        ward_department=c.ward_department,
        full_name=c.full_name,
        email=c.email,
        phone=c.phone,
        address=c.address,
        orders_count=len(orders),
        total_spent=round(total_spent, 2),
        created_at=c.created_at,
    )


async def list_customers(db: AsyncSession, search: Optional[str] = None) -> List[CustomerResponse]:
    stmt = (
        select(Customer)
        .options(selectinload(Customer.orders))
        .order_by(Customer.created_at.desc(), Customer.id.desc())
    )
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Customer.full_name.ilike(term),
                Customer.customer_code.ilike(term),
                Customer.uhid.ilike(term),
                Customer.ward_department.ilike(term),
                Customer.email.ilike(term),
                Customer.phone.ilike(term),
                Customer.address.ilike(term),
            )
        )
    res = await db.execute(stmt)
    return [serialize_customer(c) for c in res.scalars().all()]


async def create_customer(db: AsyncSession, cust_in: CustomerCreate) -> CustomerResponse:
    code = await _next_customer_code(db)
    p_type = cust_in.patient_type or "OPD Patient"
    uhid_val = cust_in.uhid or await _next_uhid(db, p_type)
    cust = Customer(
        id=str(uuid.uuid4()),
        customer_code=code,
        uhid=uhid_val,
        patient_type=p_type,
        ward_department=cust_in.ward_department,
        full_name=cust_in.full_name,
        email=cust_in.email,
        phone=cust_in.phone,
        address=cust_in.address,
        created_at=datetime.utcnow(),
    )
    db.add(cust)
    await db.commit()
    res = await db.execute(
        select(Customer).options(selectinload(Customer.orders)).where(Customer.id == cust.id)
    )
    return serialize_customer(res.scalar_one())


async def update_customer(db: AsyncSession, customer_id: str, cust_in: CustomerUpdate) -> CustomerResponse:
    res = await db.execute(
        select(Customer).options(selectinload(Customer.orders)).where(Customer.id == customer_id)
    )
    cust = res.scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient or ward record not found")

    for field, val in cust_in.model_dump(exclude_unset=True).items():
        setattr(cust, field, val)

    await db.commit()
    res = await db.execute(
        select(Customer).options(selectinload(Customer.orders)).where(Customer.id == customer_id)
    )
    return serialize_customer(res.scalar_one())


async def delete_customer(db: AsyncSession, customer_id: str) -> str:
    res = await db.execute(
        select(Customer)
        .options(selectinload(Customer.orders), selectinload(Customer.payments))
        .where(Customer.id == customer_id)
    )
    cust = res.scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient or ward record not found")

    for payment in list(cust.payments or []):
        await db.delete(payment)
    await db.flush()
    for order in list(cust.orders or []):
        await db.delete(order)
    await db.flush()
    await db.delete(cust)
    await db.commit()
    return f"Record '{cust.full_name}' deleted successfully"
