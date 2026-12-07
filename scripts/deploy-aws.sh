#!/usr/bin/env bash
set -euo pipefail

# MediTrack AWS EKS Deployment Script
# Region: eu-north-1 (Stockholm) | EKS Version: 1.37

AWS_REGION="${AWS_REGION:-eu-north-1}"
CLUSTER_NAME="${CLUSTER_NAME:-meditrack-eks}"
K8S_VERSION="1.37"
NODE_TYPE="m7i-flex.large"
NODE_COUNT="2"
BACKEND_REPO="meditrack-backend"
FRONTEND_REPO="meditrack-frontend"
IMAGE_TAG="${IMAGE_TAG:-latest}"
SMTP_PASS_VALUE="${SMTP_PASSWORD:-CHANGE_ME}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "============================================================"
echo " MediTrack AWS EKS Deployment (${AWS_REGION} | EKS ${K8S_VERSION})"
echo "============================================================"

# 1. Verify required CLI tools
for cmd in aws docker kubectl eksctl helm; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required tool '${cmd}' is not installed or not in PATH." >&2
    exit 1
  fi
done

# 2. Resolve AWS Account ID & ECR Registry
AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
export ECR_REGISTRY

echo "AWS Account : ${AWS_ACCOUNT_ID}"
echo "ECR Registry: ${ECR_REGISTRY}"

# 3. Create ECR repositories if they do not exist
for repo in "${BACKEND_REPO}" "${FRONTEND_REPO}"; do
  if aws ecr describe-repositories --repository-names "${repo}" --region "${AWS_REGION}" >/dev/null 2>&1; then
    echo "ECR repository '${repo}' already exists."
  else
    echo "Creating ECR repository '${repo}'..."
    aws ecr create-repository \
      --repository-name "${repo}" \
      --region "${AWS_REGION}" \
      --image-scanning-configuration scanOnPush=true >/dev/null
  fi
done

# 4. Authenticate Docker to ECR
echo "Logging in to Amazon ECR..."
aws ecr get-login-password --region "${AWS_REGION}" | \
  docker login --username AWS --password-stdin "${ECR_REGISTRY}"

# 5. Build and push linux/amd64 images via docker buildx
BUILDER_NAME="meditrack-amd64-builder"
if ! docker buildx inspect "${BUILDER_NAME}" >/dev/null 2>&1; then
  echo "Creating docker buildx builder '${BUILDER_NAME}'..."
  docker buildx create --name "${BUILDER_NAME}" --use
else
  docker buildx use "${BUILDER_NAME}"
fi
docker buildx inspect --bootstrap >/dev/null

echo "Building and pushing backend image (${ECR_REGISTRY}/${BACKEND_REPO}:${IMAGE_TAG})..."
docker buildx build \
  --platform linux/amd64 \
  --tag "${ECR_REGISTRY}/${BACKEND_REPO}:${IMAGE_TAG}" \
  --push \
  "${ROOT_DIR}/backend"

echo "Building and pushing frontend image (${ECR_REGISTRY}/${FRONTEND_REPO}:${IMAGE_TAG})..."
docker buildx build \
  --platform linux/amd64 \
  --tag "${ECR_REGISTRY}/${FRONTEND_REPO}:${IMAGE_TAG}" \
  --push \
  "${ROOT_DIR}/frontend"

# 6. Create EKS cluster if it does not already exist
if eksctl get cluster --name "${CLUSTER_NAME}" --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "EKS cluster '${CLUSTER_NAME}' already exists in ${AWS_REGION}."
else
  echo "Creating EKS cluster '${CLUSTER_NAME}' (Kubernetes ${K8S_VERSION}, ${NODE_COUNT}x ${NODE_TYPE})..."
  eksctl create cluster \
    --name "${CLUSTER_NAME}" \
    --region "${AWS_REGION}" \
    --version "${K8S_VERSION}" \
    --nodegroup-name "meditrack-workers" \
    --node-type "${NODE_TYPE}" \
    --nodes "${NODE_COUNT}" \
    --nodes-min 1 \
    --nodes-max 3 \
    --managed \
    --with-oidc
fi

# Update kubeconfig
aws eks update-kubeconfig --name "${CLUSTER_NAME}" --region "${AWS_REGION}"

# 7. Ensure OIDC provider and aws-ebs-csi-driver addon are configured
echo "Ensuring IAM OIDC provider is associated..."
eksctl utils associate-iam-oidc-provider \
  --cluster "${CLUSTER_NAME}" \
  --region "${AWS_REGION}" \
  --approve

if eksctl get iamserviceaccount --cluster "${CLUSTER_NAME}" --region "${AWS_REGION}" --namespace kube-system --name ebs-csi-controller-sa >/dev/null 2>&1; then
  echo "IAM service account 'ebs-csi-controller-sa' already exists."
