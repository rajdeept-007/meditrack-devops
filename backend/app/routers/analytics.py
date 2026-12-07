from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..schemas.analytics import (
    SummaryMetrics,
    DepartmentStockHealth,
    CriticalMedicineItem,
    ConsumptionRateItem,
    AnalyticsOverview,
)
from ..services.auth import get_current_user
from ..services import analytics as analytics_service

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

@router.get("/summary", response_model=SummaryMetrics)
async def get_summary_metrics(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await analytics_service.get_summary_metrics(db)

@router.get("/overview", response_model=AnalyticsOverview)
async def get_analytics_overview(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await analytics_service.get_analytics_overview(db)

@router.get("/departments", response_model=List[DepartmentStockHealth])
async def get_department_health(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await analytics_service.get_department_health(db)

@router.get("/critical", response_model=List[CriticalMedicineItem])
async def get_critical_medicines(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await analytics_service.get_critical_medicines(db)

@router.get("/consumption", response_model=List[ConsumptionRateItem])
async def get_consumption_analytics(
    db: AsyncSession = Depends(get_db),
    _user = Depends(get_current_user)
):
    return await analytics_service.get_consumption_analytics(db)
