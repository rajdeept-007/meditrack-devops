# MediTrack — Hospital Clinical Pharmacy Management System

MediTrack is a production-grade hospital pharmacy management and inventory surveillance system. It provides real-time stock surveillance, OpenFDA official drug label registry lookups, an automated reorder pipeline with state machine validation, timestamped clinical alert acknowledgment, immutable audit trails, and role-based access control (RBAC).

---

## Architecture Overview

* **Backend**: FastAPI (Python 3.10+ async) with Pydantic v2 schemas and service-layer extraction.
* **Database & ORM**: SQLAlchemy 2.0 Async ORM with dual-engine support:
  * **PostgreSQL** (`postgresql+asyncpg`) for production and scalable deployments.
  * **SQLite** (`sqlite+aiosqlite`) for zero-configuration local development.
* **Database Migrations**: Alembic async migrations (`alembic/`) with baseline schema tracking.
* **Authentication**: Stateless JSON Web Tokens (JWT) with access/refresh token rotation, bcrypt password hashing, and role-based permissions (`admin`, `pharmacist`, `viewer`).
* **Frontend**: React 18 SPA built with Vite, Tailwind CSS, Lucide Icons, and Axios interceptors for automatic 401 token refresh.
* **DevOps & Telemetry**: Prometheus metrics exposed at `/metrics`, Kubernetes health probes at `/health`.

---

## Project Structure

```text
medi-track/
├── backend/
│   ├── alembic/                # Alembic async migration environment & versions
│   │   ├── env.py              # Dynamic configuration binding to app.config
│   │   └── versions/           # Versioned migration scripts
│   ├── alembic.ini             # Alembic configuration
│   ├── app/
│   │   ├── config.py           # Typed settings via Pydantic Settings
│   │   ├── database.py         # Async SQLAlchemy engine & session factory
│   │   ├── main.py             # FastAPI entrypoint, CORS, lifespan, middleware
│   │   ├── middleware/         # Prometheus HTTP request metrics middleware
│   │   ├── models/             # SQLAlchemy ORM database models
│   │   │   ├── alert.py        # Clinical alert entity (warning/critical)
│   │   │   ├── expiry.py       # Expiration batch lots
│   │   │   ├── medicine.py     # Medicine formulary entity
│   │   │   ├── reorder.py      # Reorder purchase requisitions
│   │   │   ├── stock.py        # Stock levels and immutable audit trail
│   │   │   └── user.py         # User accounts & RBAC roles
│   │   ├── routers/            # Clean REST API endpoint definitions
│   │   │   ├── alerts.py       # Alert listing and acknowledgment
│   │   │   ├── analytics.py    # Hospital KPIs, velocity & department health
│   │   │   ├── api.py          # Unified router inclusion
│   │   │   ├── auth.py         # Login, refresh, logout, /me
│   │   │   ├── medicines.py    # Medicine catalog CRUD & OpenFDA lookup
│   │   │   ├── reorders.py     # Reorder lifecycle state machine
│   │   │   ├── stock.py        # Inventory levels and audit history
│   │   │   └── users.py        # Administrator staff user management
│   │   ├── schemas/            # Pydantic request/response validation schemas
│   │   ├── seed.py             # 50 clinical medicines, batches & seed users
│   │   └── services/           # Extracted domain business logic & transactions
│   │       ├── alert.py        # Low-stock/expiry generation & deduplication
│   │       ├── analytics.py    # KPI aggregations & consumption velocity
│   │       ├── auth.py         # Password hashing, JWT creation & RBAC guards
│   │       ├── medicine.py     # Formulary queries & serialization
│   │       ├── openfda.py      # OpenFDA API integration with timeouts
│   │       ├── reorder.py      # State machine workflow & stock restock
│   │       ├── stock.py        # Non-negative inventory updates & audit log
│   │       └── user.py         # Staff management queries
│   ├── tests/                  # Automated Pytest test suite
│   │   ├── conftest.py         # Isolated SQLite test database fixture
│   │   ├── test_alerts_reorders.py
│   │   ├── test_auth.py
│   │   └── test_medicines_stock.py
│   ├── requirements.txt        # Backend Python dependencies
│   ├── reset_db.sh             # Database wipe and re-seed shell script
│   └── start.sh                # Safe startup script (frees port 8000, starts Uvicorn)
├── frontend/
│   ├── src/
│   │   ├── api/client.js       # Axios client with auto-refresh 401 interceptor
│   │   ├── components/         # Reusable UI components
│   │   │   ├── ConfirmModal.jsx# Reusable action confirmation modal
│   │   │   ├── DataTable.jsx   # Generic table wrapper with loading/empty states
│   │   │   ├── MedicineFormModal.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── StatusBadge.jsx # Unified badge for stock, alerts, reorders, roles
│   │   │   └── StockUpdateModal.jsx
│   │   ├── context/AuthContext.jsx # Auth state, role checks, login/logout
│   │   ├── hooks/              # Custom data-fetching and mutation hooks
│   │   │   ├── useAlerts.js
│   │   │   ├── useMedicines.js
│   │   │   └── useReorders.js
│   │   ├── pages/              # Module page views
│   │   │   ├── Alerts.jsx      # Clinical alert management center
│   │   │   ├── Analytics.jsx   # Clinical & operational analytics
│   │   │   ├── Dashboard.jsx   # Real-time surveillance dashboard
│   │   │   ├── Login.jsx       # Staff sign-in portal
│   │   │   ├── MedicineDetail.jsx # Full medicine profile & audit timeline
│   │   │   ├── Medicines.jsx   # Catalog search, filter, and OpenFDA lookup
│   │   │   ├── Reorders.jsx    # Automated reorder procurement pipeline
│   │   │   ├── StockManagement.jsx # Inventory adjustments with mandatory reasons
│   │   │   └── Users.jsx       # Staff member administration (Admin only)
│   │   ├── App.jsx             # React Router and protected layout
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Prerequisites

* **Python**: 3.10 or higher
* **Node.js**: 18.x or higher (npm 9+)
* **Database**: SQLite (built-in default) or PostgreSQL 14+ (optional)

---

## Quickstart Guide

### 1. Environment Configuration

Copy the example environment configuration into `backend/.env`:

```bash
cd backend
cp .env.example .env
```

* By default, `DATABASE_URL` is configured for local SQLite (`sqlite+aiosqlite:///meditrack.db`).
* To connect to a local PostgreSQL instance, uncomment and adjust:
  ```env
  DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/meditrack_db
  ```

