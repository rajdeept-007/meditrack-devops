from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime, date

class ReorderCreate(BaseModel):
    medicine_id: str
    requested_qty: int
    priority: Optional[str] = "medium"
    notes: Optional[str] = None

class ReorderUpdateStatus(BaseModel):
    status: str  # pending, ordered, received, cancelled
    requested_qty: Optional[int] = None
    quantity_requested: Optional[int] = None
    expected_date: Optional[date] = None
    expected_delivery_date: Optional[date] = None
    cancelled_reason: Optional[str] = None
    notes: Optional[str] = None

class ReorderResponse(BaseModel):
    id: str
    medicine_id: str
    medicine_name: Optional[str] = None
    generic_name: Optional[str] = None
    supplier_name: Optional[str] = None
    supplier_contact: Optional[str] = None
    requested_qty: int
    current_stock: int
    status: str
    priority: str
    created_by_name: Optional[str] = None
    created_at: datetime
    ordered_at: Optional[datetime] = None
    expected_date: Optional[date] = None
    received_at: Optional[datetime] = None
    cancelled_reason: Optional[str] = None
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
