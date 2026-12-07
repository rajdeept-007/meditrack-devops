from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime

class PaymentCreate(BaseModel):
    order_id: str
    customer_id: Optional[str] = None
    amount: Optional[float] = Field(default=None, gt=0)
    status: str = "Completed"
    payment_method: str = "UPI"

class PaymentResponse(BaseModel):
    id: str
    transaction_code: str
    order_id: str
    order_code: str
    customer_id: str
    customer_name: str
    amount: float
    status: str
    payment_method: str
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class PaymentKPISummary(BaseModel):
    total_transactions: int
    completed_amount: float
    completed_count: int
    pending_amount: float
    pending_count: int
    failed_amount: float
    failed_count: int

class PaymentListResponse(BaseModel):
    items: List[PaymentResponse]
    summary: PaymentKPISummary
