#!/usr/bin/env bash
# ==============================================================================
# MediTrack Backend Startup Script
# Safely frees port 8000, ensures environment configuration, and starts FastAPI.
# ==============================================================================
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "1/4 Checking environment configuration..."
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo "    .env was missing -> created from .env.example"
    else
        echo "    Warning: .env file missing."
    fi
fi

echo "2/4 Checking port 8000 availability..."
PIDS=$(lsof -ti:8000 2>/dev/null || true)
if [ -n "$PIDS" ]; then
    echo "    Stopping lingering process on port 8000 (PID: $PIDS)..."
    kill -9 $PIDS 2>/dev/null || true
    sleep 1
fi

echo "3/4 Checking Python virtual environment..."
if [ ! -d "venv" ]; then
    echo "    Creating new virtual environment..."
    python3 -m venv venv
    venv/bin/pip install --upgrade pip
    venv/bin/pip install -r requirements.txt
fi

echo "4/4 Starting MediTrack API on http://127.0.0.1:8000 (Swagger docs at /docs)..."
exec ./venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
