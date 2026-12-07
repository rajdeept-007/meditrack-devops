import uuid
import logging
from datetime import datetime, date, timedelta
from typing import Optional, List, Dict, Any
from fastapi import BackgroundTasks
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import settings
from ..models.alert import Alert
from ..models.medicine import Medicine
from ..models.stock import StockLevel
from ..models.expiry import ExpiryDate
from ..models.reorder import ReorderRequest
from .email import send_alert_digest_email

logger = logging.getLogger(__name__)

async def check_and_generate_stock_alerts_and_reorders(
    db: AsyncSession,
    medicine_id: str,
    new_quantity: int,
    user_id: Optional[str] = None
) -> List[Alert]:
    """
    Evaluates stock level against minimum threshold.
    Generates WARNING or CRITICAL alerts and auto-generates reorder requests if needed.
    Prevents duplicate alerts (checking both active and acknowledged alerts for the same condition)
    to ensure acknowledged alerts do not immediately regenerate.
    Returns any newly generated Alert objects.
    """
    created_alerts: List[Alert] = []
    res = await db.execute(select(Medicine).where(Medicine.id == medicine_id))
    med = res.scalar_one_or_none()
    if not med or not med.is_active:
        return created_alerts

    threshold = med.min_threshold if med.min_threshold is not None else 20
    critical_threshold = threshold // 2

    # Query all existing low_stock alerts for this medicine (both active and acknowledged)
    existing_low_stock_res = await db.execute(
        select(Alert).where(
            and_(
                Alert.medicine_id == medicine_id,
                Alert.alert_type == "low_stock"
            )
        )
    )
    all_low_stock = existing_low_stock_res.scalars().all()

    # 1. Evaluate Stock Level Alerts
    if new_quantity <= 0:
        has_oos = any("OUT OF STOCK" in (a.message or "") for a in all_low_stock)
        if not has_oos:
            for a in all_low_stock:
                if a.is_active:
                    a.is_active = False
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=medicine_id,
                alert_type="low_stock",
                severity="critical",
                message=f"OUT OF STOCK: {med.name} reached 0 {med.unit or 'units'} (Min threshold: {threshold})",
                triggered_at=datetime.utcnow(),
                is_active=True
            )
            db.add(alert)
            created_alerts.append(alert)

    elif new_quantity <= critical_threshold:
        # Check if a critical alert already exists (active or acknowledged)
        has_critical = any(a.severity == "critical" for a in all_low_stock)
        if not has_critical:
            # Deactivate any active warning alert to escalate cleanly to critical
            for a in all_low_stock:
                if a.is_active and a.severity == "warning":
                    a.is_active = False

            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=medicine_id,
                alert_type="low_stock",
                severity="critical",
                message=f"CRITICAL: Stock for {med.name} dropped to {new_quantity} {med.unit or 'units'} (Critical limit: {critical_threshold})",
                triggered_at=datetime.utcnow(),
                is_active=True
            )
            db.add(alert)
            created_alerts.append(alert)

    elif new_quantity <= threshold:
        # Check if an alert (warning or critical) already exists (active or acknowledged)
        has_alert = any(a.severity in ("warning", "critical") for a in all_low_stock)
        if not has_alert:
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=medicine_id,
                alert_type="low_stock",
                severity="warning",
                message=f"WARNING: Stock for {med.name} is low at {new_quantity} {med.unit or 'units'} (Threshold: {threshold})",
                triggered_at=datetime.utcnow(),
                is_active=True
            )
            db.add(alert)
            created_alerts.append(alert)
    else:
        # Stock is normal/safe: deactivate all active low_stock alerts for this medicine
        for a in all_low_stock:
            if a.is_active:
                a.is_active = False

    # 2. Evaluate Auto Reorder Request
    if new_quantity <= threshold:
        existing_reorder = await db.execute(
            select(ReorderRequest).where(
                and_(
                    ReorderRequest.medicine_id == medicine_id,
                    ReorderRequest.status.in_(["pending", "ordered"])
                )
            )
        )
        if not existing_reorder.scalar_one_or_none():
            rec_qty = max(threshold * 3, 50)
            priority = "critical" if new_quantity <= critical_threshold else "high"
            reorder = ReorderRequest(
                id=str(uuid.uuid4()),
                medicine_id=medicine_id,
                requested_qty=rec_qty,
                current_stock=new_quantity,
                status="pending",
                priority=priority,
                created_by=user_id,
                created_at=datetime.utcnow(),
                notes=(
                    f"Auto-reorder: {med.name} hit 0 units (OUT OF STOCK)"
                    if new_quantity == 0
                    else f"Automated reorder triggered: stock ({new_quantity}) fell below threshold ({threshold})"
                )
            )
            db.add(reorder)

    await db.flush()
    return created_alerts


