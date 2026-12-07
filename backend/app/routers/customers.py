from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse
from ..services.auth import get_current_user, require_roles
from ..services import customer as customer_service

router = APIRouter(prefix="/api/customers", tags=["Customers"])


@router.get("/", response_model=List[CustomerResponse])
async def list_customers(
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return await customer_service.list_customers(db, search=search)


@router.post("/", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
async def create_customer(
    cust_in: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await customer_service.create_customer(db, cust_in)


@router.put("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: str,
    cust_in: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    return await customer_service.update_customer(db, customer_id, cust_in)


@router.delete("/{customer_id}")
async def delete_customer(
    customer_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "pharmacist"])),
):
    msg = await customer_service.delete_customer(db, customer_id)
    return {"message": msg}
