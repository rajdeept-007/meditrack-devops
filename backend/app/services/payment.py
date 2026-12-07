import uuid
from typing import List, Optional
from datetime import datetime
from fastapi import HTTPException, status
from sqlalchemy import select, desc, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.payment import Payment
from ..models.order import CustomerOrder
from ..models.customer import Customer
from ..schemas.payment import (
    PaymentCreate,
    PaymentResponse,
    PaymentKPISummary,
    PaymentListResponse,
)

ALLOWED_PAYMENT_RECORD_STATUSES = {"Completed", "Pending", "Failed"}
ALLOWED_PAYMENT_METHODS = {
    "UPI",
    "Credit Card",
    "Net Banking",
    "Cash",
    "OPD Cash/UPI",
    "Hospital Ward Billing",
    "CGHS / Insurance TPA",
}


async def _next_txn_code(db: AsyncSession) -> str:
    res = await db.execute(select(Payment.transaction_code))
    max_num = 0
    for (code,) in res.all():
        if code and code.startswith("#TXN"):
            try:
                max_num = max(max_num, int(code[4:]))
            except ValueError:
                pass
    return f"#TXN{max_num + 1:03d}"


def serialize_payment(p: Payment) -> PaymentResponse:
    return PaymentResponse(
        id=p.id,
        transaction_code=p.transaction_code,
        order_id=p.order_id,
        order_code=p.order.order_code if p.order else "#ORD000",
        customer_id=p.customer_id,
        customer_name=p.customer.full_name if p.customer else "Walk-in Customer",
        amount=round(float(p.amount or 0.0), 2),
        status=p.status,
        payment_method=p.payment_method,
        created_at=p.created_at,
    )


def compute_payment_summary(payments: List[Payment]) -> PaymentKPISummary:
    completed = [p for p in payments if p.status == "Completed"]
    pending = [p for p in payments if p.status == "Pending"]
    failed = [p for p in payments if p.status == "Failed"]
    return PaymentKPISummary(
        total_transactions=len(payments),
        completed_amount=round(sum(float(p.amount or 0.0) for p in completed), 2),
        completed_count=len(completed),
        pending_amount=round(sum(float(p.amount or 0.0) for p in pending), 2),
        pending_count=len(pending),
        failed_amount=round(sum(float(p.amount or 0.0) for p in failed), 2),
        failed_count=len(failed),
    )


async def list_payments(
    db: AsyncSession,
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    method_filter: Optional[str] = None,
) -> PaymentListResponse:
    stmt = (
        select(Payment)
        .join(CustomerOrder, Payment.order_id == CustomerOrder.id)
        .join(Customer, Payment.customer_id == Customer.id)
        .options(selectinload(Payment.order), selectinload(Payment.customer))
        .order_by(desc(Payment.created_at))
    )

    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Payment.transaction_code.ilike(term),
                CustomerOrder.order_code.ilike(term),
                Customer.full_name.ilike(term),
                Payment.payment_method.ilike(term),
            )
        )

    res = await db.execute(stmt)
    all_payments = res.scalars().all()
    summary = compute_payment_summary(all_payments)

    filtered = all_payments
    if status_filter and status_filter.upper() != "ALL":
        filtered = [p for p in filtered if p.status.lower() == status_filter.strip().lower()]
    if method_filter and method_filter.upper() != "ALL":
        filtered = [p for p in filtered if p.payment_method.lower() == method_filter.strip().lower()]

    return PaymentListResponse(
        items=[serialize_payment(p) for p in filtered],
        summary=summary,
    )


async def create_payment(db: AsyncSession, pay_in: PaymentCreate) -> PaymentResponse:
    if pay_in.status not in ALLOWED_PAYMENT_RECORD_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment status. Allowed: {sorted(ALLOWED_PAYMENT_RECORD_STATUSES)}"
        )
    if pay_in.payment_method not in ALLOWED_PAYMENT_METHODS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment_method. Allowed: {sorted(ALLOWED_PAYMENT_METHODS)}"
        )

    ord_res = await db.execute(select(CustomerOrder).where(CustomerOrder.id == pay_in.order_id))
    order = ord_res.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    customer_id = pay_in.customer_id or order.customer_id
    cust_res = await db.execute(select(Customer).where(Customer.id == customer_id))
    if not cust_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    amount = round(float(pay_in.amount if pay_in.amount is not None else order.total_amount), 2)
    txn_code = await _next_txn_code(db)

    payment = Payment(
        id=str(uuid.uuid4()),
        transaction_code=txn_code,
        order_id=order.id,
        customer_id=customer_id,
        amount=amount,
        status=pay_in.status,
        payment_method=pay_in.payment_method,
        created_at=datetime.utcnow(),
    )
    db.add(payment)

    order_payment_map = {"Completed": "Paid", "Pending": "Pending", "Failed": "Failed"}
    order.payment_status = order_payment_map[pay_in.status]

    await db.commit()
    res = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order), selectinload(Payment.customer))
        .where(Payment.id == payment.id)
    )
    return serialize_payment(res.scalar_one())
