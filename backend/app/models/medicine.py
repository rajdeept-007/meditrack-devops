import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Float, Text, ForeignKey, text
from sqlalchemy.orm import relationship
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(200), index=True, nullable=False)
    generic_name = Column(String(200), index=True, nullable=True)
    category = Column(String(100), index=True, nullable=True, default="General", server_default="General")
    department = Column(String(100), index=True, nullable=True)  # Emergency, ICU, Oncology, Cardiology, Pediatrics
    dosage = Column(String(50), nullable=True)  # 500, 100, 10
    unit = Column(String(20), nullable=True)  # mg, ml, tablets, vials, capsules
    unit_price = Column(Float, default=0.0, server_default=text("0.0"), nullable=False)  # Price in INR (₹)
    supplier_name = Column(String(150), nullable=True)
    supplier_contact = Column(String(150), nullable=True)
    min_threshold = Column(Integer, default=20)
    schedule_type = Column(String(30), default="OTC", server_default="OTC", nullable=False)  # OTC, Schedule H, Schedule H1, Narcotic
    batch_number = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)
    storage_req = Column(String(100), nullable=True)  # Room Temperature, Refrigerate 2-8°C, Frozen
    is_active = Column(Boolean, default=True)
    created_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    stock_level = relationship("StockLevel", back_populates="medicine", uselist=False, cascade="all, delete-orphan")
    stock_history = relationship("StockHistory", back_populates="medicine", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="medicine", cascade="all, delete-orphan")
    reorder_requests = relationship("ReorderRequest", back_populates="medicine", cascade="all, delete-orphan")
    expiry_batches = relationship("ExpiryDate", back_populates="medicine", cascade="all, delete-orphan")
