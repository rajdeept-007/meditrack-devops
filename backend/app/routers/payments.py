from typing import Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.payment import PaymentCreate, PaymentResponse, PaymentListResponse
from ..services.auth import get_current_user, require_roles
from ..services import payment as payment_service

router = APIRouter(prefix="/api/payments", tags=["Payments"])


@router.get("/", response_model=PaymentListResponse)
async def list_payments(
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    method_filter: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return await payment_service.list_payments(
        db=db,
        search=search,
        status_filter=status_filter,
        method_filter=method_filter,
    )


@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def create_payment(
    pay_in: PaymentCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await payment_service.create_payment(db=db, pay_in=pay_in)
