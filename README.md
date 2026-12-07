# MediTrack — Hospital Clinical Pharmacy & Inventory Surveillance System

MediTrack is a production-grade hospital clinical pharmacy management, dispensing, and inventory surveillance platform. Built with **FastAPI**, **React 18**, **PostgreSQL 16**, and **Kubernetes (AWS EKS)** observability, it enforces **First-Expired, First-Out (FEFO)** batch dispensing, regulatory schedule controls, immutable audit trails, automated procurement queues, and real-time Prometheus/Grafana telemetry.

---

## Key Features

- **FEFO Batch Dispensing & Multi-Batch Prescription Splitting**: Automatically sorts active `ExpiryDate` lots by earliest expiration date and splits dispensing quantities across multiple batches when a single lot cannot fulfill an order, recording exact batch consumption in `items_json` and `stock_history`.
- **Clinical Dispensing & Schedule Compliance**: Supports OPD patient (`UHID-*`) and Hospital Ward (`WARD-*`) accounts, billing ledger tracking (`UPI`, `Credit Card`, `Net Banking`, `Cash`, `OPD Cash/UPI`, `Hospital Ward Billing`, `CGHS / Insurance TPA`), and enforces mandatory prescribing doctor names for `Schedule H1` and `Narcotic` drugs.
- **JWT Authentication & Role-Based Access Control (RBAC)**: Stateless HS256 JWT access/refresh token rotation with bcrypt password hashing across three roles:
  - **Pharmacy Admin (`admin`)**: Full administrative control, staff user management (`/api/users/`), medicine soft-deletion, test SMTP trigger, plus all pharmacist capabilities.
  - **Pharmacist (`pharmacist`)**: Formulary CRUD, CSV bulk import, stock adjustments, clinical dispensing, alert acknowledgment, and reorder lifecycle approvals.
  - **Viewer (`viewer`)**: Read-only access to surveillance dashboards, formulary catalog, and analytics.
- **Batch-Level Audit Trails**: Every manual adjustment, CSV restock, reorder delivery, dispensing deduction, edit, and deletion writes an append-only `StockHistory` record with `old_quantity`, `new_quantity`, `change_reason`, user, timestamp, and batch notes.
- **Automated Alerting & Reorder State Machine**:
  - Low-stock (`warning` at `<= min_threshold`, `critical` at `<= min_threshold // 2`, and `OUT OF STOCK` at `0`) and expiry surveillance (`<= 30 days` warning, `<= 7 days` critical) with **deduplication** across active and acknowledged alerts.
  - Auto-generates `pending` `ReorderRequest` records with strict state machine transitions (`pending` $\rightarrow$ `ordered` $\rightarrow$ `received` / `cancelled`).
- **Non-Blocking Gmail SMTP Alerts**: Snapshots alert metadata pre-commit and dispatches HTML + plain-text alert digests via `STARTTLS` (port `587`) inside FastAPI `BackgroundTasks` and `asyncio.to_thread`, using PostgreSQL advisory locks (`pg_try_advisory_lock`) in multi-replica deployments.
- **OpenFDA Lookup, Bulk CSV Import & Multilingual UI**: Live drug label lookup against `api.fda.gov`, atomic CSV import (`synthetic_medicines_import.csv`), and instant English / Hindi / Marathi UI switching.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, React Router v6, Axios (401 auto-refresh), Lucide React |
| **Web Server / Proxy** | Nginx 1.27 (`nginx:1.27-alpine`) serving SPA assets with gzip & reverse proxy for `/api/`, `/metrics`, `/health` |
| **Backend API** | FastAPI, Python 3.12 (container runtime), Uvicorn, Pydantic v2, `httpx`, `APScheduler` |
| **Database & ORM** | SQLAlchemy 2.0 Async, `asyncpg` (PostgreSQL 16), `aiosqlite` (local SQLite dev), Alembic async migrations |
| **Containers & Registry** | Multi-stage Docker builds (`linux/amd64` via `docker buildx`), Docker Compose v2, Amazon ECR |
| **Kubernetes & Scaling** | AWS EKS (Kubernetes `v1.37` on `m7i-flex.large` nodes in `eu-north-1`), AWS EBS CSI Driver (`gp3` `StorageClass`), Horizontal Pod Autoscaler (`meditrack-backend-hpa`: 1–4 replicas at 70% CPU) |
| **Observability** | `prometheus-client` (`/metrics`), `kube-prometheus-stack` (Prometheus Operator, Prometheus with `ServiceMonitor`, Grafana with `MediTrack Pharmacy & API Observability` dashboard, and Alertmanager) |

---

