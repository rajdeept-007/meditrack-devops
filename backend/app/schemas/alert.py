from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class AlertResponse(BaseModel):
    id: str
    medicine_id: str
    medicine_name: Optional[str] = None
    department: Optional[str] = None
    alert_type: str  # low_stock, expiring
    severity: str    # warning, critical
    message: str
    triggered_at: datetime
    acknowledged_by: Optional[str] = None
    acknowledged_by_name: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
