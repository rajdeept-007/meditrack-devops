import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, text
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Payment(Base):
    __tablename__ = "payments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    transaction_code = Column(String(20), unique=True, index=True, nullable=False)  # e.g. #TXN001
    order_id = Column(String(36), ForeignKey("customer_orders.id"), nullable=False, index=True)
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=False, index=True)
    amount = Column(Float, default=0.0, server_default=text("0.0"), nullable=False)
    status = Column(String(20), default="Completed", server_default="Completed", nullable=False)  # Completed, Pending, Failed
    payment_method = Column(String(30), default="UPI", server_default="UPI", nullable=False)  # UPI, Credit Card, Net Banking, Cash
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    order = relationship("CustomerOrder", back_populates="payments")
    customer = relationship("Customer", back_populates="payments")