## Architecture & Program Flow

### 1. FEFO Dispensing, Alerting & Auto-Reorder Flow

```mermaid
flowchart TD
    A["Pharmacist / Admin Submits Dispensing Order (POST /api/orders/)"] --> B{"Schedule H1 or Narcotic?"}
    B -- Yes --> C{"Prescribing Doctor Provided?"}
    C -- No --> D["Reject 400 Bad Request"]
    C -- Yes --> E["Check StockLevel >= Requested Qty"]
    B -- No --> E
    E -- Insufficient --> D
    E -- Sufficient --> F["Sort Active ExpiryDate Lots by expiry_date ASC (FEFO)"]
    F --> G["Split & Deduct Across Earliest-Expiring Lots"]
    G --> H["Update StockLevel + Write StockHistory + Create Order & Payment"]
    H --> I{"New Stock <= min_threshold?"}
    I -- No --> J["Commit Transaction & Return 201 Created"]
    I -- Yes --> K["Generate Deduplicated Warning / Critical Alert + Auto-Create Pending Reorder"]
    K --> L["Snapshot Alert Metadata Pre-Commit -> Commit Transaction"]
    L --> M["Dispatch Non-Blocking Gmail SMTP Digest (STARTTLS Port 587 via BackgroundTasks)"]
```

### 2. AWS EKS & Observability Architecture

```mermaid
flowchart LR
    User["Clinical Users / Browser"] --> ELB["AWS LoadBalancer (svc/frontend :80)"]
    ELB --> Nginx["meditrack-frontend Pods (Nginx 1.27 + React SPA)"]
    Nginx -- "/api/, /health, /metrics" --> BackendSvc["ClusterIP svc/backend :8000"]
    BackendSvc --> BackendPods["meditrack-backend Pods (FastAPI + Uvicorn + HPA 1-4 @ 70% CPU)"]
    BackendPods -- "asyncpg :5432" --> Postgres["StatefulSet postgres (PostgreSQL 16 + 10Gi gp3 EBS PVC)"]
    BackendPods -- "STARTTLS :587" --> Gmail["Gmail SMTP Server"]
    BackendPods -- "HTTPS" --> OpenFDA["OpenFDA Drug Label API"]

    subgraph Observability ["monitoring Namespace (kube-prometheus-stack)"]
        SM["ServiceMonitor (15s scrape /metrics)"] --> Prom["Prometheus"]
        Prom --> AlertMgr["Alertmanager"]
        Prom --> Graf["Grafana (MediTrack Pharmacy & API Observability)"]
    end

    SM -. "Scrapes http port" .-> BackendSvc
```

---

## Project Directory Structure

