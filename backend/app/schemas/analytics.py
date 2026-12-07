from pydantic import BaseModel
from typing import List, Dict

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

class MonthlySalesPoint(BaseModel):
    month: str
    revenue: float
    orders: int
    is_upcoming: bool = False

class TimeSlotCount(BaseModel):
    slot: str
    count: int

class HeatmapDayRow(BaseModel):
    day: str
    slots: List[TimeSlotCount]

class TopSellingMedicineItem(BaseModel):
    medicine_id: str
    medicine_name: str
    category: str
    units_sold: int
    revenue: float

class CategoryBreakdownItem(BaseModel):
    category: str
    count: int
    total_stock: int

class AnalyticsOverview(BaseModel):
    total_revenue: float
    total_profit: float
    total_cost: float
    average_order_value: float
    total_customers: int
    new_customers: int
    returning_customers: int
    total_orders: int
    monthly_sales_series: List[MonthlySalesPoint]
    yearly_monthly_series: Dict[str, List[MonthlySalesPoint]] = {}
    annual_years_series: List[MonthlySalesPoint] = []
    orders_by_time_heatmap: List[HeatmapDayRow]
    top_selling_medicines: List[TopSellingMedicineItem]
    weekly_top_selling_medicines: List[TopSellingMedicineItem] = []
    monthly_top_selling_medicines: List[TopSellingMedicineItem] = []
    category_breakdown: List[CategoryBreakdownItem]