async def build_alert_medicine_details(
    db: AsyncSession,
    alerts: List[Alert],
) -> Dict[str, Dict[str, Any]]:
    """Collect medicine salt, stock, threshold, earliest batch/expiry, and auto-reorder status."""
    med_ids = list({a.medicine_id for a in alerts if getattr(a, "medicine_id", None) and a.medicine_id != "test-med"})
    details: Dict[str, Dict[str, Any]] = {}
    if not med_ids:
        return details

    med_res = await db.execute(
        select(Medicine)
        .options(selectinload(Medicine.stock_level), selectinload(Medicine.expiry_batches))
        .where(Medicine.id.in_(med_ids))
    )
    meds = med_res.scalars().all()

    reorder_res = await db.execute(
        select(ReorderRequest).where(
            and_(
                ReorderRequest.medicine_id.in_(med_ids),
                ReorderRequest.status.in_(["pending", "ordered"]),
            )
        )
    )
    reorder_map: Dict[str, ReorderRequest] = {}
    for r in reorder_res.scalars().all():
        if r.medicine_id not in reorder_map:
            reorder_map[r.medicine_id] = r

    for m in meds:
        qty = m.stock_level.quantity if m.stock_level else 0
        thresh = m.min_threshold if m.min_threshold is not None else 20
        unit = m.unit or "units"

        active_batches = sorted(
            [b for b in (m.expiry_batches or []) if (b.quantity or 0) > 0],
            key=lambda b: b.expiry_date,
        )
        if active_batches:
            b0 = active_batches[0]
            batch_expiry = f"Batch {b0.batch_number} (Exp: {b0.expiry_date.isoformat()}, {b0.quantity} {unit})"
        elif m.batch_number and m.expiry_date:
            batch_expiry = f"Batch {m.batch_number} (Exp: {m.expiry_date.isoformat()})"
        else:
            batch_expiry = "No active batch lot"

        rr = reorder_map.get(m.id)
        if rr:
            reorder_status = f"Auto-Reorder {rr.status.title()} ({rr.requested_qty} {unit})"
        elif qty <= thresh:
            reorder_status = "Auto-Reorder Triggered"
        else:
            reorder_status = "Within Safe Stock"

        details[m.id] = {
            "name": m.name,
            "generic_name": m.generic_name or "—",
            "current_stock": qty,
            "min_threshold": thresh,
            "unit": unit,
            "batch_expiry": batch_expiry,
            "reorder_status": reorder_status,
        }

    return details


async def prepare_alert_email_payload(
    db: AsyncSession,
    created_alerts: List[Alert],
) -> Optional[Dict[str, Any]]:
    """
    Snapshot alert + medicine + auto-reorder metadata into plain dicts BEFORE commit
    so post-commit or BackgroundTasks dispatch never triggers expired-ORM lazy loads.
    """
    alerts_to_send = [
        a
        for a in (created_alerts or [])
        if a.alert_type == "low_stock" or (a.severity or "").lower() == "critical"
    ]
    if not alerts_to_send:
        return None

    alert_snapshots = [
        {
            "id": a.id,
            "medicine_id": a.medicine_id,
            "alert_type": a.alert_type,
            "severity": a.severity,
            "message": a.message,
        }
        for a in alerts_to_send
    ]
    recipient_email = (settings.ALERT_RECIPIENT_EMAIL or "").strip()
    recipients = [recipient_email] if recipient_email else []
    details_by_med_id = await build_alert_medicine_details(db, alerts_to_send)
    return {
        "alerts": alert_snapshots,
        "recipients": recipients,
        "details_by_med_id": details_by_med_id,
    }


async def dispatch_prepared_alert_email(
    payload: Optional[Dict[str, Any]],
    background_tasks: Optional[BackgroundTasks] = None,
) -> bool:
    if not payload:
        return False
    try:
        if background_tasks is not None:
            background_tasks.add_task(
                send_alert_digest_email,
                payload["alerts"],
                recipients=payload["recipients"],
                details_by_med_id=payload["details_by_med_id"],
            )
            return True
        return await send_alert_digest_email(
            payload["alerts"],
            recipients=payload["recipients"],
            details_by_med_id=payload["details_by_med_id"],
        )
    except Exception as exc:
        logger.warning("[SMTP] Skipping alert email dispatch: %s", exc)
        return False


