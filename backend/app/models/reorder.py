import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Date, ForeignKey, Text
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class ReorderRequest(Base):
    __tablename__ = "reorder_requests"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    medicine_id = Column(String(36), ForeignKey("medicines.id"), nullable=False)
    requested_qty = Column(Integer, nullable=False)
    current_stock = Column(Integer, nullable=False)
    status = Column(String(20), default="pending", nullable=False)  # pending, ordered, received, cancelled
    priority = Column(String(20), default="medium", nullable=False) # low, medium, high, critical
    created_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    ordered_at = Column(DateTime, nullable=True)
    expected_date = Column(Date, nullable=True)
    received_at = Column(DateTime, nullable=True)
    cancelled_reason = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    medicine = relationship("Medicine", back_populates="reorder_requests")
    user = relationship("User", foreign_keys=[created_by])