```text
medi-track/
├── .env.example                        # Root environment template for Docker Compose
├── .gitignore                          # Excludes .env*, secrets/keys, DBs, venvs, node_modules
├── DEPLOYMENT.md                       # Extended container & EKS deployment notes
├── README.md
├── docker-compose.yml                  # Local 5-service stack (postgres, backend, frontend, prometheus, grafana)
├── synthetic_medicines_import.csv      # Sample CSV dataset for bulk formulary import
├── backend/
│   ├── .dockerignore
│   ├── .env.example                    # Backend-specific environment template
│   ├── Dockerfile                      # Multi-stage Python 3.12-slim build + alembic upgrade head
│   ├── alembic.ini                     # Alembic migration configuration
│   ├── alembic/                        # Async migration environment & 3 schema revisions
│   ├── requirements.txt
│   ├── reset_db.sh                     # Wipe local DB, recreate schema, seed data, stamp Alembic
│   ├── start.sh                        # Free port 8000, create venv if needed, launch Uvicorn
│   ├── app/
│   │   ├── config.py                   # Pydantic Settings loader
│   │   ├── database.py                 # Async SQLAlchemy engine (SQLite / PostgreSQL)
│   │   ├── main.py                     # FastAPI lifespan, APScheduler + pg_try_advisory_lock, /health, /metrics
│   │   ├── seed.py                     # 85 clinical medicines, batches, orders, and 3 demo RBAC users
│   │   ├── middleware/
│   │   │   └── metrics.py              # PrometheusMiddleware & 7 domain inventory gauges
│   │   ├── models/                     # SQLAlchemy ORM models (10 tables)
│   │   ├── routers/                    # REST API routers (/api/auth, users, medicines, stock, alerts, reorders, analytics, customers, orders, payments)
│   │   ├── schemas/                    # Pydantic v2 request/response schemas
│   │   └── services/                   # Domain logic (FEFO, OpenFDA, SMTP, reorder state machine, analytics)
│   └── tests/                          # Pytest async test suite (20 test cases across 4 files)
├── frontend/
│   ├── .dockerignore
│   ├── .env.example                    # Vite frontend environment template
│   ├── Dockerfile                      # Multi-stage Node 20 build + Nginx 1.27 runtime
│   ├── nginx.conf                      # SPA fallback + reverse proxy for /api/, /metrics, /health
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js                  # Local Vite dev proxy to 127.0.0.1:8000
│   └── src/
│       ├── api/client.js               # Axios instance with automatic 401 refresh-token retry
│       ├── components/                 # Reusable UI components & modals (CSV import, FEFO stock, tables)
│       ├── context/                    # AuthContext, NotificationContext, LanguageContext (EN/HI/MR), ThemeContext, SearchContext
│       ├── hooks/                      # useMedicines, useAlerts, useReorders
│       ├── pages/                      # 14 application views (Dashboard, Medicines, Orders, Sales, Customers, Payments, etc.)
│       └── utils/                      # Formatters
├── k8s/
│   ├── 00-namespace.yaml               # meditrack namespace
│   ├── 01-config.yaml                  # ConfigMap (meditrack-config) & Secret template (meditrack-secrets)
│   ├── 02-postgres.yaml                # PostgreSQL 16 StatefulSet + 10Gi gp3 PVC + ClusterIP Service
│   ├── 03-backend.yaml                 # Backend Deployment (initContainer + probes) + ClusterIP Service
│   ├── 04-frontend.yaml                # Frontend Deployment + LoadBalancer Service
│   └── 05-hpa.yaml                     # HorizontalPodAutoscaler (1–4 replicas @ 70% CPU)
├── monitoring/
│   ├── prometheus-local.yml            # Local Prometheus scrape config for Docker Compose
│   ├── prometheus-values.yaml          # Helm values for kube-prometheus-stack (15d retention, gp3 PVCs)
│   ├── servicemonitor.yaml             # Prometheus Operator ServiceMonitor scraping /metrics every 15s
│   ├── grafana-dashboard-cm.yaml       # Kubernetes ConfigMap auto-loading Grafana dashboard
│   └── grafana/
│       ├── meditrack-dashboard.json    # 10-panel MediTrack Pharmacy & API Observability dashboard
│       └── provisioning/               # Local Docker Compose Grafana datasource & dashboard provisioning
└── scripts/
    ├── deploy-aws.sh                   # End-to-end ECR build/push, EKS v1.37 creation, Helm & k8s deploy
    ├── teardown-aws.sh                 # Full EKS, LoadBalancer, PVC, and monitoring teardown
    ├── generate_diagrams.py            # Documentation diagram generator
    ├── generate_ppt.py                 # Presentation generator
    ├── generate_ppt_diagrams.py        # Presentation diagram generator
    └── generate_report.py              # Report generator
```

---

## Setup & Deployment Instructions

### 1. Local Bare-Metal Development

#### Backend (FastAPI + SQLite/PostgreSQL)
```bash
cd backend
cp .env.example .env

./start.sh
```
Or manually:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- API Docs (Swagger): `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`
- Prometheus Metrics: `http://127.0.0.1:8000/metrics`

To reset and re-seed the local SQLite database at any time:
```bash
cd backend && ./reset_db.sh
```

**Default Seeded Accounts:**
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@meditrack.com` | `Admin123!` |
| **Pharmacist** | `pharmacist@meditrack.com` | `Pharm123!` |
| **Viewer** | `viewer@meditrack.com` | `Viewer123!` |

#### Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`.

#### Run Automated Backend Tests
The Pytest suite runs against an isolated temporary SQLite database without touching `backend/meditrack.db`:
```bash
cd backend
./venv/bin/pytest -v
```
*(20 tests across `test_auth.py`, `test_medicines_stock.py`, `test_alerts_reorders.py`, and `test_pos_csv_email.py`.)*

---

### 2. Local Full-Stack Docker Compose

1. Create the root environment file and replace all `CHANGE_ME` placeholders:
   ```bash
   cp .env.example .env
   ```
2. Build and start all 5 services (`postgres`, `backend`, `frontend`, `prometheus`, `grafana`):
   ```bash
   docker compose up -d --build
   docker compose ps
   ```
3. Access the local stack:
   - **MediTrack Web UI**: `http://localhost:8080`
   - **Health / Metrics (via Nginx)**: `http://localhost:8080/health` and `http://localhost:8080/metrics`
   - **Prometheus**: `http://localhost:9090` (verify `meditrack-backend` target is `UP` under **Status → Targets**)
   - **Grafana**: `http://localhost:3001` (login with `GF_SECURITY_ADMIN_USER` / `GF_SECURITY_ADMIN_PASSWORD` from `.env`, then open **Dashboards → MediTrack → MediTrack Pharmacy & API Observability**)

