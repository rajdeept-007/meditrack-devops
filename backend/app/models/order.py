import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, Text, text
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class CustomerOrder(Base):
    __tablename__ = "customer_orders"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    order_code = Column(String(20), unique=True, index=True, nullable=False)  # e.g. #ORD001
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=False, index=True)
    uhid = Column(String(30), index=True, nullable=True)
    patient_type = Column(String(30), default="OPD Patient", server_default="OPD Patient", nullable=False)
    doctor_name = Column(String(150), nullable=True)
    ward_department = Column(String(100), nullable=True)
    items_json = Column(Text, nullable=False)
    summary = Column(Text, nullable=True)
    total_amount = Column(Float, default=0.0, server_default=text("0.0"), nullable=False)
    payment_status = Column(String(20), default="Paid", server_default="Paid", nullable=False)  # Paid, Pending, Failed
    order_status = Column(String(20), default="Completed", server_default="Completed", nullable=False)  # Completed, In Progress, Pending, Cancelled
    created_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    customer = relationship("Customer", back_populates="orders")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")
    user = relationship("User", foreign_keys=[created_by])
