import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import settings
from .database import engine, Base, AsyncSessionLocal, get_db
from .models import (
    User,
    Medicine,
    StockLevel,
    StockHistory,
    Alert,
    ReorderRequest,
    ExpiryDate,
    Customer,
    CustomerOrder,
    Payment,
)
from .seed import seed_initial_data
from .routers.api import api_router
from .services.alert import (
    check_expiry_alerts,
    check_low_stock_alerts,
    prepare_alert_email_payload,
    dispatch_prepared_alert_email,
)
from .middleware.metrics import PrometheusMiddleware, metrics_response, update_domain_metrics

logger = logging.getLogger(__name__)
SCHEDULER_ADVISORY_LOCK_ID = 948271


async def run_expiry_and_metrics_job():
    """Background task to evaluate expiring batches, stock alerts, email reminders, and metrics."""
    is_postgres = "postgresql" in settings.DATABASE_URL
    async with AsyncSessionLocal() as session:
        lock_acquired = False
        try:
            if is_postgres:
                lock_res = await session.execute(
                    text("SELECT pg_try_advisory_lock(:lock_id)"),
                    {"lock_id": SCHEDULER_ADVISORY_LOCK_ID}
                )
                lock_acquired = bool(lock_res.scalar())
                if not lock_acquired:
                    logger.debug("Skipping scheduled job: advisory lock held by another worker.")
                    return

            new_expiry_alerts = await check_expiry_alerts(session)
            new_stock_alerts = await check_low_stock_alerts(session)
            newly_triggered = new_expiry_alerts + new_stock_alerts
            email_payload = await prepare_alert_email_payload(session, newly_triggered) if newly_triggered else None
            await session.commit()
            await update_domain_metrics(session)

            if email_payload:
                await dispatch_prepared_alert_email(email_payload)
        except Exception as e:
            await session.rollback()
            logger.error(f"Error in background expiry and metrics job: {e}", exc_info=True)
        finally:
            if is_postgres and lock_acquired:
                try:
                    await session.execute(
                        text("SELECT pg_advisory_unlock(:lock_id)"),
                        {"lock_id": SCHEDULER_ADVISORY_LOCK_ID}
                    )
                except Exception as unlock_err:
                    logger.warning(f"Failed to release advisory lock: {unlock_err}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and seed initial demo data if empty
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        await seed_initial_data(session)

    scheduler = None
    if settings.ENABLE_SCHEDULER:
        # Initialize and start background scheduler (startup check + hourly recurring)
        scheduler = AsyncIOScheduler()
        scheduler.add_job(run_expiry_and_metrics_job, "interval", hours=1, id="expiry_and_metrics_job")
        scheduler.start()

        # Initial check on startup
        await run_expiry_and_metrics_job()

    yield

    # Clean shutdown
    if scheduler is not None:
        scheduler.shutdown(wait=False)
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Production-grade Hospital Pharmacy Management System API",
    lifespan=lifespan
)

# CORS: Configured via settings.CORS_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Prometheus metrics middleware
app.add_middleware(PrometheusMiddleware)


# Prometheus endpoint
@app.get("/metrics", tags=["Monitoring"], include_in_schema=False)
async def metrics(db: AsyncSession = Depends(get_db)):
    await update_domain_metrics(db)
    return metrics_response()


# Health check endpoint
@app.get("/health", tags=["Monitoring"])
async def health():
    return {
        "status": "healthy",
        "service": "meditrack-backend",
        "version": "1.0.0"
    }


# Include all API routes
app.include_router(api_router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
