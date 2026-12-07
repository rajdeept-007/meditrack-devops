#!/usr/bin/env python3
"""
Generate 300 DPI presentation-grade architecture, program flow, and DevOps pipeline
diagrams for MediTrack_Presentation.pptx with zero overlapping labels and no emojis.
"""

import os
os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib_cache")

from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Polygon

OUT_DIR = Path(__file__).resolve().parent / "ppt_diagrams"
OUT_DIR.mkdir(parents=True, exist_ok=True)

plt.rcParams["font.family"] = "DejaVu Sans"

# Enterprise Clinical Palette
C = {
    "navy": "#0F172A",
    "blue": "#0284C7",
    "blue_bg": "#E0F2FE",
    "teal": "#0D9488",
    "teal_bg": "#CCFBF1",
    "slate_dark": "#1E293B",
    "slate_mid": "#475569",
    "slate_bg": "#F8FAFC",
    "slate_border": "#CBD5E1",
    "amber": "#D97706",
    "amber_bg": "#FEF3C7",
    "red": "#DC2626",
    "red_bg": "#FEE2E2",
    "purple": "#7C3AED",
    "purple_bg": "#EDE9FE",
    "green": "#059669",
    "green_bg": "#D1FAE5",
    "white": "#FFFFFF",
}


def rbox(ax, x, y, w, h, title, subtitle="", bg="#FFFFFF", border="#0284C7",
         hdr_bg=None, title_color="#0F172A", sub_color="#334155",
         tsize=10.5, ssize=8.3, lw=1.8, rad=0.018, z=3):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0.004,rounding_size={rad}",
        facecolor=bg, edgecolor=border, linewidth=lw, zorder=z,
    )
    ax.add_patch(patch)
    if hdr_bg and subtitle:
        hh = min(h * 0.34, 0.068)
        hdr = FancyBboxPatch(
            (x, y + h - hh), w, hh,
            boxstyle=f"round,pad=0.004,rounding_size={rad * 0.75}",
            facecolor=hdr_bg, edgecolor=border, linewidth=lw * 0.85, zorder=z + 1,
        )
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - hh / 2, title, ha="center", va="center",
                fontsize=tsize, fontweight="bold", color=title_color, zorder=z + 2)
        ax.text(x + w / 2, y + (h - hh) / 2, subtitle, ha="center", va="center",
                fontsize=ssize, color=sub_color, linespacing=1.32, zorder=z + 2)
    elif subtitle:
        ax.text(x + w / 2, y + h * 0.65, title, ha="center", va="center",
                fontsize=tsize, fontweight="bold", color=title_color, zorder=z + 2)
        ax.text(x + w / 2, y + h * 0.28, subtitle, ha="center", va="center",
                fontsize=ssize, color=sub_color, linespacing=1.3, zorder=z + 2)
    else:
        ax.text(x + w / 2, y + h / 2, title, ha="center", va="center",
                fontsize=tsize, fontweight="bold", color=title_color,
                linespacing=1.25, zorder=z + 2)


def diamond(ax, cx, cy, w, h, text, bg="#FEF3C7", border="#D97706", tcolor="#92400E", tsize=9.2, z=4):
    pts = [(cx, cy + h / 2), (cx + w / 2, cy), (cx, cy - h / 2), (cx - w / 2, cy)]
    poly = Polygon(pts, closed=True, facecolor=bg, edgecolor=border, linewidth=2.0, zorder=z)
    ax.add_patch(poly)
    ax.text(cx, cy, text, ha="center", va="center", fontsize=tsize, fontweight="bold",
            color=tcolor, linespacing=1.25, zorder=z + 1)


def arrow(ax, p1, p2, label="", color="#334155", lw=1.8, rad=0.0,
          lpos=0.5, loff=(0, 0.025), ls="-", style="-|>", fsize=8.2, z=5):
    arr = FancyArrowPatch(
        p1, p2,
        connectionstyle=f"arc3,rad={rad}",
        arrowstyle=style,
        mutation_scale=14,
        linewidth=lw,
        linestyle=ls,
        color=color,
        zorder=z,
    )
    ax.add_patch(arr)
    if label:
        mx = p1[0] + (p2[0] - p1[0]) * lpos + loff[0]
        my = p1[1] + (p2[1] - p1[1]) * lpos + loff[1]
        ax.text(
            mx, my, label, ha="center", va="center", fontsize=fsize, fontweight="bold",
            color=color,
            bbox=dict(boxstyle="round,pad=0.22", facecolor="#FFFFFF", edgecolor="none", alpha=0.92),
            zorder=z + 1,
        )