Stop containers:
```bash
docker compose down      # Keep volumes
docker compose down -v   # Wipe database and metrics volumes
```

---

### 3. AWS EKS Deployment (`eu-north-1`, Kubernetes `v1.37`)

#### Prerequisites
Ensure `aws` CLI v2, `docker` (with `buildx`), `kubectl`, `eksctl`, and `helm` v3 are installed and authenticated.

Before deploying, replace `CHANGE_ME` placeholders in:
- [k8s/01-config.yaml](k8s/01-config.yaml) (`POSTGRES_PASSWORD`, `DATABASE_URL`, `JWT_SECRET_KEY`, and SMTP email addresses)
- [monitoring/prometheus-values.yaml](monitoring/prometheus-values.yaml) (`grafana.adminPassword`)

#### Option A: Automated Deployment Script
```bash
export SMTP_PASSWORD="your-16-char-gmail-app-password"
./scripts/deploy-aws.sh
```
`scripts/deploy-aws.sh` creates the ECR repositories (`meditrack-backend`, `meditrack-frontend`), builds and pushes `linux/amd64` images, provisions the `meditrack-eks` cluster (`2x m7i-flex.large` managed worker nodes, min 1 / max 3, OIDC enabled), installs `aws-ebs-csi-driver` with a `gp3` `StorageClass`, deploys `kube-prometheus-stack` via Helm, applies `k8s/*.yaml` and `monitoring/` CRDs, and prints the live AWS LoadBalancer URL.

#### Option B: Step-by-Step Manual Deployment
1. **Build & push `linux/amd64` images to Amazon ECR:**
   ```bash
   export AWS_REGION=eu-north-1
   export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
   export ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
   export SMTP_PASSWORD="your-16-char-gmail-app-password"

   aws ecr create-repository --repository-name meditrack-backend --region $AWS_REGION
   aws ecr create-repository --repository-name meditrack-frontend --region $AWS_REGION
   aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $ECR_REGISTRY

   docker buildx create --name meditrack-amd64-builder --use
   docker buildx build --platform linux/amd64 -t "${ECR_REGISTRY}/meditrack-backend:latest" --push ./backend
   docker buildx build --platform linux/amd64 -t "${ECR_REGISTRY}/meditrack-frontend:latest" --push ./frontend
   ```
2. **Apply Kubernetes manifests & verify rollout:**
   ```bash
   for f in k8s/*.yaml; do
     sed -e "s|\${ECR_REGISTRY}|${ECR_REGISTRY}|g" \
         -e "s|\${SMTP_PASSWORD}|${SMTP_PASSWORD}|g" "$f" | kubectl apply -f -
   done
   kubectl apply -f monitoring/servicemonitor.yaml
   kubectl apply -f monitoring/grafana-dashboard-cm.yaml

   kubectl get pods,svc,pvc,hpa -n meditrack
   ```
3. **Retrieve the public AWS LoadBalancer endpoint:**
   ```bash
   kubectl get svc frontend -n meditrack -o jsonpath='http://{.status.loadBalancer.ingress[0].hostname}{"\n"}'
   ```

---

### 4. Observability Setup (Grafana & Prometheus)

Port-forward Grafana and Prometheus from the `monitoring` namespace:
```bash
# Grafana (login: admin / password set in monitoring/prometheus-values.yaml)
kubectl port-forward -n monitoring svc/kube-prometheus-stack-grafana 3000:80

# Prometheus UI
kubectl port-forward -n monitoring svc/kube-prometheus-stack-prometheus 9090:9090
```

The pre-provisioned **MediTrack Pharmacy & API Observability** dashboard (`monitoring/grafana/meditrack-dashboard.json`, uid `meditrack-observability`) tracks 10 panels across two rows:
- **Pharmacy Inventory & Clinical Operations**: `meditrack_total_medicines`, `meditrack_total_stock_units`, `meditrack_critical_stock_count`, `meditrack_warning_stock_count`, `meditrack_active_alerts_critical`, `meditrack_active_alerts_warning`, and `meditrack_pending_reorders`.
- **API Traffic & Performance**: 5-minute HTTP request rate (`rate(meditrack_http_requests_total[5m])`), P95 HTTP latency (`histogram_quantile(0.95, ...)`), and historical stock/alert/reorder time series.

---

### 5. Cluster Hibernation (Cost Control) & Full Teardown

