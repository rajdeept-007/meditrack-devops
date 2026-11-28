from pydantic import BaseModel
from typing import List, Dict, Any, Optional

class DepartmentStockHealth(BaseModel):
    department: str
    total_medicines: int
    normal_count: int
    warning_count: int
    critical_count: int
    health_percentage: float

class CriticalMedicineItem(BaseModel):
    id: str
    name: str
    category: str
    department: str
    current_stock: int
    min_threshold: int
    critical_event_count: int

class SummaryMetrics(BaseModel):
    total_medicines: int
    active_medicines: int
    total_stock_units: int
    critical_alerts_count: int
    warning_alerts_count: int
    pending_reorders_count: int
    average_reorder_cycle_days: float
    departments_count: int

class ConsumptionRateItem(BaseModel):
    department: str
    units_consumed_30d: int
    adjustments_count: int

class AlertFrequencyItem(BaseModel):
    medicine_name: str
    alert_count: int
    severity: str
