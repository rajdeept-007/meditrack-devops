from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime

class StockUpdate(BaseModel):
    new_quantity: int
    change_reason: str  # Delivery received, Stock count correction, Damaged / expired removal, Returned to supplier, Emergency use
    notes: Optional[str] = None


class StockAdjustRequest(BaseModel):
    medicine_id: str
    new_quantity: int
    change_reason: str = "Stock count correction"
    notes: Optional[str] = None

class StockHistoryResponse(BaseModel):
    id: str
    medicine_id: str
    medicine_name: Optional[str] = None
    old_quantity: int
    new_quantity: int
    change_reason: str
    changed_by_name: Optional[str] = None
    changed_at: datetime
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class StockLevelItem(BaseModel):
    medicine_id: str
    medicine_name: str
    generic_name: Optional[str] = None
    category: Optional[str] = None
    department: Optional[str] = None
    unit: Optional[str] = None
    quantity: int
    min_threshold: int
    status: str  # NORMAL, WARNING, CRITICAL
    updated_at: Optional[datetime] = None
    updated_by_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