#### Hibernate Worker Nodes & Stop LoadBalancer Billing (Preserves EBS PVCs & Cluster Control Plane)
```bash
# 1. Remove the AWS Classic/Network LoadBalancer
kubectl delete svc frontend -n meditrack

# 2. Scale managed worker nodes down to 0
eksctl scale nodegroup \
  --cluster=meditrack-eks \
  --region=eu-north-1 \
  --name=meditrack-workers \
  --nodes=0 \
  --nodes-min=0
```
To resume later, scale `meditrack-workers` back to `2` (`--nodes-min=1`) and re-apply `k8s/04-frontend.yaml` with `${ECR_REGISTRY}` substituted.

#### Complete Cluster & Resource Teardown
Run the provided teardown script to delete `monitoring` CRDs, the `meditrack` namespace (LoadBalancer + PVCs), `kube-prometheus-stack`, and the `meditrack-eks` cluster:
```bash
./scripts/teardown-aws.sh
```
*(Optionally delete ECR repositories afterwards using the `aws ecr delete-repository` commands printed by the script.)*

---

## Environment Variables Reference

| Variable | Service(s) | Purpose |
| :--- | :--- | :--- |
| `POSTGRES_DB` | Postgres, Compose, K8s | PostgreSQL database name (`meditrack_db`). |
| `POSTGRES_USER` | Postgres, Compose, K8s | PostgreSQL username (`meditrack`). |
| `POSTGRES_PASSWORD` | Postgres, Compose, K8s | PostgreSQL user password (replace `CHANGE_ME`). |
| `DATABASE_URL` | Backend, Alembic, Compose, K8s | Async SQLAlchemy connection string (`sqlite+aiosqlite:///...` or `postgresql+asyncpg://...`). |
| `APP_NAME` | Backend, Compose, K8s | FastAPI application title (`MediTrack API`). |
| `ENVIRONMENT` | Backend, Compose, K8s | Runtime environment (`development` or `production`). |
| `DEBUG` | Backend, Compose, K8s | Enables debug mode (`True` locally, `false` in containers/EKS). |
| `CORS_ORIGINS` | Backend, Compose, K8s | Comma-separated allowed CORS origins (or `*` behind Nginx reverse proxy). |
| `ENABLE_SCHEDULER` | Backend, Compose, K8s | Toggles `APScheduler` hourly expiry/stock/metrics job (`true`/`false`). |
| `OPENFDA_API_URL` | Backend, Compose | Base endpoint for OpenFDA drug label lookups (`https://api.fda.gov/drug/label.json`). |
| `JWT_SECRET_KEY` | Backend, Compose, K8s | HMAC signing secret for access and refresh JWTs (replace `CHANGE_ME`). |
| `JWT_ALGORITHM` | Backend, Compose | JWT signing algorithm (`HS256`). |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Backend, Compose | Access token lifetime in minutes (`120`). |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Backend, Compose | Refresh token lifetime in days (`7`). |
| `SMTP_ENABLED` | Backend, Compose, K8s | Enables Gmail SMTP transport (`true`/`false`). |
| `EMAIL_ALERTS_ENABLED` | Backend | Master toggle for dispatching automated alert digest emails. |
| `SMTP_HOST` | Backend, Compose, K8s | SMTP server hostname (`smtp.gmail.com`). |
| `SMTP_PORT` | Backend, Compose, K8s | SMTP `STARTTLS` port (`587`). |
| `SMTP_USER` | Backend, Compose, K8s | Gmail account username used to authenticate SMTP `STARTTLS`. |
| `SMTP_PASSWORD` | Backend, Compose, K8s, `deploy-aws.sh` | 16-character Google App Password (spaces automatically stripped by backend). |
| `SMTP_FROM_EMAIL` | Backend, Compose, K8s | Sender address shown on outgoing alert digest emails. |
| `ALERT_RECIPIENT_EMAIL` | Backend, Compose, K8s | Primary recipient address for low-stock & expiry alert digests. |
| `VITE_API_BASE_URL` | Frontend | Base URL used by Axios in `frontend/src/api/client.js` (default `/api`). |
| `VITE_METRICS_URL` | Frontend | Metrics path exposed in `frontend/.env.example` (default `/metrics`). |
| `GF_SECURITY_ADMIN_USER` | Grafana (Compose) | Grafana admin username (`admin`). |
| `GF_SECURITY_ADMIN_PASSWORD` | Grafana (Compose) | Grafana admin password (replace `CHANGE_ME`). |
| `GF_USERS_ALLOW_SIGN_UP` | Grafana (Compose) | Disables self-registration in Grafana (`false`). |