### 2. Backend Installation & Startup

#### Option A — Automated Startup Script
```bash
cd backend
./start.sh
```
This script automatically checks `.env`, safely stops any lingering process on port 8000, installs dependencies, and boots Uvicorn with auto-reload.

#### Option B — Manual Startup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Run migrations (or let FastAPI auto-create tables on startup)
alembic upgrade head

# Start FastAPI server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> **Backend Service URLs:**
> * API Base: `http://127.0.0.1:8000`
> * Interactive OpenAPI Docs (Swagger): `http://127.0.0.1:8000/docs`
> * Kubernetes Health Probe: `http://127.0.0.1:8000/health`
> * Prometheus Scrape Target: `http://127.0.0.1:8000/metrics`

---

### 3. Database Seeding & Default Credentials

The database is automatically seeded on startup if empty. You can also re-seed at any time:

```bash
cd backend
./reset_db.sh
```

#### Pre-Configured Seed Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@meditrack.com` | `Admin123!` | Full administrative access, staff user management, medicine CRUD, stock adjustments |
| **Pharmacist** | `pharmacist@meditrack.com` | `Pharm123!` | Stock adjustments with audit reason logging, alert acknowledgment, reorder approvals |
| **Viewer** | `viewer@meditrack.com` | `Viewer123!` | Read-only access to dashboard, formulary catalog, and operational analytics |

---

### 4. Frontend Installation & Startup

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open your browser to: **[http://localhost:5173](http://localhost:5173)**.

---

## Automated Backend Test Suite

The test suite runs against an isolated, temporary SQLite database to ensure the production database (`backend/meditrack.db`) is never modified.

```bash
cd backend
./venv/bin/pytest -v
```

### Verified Test Cases:
1. **Authentication & JWT**: Token generation, validation, refresh, and `/api/auth/me` security.
2. **Role-Based Access Control**: Route protections ensuring `viewer` and `pharmacist` roles cannot access admin routes like `/api/users/`.
3. **Medicine CRUD**: Creation, search/filter, updating, and deactivation.
4. **Data Integrity & Non-Negative Stock**: Confirms negative stock updates are rejected with `400 Bad Request`.
5. **Stock History Audit Trail**: Verifies every change is logged with `old_quantity`, `new_quantity`, `change_reason`, user, and timestamp.
6. **Alert Generation & Deduplication**: Ensures warning and critical alerts are triggered at thresholds and duplicate alerts are prevented.
7. **Reorder State Machine Integrity**: Validates transitions (`pending` $\rightarrow$ `ordered` $\rightarrow$ `received`) and ensures finalized reorders cannot be tampered with.

---

## Production Build Verification

To verify the frontend build for production:

```bash
cd frontend
npm run build
```

Build artifacts output to `frontend/dist/` with zero missing imports or TypeScript/JSX errors.
