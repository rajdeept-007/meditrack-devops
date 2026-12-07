import json
import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy import select, desc, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.customer import Customer
from ..models.order import CustomerOrder
from ..models.payment import Payment
from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..schemas.order import (
    OrderCreate,
    OrderStatusUpdate,
    OrderFullUpdate,
    OrderResponse,
    OrderItemRead,
    OrderKPISummary,
    OrderListResponse,
)
from .alert import (
    check_and_generate_stock_alerts_and_reorders,
    prepare_alert_email_payload,
    dispatch_prepared_alert_email,
)

ALLOWED_ORDER_STATUSES = {"Completed", "In Progress", "Pending", "Cancelled"}
ALLOWED_PAYMENT_STATUSES = {"Paid", "Pending", "Failed"}
ALLOWED_PAYMENT_METHODS = {
    "UPI",
    "Credit Card",
    "Net Banking",
    "Cash",
    "OPD Cash/UPI",
    "Hospital Ward Billing",
    "CGHS / Insurance TPA",
}


async def _next_code(db: AsyncSession, column, prefix: str) -> str:
    res = await db.execute(select(column))
    max_num = 0
    for (code,) in res.all():
        if code and code.startswith(prefix):
            try:
                max_num = max(max_num, int(code[len(prefix):]))
            except ValueError:
                pass
    return f"{prefix}{max_num + 1:03d}"


def serialize_order(o: CustomerOrder) -> OrderResponse:
    try:
        raw_items = json.loads(o.items_json or "[]")
    except json.JSONDecodeError:
        raw_items = []
    parsed_items = [OrderItemRead(**item) for item in raw_items]
    payment_method = o.payments[0].payment_method if o.payments else None

    return OrderResponse(
        id=o.id,
        order_code=o.order_code,
        customer_id=o.customer_id,
        customer_name=o.customer.full_name if o.customer else "Walk-in Patient",
        customer_code=o.customer.customer_code if o.customer else "#CUS000",
        uhid=o.uhid or (o.customer.uhid if o.customer else None),
        patient_type=o.patient_type or (o.customer.patient_type if o.customer else "OPD Patient"),
        doctor_name=o.doctor_name,
        ward_department=o.ward_department or (o.customer.ward_department if o.customer else None),
        items=parsed_items,
        summary=o.summary,
        total_amount=round(float(o.total_amount or 0.0), 2),
        payment_status=o.payment_status,
        order_status=o.order_status,
        payment_method=payment_method,
        created_at=o.created_at,
    )


def compute_order_summary(orders: List[CustomerOrder]) -> OrderKPISummary:
    total_orders = len(orders)
    completed = [o for o in orders if o.order_status == "Completed"]
    in_progress = [o for o in orders if o.order_status == "In Progress"]
    pending = [o for o in orders if o.order_status == "Pending"]
    cancelled = [o for o in orders if o.order_status == "Cancelled"]

    return OrderKPISummary(
        total_orders=total_orders,
        completed_count=len(completed),
        in_progress_count=len(in_progress),
        pending_count=len(pending),
        cancelled_count=len(cancelled),
        total_amount=round(sum(float(o.total_amount or 0.0) for o in orders), 2),
        completed_amount=round(sum(float(o.total_amount or 0.0) for o in completed), 2),
        pending_amount=round(sum(float(o.total_amount or 0.0) for o in pending), 2),
        cancelled_amount=round(sum(float(o.total_amount or 0.0) for o in cancelled), 2),
    )


async def list_orders(
    db: AsyncSession,
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    timeframe: Optional[str] = None,
) -> OrderListResponse:
    stmt = (
        select(CustomerOrder)
        .join(Customer, CustomerOrder.customer_id == Customer.id)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .order_by(desc(CustomerOrder.created_at))
    )

    if timeframe and timeframe.lower() != "all":
        now = datetime.utcnow()
        tf = timeframe.lower()
        if tf == "today":
            cutoff = now.replace(hour=0, minute=0, second=0, microsecond=0)
        elif tf == "7d":
            cutoff = now - timedelta(days=7)
        elif tf == "30d":
            cutoff = now - timedelta(days=30)
        elif tf == "90d":
            cutoff = now - timedelta(days=90)
        else:
            cutoff = None
        if cutoff is not None:
            stmt = stmt.where(CustomerOrder.created_at >= cutoff)

    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                CustomerOrder.order_code.ilike(term),
                CustomerOrder.summary.ilike(term),
                CustomerOrder.uhid.ilike(term),
                CustomerOrder.doctor_name.ilike(term),
                CustomerOrder.ward_department.ilike(term),
                Customer.full_name.ilike(term),
                Customer.customer_code.ilike(term),
                Customer.uhid.ilike(term),
            )
        )

    all_matching_res = await db.execute(stmt)
    all_matching_orders = all_matching_res.scalars().all()
    kpi_summary = compute_order_summary(all_matching_orders)

    if status_filter and status_filter.upper() != "ALL":
        filtered_orders = [
            o for o in all_matching_orders if o.order_status.lower() == status_filter.strip().lower()
        ]
    else:
        filtered_orders = all_matching_orders

    return OrderListResponse(
        items=[serialize_order(o) for o in filtered_orders],
        summary=kpi_summary,
    )


