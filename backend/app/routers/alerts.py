from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import settings
from ..database import get_db
from ..models.alert import Alert
from ..models.user import User
from ..schemas.alert import AlertResponse
from ..services.auth import get_current_user, require_roles
from ..services.alert import check_expiry_alerts, build_alert_medicine_details
from ..services.email import send_alert_digest_email, is_smtp_password_configured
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

@router.post("/test-email")
async def trigger_test_alert_email(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"]))
):
    """Admin-only endpoint to test Gmail SMTP alert email digest delivery on demand."""
    if not settings.SMTP_ENABLED or not settings.EMAIL_ALERTS_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SMTP email alerts are disabled (SMTP_ENABLED=False).",
        )
    if not settings.SMTP_HOST or not settings.SMTP_HOST.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SMTP_HOST is not configured in backend/.env.",
        )
    if not is_smtp_password_configured():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Set your 16-character Gmail App Password in backend/.env",
        )

    active_res = await db.execute(
        select(Alert).where(Alert.is_active == True).limit(10)
    )
    alerts = list(active_res.scalars().all())
    details_by_med_id = await build_alert_medicine_details(db, alerts)
    if not alerts:
        alerts = [
            Alert(
                id="test-alert-preview",
                medicine_id="test-med",
                alert_type="low_stock",
                severity="warning",
                message="Test Clinical Pharmacy Alert from MediTrack Surveillance (Amoxicillin 500mg · 12 capsules remaining, Min threshold: 40).",
                triggered_at=datetime.utcnow(),
                is_active=True,
            )
        ]
        details_by_med_id["test-med"] = {
            "name": "Amoxicillin Trihydrate (Test Alert)",
            "generic_name": "Amoxicillin 500mg",
            "current_stock": 12,
            "min_threshold": 40,
            "unit": "capsules",
            "batch_expiry": "Batch LOT-2026-TEST (Exp: 2027-06-30)",
            "reorder_status": "Auto-Reorder Pending (120 capsules)",
        }

    recipient_email = (settings.ALERT_RECIPIENT_EMAIL or "").strip()
    if not recipient_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ALERT_RECIPIENT_EMAIL is not configured in backend/.env.",
        )
    recipients = [recipient_email]

    alert_snapshots = [
        {
            "id": a.id,
            "medicine_id": a.medicine_id,
            "alert_type": a.alert_type,
            "severity": a.severity,
            "message": a.message,
        }
        for a in alerts
    ]

    sent = await send_alert_digest_email(
        alert_snapshots,
        recipients=recipients,
        details_by_med_id=details_by_med_id,
    )
    if not sent:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to send alert email via Gmail SMTP. Check backend logs for [SMTP] error details.",
        )

    return {
        "sent": True,
        "alerts_included": len(alerts),
        "recipients": recipients,
        "message": f"Test alert email sent successfully to {', '.join(recipients)}.",
    }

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
