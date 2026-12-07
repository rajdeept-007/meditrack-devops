#!/usr/bin/env bash
# ==============================================================================
# MediTrack Database Reset & Re-seed Utility
# Safely wipes data, recreates tables, seeds initial formulary, and stamps Alembic.
# ==============================================================================
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=========================================="
echo " MediTrack Database Reset"
echo "=========================================="

# Run seeding via Python in venv
PYTHON_BIN="venv/bin/python"
if [ ! -f "$PYTHON_BIN" ]; then
    PYTHON_BIN="python3"
fi

if [ -f "meditrack.db" ]; then
    echo "Found local SQLite database: meditrack.db (removing for clean slate)..."
    rm -f meditrack.db
fi

echo "Resetting database schema and re-seeding initial hospital formulary..."
$PYTHON_BIN -c "
import asyncio
from app.database import engine, Base, AsyncSessionLocal
from app.models import User, Medicine, StockLevel, StockHistory, Alert, ReorderRequest, ExpiryDate, Customer, CustomerOrder, Payment
from app.seed import seed_initial_data

async def run_seed():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        await seed_initial_data(session)
    print('MediTrack database successfully initialized & seeded!')
    await engine.dispose()

asyncio.run(run_seed())
"

echo "Syncing Alembic migration state (alembic stamp head)..."
$PYTHON_BIN -m alembic stamp head

echo "=========================================="
echo "Done! Default accounts:"
echo " - admin@meditrack.com      (Admin123!)"
echo " - pharmacist@meditrack.com (Pharm123!)"
echo " - viewer@meditrack.com     (Viewer123!)"
echo "=========================================="