def generate_arch_flow():
    fig, ax = plt.subplots(figsize=(12.2, 5.2), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    # Outer EKS Container
    eks = FancyBboxPatch((0.33, 0.05), 0.65, 0.90, boxstyle="round,pad=0.005,rounding_size=0.015",
                         facecolor="#F8FAFC", edgecolor=C["navy"], linewidth=2.0, linestyle="--", zorder=1)
    ax.add_patch(eks)
    ax.text(0.345, 0.918, "Amazon EKS Cluster: meditrack-eks (eu-north-1 | Kubernetes v1.37 | 2x m7i-flex.large)",
            ha="left", va="center", fontsize=9.8, fontweight="bold", color=C["navy"], zorder=2)

    # Namespace: meditrack
    ns_med = FancyBboxPatch((0.348, 0.40), 0.614, 0.48, boxstyle="round,pad=0.004,rounding_size=0.012",
                            facecolor="#FFFFFF", edgecolor=C["blue"], linewidth=1.5, zorder=2)
    ax.add_patch(ns_med)
    ax.text(0.362, 0.855, "Namespace: meditrack", ha="left", va="center",
            fontsize=9.2, fontweight="bold", color=C["blue"], zorder=3)

    # Namespace: monitoring
    ns_mon = FancyBboxPatch((0.348, 0.08), 0.614, 0.27, boxstyle="round,pad=0.004,rounding_size=0.012",
                            facecolor="#FFFFFF", edgecolor=C["purple"], linewidth=1.5, zorder=2)
    ax.add_patch(ns_mon)
    ax.text(0.362, 0.322, "Namespace: monitoring (kube-prometheus-stack)", ha="left", va="center",
            fontsize=9.2, fontweight="bold", color=C["purple"], zorder=3)

    # External Left: Client + ELB + Gmail SMTP
    rbox(ax, 0.015, 0.59, 0.135, 0.24,
         "Client Browser",
         "React 18 SPA\nAdmin / Pharmacist\nJWT Bearer Auth",
         bg=C["slate_bg"], border=C["slate_dark"], hdr_bg="#E2E8F0", tsize=9.8, ssize=8.0)

    rbox(ax, 0.175, 0.59, 0.13, 0.24,
         "AWS Classic ELB",
         "Service: frontend\nPort 80 Ingress\nPublic DNS Host",
         bg=C["amber_bg"], border=C["amber"], hdr_bg="#FDE68A", title_color="#92400E", tsize=9.8, ssize=8.0)

    rbox(ax, 0.04, 0.14, 0.24, 0.22,
         "Gmail SMTP Alerting",
         "smtp.gmail.com:587 (STARTTLS)\nHTML & Text Low-Stock Digests\nAsync BackgroundTasks Dispatch",
         bg=C["red_bg"], border=C["red"], hdr_bg="#FECACA", title_color="#991B1B", tsize=9.8, ssize=8.0)

    # Inside meditrack namespace
    rbox(ax, 0.365, 0.54, 0.17, 0.27,
         "Nginx Frontend Pods",
         "2 Replicas (Alpine 1.27)\nServes React dist/\nProxy /api/, /metrics,\n/health -> backend:8000",
         bg=C["teal_bg"], border=C["teal"], hdr_bg="#99F6E4", title_color="#115E59", tsize=9.5, ssize=7.8)

    rbox(ax, 0.575, 0.51, 0.185, 0.30,
         "FastAPI Backend Pods",
         "2 Replicas (HPA 1-4 @ 70%)\nUvicorn :8000 + Alembic\nFEFO Engine + Scheduler\n(pg_advisory_lock)",
         bg=C["blue_bg"], border=C["blue"], hdr_bg="#BAE6FD", title_color=C["navy"], tsize=9.5, ssize=7.8)

    rbox(ax, 0.795, 0.54, 0.15, 0.27,
         "PostgreSQL 16",
         "StatefulSet (1 Replica)\nClusterIP :5432\n10Gi gp3 EBS PVC\nasyncpg Pool (10+20)",
         bg=C["green_bg"], border=C["green"], hdr_bg="#A7F3D0", title_color="#065F46", tsize=9.5, ssize=7.8)

    # Inside monitoring namespace
    rbox(ax, 0.37, 0.105, 0.17, 0.18,
         "ServiceMonitor",
         "app=meditrack-backend\nScrape /metrics (15s)",
         bg=C["purple_bg"], border=C["purple"], hdr_bg="#DDD6FE", title_color="#5B21B6", tsize=9.5, ssize=7.9)

    rbox(ax, 0.58, 0.105, 0.175, 0.18,
         "Prometheus TSDB",
         "15-Day Retention\n10Gi gp3 EBS PVC",
         bg=C["amber_bg"], border=C["amber"], hdr_bg="#FDE68A", title_color="#92400E", tsize=9.5, ssize=7.9)

    rbox(ax, 0.795, 0.105, 0.15, 0.18,
         "Grafana UI",
         "5Gi gp3 PVC\n10-Panel Dashboard",
         bg=C["teal_bg"], border=C["teal"], hdr_bg="#99F6E4", title_color="#115E59", tsize=9.5, ssize=7.9)

    # Arrows
    arrow(ax, (0.150, 0.71), (0.175, 0.71), label="HTTP", loff=(0, 0.035), fsize=7.8)
    arrow(ax, (0.305, 0.71), (0.365, 0.71), label=":80", loff=(0, 0.035), fsize=7.8)
    arrow(ax, (0.535, 0.675), (0.575, 0.675), label="/api/*", loff=(0, 0.035), fsize=7.8)
    arrow(ax, (0.760, 0.675), (0.795, 0.675), label="SQL", color=C["green"], loff=(0, 0.035), fsize=7.8)

    arrow(ax, (0.615, 0.51), (0.28, 0.29), label="SMTP Alert Digest", color=C["red"],
          rad=0.14, lpos=0.52, loff=(-0.03, 0.045), fsize=8.0)
    arrow(ax, (0.715, 0.51), (0.715, 0.285), label="Scrape /metrics (15s)", color=C["purple"],
          ls="--", lpos=0.52, loff=(0.088, 0.0), fsize=7.8)
    arrow(ax, (0.540, 0.195), (0.580, 0.195), color=C["purple"])
    arrow(ax, (0.755, 0.195), (0.795, 0.195), label="PromQL", color=C["teal"], loff=(0, 0.035), fsize=7.8)

    plt.tight_layout(pad=0.2)
    fig.savefig(OUT_DIR / "ppt_arch_flow.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_program_flow():
    fig, ax = plt.subplots(figsize=(12.2, 5.3), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    # Top Pipeline: Steps 1 -> 2 -> 3 -> 4 (Decision Diamond)
    rbox(ax, 0.02, 0.60, 0.185, 0.29,
         "1. Authentication",
         "User Signs In\nPOST /api/auth/login\nbcrypt + HS256 JWT\nRBAC: Admin / Pharm",
         bg=C["slate_bg"], border=C["navy"], hdr_bg="#E2E8F0", title_color=C["navy"], tsize=9.8, ssize=8.0)

    rbox(ax, 0.24, 0.60, 0.19, 0.29,
         "2. Dispense Request",
         "POST /api/orders\nValidate Stock >= Qty\nEnforce Doctor Name\n(Sched H1 / Narcotic)",
         bg=C["blue_bg"], border=C["blue"], hdr_bg="#BAE6FD", title_color=C["navy"], tsize=9.8, ssize=8.0)

    rbox(ax, 0.465, 0.60, 0.225, 0.29,
         "3. FEFO Allocation",
         "Sort Active Batches:\nexpiry_date ASC\nDeduct Earliest Lots\nWrite StockHistory + Txn",
         bg=C["teal_bg"], border=C["teal"], hdr_bg="#99F6E4", title_color="#115E59", tsize=9.8, ssize=8.0)

    # Decision Diamond on top-right
    diamond(ax, 0.855, 0.745, 0.24, 0.34,
            "4. Threshold Check\nstock <= min_thresh\nOR expiry <= 30d ?",
            bg=C["amber_bg"], border=C["amber"], tcolor="#92400E", tsize=8.8)

    # Bottom Right: NO path -> Normal Commit & Telemetry
    rbox(ax, 0.755, 0.09, 0.21, 0.25,
         "Safe Stock Path",
         "Deactivate Resolved Alerts\nCommit Atomic Transaction\nReturn 201 OrderResponse",
         bg=C["green_bg"], border=C["green"], hdr_bg="#A7F3D0", title_color="#065F46", tsize=9.5, ssize=8.0)

    # Bottom Left-Center: YES path -> Alert + Reorder -> SMTP -> Metrics
    rbox(ax, 0.47, 0.09, 0.22, 0.29,
         "5a. Alert & Reorder",
         "Deduplicate Active/Ack\nCreate Alert (WARN/CRIT)\nAuto-Create Reorder\nmax(threshold*3, 50)",
         bg=C["amber_bg"], border=C["amber"], hdr_bg="#FDE68A", title_color="#92400E", tsize=9.5, ssize=7.9)

    rbox(ax, 0.235, 0.09, 0.20, 0.29,
         "5b. Gmail SMTP",
         "Pre-Commit Snapshot\nCommit PostgreSQL\nBackgroundTasks Dispatch\nsmtp.gmail.com:587 TLS",
         bg=C["red_bg"], border=C["red"], hdr_bg="#FECACA", title_color="#991B1B", tsize=9.5, ssize=7.9)

    rbox(ax, 0.02, 0.09, 0.18, 0.29,
         "5c. Live Telemetry",
         "Expose /metrics Gauges\nScraped Every 15s\nPrometheus TSDB\nGrafana 10 Panels",
         bg=C["purple_bg"], border=C["purple"], hdr_bg="#DDD6FE", title_color="#5B21B6", tsize=9.5, ssize=7.9)

    # Arrows
    arrow(ax, (0.205, 0.745), (0.24, 0.745), label="JWT", loff=(0, 0.04), fsize=8.0)
    arrow(ax, (0.430, 0.745), (0.465, 0.745), label="Valid", loff=(0, 0.04), fsize=8.0)
    arrow(ax, (0.690, 0.745), (0.735, 0.745), label="Flush", loff=(0, 0.04), fsize=8.0)

    # NO branch down
    arrow(ax, (0.855, 0.575), (0.855, 0.34), label="NO (Within Safe Level)", color=C["green"],
          lpos=0.5, loff=(0.085, 0.0), fsize=8.0)

    # YES branch down-left to 5a
    arrow(ax, (0.79, 0.635), (0.58, 0.38), label="YES (Alert / Reorder Triggered)", color=C["red"],
          rad=0.08, lpos=0.45, loff=(-0.055, 0.03), fsize=8.2)

    # 5a -> 5b -> 5c
    arrow(ax, (0.470, 0.235), (0.435, 0.235), color=C["red"])
    arrow(ax, (0.235, 0.235), (0.200, 0.235), color=C["purple"])

    plt.tight_layout(pad=0.2)
    fig.savefig(OUT_DIR / "ppt_program_flow.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_devops_flow():
    fig, ax = plt.subplots(figsize=(12.2, 4.7), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("#FFFFFF")

    stages = [
        ("1. Source Code", "GitHub Repo\nFastAPI + React 18\nAlembic + K8s YAML\n20/20 Pytest Passing", C["slate_bg"], C["navy"], "#E2E8F0", C["navy"]),
        ("2. Docker Buildx", "Multi-Stage Builds\npython:3.12-slim\nnode:20 -> nginx:1.27\n--platform linux/amd64", C["blue_bg"], C["blue"], "#BAE6FD", C["navy"]),
        ("3. Amazon ECR", "eu-north-1 Registry\nmeditrack-backend\nmeditrack-frontend\nImage Scan on Push", C["teal_bg"], C["teal"], "#99F6E4", "#115E59"),
        ("4. AWS EKS v1.37", "meditrack-eks\n2x m7i-flex.large\nOIDC Enabled\nManaged NodeGroup", C["amber_bg"], C["amber"], "#FDE68A", "#92400E"),
        ("5. Storage & HPA", "aws-ebs-csi-driver\ngp3 StorageClass\nHPA: 1-4 @ 70% CPU\nPrometheus + Grafana", C["purple_bg"], C["purple"], "#DDD6FE", "#5B21B6"),
        ("6. Live ELB App", "AWS LoadBalancer\nPublic HTTP :80 URL\n/health & /metrics\nAuto-Scaled Runtime", C["green_bg"], C["green"], "#A7F3D0", "#065F46"),
    ]

    w = 0.140
    h = 0.56
    y = 0.26
    xs = [0.015 + i * 0.165 for i in range(6)]

    # Pipeline Banner at top
    ax.text(0.5, 0.92, "Automated One-Command Provisioning via scripts/deploy-aws.sh (eu-north-1 Stockholm)",
            ha="center", va="center", fontsize=10.5, fontweight="bold", color=C["navy"])

    for idx, (title, body, bg, border, hdr_bg, tcol) in enumerate(stages):
        x = xs[idx]
        rbox(ax, x, y, w, h, title, body, bg=bg, border=border, hdr_bg=hdr_bg,
             title_color=tcol, tsize=9.3, ssize=7.9, rad=0.016)
        if idx < len(stages) - 1:
            arrow(ax, (x + w, y + h / 2), (xs[idx + 1], y + h / 2), color=C["navy"], lw=2.0)

    # Bottom governance bar
    gov = FancyBboxPatch((0.015, 0.05), 0.965, 0.12, boxstyle="round,pad=0.004,rounding_size=0.012",
                         facecolor=C["slate_bg"], edgecolor=C["slate_border"], linewidth=1.4, zorder=2)
    ax.add_patch(gov)
    ax.text(0.497, 0.11,
            "Cost & Lifecycle Governance:  scripts/teardown-aws.sh cleanly removes namespaces, EBS PVCs, Helm stack, and EKS cluster",
            ha="center", va="center", fontsize=9.0, fontweight="bold", color=C["slate_dark"], zorder=3)

    plt.tight_layout(pad=0.2)
    fig.savefig(OUT_DIR / "ppt_devops_flow.png", dpi=300, bbox_inches="tight")
    plt.close(fig)


def main():
    generate_arch_flow()
    generate_program_flow()
    generate_devops_flow()
    print(f"Generated 3 PPT diagrams in {OUT_DIR}")


if __name__ == "__main__":
    main()
