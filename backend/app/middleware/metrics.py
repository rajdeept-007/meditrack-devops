import time
import logging
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Medicine, StockLevel, Alert, ReorderRequest

logger = logging.getLogger(__name__)

# Request-level metrics
HTTP_REQUESTS_TOTAL = Counter(
    "meditrack_http_requests_total",
    "Total HTTP Requests",
    ["method", "endpoint", "status"]
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "meditrack_http_request_duration_seconds",
    "HTTP Request duration in seconds",
    ["method", "endpoint"]
)

# Domain Gauge Metrics
TOTAL_MEDICINES = Gauge("meditrack_total_medicines", "Total active medicines in formulary")
TOTAL_STOCK_UNITS = Gauge("meditrack_total_stock_units", "Total stock units across inventory")
CRITICAL_STOCK_COUNT = Gauge("meditrack_critical_stock_count", "Medicines with critical stock (<= threshold/2)")
WARNING_STOCK_COUNT = Gauge("meditrack_warning_stock_count", "Medicines with warning stock (<= threshold)")
ACTIVE_ALERTS_CRITICAL = Gauge("meditrack_active_alerts_critical", "Total active critical alerts")
ACTIVE_ALERTS_WARNING = Gauge("meditrack_active_alerts_warning", "Total active warning alerts")
PENDING_REORDERS = Gauge("meditrack_pending_reorders", "Total pending reorders count")

async def update_domain_metrics(db: AsyncSession):
    """
    Queries current database state and updates all MediTrack domain Prometheus gauges.
    """
    try:
        # 1. Total active medicines
        total_meds_res = await db.execute(
            select(func.count(Medicine.id)).where(Medicine.is_active == True)
        )
        total_meds = total_meds_res.scalar() or 0
        TOTAL_MEDICINES.set(total_meds)

        # 2. Total stock units
        stock_sum_res = await db.execute(
            select(func.coalesce(func.sum(StockLevel.quantity), 0))
        )
        total_units = stock_sum_res.scalar() or 0
        TOTAL_STOCK_UNITS.set(total_units)

        # 3. Critical & Warning stock counts
        stock_query = await db.execute(
            select(Medicine.min_threshold, StockLevel.quantity)
            .join(StockLevel, Medicine.id == StockLevel.medicine_id)
            .where(Medicine.is_active == True)
        )
        crit_stock = 0
        warn_stock = 0
        for threshold, qty in stock_query.all():
            th = threshold if threshold is not None else 20
            crit_th = th // 2
            if qty <= crit_th:
                crit_stock += 1
            elif qty <= th:
                warn_stock += 1
        CRITICAL_STOCK_COUNT.set(crit_stock)
        WARNING_STOCK_COUNT.set(warn_stock)

        # 4. Active alerts: critical & warning
        crit_alerts_res = await db.execute(
            select(func.count(Alert.id)).where(
                and_(Alert.is_active == True, Alert.severity == "critical")
            )
        )
        crit_alerts = crit_alerts_res.scalar() or 0
        ACTIVE_ALERTS_CRITICAL.set(crit_alerts)

        warn_alerts_res = await db.execute(
            select(func.count(Alert.id)).where(
                and_(Alert.is_active == True, Alert.severity == "warning")
            )
        )
        warn_alerts = warn_alerts_res.scalar() or 0
        ACTIVE_ALERTS_WARNING.set(warn_alerts)

        # 5. Pending reorders
        pending_reorders_res = await db.execute(
            select(func.count(ReorderRequest.id)).where(ReorderRequest.status == "pending")
        )
        pending_reorders = pending_reorders_res.scalar() or 0
        PENDING_REORDERS.set(pending_reorders)

    except Exception as e:
        logger.error(f"Error updating domain metrics: {e}", exc_info=True)


class PrometheusMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path in ["/metrics", "/health"]:
            return await call_next(request)

        start_time = time.time()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            return response
        except Exception:
            raise
        finally:
            duration = time.time() - start_time
            endpoint = request.url.path
            parts = endpoint.split("/")
            if len(parts) > 3 and (len(parts[-1]) > 20 or parts[-1].isdigit()):
                endpoint = "/".join(parts[:-1]) + "/{id}"

            HTTP_REQUESTS_TOTAL.labels(
                method=request.method,
                endpoint=endpoint,
                status=status_code
            ).inc()

            HTTP_REQUEST_DURATION_SECONDS.labels(
                method=request.method,
                endpoint=endpoint
            ).observe(duration)


def metrics_response():
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)
