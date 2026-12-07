# MediTrack Containerization, Monitoring & AWS EKS Deployment Guide

This guide covers running MediTrack end-to-end locally with Docker Compose and deploying it to Amazon EKS (`eu-north-1` Stockholm, Kubernetes `1.37`) with Prometheus & Grafana monitoring.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React + Vite static bundle served by **Nginx 1.27** on port `80`, with SPA routing fallback and reverse-proxy rules for `/api/`, `/metrics`, and `/health` to `http://backend:8000`.
- **Backend (`backend/`)**: FastAPI + Uvicorn on port `8000`, running `alembic upgrade head` automatically on startup, exposing `/health` and Prometheus `/metrics`.
- **Database**: PostgreSQL 16 (`postgres:16-alpine`) with persistent storage (`pgdata` volume locally, `10Gi` `gp3` EBS PVC on EKS).
- **Monitoring (`monitoring/`)**: Prometheus scraping `/metrics` every `15s` and Grafana pre-configured with the **MediTrack Pharmacy & API Observability** dashboard.

---

## 1. Local End-to-End Docker Compose Verification

### Prerequisites
- Docker Desktop / Docker Engine with Docker Compose v2

### Start the Full Stack
From the repository root:

```bash
docker compose up -d --build
```

### Verify Services & Healthchecks
Wait for all 5 services (`postgres`, `backend`, `frontend`, `prometheus`, `grafana`) to become `healthy`:

```bash
docker compose ps
```

Check the endpoints:
- **MediTrack Web UI**: http://localhost:8080
- **Backend Health (via Nginx)**: http://localhost:8080/health
- **Backend Metrics (via Nginx)**: http://localhost:8080/metrics
- **Prometheus UI & Targets**: http://localhost:9090 (check **Status → Targets** to confirm `meditrack-backend` is `UP`)
- **Grafana UI**: http://localhost:3001
  - Login: `admin` / `admin`
  - Navigate to **Dashboards → MediTrack → MediTrack Pharmacy & API Observability**

### View Logs or Tear Down Locally
```bash
# Follow backend logs
docker compose logs -f backend

# Stop containers (keep volumes)
docker compose down

# Stop containers and wipe local database/metrics volumes
docker compose down -v
```

---

## 2. AWS EKS Deployment (`eu-north-1` Stockholm, Kubernetes `1.37`)

### Prerequisites
Ensure the following CLI tools are installed and configured:
1. `aws` CLI v2 (`aws configure` with credentials having ECR, EKS, EC2, IAM, and ELB permissions)
2. `docker` with `buildx` (supports cross-building `linux/amd64` images on Apple Silicon Macs)
3. `kubectl`
4. `eksctl`
5. `helm` v3

### Option A: One-Command Automated Deployment
Export your 16-character Gmail App Password (if enabling live SMTP alerts) and run the automated deployment script from the repository root:

```bash
export SMTP_PASSWORD="your-16-char-gmail-app-password"
./scripts/deploy-aws.sh
```

What `scripts/deploy-aws.sh` performs:
1. Creates ECR repositories (`meditrack-backend`, `meditrack-frontend`) in `eu-north-1`.
2. Builds `linux/amd64` multi-stage Docker images via `docker buildx` and pushes them to ECR.
3. Creates the EKS cluster `meditrack-eks` (Kubernetes `1.37`, `2x m7i-flex.large` Free-Tier eligible managed nodes with 8 GB RAM each, `--nodes-min 1 --nodes-max 3`) with OIDC enabled if not already present.
4. Installs the `aws-ebs-csi-driver` addon with IAM OIDC role and creates the `gp3` `StorageClass`.
5. Installs `kube-prometheus-stack` via Helm into the `monitoring` namespace using `monitoring/prometheus-values.yaml`.
6. Substitutes `${ECR_REGISTRY}` and `${SMTP_PASSWORD}` in `k8s/*.yaml` and applies all Kubernetes manifests (`Namespace`, `ConfigMap`/`Secret`, `StatefulSet`, `Deployments`, `Services`, `HPA`).
7. Applies `monitoring/servicemonitor.yaml` and `monitoring/grafana-dashboard-cm.yaml`.
8. Waits for rollouts and prints the live AWS LoadBalancer URL and Grafana port-forward command.

### Option B: Step-by-Step Manual AWS Deployment

1. **Set environment variables & login to ECR:**
   ```bash
   export AWS_REGION=eu-north-1
   export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
   export ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

   aws ecr create-repository --repository-name meditrack-backend --region $AWS_REGION
   aws ecr create-repository --repository-name meditrack-frontend --region $AWS_REGION
   aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $ECR_REGISTRY
   ```

2. **Build & push `linux/amd64` images:**
   ```bash
   docker buildx create --name meditrack-amd64-builder --use
   docker buildx build --platform linux/amd64 -t "${ECR_REGISTRY}/meditrack-backend:latest" --push ./backend
   docker buildx build --platform linux/amd64 -t "${ECR_REGISTRY}/meditrack-frontend:latest" --push ./frontend
   ```

3. **Provision EKS cluster & EBS CSI driver:**
   ```bash
   eksctl create cluster \
     --name meditrack-eks \
     --region eu-north-1 \
     --version 1.37 \
     --nodegroup-name meditrack-workers \
     --node-type m7i-flex.large \
     --nodes 2 \
     --nodes-min 1 \
     --nodes-max 3 \
     --managed \
     --with-oidc
   ```

4. **Install Prometheus & Grafana (`kube-prometheus-stack`):**
   ```bash
   helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
   helm repo update
   helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
     --namespace monitoring \
     --create-namespace \
     --values monitoring/prometheus-values.yaml
   ```

5. **Deploy MediTrack manifests & monitoring CRDs:**
   ```bash
   for f in k8s/*.yaml; do
     sed "s|\${ECR_REGISTRY}|${ECR_REGISTRY}|g" "$f" | kubectl apply -f -
   done
   kubectl apply -f monitoring/servicemonitor.yaml
   kubectl apply -f monitoring/grafana-dashboard-cm.yaml
   ```

---

## 3. Verifying the EKS Deployment

Check pods, services, PVCs, and HPA:
```bash
kubectl get pods,svc,pvc,hpa -n meditrack
```

Get the external Frontend LoadBalancer URL:
```bash
kubectl get svc frontend -n meditrack -o jsonpath='http://{.status.loadBalancer.ingress[0].hostname}{"\n"}'
```

Access Grafana (`admin` / password set in `monitoring/prometheus-values.yaml`):
```bash
kubectl port-forward -n monitoring svc/kube-prometheus-stack-grafana 3000:80
```
Open http://localhost:3000 in your browser.

Access Prometheus UI:
```bash
kubectl port-forward -n monitoring svc/kube-prometheus-stack-prometheus 9090:9090
```
Open http://localhost:9090 in your browser.

---

## 4. Teardown (Stop AWS Billing)

To cleanly delete the LoadBalancer, EBS volumes, Kubernetes namespaces, and the EKS cluster:

```bash
./scripts/teardown-aws.sh
```

Or manually:
```bash
kubectl delete namespace meditrack
helm uninstall kube-prometheus-stack -n monitoring
kubectl delete namespace monitoring
eksctl delete cluster --name meditrack-eks --region eu-north-1
```
