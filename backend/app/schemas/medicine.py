from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime, date

class ExpiryBatchRead(BaseModel):
    id: str
    batch_number: str
    quantity: int
    expiry_date: date
    added_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class MedicineBase(BaseModel):
    name: str
    generic_name: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    dosage: Optional[str] = None
    unit: Optional[str] = None
    supplier_name: Optional[str] = None
    supplier_contact: Optional[str] = None
    min_threshold: int = 20
    description: Optional[str] = None
    storage_req: Optional[str] = None

class MedicineCreate(MedicineBase):
    initial_stock: Optional[int] = 50
    initial_batch_number: Optional[str] = None
    initial_expiry_date: Optional[date] = None

class MedicineUpdate(BaseModel):
    name: Optional[str] = None
    generic_name: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    dosage: Optional[str] = None
    unit: Optional[str] = None
    supplier_name: Optional[str] = None
    supplier_contact: Optional[str] = None
    min_threshold: Optional[int] = None
    description: Optional[str] = None
    storage_req: Optional[str] = None
    is_active: Optional[bool] = None

class MedicineResponse(MedicineBase):
    id: str
    is_active: bool
    current_stock: int = 0
    stock_status: str = "NORMAL"  # NORMAL, WARNING, CRITICAL
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    expiry_batches: List[ExpiryBatchRead] = []

    model_config = ConfigDict(from_attributes=True)