async def create_order(
    db: AsyncSession,
    order_in: OrderCreate,
    user_id: str,
    background_tasks: Optional[BackgroundTasks] = None,
) -> OrderResponse:
    if order_in.payment_method not in ALLOWED_PAYMENT_METHODS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment_method. Allowed: {sorted(ALLOWED_PAYMENT_METHODS)}"
        )
    if order_in.payment_status not in ALLOWED_PAYMENT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment_status. Allowed: {sorted(ALLOWED_PAYMENT_STATUSES)}"
        )
    if order_in.order_status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid order_status. Allowed: {sorted(ALLOWED_ORDER_STATUSES)}"
        )

    cust_res = await db.execute(select(Customer).where(Customer.id == order_in.customer_id))
    customer = cust_res.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient or Ward record not found")

    order_code = await _next_code(db, CustomerOrder.order_code, "#ORD")
    txn_code = await _next_code(db, Payment.transaction_code, "#TXN")
    now = datetime.utcnow()

    uhid_val = (order_in.uhid or customer.uhid or customer.customer_code).strip()
    patient_type_val = (order_in.patient_type or customer.patient_type or "OPD Patient").strip()
    ward_val = (order_in.ward_department or customer.ward_department or "General OPD").strip()
    doctor_val = (order_in.doctor_name or "").strip() or None

    try:
        resolved_items: List[dict] = []
        summary_parts: List[str] = []
        total_amount = 0.0
        updated_med_stocks: List[tuple] = []

        for req_item in order_in.items:
            med_res = await db.execute(
                select(Medicine)
                .options(selectinload(Medicine.stock_level), selectinload(Medicine.expiry_batches))
                .where(Medicine.id == req_item.medicine_id)
            )
            med = med_res.scalar_one_or_none()
            if not med or not med.is_active:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Active medicine '{req_item.medicine_id}' not found"
                )

            schedule_label = (med.schedule_type or "OTC").strip()
            if schedule_label in ("Schedule H1", "Narcotic") and not doctor_val:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Prescribing Doctor Name is required to dispense {schedule_label} medicine '{med.name}'."
                )

            current_qty = med.stock_level.quantity if med.stock_level else 0
            if current_qty < req_item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for {med.name}: available {current_qty}, requested {req_item.quantity}"
                )

            # FEFO (First-Expired, First-Out) deduction across earliest-expiring ExpiryDate batches
            remaining_to_deduct = req_item.quantity
            batches_used: List[str] = []
            sorted_batches = sorted(
                [b for b in (med.expiry_batches or []) if (b.quantity or 0) > 0],
                key=lambda b: b.expiry_date,
            )
            for batch in sorted_batches:
                if remaining_to_deduct <= 0:
                    break
                take = min(int(batch.quantity), remaining_to_deduct)
                if take > 0:
                    batch.quantity = int(batch.quantity) - take
                    remaining_to_deduct -= take
                    batches_used.append(f"{batch.batch_number} ({take})")

            batch_summary = ", ".join(batches_used) if batches_used else (med.batch_number or "MAIN-STOCK")

            new_qty = current_qty - req_item.quantity
            if med.stock_level:
                med.stock_level.quantity = new_qty
                med.stock_level.updated_by = user_id
                med.stock_level.updated_at = now
            else:
                db.add(StockLevel(
                    id=str(uuid.uuid4()),
                    medicine_id=med.id,
                    quantity=new_qty,
                    updated_by=user_id,
                    updated_at=now
                ))
            med.updated_at = now

            rx_note = f"Rx: {doctor_val} | " if doctor_val else ""
            db.add(StockHistory(
                id=str(uuid.uuid4()),
                medicine_id=med.id,
                old_quantity=current_qty,
                new_quantity=new_qty,
                change_reason="Customer Order Sale",
                changed_by=user_id,
                changed_at=now,
                notes=(
                    f"Dispensed {order_code} to {customer.full_name} ({uhid_val} · {ward_val}) | "
                    f"{rx_note}FEFO Batch: {batch_summary} (-{req_item.quantity} {med.unit or 'units'})"
                ),
            ))

            unit_price = round(float(med.unit_price or 0.0), 2)
            subtotal = round(unit_price * req_item.quantity, 2)
            total_amount += subtotal

            resolved_items.append({
                "medicine_id": med.id,
                "medicine_name": med.name,
                "quantity": req_item.quantity,
                "unit_price": unit_price,
                "subtotal": subtotal,
                "schedule_type": schedule_label,
                "batch_used": batch_summary,
            })
            summary_parts.append(f"{med.name} x{req_item.quantity}")
            updated_med_stocks.append((med.id, new_qty))

        total_amount = round(total_amount, 2)
        order_id = str(uuid.uuid4())
        new_order = CustomerOrder(
            id=order_id,
            order_code=order_code,
            customer_id=customer.id,
            uhid=uhid_val,
            patient_type=patient_type_val,
            doctor_name=doctor_val,
            ward_department=ward_val,
            items_json=json.dumps(resolved_items),
            summary=", ".join(summary_parts),
            total_amount=total_amount,
            payment_status=order_in.payment_status,
            order_status=order_in.order_status,
            created_by=user_id,
            created_at=now,
        )
        db.add(new_order)

        payment_status_map = {"Paid": "Completed", "Pending": "Pending", "Failed": "Failed"}
        payment = Payment(
            id=str(uuid.uuid4()),
            transaction_code=txn_code,
            order_id=order_id,
            customer_id=customer.id,
            amount=total_amount,
            status=payment_status_map.get(order_in.payment_status, "Completed"),
            payment_method=order_in.payment_method,
            created_at=now,
        )
        db.add(payment)
        await db.flush()

        created_alerts = []
        for med_id, new_qty in updated_med_stocks:
            med_alerts = await check_and_generate_stock_alerts_and_reorders(db, med_id, new_qty, user_id)
            created_alerts.extend(med_alerts)

        email_payload = await prepare_alert_email_payload(db, created_alerts)
        await db.commit()
        await dispatch_prepared_alert_email(email_payload, background_tasks=background_tasks)
    except HTTPException:
        await db.rollback()
        raise
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create dispensing record: {str(exc)}"
        )

    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    return serialize_order(res.scalar_one())


