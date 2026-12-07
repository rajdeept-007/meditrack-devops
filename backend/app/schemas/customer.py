from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional
from datetime import datetime

class CustomerBase(BaseModel):
    full_name: str
    uhid: Optional[str] = None
    patient_type: Optional[str] = "OPD Patient"
    ward_department: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class CustomerCreate(CustomerBase):
    pass

class CustomerUpdate(BaseModel):
    full_name: Optional[str] = None
    uhid: Optional[str] = None
    patient_type: Optional[str] = None
    ward_department: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class CustomerResponse(CustomerBase):
    id: str
    customer_code: str
    uhid: Optional[str] = None
    patient_type: str = "OPD Patient"
    ward_department: Optional[str] = None
    orders_count: int = 0
    total_spent: float = 0.0
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
