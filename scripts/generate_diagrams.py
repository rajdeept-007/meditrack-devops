#!/usr/bin/env python3
"""
Generate publication-grade architecture, DFD, ER, flowchart, and Kubernetes observability diagrams
for the MediTrack Academic Project Report at 300 DPI using matplotlib.
"""

import os
os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib_cache")

from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Rectangle, Circle

OUT_DIR = Path(__file__).resolve().parent / "diagrams"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Clinical Blue & Slate Palette
PALETTE = {
    "navy": "#0F2C59",
    "teal": "#0D6E6E",
    "blue": "#1D4ED8",
    "blue_light": "#EFF6FF",
    "blue_border": "#93C5FD",
    "teal_light": "#F0FDFA",
    "teal_border": "#5EEAD4",
    "slate_dark": "#1E293B",
    "slate_mid": "#475569",
    "slate_light": "#F8FAFC",
    "slate_border": "#CBD5E1",
    "amber_bg": "#FFFBEB",
    "amber_border": "#F59E0B",
    "amber_text": "#92400E",
    "red_bg": "#FEF2F2",
    "red_border": "#EF4444",
    "red_text": "#991B1B",
    "green_bg": "#ECFDF5",
    "green_border": "#10B981",
    "green_text": "#065F46",
    "purple_bg": "#F5F3FF",
    "purple_border": "#8B5CF6",
    "purple_text": "#5B21B6",
    "white": "#FFFFFF",
}

plt.rcParams["font.family"] = "DejaVu Sans"


def draw_box(ax, x, y, w, h, title="", body="", bg="#FFFFFF", border="#1D4ED8",
             title_color="#0F2C59", body_color="#334155", title_size=9.5, body_size=7.8,
             lw=1.4, radius=0.015, title_bg=None, linestyle="-", zorder=3):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0.004,rounding_size={radius}",
        facecolor=bg, edgecolor=border, linewidth=lw, linestyle=linestyle, zorder=zorder
    )
    ax.add_patch(box)

    if title and body:
        if title_bg:
            header_h = min(h * 0.30, 0.048)
            hdr = FancyBboxPatch(
                (x, y + h - header_h), w, header_h,
                boxstyle=f"round,pad=0.004,rounding_size={radius * 0.7}",
                facecolor=title_bg, edgecolor=border, linewidth=lw * 0.8, zorder=zorder + 1
            )
            ax.add_patch(hdr)
            ax.text(x + w / 2, y + h - header_h / 2, title,
                    ha="center", va="center", fontsize=title_size, fontweight="bold",
                    color=title_color, zorder=zorder + 2)
            ax.text(x + w / 2, y + (h - header_h) / 2, body,
                    ha="center", va="center", fontsize=body_size, color=body_color,
                    linespacing=1.28, zorder=zorder + 2)
        else:
            ax.text(x + w / 2, y + h * 0.67, title,
                    ha="center", va="center", fontsize=title_size, fontweight="bold",
                    color=title_color, zorder=zorder + 2)
            ax.text(x + w / 2, y + h * 0.30, body,
                    ha="center", va="center", fontsize=body_size, color=body_color,
                    linespacing=1.25, zorder=zorder + 2)
    elif title:
        ax.text(x + w / 2, y + h / 2, title,
                ha="center", va="center", fontsize=title_size, fontweight="bold",
                color=title_color, linespacing=1.2, zorder=zorder + 2)
    return box


def draw_arrow(ax, p1, p2, label="", color="#334155", lw=1.3, rad=0.0,
               label_pos=0.5, label_offset=(0, 0.014), style="-|>", ls="-",
               fontsize=7.3, zorder=4):
    arr = FancyArrowPatch(
        p1, p2,
        connectionstyle=f"arc3,rad={rad}",
        arrowstyle=style,
        mutation_scale=12,
        linewidth=lw,
        linestyle=ls,
        color=color,
        zorder=zorder,
    )
    ax.add_patch(arr)
    if label:
        mx = p1[0] + (p2[0] - p1[0]) * label_pos + label_offset[0]
        my = p1[1] + (p2[1] - p1[1]) * label_pos + label_offset[1]
        ax.text(
            mx, my, label, ha="center", va="center", fontsize=fontsize,
            color=color, fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.18", facecolor="#FFFFFF", edgecolor="none", alpha=0.88),
            zorder=zorder + 1,
        )


