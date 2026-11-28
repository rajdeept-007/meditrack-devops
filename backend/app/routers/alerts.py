from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.alert import Alert
from ..schemas.alert import AlertResponse
from ..services.auth import get_current_user, require_roles
from ..services.alert import check_expiry_alerts
from ..middleware.metrics import update_domain_metrics

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])

def serialize_alert(a: Alert) -> AlertResponse:
    return AlertResponse(
        id=a.id,
        medicine_id=a.medicine_id,
        medicine_name=a.medicine.name if a.medicine else "Unknown",
        department=a.medicine.department if a.medicine else "General",
        alert_type=a.alert_type,
        severity=a.severity,
        message=a.message,
        triggered_at=a.triggered_at,
        acknowledged_by=a.acknowledged_by,
        acknowledged_by_name=a.user.name if a.user else None,
        acknowledged_at=a.acknowledged_at,
        is_active=a.is_active
    )

@router.get("/", response_model=List[AlertResponse])
async def list_active_alerts(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    await check_expiry_alerts(db)
    await db.commit()

    stmt = (
        select(Alert)
        .where(Alert.is_active == True)
        .options(
            selectinload(Alert.medicine),
            selectinload(Alert.user)
        )
        .order_by(
            Alert.severity.desc(),
            desc(Alert.triggered_at)
        )
    )
    result = await db.execute(stmt)
    alerts = result.scalars().all()
    return [serialize_alert(a) for a in alerts]

@router.get("/history", response_model=List[AlertResponse])
async def list_alert_history(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    stmt = (
        select(Alert)
        .options(
            selectinload(Alert.medicine),
            selectinload(Alert.user)
        )
        .order_by(desc(Alert.triggered_at))
        .limit(100)
    )
    result = await db.execute(stmt)
    alerts = result.scalars().all()
    return [serialize_alert(a) for a in alerts]

@router.post("/{alert_id}/acknowledge", response_model=AlertResponse)
@router.put("/{alert_id}/acknowledge", response_model=AlertResponse)
async def acknowledge_alert(
    alert_id: str,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles(["admin", "pharmacist"]))
):
    stmt = (
        select(Alert)
        .where(Alert.id == alert_id)
        .options(
            selectinload(Alert.medicine),
            selectinload(Alert.user)
        )
    )
    res = await db.execute(stmt)
    alert = res.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    alert.acknowledged_by = current_user.id
    alert.acknowledged_at = datetime.utcnow()
    alert.is_active = False
    await db.commit()
    await db.refresh(alert)

    # Immediately refresh Prometheus domain metrics
    await update_domain_metrics(db)

    return AlertResponse(
        id=alert.id,
        medicine_id=alert.medicine_id,
        medicine_name=alert.medicine.name if alert.medicine else "Unknown",
        department=alert.medicine.department if alert.medicine else "General",
        alert_type=alert.alert_type,
        severity=alert.severity,
        message=alert.message,
        triggered_at=alert.triggered_at,
        acknowledged_by=alert.acknowledged_by,
        acknowledged_by_name=current_user.name,
        acknowledged_at=alert.acknowledged_at,
        is_active=alert.is_active
    )
