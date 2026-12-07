import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Customer(Base):
    __tablename__ = "customers"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    customer_code = Column(String(20), unique=True, index=True, nullable=False)  # e.g. #CUS001
    uhid = Column(String(30), index=True, nullable=True)  # e.g. UHID-4001 or WARD-ICU
    patient_type = Column(String(30), default="OPD Patient", server_default="OPD Patient", nullable=False)
    ward_department = Column(String(100), nullable=True)
    full_name = Column(String(150), index=True, nullable=False)
    email = Column(String(150), index=True, nullable=True)
    phone = Column(String(30), nullable=True)
    address = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    orders = relationship("CustomerOrder", back_populates="customer", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="customer", cascade="all, delete-orphan")
