from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime

class OrderItemInput(BaseModel):
    medicine_id: str
    quantity: int = Field(..., gt=0)

class OrderItemRead(BaseModel):
    medicine_id: str
    medicine_name: str
    quantity: int
    unit_price: float
    subtotal: float
    schedule_type: Optional[str] = None
    batch_used: Optional[str] = None

class OrderCreate(BaseModel):
    customer_id: str
    items: List[OrderItemInput] = Field(..., min_length=1)
    uhid: Optional[str] = None
    patient_type: Optional[str] = "OPD Patient"
    doctor_name: Optional[str] = None
    ward_department: Optional[str] = None
    payment_method: str = "UPI"
    payment_status: str = "Paid"
    order_status: str = "Completed"

class OrderStatusUpdate(BaseModel):
    order_status: Optional[str] = None
    payment_status: Optional[str] = None


class OrderFullUpdate(BaseModel):
    customer_id: Optional[str] = None
    uhid: Optional[str] = None
    patient_type: Optional[str] = None
    doctor_name: Optional[str] = None
    ward_department: Optional[str] = None
    items: Optional[List[OrderItemInput]] = None
    payment_method: Optional[str] = None
    payment_status: Optional[str] = None
    order_status: Optional[str] = None

class OrderResponse(BaseModel):
    id: str
    order_code: str
    customer_id: str
    customer_name: str
    customer_code: str
    uhid: Optional[str] = None
    patient_type: str = "OPD Patient"
    doctor_name: Optional[str] = None
    ward_department: Optional[str] = None
    items: List[OrderItemRead] = []
    summary: Optional[str] = None
    total_amount: float
    payment_status: str
    order_status: str
    payment_method: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class OrderKPISummary(BaseModel):
    total_orders: int
    completed_count: int
    in_progress_count: int
    pending_count: int
    cancelled_count: int
    total_amount: float
    completed_amount: float
    pending_amount: float
    cancelled_amount: float

class OrderListResponse(BaseModel):
    items: List[OrderResponse]
    summary: OrderKPISummary