async def update_order_status(
    db: AsyncSession,
    order_id: str,
    status_in: OrderStatusUpdate,
) -> OrderResponse:
    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    order = res.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if status_in.order_status is not None:
        if status_in.order_status not in ALLOWED_ORDER_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid order_status. Allowed: {sorted(ALLOWED_ORDER_STATUSES)}"
            )
        order.order_status = status_in.order_status

    if status_in.payment_status is not None:
        if status_in.payment_status not in ALLOWED_PAYMENT_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid payment_status. Allowed: {sorted(ALLOWED_PAYMENT_STATUSES)}"
            )
        order.payment_status = status_in.payment_status
        payment_map = {"Paid": "Completed", "Pending": "Pending", "Failed": "Failed"}
        for p in order.payments:
            p.status = payment_map[status_in.payment_status]

    await db.commit()
    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    return serialize_order(res.scalar_one())


async def update_order_full(
    db: AsyncSession,
    order_id: str,
    order_in: OrderFullUpdate,
    user_id: str,
    background_tasks: Optional[BackgroundTasks] = None,
) -> OrderResponse:
    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    order = res.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if order_in.order_status is not None and order_in.order_status not in ALLOWED_ORDER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid order_status. Allowed: {sorted(ALLOWED_ORDER_STATUSES)}"
        )
    if order_in.payment_status is not None and order_in.payment_status not in ALLOWED_PAYMENT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment_status. Allowed: {sorted(ALLOWED_PAYMENT_STATUSES)}"
        )
    if order_in.payment_method is not None and order_in.payment_method not in ALLOWED_PAYMENT_METHODS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid payment_method. Allowed: {sorted(ALLOWED_PAYMENT_METHODS)}"
        )

    now = datetime.utcnow()
    created_alerts = []

    try:
        if order_in.customer_id and order_in.customer_id != order.customer_id:
            cust_res = await db.execute(select(Customer).where(Customer.id == order_in.customer_id))
            cust = cust_res.scalar_one_or_none()
            if not cust:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient or Ward record not found")
            order.customer_id = cust.id
            order.uhid = order_in.uhid or cust.uhid or cust.customer_code
            order.patient_type = order_in.patient_type or cust.patient_type or "OPD Patient"
            order.ward_department = order_in.ward_department or cust.ward_department or "General OPD"
        else:
            if order_in.uhid is not None:
                order.uhid = order_in.uhid
            if order_in.patient_type is not None:
                order.patient_type = order_in.patient_type
            if order_in.ward_department is not None:
                order.ward_department = order_in.ward_department

        if order_in.doctor_name is not None:
            order.doctor_name = order_in.doctor_name.strip() or None

        if order_in.order_status is not None:
            order.order_status = order_in.order_status

        if order_in.payment_status is not None:
            order.payment_status = order_in.payment_status

        # Reconcile items if provided
        if order_in.items is not None:
            if len(order_in.items) == 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one medicine item is required")

            try:
                old_items = json.loads(order.items_json or "[]")
            except json.JSONDecodeError:
                old_items = []

            # Snapshot initial stock quantities before editing
            pre_edit_qty_map = {}
            touched_meds = {}

            for old_item in old_items:
                mid = old_item.get("medicine_id")
                qty = int(old_item.get("quantity") or 0)
                if not mid or qty <= 0:
                    continue
                if mid not in touched_meds:
                    m_res = await db.execute(
                        select(Medicine)
                        .options(selectinload(Medicine.stock_level), selectinload(Medicine.expiry_batches))
                        .where(Medicine.id == mid)
                    )
                    m_obj = m_res.scalar_one_or_none()
                    if m_obj:
                        touched_meds[mid] = m_obj
                        pre_edit_qty_map[mid] = m_obj.stock_level.quantity if m_obj.stock_level else 0
                if mid in touched_meds:
                    m_obj = touched_meds[mid]
                    if m_obj.stock_level:
                        m_obj.stock_level.quantity = int(m_obj.stock_level.quantity) + qty
                    if m_obj.expiry_batches:
                        sorted_b = sorted(m_obj.expiry_batches, key=lambda b: b.expiry_date)
                        sorted_b[0].quantity = int(sorted_b[0].quantity or 0) + qty

            resolved_items = []
            summary_parts = []
            total_amount = 0.0
            doc_val = order.doctor_name

            for req_item in order_in.items:
                mid = req_item.medicine_id
                if mid not in touched_meds:
                    m_res = await db.execute(
                        select(Medicine)
                        .options(selectinload(Medicine.stock_level), selectinload(Medicine.expiry_batches))
                        .where(Medicine.id == mid)
                    )
                    m_obj = m_res.scalar_one_or_none()
                    if not m_obj or not m_obj.is_active:
                        raise HTTPException(
                            status_code=status.HTTP_404_NOT_FOUND,
                            detail=f"Active medicine '{mid}' not found"
                        )
                    touched_meds[mid] = m_obj
                    pre_edit_qty_map[mid] = m_obj.stock_level.quantity if m_obj.stock_level else 0

                med = touched_meds[mid]
                schedule_label = (med.schedule_type or "OTC").strip()
                if schedule_label in ("Schedule H1", "Narcotic") and not doc_val:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Prescribing Doctor Name is required to dispense {schedule_label} medicine '{med.name}'."
                    )

                avail = med.stock_level.quantity if med.stock_level else 0
                if avail < req_item.quantity:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient stock for {med.name}: available {avail}, requested {req_item.quantity}"
                    )

                remaining = req_item.quantity
                batches_used = []
                sorted_batches = sorted(
                    [b for b in (med.expiry_batches or []) if (b.quantity or 0) > 0],
                    key=lambda b: b.expiry_date,
                )
                for batch in sorted_batches:
                    if remaining <= 0:
                        break
                    take = min(int(batch.quantity), remaining)
                    if take > 0:
                        batch.quantity = int(batch.quantity) - take
                        remaining -= take
                        batches_used.append(f"{batch.batch_number} ({take})")

                batch_summary = ", ".join(batches_used) if batches_used else (med.batch_number or "MAIN-STOCK")

                new_qty = avail - req_item.quantity
                if med.stock_level:
                    med.stock_level.quantity = new_qty
                    med.stock_level.updated_by = user_id
                    med.stock_level.updated_at = now
                med.updated_at = now

                u_price = round(float(med.unit_price or 0.0), 2)
                sub = round(u_price * req_item.quantity, 2)
                total_amount += sub

                resolved_items.append({
                    "medicine_id": med.id,
                    "medicine_name": med.name,
                    "quantity": req_item.quantity,
                    "unit_price": u_price,
                    "subtotal": sub,
                    "schedule_type": schedule_label,
                    "batch_used": batch_summary,
                })
                summary_parts.append(f"{med.name} x{req_item.quantity}")

            total_amount = round(total_amount, 2)
            order.items_json = json.dumps(resolved_items)
            order.summary = ", ".join(summary_parts)
            order.total_amount = total_amount

            # Write net StockHistory entries & evaluate alerts/reorders per modified medicine
            for mid, med in touched_meds.items():
                old_q = pre_edit_qty_map.get(mid, 0)
                new_q = med.stock_level.quantity if med.stock_level else 0
                if old_q != new_q:
                    db.add(StockHistory(
                        id=str(uuid.uuid4()),
                        medicine_id=mid,
                        old_quantity=old_q,
                        new_quantity=new_q,
                        change_reason="Dispensing Order Edited",
                        changed_by=user_id,
                        changed_at=now,
                        notes=f"Edited {order.order_code} ({order.uhid or order.ward_department}): stock {old_q} -> {new_q}",
                    ))
                    med_alerts = await check_and_generate_stock_alerts_and_reorders(db, mid, new_q, user_id)
                    created_alerts.extend(med_alerts)

        # Keep linked Payment synchronized
        pay_status_map = {"Paid": "Completed", "Pending": "Pending", "Failed": "Failed"}
        for p in (order.payments or []):
            p.amount = order.total_amount
            p.customer_id = order.customer_id
            if order_in.payment_status is not None:
                p.status = pay_status_map[order.payment_status]
            if order_in.payment_method is not None:
                p.payment_method = order_in.payment_method

        email_payload = await prepare_alert_email_payload(db, created_alerts)
        await db.commit()
        await dispatch_prepared_alert_email(email_payload, background_tasks=background_tasks)
    except HTTPException:
        await db.rollback()
        raise
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update dispensing record: {str(exc)}"
        )

    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.customer), selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    return serialize_order(res.scalar_one())