else
  echo "Creating IAM service account for EBS CSI driver..."
  eksctl create iamserviceaccount \
    --name ebs-csi-controller-sa \
    --namespace kube-system \
    --cluster "${CLUSTER_NAME}" \
    --region "${AWS_REGION}" \
    --attach-policy-arn arn:aws:iam::aws:policy/service-role/AmazonEBSCSIDriverPolicy \
    --approve \
    --role-only \
    --role-name "AmazonEKS_EBS_CSI_DriverRole_${CLUSTER_NAME}"
fi

EBS_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/AmazonEKS_EBS_CSI_DriverRole_${CLUSTER_NAME}"
if aws eks describe-addon --cluster-name "${CLUSTER_NAME}" --addon-name aws-ebs-csi-driver --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "EKS addon 'aws-ebs-csi-driver' is already installed."
else
  echo "Installing EKS addon 'aws-ebs-csi-driver'..."
  eksctl create addon \
    --name aws-ebs-csi-driver \
    --cluster "${CLUSTER_NAME}" \
    --region "${AWS_REGION}" \
    --service-account-role-arn "${EBS_ROLE_ARN}" \
    --force
fi

# Ensure gp3 StorageClass exists for PostgreSQL, Prometheus, and Grafana PVCs
if ! kubectl get storageclass gp3 >/dev/null 2>&1; then
  echo "Creating 'gp3' StorageClass..."
  kubectl apply -f - <<EOF
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gp3
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
parameters:
  type: gp3
  fsType: ext4
EOF
fi

# 8. Install or upgrade kube-prometheus-stack via Helm
echo "Adding prometheus-community Helm repo and installing kube-prometheus-stack..."
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts >/dev/null 2>&1 || true
helm repo update

helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace \
  --values "${ROOT_DIR}/monitoring/prometheus-values.yaml" \
  --wait

# 9. Apply Kubernetes manifests with ${ECR_REGISTRY} and ${SMTP_PASSWORD} substitution
echo "Applying MediTrack Kubernetes manifests..."
ESCAPED_SMTP_PASS="$(printf '%s' "${SMTP_PASS_VALUE}" | sed 's/[&|\\]/\\&/g')"
for manifest in "${ROOT_DIR}"/k8s/*.yaml; do
  echo "  -> Applying $(basename "${manifest}")"
  sed -e "s|\${ECR_REGISTRY}|${ECR_REGISTRY}|g" \
      -e "s|\${SMTP_PASSWORD}|${ESCAPED_SMTP_PASS}|g" \
      "${manifest}" | kubectl apply -f -
done

# 10. Apply ServiceMonitor and Grafana Dashboard ConfigMap
echo "Applying Prometheus ServiceMonitor and Grafana Dashboard ConfigMap..."
kubectl apply -f "${ROOT_DIR}/monitoring/servicemonitor.yaml"
kubectl apply -f "${ROOT_DIR}/monitoring/grafana-dashboard-cm.yaml"

# 11. Wait for deployments and StatefulSet
echo "Waiting for PostgreSQL, Backend, and Frontend rollouts..."
kubectl rollout status statefulset/postgres -n meditrack --timeout=300s
kubectl rollout status deployment/meditrack-backend -n meditrack --timeout=300s
kubectl rollout status deployment/meditrack-frontend -n meditrack --timeout=300s

# 12. Fetch Frontend LoadBalancer URL
echo "Waiting for AWS LoadBalancer endpoint for frontend service..."
LB_HOST=""
for _ in $(seq 1 30); do
  LB_HOST="$(kubectl get svc frontend -n meditrack -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"
  if [[ -z "${LB_HOST}" ]]; then
    LB_HOST="$(kubectl get svc frontend -n meditrack -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || true)"
  fi
  if [[ -n "${LB_HOST}" ]]; then
    break
  fi
  sleep 10
done

echo ""
echo "============================================================"
echo " MediTrack Deployment Complete!"
echo "============================================================"
if [[ -n "${LB_HOST}" ]]; then
  echo " Frontend URL : http://${LB_HOST}"
  echo " Health Check : http://${LB_HOST}/health"
  echo " Metrics      : http://${LB_HOST}/metrics"
else
  echo " Frontend LoadBalancer is still provisioning. Check status with:"
  echo "   kubectl get svc frontend -n meditrack"
fi
echo ""
echo " Grafana Dashboard Access (User: admin | Pass: set in monitoring/prometheus-values.yaml):"
echo "   kubectl port-forward -n monitoring svc/kube-prometheus-stack-grafana 3000:80"
echo "   Then open: http://localhost:3000"
echo "============================================================"
