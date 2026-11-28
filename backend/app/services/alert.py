import uuid
import logging
from datetime import datetime, date, timedelta
from typing import Optional
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.alert import Alert
from ..models.medicine import Medicine
from ..models.stock import StockLevel
from ..models.expiry import ExpiryDate
from ..models.reorder import ReorderRequest

logger = logging.getLogger(__name__)

async def check_and_generate_stock_alerts_and_reorders(
    db: AsyncSession,
    medicine_id: str,
    new_quantity: int,
    user_id: Optional[str] = None
):
    """
    Evaluates stock level against minimum threshold.
    Generates WARNING or CRITICAL alerts and auto-generates reorder requests if needed.
    Prevents duplicate alerts (checking both active and acknowledged alerts for the same condition)
    to ensure acknowledged alerts do not immediately regenerate.
    """
    res = await db.execute(select(Medicine).where(Medicine.id == medicine_id))
    med = res.scalar_one_or_none()
    if not med or not med.is_active:
        return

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
    if new_quantity <= critical_threshold:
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
            rec_qty = max(50, threshold * 2)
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
                notes=f"Automated reorder triggered: stock ({new_quantity}) fell below threshold ({threshold})"
            )
            db.add(reorder)

    await db.flush()

async def check_low_stock_alerts(db: AsyncSession):
    """
    Evaluates current inventory levels across all active medicines against thresholds.
    Generates WARNING or CRITICAL low_stock alerts only for genuinely un-alerted conditions.
    """
    stmt = (
        select(Medicine, StockLevel.quantity)
        .outerjoin(StockLevel, Medicine.id == StockLevel.medicine_id)
        .where(Medicine.is_active == True)
    )
    res = await db.execute(stmt)
    for med, qty in res.all():
        current_qty = qty if qty is not None else 0
        await check_and_generate_stock_alerts_and_reorders(db, med.id, current_qty)
    await db.flush()

async def check_expiry_alerts(db: AsyncSession):
    """
    Checks all medicine expiry dates and generates alerts for:
    - Expiry within 7 days -> CRITICAL
    - Expiry within 30 days -> WARNING
    Prevents duplicate alerts per batch by checking all existing alerts (active or acknowledged).
    Acknowledging an alert permanently suppresses regeneration for that batch/condition.
    """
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

    await db.flush()