async def delete_order(
    db: AsyncSession,
    order_id: str,
    user_id: str,
) -> str:
    res = await db.execute(
        select(CustomerOrder)
        .options(selectinload(CustomerOrder.payments))
        .where(CustomerOrder.id == order_id)
    )
    order = res.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    try:
        items = json.loads(order.items_json or "[]")
    except json.JSONDecodeError:
        items = []

    now = datetime.utcnow()
    order_code = order.order_code

    try:
        for item in items:
            med_id = item.get("medicine_id")
            qty = int(item.get("quantity") or 0)
            if not med_id or qty <= 0:
                continue

            med_res = await db.execute(
                select(Medicine)
                .options(selectinload(Medicine.stock_level), selectinload(Medicine.expiry_batches))
                .where(Medicine.id == med_id)
            )
            med = med_res.scalar_one_or_none()
            if not med:
                continue

            old_qty = med.stock_level.quantity if med.stock_level else 0
            new_qty = old_qty + qty

            if med.stock_level:
                med.stock_level.quantity = new_qty
                med.stock_level.updated_by = user_id
                med.stock_level.updated_at = now
            else:
                db.add(StockLevel(
                    id=str(uuid.uuid4()),
                    medicine_id=med.id,
                    quantity=new_qty,
                    updated_by=user_id,
                    updated_at=now,
                ))
            med.updated_at = now

            if med.expiry_batches:
                sorted_batches = sorted(med.expiry_batches, key=lambda b: b.expiry_date)
                sorted_batches[0].quantity = int(sorted_batches[0].quantity or 0) + qty

            db.add(StockHistory(
                id=str(uuid.uuid4()),
                medicine_id=med.id,
                old_quantity=old_qty,
                new_quantity=new_qty,
                change_reason="Dispensing Entry Deleted — Stock Restored",
                changed_by=user_id,
                changed_at=now,
                notes=f"Restored +{qty} {med.unit or 'units'} after deleting {order_code}",
            ))
            await db.flush()
            await check_and_generate_stock_alerts_and_reorders(db, med.id, new_qty, user_id)

        for payment in list(order.payments or []):
            await db.delete(payment)
        await db.delete(order)
        await db.commit()
    except HTTPException:
        await db.rollback()
        raise
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete dispensing record: {str(exc)}"
        )

    return f"Dispensing record {order_code} deleted and stock restored"