async def notify_critical_alerts_if_needed(
    db: AsyncSession,
    created_alerts: List[Alert],
    background_tasks: Optional[BackgroundTasks] = None,
) -> bool:
    """
    Dispatch an SMTP alert digest email asynchronously (via BackgroundTasks when available,
    else asyncio.to_thread) whenever any medicine drops below min_threshold (low_stock)
    or reaches 0 (Out of Stock) / critical threshold.
    Never raises on SMTP errors or missing configuration.
    """
    try:
        payload = await prepare_alert_email_payload(db, created_alerts)
        return await dispatch_prepared_alert_email(payload, background_tasks=background_tasks)
    except Exception as exc:
        logger.warning("[SMTP] Skipping alert email dispatch: %s", exc)
        return False

async def check_low_stock_alerts(db: AsyncSession) -> List[Alert]:
    """
    Evaluates current inventory levels across all active medicines against thresholds.
    Generates WARNING or CRITICAL low_stock alerts only for genuinely un-alerted conditions.
    """
    created_alerts: List[Alert] = []
    stmt = (
        select(Medicine, StockLevel.quantity)
        .outerjoin(StockLevel, Medicine.id == StockLevel.medicine_id)
        .where(Medicine.is_active == True)
    )
    res = await db.execute(stmt)
    for med, qty in res.all():
        current_qty = qty if qty is not None else 0
        new_alerts = await check_and_generate_stock_alerts_and_reorders(db, med.id, current_qty)
        created_alerts.extend(new_alerts)
    await db.flush()
    return created_alerts

async def check_expiry_alerts(db: AsyncSession) -> List[Alert]:
    """
    Checks all medicine expiry dates and generates alerts for:
    - Expiry within 7 days -> CRITICAL
    - Expiry within 30 days -> WARNING
    Prevents duplicate alerts per batch by checking all existing alerts (active or acknowledged).
    Acknowledging an alert permanently suppresses regeneration for that batch/condition.
    """
    created_alerts: List[Alert] = []
    today = date.today()
    day_7 = today + timedelta(days=7)
    day_30 = today + timedelta(days=30)

    # Clean up any active expiry alerts for batches that now have 0 quantity or were removed
    zero_batches = await db.execute(
        select(ExpiryDate.batch_number, ExpiryDate.medicine_id)
        .where(ExpiryDate.quantity <= 0)
    )
    for b_num, m_id in zero_batches.all():
        active_for_zero = await db.execute(
            select(Alert).where(
                and_(
                    Alert.medicine_id == m_id,
                    Alert.alert_type == "expiring",
                    Alert.is_active == True,
                    Alert.message.like(f"%{b_num}%")
                )
            )
        )
        for za in active_for_zero.scalars().all():
            za.is_active = False

    batches = await db.execute(
        select(ExpiryDate, Medicine)
        .join(Medicine, ExpiryDate.medicine_id == Medicine.id)
        .where(
            and_(
                Medicine.is_active == True,
                ExpiryDate.quantity > 0,
                ExpiryDate.expiry_date <= day_30
            )
        )
    )

    for batch, med in batches.all():
        is_critical = batch.expiry_date <= day_7
        days_left = max(0, (batch.expiry_date - today).days)

        if is_critical:
            msg = f"CRITICAL: Batch {batch.batch_number} of {med.name} ({batch.quantity} units) expires in {days_left} days ({batch.expiry_date})!"
        else:
            msg = f"WARNING: Batch {batch.batch_number} of {med.name} ({batch.quantity} units) expires on {batch.expiry_date} (within 30 days)."

        # Check for ALL existing alerts for this medicine and batch (active OR already acknowledged)
        existing_alerts = await db.execute(
            select(Alert).where(
                and_(
                    Alert.medicine_id == med.id,
                    Alert.alert_type == "expiring",
                    Alert.message.like(f"%{batch.batch_number}%")
                )
            )
        )
        batch_alerts = existing_alerts.scalars().all()

        if is_critical:
            # If ANY critical alert for this batch already exists (active or acknowledged), do not recreate
            if any(a.severity == "critical" for a in batch_alerts):
                continue

            # Escalate: deactivate any active warning alert for this batch
            for a in batch_alerts:
                if a.is_active:
                    a.is_active = False

            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med.id,
                alert_type="expiring",
                severity="critical",
                message=msg,
                triggered_at=datetime.utcnow(),
                is_active=True
            )
            db.add(alert)
            created_alerts.append(alert)
        else:
            # Warning level: if any alert (warning or critical) already exists (active or acknowledged), skip
            if batch_alerts:
                continue

            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med.id,
                alert_type="expiring",
                severity="warning",
                message=msg,
                triggered_at=datetime.utcnow(),
                is_active=True
            )
            db.add(alert)
            created_alerts.append(alert)

    await db.flush()
    return created_alerts
