import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Integer, DateTime, Date, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class ExpiryDate(Base):
    __tablename__ = "expiry_dates"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    medicine_id = Column(String(36), ForeignKey("medicines.id"), nullable=False)
    batch_number = Column(String(100), nullable=False)
    quantity = Column(Integer, default=0, nullable=False)
    expiry_date = Column(Date, nullable=False)
    added_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    added_at = Column(DateTime, default=datetime.utcnow)

    medicine = relationship("Medicine", back_populates="expiry_batches")
    user = relationship("User", foreign_keys=[added_by])
