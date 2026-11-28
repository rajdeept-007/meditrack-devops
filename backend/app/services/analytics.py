from typing import List
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.medicine import Medicine
from ..models.stock import StockLevel, StockHistory
from ..models.alert import Alert
from ..models.reorder import ReorderRequest
from ..schemas.analytics import (
    SummaryMetrics,
    DepartmentStockHealth,
    CriticalMedicineItem,
    ConsumptionRateItem
)

async def get_summary_metrics(db: AsyncSession) -> SummaryMetrics:
    med_res = await db.execute(select(func.count(Medicine.id)))
    total_meds = med_res.scalar() or 0

    active_med_res = await db.execute(select(func.count(Medicine.id)).where(Medicine.is_active == True))
    active_meds = active_med_res.scalar() or 0

    stock_res = await db.execute(select(func.coalesce(func.sum(StockLevel.quantity), 0)))
    total_units = stock_res.scalar() or 0

    crit_alert_res = await db.execute(
        select(func.count(Alert.id)).where(
            and_(Alert.is_active == True, Alert.severity == "critical")
        )
    )
    crit_alerts = crit_alert_res.scalar() or 0

    warn_alert_res = await db.execute(
        select(func.count(Alert.id)).where(
            and_(Alert.is_active == True, Alert.severity == "warning")
        )
    )
    warn_alerts = warn_alert_res.scalar() or 0

    pending_reorders_res = await db.execute(
        select(func.count(ReorderRequest.id)).where(ReorderRequest.status == "pending")
    )
    pending_reorders = pending_reorders_res.scalar() or 0

    dept_res = await db.execute(select(func.count(func.distinct(Medicine.department))))
    depts_count = dept_res.scalar() or 0

    received_orders = await db.execute(
        select(ReorderRequest.created_at, ReorderRequest.received_at).where(
            and_(
                ReorderRequest.status == "received",
                ReorderRequest.received_at.is_not(None)
            )
        )
    )
    cycle_days = []
    for created_at, received_at in received_orders.all():
        if received_at and created_at:
            delta = (received_at - created_at).total_seconds() / 86400.0
            cycle_days.append(max(0.1, delta))

    avg_cycle = round(sum(cycle_days) / len(cycle_days), 1) if cycle_days else 3.2

    return SummaryMetrics(
        total_medicines=total_meds,
        active_medicines=active_meds,
        total_stock_units=total_units,
        critical_alerts_count=crit_alerts,
        warning_alerts_count=warn_alerts,
        pending_reorders_count=pending_reorders,
        average_reorder_cycle_days=avg_cycle,
        departments_count=depts_count
    )

async def get_department_health(db: AsyncSession) -> List[DepartmentStockHealth]:
    stmt = (
        select(Medicine)
        .options(selectinload(Medicine.stock_level))
        .where(Medicine.is_active == True)
    )
    res = await db.execute(stmt)
    meds = res.scalars().all()

    dept_map = {}
    for m in meds:
        dept = m.department or "General"
        if dept not in dept_map:
            dept_map[dept] = {"total": 0, "normal": 0, "warning": 0, "critical": 0}

        dept_map[dept]["total"] += 1
        qty = m.stock_level.quantity if m.stock_level else 0
        thresh = m.min_threshold if m.min_threshold is not None else 20

        if qty <= (thresh // 2):
            dept_map[dept]["critical"] += 1
        elif qty <= thresh:
            dept_map[dept]["warning"] += 1
        else:
            dept_map[dept]["normal"] += 1

    result = []
    for dept, counts in dept_map.items():
        total = counts["total"]
        health = round((counts["normal"] / total) * 100.0, 1) if total > 0 else 100.0
        result.append(
            DepartmentStockHealth(
                department=dept,
                total_medicines=total,
                normal_count=counts["normal"],
                warning_count=counts["warning"],
                critical_count=counts["critical"],
                health_percentage=health
            )
        )
    result.sort(key=lambda x: x.health_percentage)
    return result

async def get_critical_medicines(db: AsyncSession) -> List[CriticalMedicineItem]:
    stmt = (
        select(Medicine)
        .options(
            selectinload(Medicine.stock_level),
            selectinload(Medicine.alerts)
        )
        .where(Medicine.is_active == True)
    )
    res = await db.execute(stmt)
    meds = res.scalars().all()

    critical_list = []
    for m in meds:
        qty = m.stock_level.quantity if m.stock_level else 0
        thresh = m.min_threshold if m.min_threshold is not None else 20
        crit_events = len([a for a in (m.alerts or []) if a.severity == "critical"])
        
        if qty <= thresh or crit_events > 0:
            critical_list.append(
                CriticalMedicineItem(
                    id=m.id,
                    name=m.name,
                    category=m.category or "General",
                    department=m.department or "General",
                    current_stock=qty,
                    min_threshold=thresh,
                    critical_event_count=crit_events
                )
            )

    critical_list.sort(key=lambda x: (x.current_stock, -x.critical_event_count))
    return critical_list[:10]

async def get_consumption_analytics(db: AsyncSession) -> List[ConsumptionRateItem]:
    stmt = (
        select(StockHistory, Medicine)
        .join(Medicine, StockHistory.medicine_id == Medicine.id)
        .where(StockHistory.old_quantity > StockHistory.new_quantity)
    )
    res = await db.execute(stmt)
    rows = res.all()

    dept_stats = {}
    for history, med in rows:
        dept = med.department or "General"
        if dept not in dept_stats:
            dept_stats[dept] = {"consumed": 0, "adjustments": 0}
        diff = history.old_quantity - history.new_quantity
        dept_stats[dept]["consumed"] += diff
        dept_stats[dept]["adjustments"] += 1

    return [
        ConsumptionRateItem(
            department=dept,
            units_consumed_30d=data["consumed"],
            adjustments_count=data["adjustments"]
        )
        for dept, data in dept_stats.items()
    ]
