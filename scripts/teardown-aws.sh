#!/usr/bin/env bash
set -euo pipefail

# MediTrack AWS EKS Teardown Script
# Deletes Kubernetes resources, LoadBalancers, EBS volumes, and the EKS cluster
# so AWS billing stops immediately.

AWS_REGION="${AWS_REGION:-eu-north-1}"
CLUSTER_NAME="${CLUSTER_NAME:-meditrack-eks}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "============================================================"
echo " MediTrack AWS EKS Teardown (${AWS_REGION} | ${CLUSTER_NAME})"
echo "============================================================"

for cmd in aws kubectl eksctl helm; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required tool '${cmd}' is not installed or not in PATH." >&2
    exit 1
  fi
done

# Ensure kubeconfig points to the target cluster if it exists
if eksctl get cluster --name "${CLUSTER_NAME}" --region "${AWS_REGION}" >/dev/null 2>&1; then
  aws eks update-kubeconfig --name "${CLUSTER_NAME}" --region "${AWS_REGION}"

  echo "Deleting MediTrack monitoring resources..."
  kubectl delete -f "${ROOT_DIR}/monitoring/servicemonitor.yaml" --ignore-not-found=true || true
  kubectl delete -f "${ROOT_DIR}/monitoring/grafana-dashboard-cm.yaml" --ignore-not-found=true || true

  echo "Deleting MediTrack namespace (including LoadBalancer and PVCs)..."
  kubectl delete namespace meditrack --ignore-not-found=true --wait=true || true

  echo "Uninstalling kube-prometheus-stack Helm release..."
  helm uninstall kube-prometheus-stack -n monitoring || true
  kubectl delete pvc --all -n monitoring --ignore-not-found=true || true
  kubectl delete namespace monitoring --ignore-not-found=true --wait=true || true

  echo "Deleting EKS cluster '${CLUSTER_NAME}' in '${AWS_REGION}'..."
  eksctl delete cluster --name "${CLUSTER_NAME}" --region "${AWS_REGION}" --wait
else
  echo "EKS cluster '${CLUSTER_NAME}' not found in '${AWS_REGION}'."
fi

echo ""
echo "============================================================"
echo " Teardown complete. EKS cluster and LoadBalancers deleted."
echo "============================================================"
echo " Optional: To also delete ECR repositories and images, run:"
echo "   aws ecr delete-repository --repository-name meditrack-backend --region ${AWS_REGION} --force"
echo "   aws ecr delete-repository --repository-name meditrack-frontend --region ${AWS_REGION} --force"
