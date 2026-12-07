import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, text
from ..database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="viewer")  # admin, pharmacist, viewer
    department = Column(String(100), nullable=True)
    phone = Column(String(30), nullable=True)
    employee_id = Column(String(50), nullable=True)
    date_of_birth = Column(String(30), nullable=True)
    address = Column(Text, nullable=True)
    email_notifications = Column(Boolean, default=True, server_default=text("true"), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