def generate_fig1_architecture():
    fig, ax = plt.subplots(figsize=(11.5, 7.2), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    # Title banner
    ax.text(0.5, 0.965, "MediTrack Cloud-Native System Architecture (Amazon EKS · eu-north-1)",
            ha="center", va="center", fontsize=12.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.935, "Kubernetes v1.37  |  2x m7i-flex.large Managed Nodes  |  Multi-Namespace Isolation (meditrack + monitoring)",
            ha="center", va="center", fontsize=8.5, color=PALETTE["slate_mid"])

    # Left: Users & LoadBalancer
    draw_box(ax, 0.025, 0.67, 0.17, 0.17,
             title="Clinical Staff Clients",
             body="Admin, Pharmacist, Viewer\nReact 18 SPA (Axios + JWT)\nPort 80 / HTTPS Browser",
             bg=PALETTE["slate_light"], border=PALETTE["slate_dark"], title_bg="#E2E8F0")

    draw_box(ax, 0.025, 0.42, 0.17, 0.14,
             title="AWS LoadBalancer",
             body="Service: frontend\nType: LoadBalancer (:80)\nELB Ingress Hostname",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"],
             title_color=PALETTE["amber_text"], title_bg="#FEF3C7")

    draw_box(ax, 0.025, 0.14, 0.17, 0.18,
             title="Amazon ECR",
             body="eu-north-1 Registry\nmeditrack-frontend:latest\nmeditrack-backend:latest\n(linux/amd64 multi-stage)",
             bg=PALETTE["purple_bg"], border=PALETTE["purple_border"],
             title_color=PALETTE["purple_text"], title_bg="#EDE9FE")

    # Main EKS Container Boundary
    eks_outer = FancyBboxPatch(
        (0.23, 0.05), 0.745, 0.85,
        boxstyle="round,pad=0.006,rounding_size=0.015",
        facecolor="#F8FAFC", edgecolor=PALETTE["navy"], linewidth=1.8, linestyle="--", zorder=1
    )
    ax.add_patch(eks_outer)
    ax.text(0.245, 0.88, "Amazon EKS Cluster: meditrack-eks (Kubernetes 1.37 | OIDC + EBS CSI Driver + gp3 StorageClass)",
            ha="left", va="center", fontsize=9.0, fontweight="bold", color=PALETTE["navy"], zorder=2)

    # Namespace: meditrack
    ns_med = FancyBboxPatch(
        (0.25, 0.36), 0.705, 0.49,
        boxstyle="round,pad=0.005,rounding_size=0.012",
        facecolor="#FFFFFF", edgecolor=PALETTE["blue"], linewidth=1.4, zorder=2
    )
    ax.add_patch(ns_med)
    ax.text(0.265, 0.83, "Namespace: meditrack", ha="left", va="center",
            fontsize=8.8, fontweight="bold", color=PALETTE["blue"], zorder=3)

    # Frontend Deployment
    draw_box(ax, 0.27, 0.61, 0.20, 0.18,
             title="meditrack-frontend",
             body="Deployment (2 Replicas)\nNginx 1.27 Alpine (:80)\nServes React 18 dist/\nProxy /api/, /metrics, /health\nCPU: 100m-250m | Mem: 128-256Mi",
             bg=PALETTE["teal_light"], border=PALETTE["teal"],
             title_color=PALETTE["teal"], title_bg="#CCFBF1", body_size=7.3)

    # Backend Deployment + HPA
    draw_box(ax, 0.52, 0.59, 0.22, 0.21,
             title="meditrack-backend",
             body="Deployment (2 Replicas, HPA 1-4)\nFastAPI + Uvicorn (:8000)\nInit: wait-for-postgres (busybox)\nAlembic Auto-Migrate on Boot\nAPScheduler + pg_advisory_lock\nCPU: 200m-500m | Mem: 256-512Mi",
             bg=PALETTE["blue_light"], border=PALETTE["blue"],
             title_color=PALETTE["navy"], title_bg="#DBEAFE", body_size=7.1)

    draw_box(ax, 0.535, 0.42, 0.19, 0.11,
             title="HPA (autoscaling/v2)",
             body="meditrack-backend-hpa\nMin: 1 | Max: 4 Replicas\nTarget CPU: 70% Utilization",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"],
             title_color=PALETTE["amber_text"], title_bg="#FEF3C7", body_size=7.3)

    # PostgreSQL StatefulSet + EBS PVC
    draw_box(ax, 0.27, 0.39, 0.20, 0.16,
             title="PostgreSQL 16 StatefulSet",
             body="postgres:16-alpine (:5432)\nClusterIP Service: postgres\n10Gi gp3 EBS PVC (pgdata)\nasyncpg Pool (size 10, max 20)",
             bg=PALETTE["green_bg"], border=PALETTE["green_border"],
             title_color=PALETTE["green_text"], title_bg="#D1FAE5", body_size=7.3)

    # External APIs inside right column of meditrack / external
    draw_box(ax, 0.775, 0.66, 0.16, 0.13,
             title="OpenFDA Drug API",
             body="api.fda.gov/drug/label.json\nhttpx AsyncClient (3.5s)\nBrand/Salt/Storage Lookup",
             bg=PALETTE["slate_light"], border=PALETTE["slate_mid"],
             title_bg="#E2E8F0", body_size=7.1)

    draw_box(ax, 0.775, 0.45, 0.16, 0.15,
             title="Gmail SMTP Service",
             body="smtp.gmail.com:587\nSTARTTLS + App Password\nHTML/Text Alert Digest\nvia BackgroundTasks",
             bg=PALETTE["red_bg"], border=PALETTE["red_border"],
             title_color=PALETTE["red_text"], title_bg="#FEE2E2", body_size=7.1)

    # Namespace: monitoring
    ns_mon = FancyBboxPatch(
        (0.25, 0.08), 0.705, 0.24,
        boxstyle="round,pad=0.005,rounding_size=0.012",
        facecolor="#FFFFFF", edgecolor=PALETTE["purple_border"], linewidth=1.4, zorder=2
    )
    ax.add_patch(ns_mon)
    ax.text(0.265, 0.295, "Namespace: monitoring (Helm: kube-prometheus-stack)", ha="left", va="center",
            fontsize=8.8, fontweight="bold", color=PALETTE["purple_text"], zorder=3)

    draw_box(ax, 0.27, 0.105, 0.20, 0.155,
             title="ServiceMonitor CRD",
             body="meditrack-backend\nNamespace: meditrack\nPath: /metrics (15s interval)\nTimeout: 10s",
             bg=PALETTE["purple_bg"], border=PALETTE["purple_border"],
             title_color=PALETTE["purple_text"], title_bg="#EDE9FE", body_size=7.3)

    draw_box(ax, 0.51, 0.105, 0.20, 0.155,
             title="Prometheus TSDB",
             body="Retention: 15 Days\n10Gi gp3 EBS PVC\nScrapes HTTP & 7 Domain\nInventory/Alert Gauges",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"],
             title_color=PALETTE["amber_text"], title_bg="#FEF3C7", body_size=7.3)

    draw_box(ax, 0.75, 0.105, 0.185, 0.155,
             title="Grafana Observability",
             body="5Gi gp3 EBS PVC\nConfigMap Sidecar Auto-Load\n10-Panel Dashboard\nPort-Forward :3000 -> :80",
             bg=PALETTE["teal_light"], border=PALETTE["teal"],
             title_color=PALETTE["teal"], title_bg="#CCFBF1", body_size=7.2)

    # Arrows
    draw_arrow(ax, (0.11, 0.67), (0.11, 0.56), label="HTTPS/HTTP", label_offset=(-0.052, 0.0))
    draw_arrow(ax, (0.195, 0.49), (0.27, 0.69), label=":80 Traffic", rad=-0.12, label_offset=(0.015, 0.045))
    draw_arrow(ax, (0.47, 0.70), (0.52, 0.70), label="/api/*", label_offset=(0, 0.02))
    draw_arrow(ax, (0.52, 0.62), (0.47, 0.49), label="SQLAlchemy\nasyncpg :5432", rad=0.1, label_offset=(-0.035, 0.022))
    draw_arrow(ax, (0.63, 0.53), (0.63, 0.59), label="Scales", style="<|-|>", color=PALETTE["amber_text"], label_offset=(0.045, 0.0))
    draw_arrow(ax, (0.74, 0.72), (0.775, 0.72), label="HTTPS", label_offset=(0.0, 0.02))
    draw_arrow(ax, (0.74, 0.63), (0.775, 0.53), label="STARTTLS", label_offset=(0.028, 0.02), color=PALETTE["red_text"])
    draw_arrow(ax, (0.525, 0.59), (0.42, 0.26), label="/metrics scrape", ls="--", color=PALETTE["purple_text"], rad=-0.06, label_pos=0.62, label_offset=(0.055, 0.015))
    draw_arrow(ax, (0.47, 0.18), (0.51, 0.18), label="Scrapes", color=PALETTE["purple_text"], label_offset=(0.0, 0.022))
    draw_arrow(ax, (0.71, 0.18), (0.75, 0.18), label="PromQL", color=PALETTE["teal"], label_offset=(0.0, 0.022))
    draw_arrow(ax, (0.195, 0.22), (0.27, 0.64), label="Pull Images", ls=":", color=PALETTE["purple_text"], rad=-0.10, label_pos=0.32, label_offset=(-0.018, 0.0))

    plt.tight_layout(pad=0.3)
    fig.savefig(OUT_DIR / "fig1_system_architecture.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_fig2_dfd():
    fig, ax = plt.subplots(figsize=(11.5, 7.2), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    ax.text(0.5, 0.965, "Level-1 Data Flow Diagram (DFD) — MediTrack Pharmacy Inventory & Alerting",
            ha="center", va="center", fontsize=12.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.935, "Processes (1.0 - 6.0), External Entities, and Persistent PostgreSQL Data Stores (D1 - D5)",
            ha="center", va="center", fontsize=8.5, color=PALETTE["slate_mid"])

    def draw_datastore(ax_obj, x, y, w, h, code, name):
        # Open-ended right side rectangle
        ax_obj.plot([x, x + w], [y + h, y + h], color=PALETTE["teal"], lw=1.6, zorder=3)
        ax_obj.plot([x, x + w], [y, y], color=PALETTE["teal"], lw=1.6, zorder=3)
        ax_obj.plot([x, x], [y, y + h], color=PALETTE["teal"], lw=1.6, zorder=3)
        ax_obj.plot([x + 0.038, x + 0.038], [y, y + h], color=PALETTE["teal"], lw=1.2, zorder=3)
        rect = Rectangle((x, y), w, h, facecolor=PALETTE["teal_light"], edgecolor="none", zorder=2)
        ax_obj.add_patch(rect)
        ax_obj.text(x + 0.019, y + h / 2, code, ha="center", va="center", fontsize=8.5,
                    fontweight="bold", color=PALETTE["teal"], zorder=4)
        ax_obj.text(x + 0.045 + (w - 0.045) / 2, y + h / 2, name, ha="center", va="center",
                    fontsize=8.0, fontweight="bold", color=PALETTE["slate_dark"], zorder=4)

    # External Entities (Left & Right)
    draw_box(ax, 0.02, 0.74, 0.16, 0.11, title="Staff / Admin\nPharmacist",
             bg=PALETTE["slate_light"], border=PALETTE["slate_dark"], title_size=9, radius=0.004)
    draw_box(ax, 0.02, 0.45, 0.16, 0.11, title="Patient / Ward\n(POS Counter)",
             bg=PALETTE["slate_light"], border=PALETTE["slate_dark"], title_size=9, radius=0.004)
    draw_box(ax, 0.02, 0.14, 0.16, 0.11, title="OpenFDA Drug\nLabel API",
             bg=PALETTE["slate_light"], border=PALETTE["slate_mid"], title_size=9, radius=0.004)

    draw_box(ax, 0.82, 0.62, 0.16, 0.11, title="Gmail SMTP\nAlert Server",
             bg=PALETTE["red_bg"], border=PALETTE["red_border"], title_color=PALETTE["red_text"], title_size=9, radius=0.004)
    draw_box(ax, 0.82, 0.20, 0.16, 0.11, title="Prometheus &\nGrafana Stack",
             bg=PALETTE["purple_bg"], border=PALETTE["purple_border"], title_color=PALETTE["purple_text"], title_size=9, radius=0.004)

    # Processes (Center-left and Center-right)
    draw_box(ax, 0.26, 0.73, 0.19, 0.12,
             title="1.0 Auth & RBAC",
             body="JWT Access/Refresh\nbcrypt & Role Guards",
             bg=PALETTE["blue_light"], border=PALETTE["blue"], radius=0.03)

    draw_box(ax, 0.26, 0.13, 0.19, 0.12,
             title="2.0 Formulary & CSV",
             body="Medicine CRUD, Batch\nImport & OpenFDA Sync",
             bg=PALETTE["blue_light"], border=PALETTE["blue"], radius=0.03)

    draw_box(ax, 0.26, 0.43, 0.19, 0.13,
             title="3.0 FEFO Dispensing",
             body="Earliest-Expiry Batch\nDeduction & Billing",
             bg=PALETTE["blue_light"], border=PALETTE["blue"], radius=0.03)

    draw_box(ax, 0.525, 0.43, 0.195, 0.13,
             title="4.0 Alert & Reorder",
             body="Threshold Check, Expiry\nScan & Reorder State",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"],
             title_color=PALETTE["amber_text"], radius=0.03)

    draw_box(ax, 0.525, 0.62, 0.195, 0.11,
             title="5.0 Email Dispatcher",
             body="HTML/Text Digest via\nBackgroundTasks",
             bg=PALETTE["red_bg"], border=PALETTE["red_border"],
             title_color=PALETTE["red_text"], radius=0.03)

    draw_box(ax, 0.525, 0.19, 0.195, 0.12,
             title="6.0 Telemetry Export",
             body="HTTP Histogram & 7\nDomain Gauge Metrics",
             bg=PALETTE["purple_bg"], border=PALETTE["purple_border"],
             title_color=PALETTE["purple_text"], radius=0.03)

    # Data Stores (Center)
    draw_datastore(ax, 0.53, 0.80, 0.21, 0.065, "D1", "users (RBAC)")
    draw_datastore(ax, 0.25, 0.295, 0.21, 0.065, "D2", "medicines & expiry_dates")
    draw_datastore(ax, 0.53, 0.055, 0.22, 0.065, "D3", "stock_levels & stock_history")
    draw_datastore(ax, 0.25, 0.595, 0.21, 0.065, "D4", "customer_orders & payments")
    draw_datastore(ax, 0.775, 0.46, 0.205, 0.065, "D5", "alerts & reorders")

    # Flows
    draw_arrow(ax, (0.18, 0.795), (0.26, 0.795), label="Credentials", label_offset=(0, 0.02))
    draw_arrow(ax, (0.45, 0.82), (0.53, 0.82), label="Verify Role", label_offset=(0, 0.02))
    draw_arrow(ax, (0.18, 0.75), (0.26, 0.23), label="CSV / Drug Edits", rad=0.04, label_pos=0.30, label_offset=(-0.005, 0.0))
    draw_arrow(ax, (0.18, 0.19), (0.26, 0.19), label="Drug Label", label_offset=(0, 0.02))
    draw_arrow(ax, (0.355, 0.25), (0.355, 0.295), label="Write Lots", label_offset=(0.045, 0.0))
    draw_arrow(ax, (0.355, 0.43), (0.355, 0.36), label="Sort/Deduct", style="<|-|>", label_offset=(0.055, 0.0))
    draw_arrow(ax, (0.18, 0.50), (0.26, 0.50), label="Rx / Qty", label_offset=(0, 0.02))
    draw_arrow(ax, (0.355, 0.56), (0.355, 0.595), label="Order/Txn", label_offset=(0.045, 0.0))
    draw_arrow(ax, (0.45, 0.495), (0.525, 0.495), label="New Stock Qty", label_offset=(0, 0.022))
    draw_arrow(ax, (0.45, 0.15), (0.53, 0.09), label="Audit Trail", label_offset=(-0.01, -0.02))
    draw_arrow(ax, (0.625, 0.43), (0.625, 0.31), label="Query Stock", style="<|-|>", label_offset=(0.05, 0.0))
    draw_arrow(ax, (0.72, 0.49), (0.775, 0.49), label="Log", label_offset=(0.0, 0.022))
    draw_arrow(ax, (0.625, 0.56), (0.625, 0.62), label="Alert Payload", label_offset=(0.06, 0.0))
    draw_arrow(ax, (0.72, 0.675), (0.82, 0.675), label="STARTTLS", color=PALETTE["red_text"], label_offset=(0, 0.02))
    draw_arrow(ax, (0.64, 0.12), (0.64, 0.19), label="DB Counts", label_offset=(0.045, 0.0))
    draw_arrow(ax, (0.72, 0.25), (0.82, 0.25), label="/metrics (15s)", color=PALETTE["purple_text"], label_offset=(0, 0.022))

    plt.tight_layout(pad=0.3)
    fig.savefig(OUT_DIR / "fig2_dfd_level1.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_fig3_er():
    fig, ax = plt.subplots(figsize=(11.5, 7.6), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    ax.text(0.5, 0.968, "Entity-Relationship (ER) Diagram — MediTrack PostgreSQL 16 Schema",
            ha="center", va="center", fontsize=12.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.940, "10 Normalized SQLAlchemy ORM Tables (UUIDv4 Primary Keys, Foreign-Key Constraints, Immutable Audit Trail)",
            ha="center", va="center", fontsize=8.5, color=PALETTE["slate_mid"])

    def draw_entity(x, y, w, h, name, fields, color=PALETTE["blue"], hdr_bg="#DBEAFE"):
        box = FancyBboxPatch(
            (x, y), w, h,
            boxstyle="round,pad=0.002,rounding_size=0.01",
            facecolor="#FFFFFF", edgecolor=color, linewidth=1.4, zorder=3
        )
        ax.add_patch(box)
        hdr_h = 0.032
        hdr = FancyBboxPatch(
            (x, y + h - hdr_h), w, hdr_h,
            boxstyle="round,pad=0.002,rounding_size=0.008",
            facecolor=hdr_bg, edgecolor=color, linewidth=1.2, zorder=4
        )
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - hdr_h / 2, name, ha="center", va="center",
                fontsize=8.5, fontweight="bold", color=PALETTE["navy"], zorder=5)
        ax.text(x + 0.008, y + h - hdr_h - 0.01, "\n".join(fields),
                ha="left", va="top", fontsize=6.8, color=PALETTE["slate_dark"],
                family="DejaVu Sans Mono", linespacing=1.24, zorder=5)

    # Top row
    draw_entity(0.03, 0.67, 0.21, 0.21, "users", [
        "PK id (UUID)",
        "   name, email (UQ)",
        "   password_hash",
        "   role (admin/pharm/view)",
        "   department, employee_id",
        "   email_notifications",
        "   is_active, created_at"
    ], color=PALETTE["slate_dark"], hdr_bg="#E2E8F0")

    draw_entity(0.37, 0.56, 0.24, 0.33, "medicines", [
        "PK id (UUID)",
        "   name, generic_name",
        "   category, department",
        "   dosage, unit, unit_price",
        "   supplier_name, contact",
        "   min_threshold (int)",
        "   schedule_type (OTC/H/H1)",
        "   batch_number, storage_req",
        "   is_active, created_at",
        "FK created_by -> users.id"
    ], color=PALETTE["blue"], hdr_bg="#DBEAFE")

    draw_entity(0.73, 0.71, 0.24, 0.18, "stock_levels", [
        "PK id (UUID)",
        "FK medicine_id (UQ)",
        "   quantity (int >= 0)",
        "FK updated_by -> users.id",
        "   updated_at"
    ], color=PALETTE["teal"], hdr_bg="#CCFBF1")

    draw_entity(0.73, 0.47, 0.24, 0.20, "stock_history", [
        "PK id (UUID)",
        "FK medicine_id -> med",
        "   old_qty, new_qty",
        "   change_reason, notes",
        "FK changed_by -> users.id",
        "   changed_at"
    ], color=PALETTE["teal"], hdr_bg="#CCFBF1")

    # Middle-left & bottom-left: POS entities
    draw_entity(0.03, 0.36, 0.22, 0.22, "customers", [
        "PK id (UUID)",
        "   customer_code (UQ)",
        "   uhid, patient_type",
        "   ward_department",
        "   full_name, email",
        "   phone, address",
        "   created_at"
    ], color=PALETTE["purple_border"], hdr_bg="#EDE9FE")

    draw_entity(0.03, 0.04, 0.25, 0.26, "customer_orders", [
        "PK id (UUID)",
        "   order_code (UQ #ORD)",
        "FK customer_id -> cust",
        "   uhid, patient_type",
        "   doctor_name, ward_dept",
        "   items_json (FEFO batches)",
        "   total_amount, order_status",
        "   payment_status, created_at"
    ], color=PALETTE["purple_border"], hdr_bg="#EDE9FE")

    draw_entity(0.32, 0.04, 0.22, 0.20, "payments", [
        "PK id (UUID)",
        "   transaction_code (#TXN)",
        "FK order_id -> orders.id",
        "FK customer_id -> cust.id",
        "   amount, status",
        "   payment_method, created_at"
    ], color=PALETTE["purple_border"], hdr_bg="#EDE9FE")

    # Bottom-center & right: Batch, Alert, Reorder
    draw_entity(0.37, 0.30, 0.24, 0.19, "expiry_dates", [
        "PK id (UUID)",
        "FK medicine_id -> med.id",
        "   batch_number, quantity",
        "   expiry_date (DATE)",
        "FK added_by -> users.id",
        "   added_at"
    ], color=PALETTE["green_border"], hdr_bg="#D1FAE5")

    draw_entity(0.73, 0.24, 0.24, 0.19, "alerts", [
        "PK id (UUID)",
        "FK medicine_id -> med.id",
        "   alert_type, severity",
        "   message, is_active",
        "FK acknowledged_by -> users",
        "   triggered_at, ack_at"
    ], color=PALETTE["red_border"], hdr_bg="#FEE2E2")

    draw_entity(0.73, 0.03, 0.24, 0.18, "reorder_requests", [
        "PK id (UUID)",
        "FK medicine_id -> med.id",
        "   requested_qty, curr_stock",
        "   status (FSM), priority",
        "   ordered_at, expected_date"
    ], color=PALETTE["amber_border"], hdr_bg="#FEF3C7")

    # Relationship lines
    draw_arrow(ax, (0.24, 0.78), (0.37, 0.78), label="1 : N", style="-", label_offset=(0, 0.015))
    draw_arrow(ax, (0.61, 0.79), (0.73, 0.79), label="1 : 1", style="-", color=PALETTE["teal"], label_offset=(0, 0.015))
    draw_arrow(ax, (0.61, 0.64), (0.73, 0.58), label="1 : N", style="-", color=PALETTE["teal"], label_offset=(0, 0.018))
    draw_arrow(ax, (0.49, 0.56), (0.49, 0.49), label="1 : N", style="-", color=PALETTE["green_text"], label_offset=(0.035, 0))
    draw_arrow(ax, (0.61, 0.58), (0.73, 0.35), label="1 : N", style="-", color=PALETTE["red_text"], rad=-0.12, label_offset=(0.02, 0.015))
    draw_arrow(ax, (0.61, 0.56), (0.73, 0.14), label="1 : N", style="-", color=PALETTE["amber_text"], rad=-0.22, label_offset=(-0.02, -0.02))
    draw_arrow(ax, (0.14, 0.36), (0.14, 0.30), label="1 : N", style="-", color=PALETTE["purple_text"], label_offset=(0.035, 0))
    draw_arrow(ax, (0.28, 0.14), (0.32, 0.14), label="1 : N", style="-", color=PALETTE["purple_text"], label_offset=(0, 0.02))
    draw_arrow(ax, (0.25, 0.42), (0.37, 0.24), label="1 : N", style="-", color=PALETTE["purple_text"], rad=0.1, label_offset=(0.01, 0.015))

    plt.tight_layout(pad=0.3)
    fig.savefig(OUT_DIR / "fig3_er_diagram.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_fig4_flowchart():
    fig, ax = plt.subplots(figsize=(11.5, 7.6), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    ax.text(0.5, 0.968, "Control Flow: FEFO Batch Allocation & Automated Gmail SMTP Alerting",
            ha="center", va="center", fontsize=12.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.940, "Left Lane: Atomic Order Dispensing (services/order.py)   |   Right Lane: Alert Escalation & SMTP Dispatch (services/alert.py + email.py)",
            ha="center", va="center", fontsize=8.3, color=PALETTE["slate_mid"])

    # Swimlane backgrounds
    lane_l = FancyBboxPatch((0.02, 0.04), 0.46, 0.87, boxstyle="round,pad=0.004,rounding_size=0.012",
                            facecolor="#F8FAFC", edgecolor=PALETTE["blue_border"], lw=1.3, zorder=1)
    lane_r = FancyBboxPatch((0.52, 0.04), 0.46, 0.87, boxstyle="round,pad=0.004,rounding_size=0.012",
                            facecolor="#FFFBEB", edgecolor=PALETTE["amber_border"], lw=1.3, zorder=1)
    ax.add_patch(lane_l)
    ax.add_patch(lane_r)
    ax.text(0.25, 0.888, "A. FEFO Multi-Batch Dispensing Flow", ha="center", va="center",
            fontsize=9.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.75, 0.888, "B. Threshold Evaluation & Gmail SMTP Pipeline", ha="center", va="center",
            fontsize=9.5, fontweight="bold", color=PALETTE["amber_text"])

    # Left lane steps
    draw_box(ax, 0.11, 0.80, 0.28, 0.055, title="START: POST /api/orders/",
             bg=PALETTE["navy"], border=PALETTE["navy"], title_color="#FFFFFF", radius=0.025)
    draw_box(ax, 0.06, 0.70, 0.38, 0.068,
             title="Validate Order, Payment & Schedule Guard",
             body="Require Doctor Name if schedule_type in {Schedule H1, Narcotic}",
             bg="#FFFFFF", border=PALETTE["blue"], body_size=7.1)
    draw_box(ax, 0.06, 0.59, 0.38, 0.068,
             title="Check Stock Availability (stock_levels)",
             body="If current_qty < req_qty -> Rollback & HTTP 400",
             bg="#FFFFFF", border=PALETTE["blue"], body_size=7.1)
    draw_box(ax, 0.06, 0.47, 0.38, 0.082,
             title="FEFO Batch Selection (expiry_dates)",
             body="Filter batch.quantity > 0; Sort by expiry_date ASC\nLoop batches: take = min(batch.qty, remaining)",
             bg=PALETTE["teal_light"], border=PALETTE["teal"], title_color=PALETTE["teal"], body_size=7.2)
    draw_box(ax, 0.06, 0.35, 0.38, 0.082,
             title="Persist Atomic Transaction Records",
             body="Update stock_levels, insert StockHistory (batch_used),\nCustomerOrder (#ORD) & Payment (#TXN)",
             bg="#FFFFFF", border=PALETTE["blue"], body_size=7.1)
    draw_box(ax, 0.06, 0.22, 0.38, 0.080,
             title="Trigger Post-Dispense Surveillance",
             body="Call check_and_generate_stock_alerts_and_reorders()\nfor each modified medicine_id",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"], title_color=PALETTE["amber_text"], body_size=7.1)
    draw_box(ax, 0.11, 0.08, 0.28, 0.060, title="Commit & Return OrderResponse",
             bg=PALETTE["green_bg"], border=PALETTE["green_border"], title_color=PALETTE["green_text"], radius=0.025)

    # Right lane steps
    draw_box(ax, 0.57, 0.78, 0.36, 0.075,
             title="Evaluate new_qty vs min_threshold",
             body="critical_threshold = threshold // 2\nQuery all existing low_stock alerts (active + ack)",
             bg="#FFFFFF", border=PALETTE["amber_border"], title_color=PALETTE["amber_text"], body_size=7.1)
    draw_box(ax, 0.55, 0.625, 0.40, 0.118,
             title="Severity & Deduplication Rules",
             body="qty == 0 -> CRITICAL (OUT OF STOCK)\nqty <= crit_th -> CRITICAL (escalate warning)\nqty <= threshold -> WARNING (if none exists)\nqty > threshold -> Deactivate active alerts",
             bg=PALETTE["red_bg"], border=PALETTE["red_border"], title_color=PALETTE["red_text"],
             title_bg="#FEE2E2", body_size=6.9)
    draw_box(ax, 0.57, 0.50, 0.36, 0.090,
             title="Auto-Create ReorderRequest",
             body="If qty <= threshold and no pending/ordered request:\nrec_qty = max(threshold * 3, 50); status = 'pending'",
             bg="#FFFFFF", border=PALETTE["amber_border"], title_color=PALETTE["amber_text"], body_size=7.1)
    draw_box(ax, 0.57, 0.36, 0.36, 0.090,
             title="Snapshot Payload Pre-Commit",
             body="prepare_alert_email_payload() serializes alert dicts,\nsalt, stock, earliest batch & reorder status",
             bg="#FFFFFF", border=PALETTE["blue"], body_size=7.1)
    draw_box(ax, 0.57, 0.22, 0.36, 0.090,
             title="Async SMTP Dispatch (Post-Commit)",
             body="BackgroundTasks -> asyncio.to_thread(_send_smtp_sync)\nsmtp.gmail.com:587 (EHLO -> STARTTLS -> Login)",
             bg=PALETTE["teal_light"], border=PALETTE["teal"], title_color=PALETTE["teal"], body_size=7.0)
    draw_box(ax, 0.60, 0.08, 0.30, 0.060, title="END: HTML + Text Digest Delivered",
             bg=PALETTE["green_bg"], border=PALETTE["green_border"], title_color=PALETTE["green_text"], radius=0.025)

    # Arrows Left
    draw_arrow(ax, (0.25, 0.80), (0.25, 0.768))
    draw_arrow(ax, (0.25, 0.70), (0.25, 0.658))
    draw_arrow(ax, (0.25, 0.59), (0.25, 0.552))
    draw_arrow(ax, (0.25, 0.47), (0.25, 0.432))
    draw_arrow(ax, (0.25, 0.35), (0.25, 0.300))
    draw_arrow(ax, (0.25, 0.22), (0.25, 0.140), label="No Alerts / Done", label_offset=(0.065, 0))

    # Cross-lane connector
    draw_arrow(ax, (0.44, 0.26), (0.57, 0.815), label="Evaluate\nAlerts", color=PALETTE["amber_text"],
               rad=-0.16, label_pos=0.45, label_offset=(-0.03, 0.02))

    # Arrows Right
    draw_arrow(ax, (0.75, 0.78), (0.75, 0.743), color=PALETTE["amber_text"])
    draw_arrow(ax, (0.75, 0.625), (0.75, 0.590), color=PALETTE["red_text"])
    draw_arrow(ax, (0.75, 0.50), (0.75, 0.450), color=PALETTE["amber_text"])
    draw_arrow(ax, (0.75, 0.36), (0.75, 0.310), color=PALETTE["blue"])
    draw_arrow(ax, (0.75, 0.22), (0.75, 0.140), color=PALETTE["teal"])

    plt.tight_layout(pad=0.3)
    fig.savefig(OUT_DIR / "fig4_fefo_alert_flowchart.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_fig5_k8s_observability():
    fig, ax = plt.subplots(figsize=(11.5, 6.8), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    ax.text(0.5, 0.965, "Kubernetes Pod Topology & Prometheus-Grafana Observability Pipeline",
            ha="center", va="center", fontsize=12.5, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.935, "Autoscaling (HPA v2), Middleware Instrumentation (/metrics), ServiceMonitor Discovery & 10-Panel Grafana Dashboard",
            ha="center", va="center", fontsize=8.4, color=PALETTE["slate_mid"])

    # Left: Backend Pods & HPA
    pod_grp = FancyBboxPatch((0.025, 0.34), 0.42, 0.55, boxstyle="round,pad=0.005,rounding_size=0.012",
                             facecolor="#F8FAFC", edgecolor=PALETTE["blue"], lw=1.5, zorder=1)
    ax.add_patch(pod_grp)
    ax.text(0.04, 0.865, "Namespace: meditrack (HPA-Managed Workload)", ha="left", va="center",
            fontsize=8.8, fontweight="bold", color=PALETTE["blue"])

    draw_box(ax, 0.045, 0.62, 0.38, 0.21,
             title="Pod: meditrack-backend-0..N (Replicas: 2, HPA: 1-4)",
             body="InitContainer: busybox:1.36 -> nc -z postgres 5432\nContainer: FastAPI + Uvicorn (:8000) | Probes: GET /health\nMiddleware: PrometheusMiddleware (HTTP Counter + Histogram)\nMetrics Endpoint: GET /metrics -> update_domain_metrics(db)",
             bg=PALETTE["blue_light"], border=PALETTE["blue"], title_bg="#DBEAFE", body_size=7.2)

    draw_box(ax, 0.045, 0.48, 0.18, 0.10,
             title="ClusterIP Service",
             body="backend:8000\napp: meditrack-backend",
             bg=PALETTE["teal_light"], border=PALETTE["teal"], title_color=PALETTE["teal"], body_size=7.2)

    draw_box(ax, 0.245, 0.48, 0.18, 0.10,
             title="HPA Controller (v2)",
             body="Target: 70% CPU\nScale Range: 1 - 4 Pods",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"], title_color=PALETTE["amber_text"], body_size=7.2)

    draw_box(ax, 0.045, 0.36, 0.38, 0.09,
             title="PostgreSQL 16 StatefulSet (postgres:5432)",
             body="10Gi gp3 EBS PVC | pg_try_advisory_lock(948271) for Scheduler",
             bg=PALETTE["green_bg"], border=PALETTE["green_border"], title_color=PALETTE["green_text"], body_size=7.2)

    # Bottom-left: Exposed Metrics Box
    draw_box(ax, 0.025, 0.05, 0.42, 0.24,
             title="Prometheus Metric Families Exposed at /metrics",
             body="HTTP Telemetry:\n  * meditrack_http_requests_total{method, endpoint, status}\n  * meditrack_http_request_duration_seconds_bucket\nClinical Domain Gauges:\n  * meditrack_total_medicines  |  meditrack_total_stock_units\n  * meditrack_critical_stock_count  |  meditrack_warning_stock_count\n  * meditrack_active_alerts_critical  |  _warning  |  meditrack_pending_reorders",
             bg="#FFFFFF", border=PALETTE["slate_dark"], title_bg="#E2E8F0", body_size=6.8)

    # Right: Monitoring Namespace
    mon_grp = FancyBboxPatch((0.49, 0.05), 0.485, 0.84, boxstyle="round,pad=0.005,rounding_size=0.012",
                             facecolor="#FAF5FF", edgecolor=PALETTE["purple_border"], lw=1.5, zorder=1)
    ax.add_patch(mon_grp)
    ax.text(0.505, 0.865, "Namespace: monitoring (kube-prometheus-stack)", ha="left", va="center",
            fontsize=8.8, fontweight="bold", color=PALETTE["purple_text"])

    draw_box(ax, 0.515, 0.69, 0.435, 0.14,
             title="ServiceMonitor CRD (meditrack-backend)",
             body="Selector: app=meditrack-backend | Namespace: meditrack\nScrape Interval: 15s | Scrape Timeout: 10s | Port: http (/metrics)",
             bg="#FFFFFF", border=PALETTE["purple_border"], title_color=PALETTE["purple_text"], title_bg="#EDE9FE", body_size=7.3)

    draw_box(ax, 0.515, 0.48, 0.435, 0.15,
             title="Prometheus Server & TSDB",
             body="serviceMonitorSelectorNilUsesHelmValues: false\nStorage: 10Gi gp3 EBS PVC | Retention: 15 Days\nEvaluates rate([5m]) & histogram_quantile(0.95, ...)",
             bg=PALETTE["amber_bg"], border=PALETTE["amber_border"], title_color=PALETTE["amber_text"], title_bg="#FEF3C7", body_size=7.3)

    draw_box(ax, 0.515, 0.08, 0.435, 0.34,
             title="Grafana: MediTrack Pharmacy & API Observability",
             body="Provisioning: ConfigMap Sidecar (grafana_dashboard: '1') | 5Gi gp3 PVC\nAuto-Refresh: 15s | UID: meditrack-observability\n\nRow 1 — Pharmacy Inventory & Clinical Operations (7 Stat Panels):\n  Total Medicines, Total Stock Units, Critical/Warning Stock,\n  Active Critical/Warning Alerts, Pending Reorders\n\nRow 2 — API Traffic & Performance (3 Time-Series Panels):\n  HTTP Request Rate (5m), HTTP P95 Latency (5m),\n  Alerts / Stock Warnings / Pending Reorders Over Time",
             bg=PALETTE["teal_light"], border=PALETTE["teal"], title_color=PALETTE["teal"], title_bg="#CCFBF1", body_size=7.1)

    # Arrows
    draw_arrow(ax, (0.135, 0.62), (0.135, 0.58), style="<|-|>")
    draw_arrow(ax, (0.335, 0.58), (0.335, 0.62), label="Scale", color=PALETTE["amber_text"], label_offset=(0.04, 0))
    draw_arrow(ax, (0.235, 0.45), (0.235, 0.48), style="<|-|>", color=PALETTE["green_text"])
    draw_arrow(ax, (0.235, 0.34), (0.235, 0.29), label="Exposes", ls="--", label_offset=(0.045, 0))
    draw_arrow(ax, (0.425, 0.72), (0.515, 0.75), label="Discover\n& Scrape", color=PALETTE["purple_text"], rad=0.0, label_offset=(0.0, 0.032))
    draw_arrow(ax, (0.73, 0.69), (0.73, 0.63), label="Config", color=PALETTE["purple_text"], label_offset=(0.04, 0))
    draw_arrow(ax, (0.73, 0.48), (0.73, 0.42), label="PromQL Queries", color=PALETTE["teal"], label_offset=(0.07, 0))

    plt.tight_layout(pad=0.3)
    fig.savefig(OUT_DIR / "fig5_k8s_observability.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def main():
    generate_fig1_architecture()
    generate_fig2_dfd()
    generate_fig3_er()
    generate_fig4_flowchart()
    generate_fig5_k8s_observability()
    print(f"Generated 5 diagrams in {OUT_DIR}")


if __name__ == "__main__":
    main()
