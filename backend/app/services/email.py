import asyncio
import html
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any, Dict, List, Optional

from ..config import settings
from ..models.alert import Alert

logger = logging.getLogger(__name__)

SMTP_PASSWORD_PLACEHOLDER = "replace_with_16_char_gmail_app_password"


def get_clean_smtp_password() -> str:
    """Return SMTP_PASSWORD with all spaces stripped for 16-char Google App Passwords."""
    return (settings.SMTP_PASSWORD or "").replace(" ", "").strip()


def is_smtp_password_configured() -> bool:
    """Return True when a real SMTP password (not empty or placeholder) is set."""
    clean = get_clean_smtp_password()
    return bool(clean) and clean not in (SMTP_PASSWORD_PLACEHOLDER, "CHANGE_ME")


def _resolve_recipients(recipients: Optional[List[str]] = None) -> List[str]:
    """Restrict all alert email recipients strictly to settings.ALERT_RECIPIENT_EMAIL."""
    addr = (settings.ALERT_RECIPIENT_EMAIL or "").strip()
    if not addr:
        return []
    return [addr]


def _alert_field(alert: Any, key: str, default: Any = None) -> Any:
    if isinstance(alert, dict):
        return alert.get(key, default)
    return getattr(alert, key, default)


def _extract_alert_meta(
    alert: Any,
    details_by_med_id: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Dict[str, str]:
    med_id = _alert_field(alert, "medicine_id")
    detail = (details_by_med_id or {}).get(med_id, {})

    med_name = detail.get("name") or _alert_field(alert, "medicine_name") or "Pharmacy Formulary Item"
    generic_salt = detail.get("generic_name") or "—"
    unit = detail.get("unit") or "units"

    if "current_stock" in detail and detail["current_stock"] is not None:
        remaining = f"{detail['current_stock']} {unit}"
    else:
        remaining = "See alert details"

    if "min_threshold" in detail and detail["min_threshold"] is not None:
        min_thresh = f"{detail['min_threshold']} {unit}"
    else:
        min_thresh = "—"

    batch_expiry = detail.get("batch_expiry") or "—"
    reorder_status = detail.get("reorder_status") or "Monitoring"

    return {
        "medicine_name": str(med_name),
        "generic_salt": str(generic_salt),
        "remaining_units": str(remaining),
        "min_threshold": str(min_thresh),
        "batch_expiry": str(batch_expiry),
        "reorder_status": str(reorder_status),
    }


def _build_digest_html(
    alerts: List[Any],
    details_by_med_id: Optional[Dict[str, Dict[str, Any]]] = None,
) -> str:
    rows = []
    for a in alerts:
        sev = (_alert_field(a, "severity", "warning") or "warning").upper()
        msg_text = _alert_field(a, "message", "") or ""
        is_oos = "OUT OF STOCK" in msg_text.upper()
        badge_bg = "#DC2626" if sev == "CRITICAL" or is_oos else "#D97706"
        badge_label = "OUT OF STOCK" if is_oos else sev
        meta = _extract_alert_meta(a, details_by_med_id)

        rows.append(
            "<tr>"
            f"<td style='padding:10px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;'>"
            f"<span style='display:inline-block;background:{badge_bg};color:#fff;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:700;'>{html.escape(badge_label)}</span>"
            "</td>"
            f"<td style='padding:10px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;'>"
            f"<div style='font-size:13px;font-weight:700;color:#0f172a;'>{html.escape(meta['medicine_name'])}</div>"
            f"<div style='font-size:11px;color:#64748b;margin-top:2px;'>Salt: {html.escape(meta['generic_salt'])}</div>"
            f"<div style='font-size:11px;color:#334155;margin-top:4px;'>{html.escape(msg_text)}</div>"
            "</td>"
            f"<td style='padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#0f172a;vertical-align:top;'>"
            f"<div><strong>Remaining:</strong> {html.escape(meta['remaining_units'])}</div>"
            f"<div style='color:#64748b;margin-top:2px;'><strong>Min Threshold:</strong> {html.escape(meta['min_threshold'])}</div>"
            "</td>"
            f"<td style='padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;vertical-align:top;'>"
            f"<div>{html.escape(meta['batch_expiry'])}</div>"
            f"<div style='margin-top:4px;font-weight:600;color:#0B3B36;'>{html.escape(meta['reorder_status'])}</div>"
            "</td>"
            "</tr>"
        )

    return (
        "<html><body style='font-family:Poppins,Arial,sans-serif;background:#F5F7F6;padding:24px;margin:0;'>"
        "<div style='max-width:740px;margin:auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;'>"
        "<div style='background:#0B3B36;color:#ffffff;padding:20px 24px;'>"
        "<div style='display:inline-block;background:#C7F464;color:#0B3B36;padding:3px 10px;border-radius:9999px;font-size:11px;font-weight:700;margin-bottom:8px;'>MediTrack Clinical Pharmacy Alert</div>"
        "<h2 style='margin:0;font-size:19px;font-weight:700;'>Low-Stock &amp; Critical Inventory Notification</h2>"
        f"<p style='margin:6px 0 0;font-size:12px;color:#d1fae5;'>{len(alerts)} active inventory/expiry alert(s) triggered in MediTrack Surveillance.</p>"
        "</div>"
        "<table style='width:100%;border-collapse:collapse;'>"
        "<thead><tr style='background:#EEF2F0;text-align:left;font-size:11px;text-transform:uppercase;color:#475569;'>"
        "<th style='padding:10px 12px;'>Status</th>"
        "<th style='padding:10px 12px;'>Medicine &amp; Salt</th>"
        "<th style='padding:10px 12px;'>Stock vs Threshold</th>"
        "<th style='padding:10px 12px;'>Batch / Auto-Reorder</th>"
        "</tr></thead>"
        f"<tbody>{''.join(rows)}</tbody>"
        "</table>"
        "<div style='padding:14px 24px;font-size:11px;color:#64748b;background:#F5F7F6;border-top:1px solid #e2e8f0;'>"
        "Automated alert dispatched via MediTrack Gmail SMTP Surveillance. Review active alerts and reorder requests in MediTrack."
        "</div></div></body></html>"
    )


def _build_plain_body(
    alerts: List[Any],
    details_by_med_id: Optional[Dict[str, Dict[str, Any]]] = None,
) -> str:
    lines = ["MediTrack Clinical Pharmacy Alert", "=" * 40, ""]
    for a in alerts:
        meta = _extract_alert_meta(a, details_by_med_id)
        sev = (_alert_field(a, "severity", "warning") or "warning").upper()
        msg_text = _alert_field(a, "message", "") or ""
        lines.append(
            f"[{sev}] {meta['medicine_name']} (Salt: {meta['generic_salt']})\n"
            f"  Remaining: {meta['remaining_units']} | Min Threshold: {meta['min_threshold']}\n"
            f"  Batch/Expiry: {meta['batch_expiry']} | Auto-Reorder: {meta['reorder_status']}\n"
            f"  Details: {msg_text}\n"
        )
    return "\n".join(lines)


def _send_smtp_sync(
    subject: str,
    plain_body: str,
    html_body: str,
    recipients: List[str],
) -> None:
    clean_password = get_clean_smtp_password()
    from_email = (
        (settings.SMTP_FROM_EMAIL or "").strip()
        or (settings.SMTP_USER or "").strip()
    )

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = from_email
    msg["To"] = ", ".join(recipients)
    msg.attach(MIMEText(plain_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        if settings.SMTP_USER and clean_password:
            server.login(settings.SMTP_USER.strip(), clean_password)
        server.sendmail(from_email, recipients, msg.as_string())


async def send_alert_digest_email(
    alerts: List[Alert],
    recipients: Optional[List[str]] = None,
    details_by_med_id: Optional[Dict[str, Dict[str, Any]]] = None,
) -> bool:
    """
    Dispatch a MediTrack Clinical Pharmacy Alert HTML + plain-text email via SMTP
    wrapped in asyncio.to_thread. Logs clear [SMTP] status messages and never crashes callers.
    """
    if not settings.SMTP_ENABLED or not settings.EMAIL_ALERTS_ENABLED:
        logger.info("[SMTP] Email alerts disabled (SMTP_ENABLED=False); skipping digest.")
        return False

    if not alerts:
        return False

    target_recipients = _resolve_recipients(recipients)
    if not target_recipients:
        logger.warning("[SMTP] No eligible recipients configured for alert digest email.")
        return False

    if not settings.SMTP_HOST or not settings.SMTP_HOST.strip():
        logger.warning(
            "[SMTP] SMTP_HOST is not configured; skipping email alert digest for %d alert(s).",
            len(alerts),
        )
        return False

    if not is_smtp_password_configured():
        logger.warning(
            "[SMTP] Gmail App Password not set (Set your 16-character Gmail App Password in backend/.env); skipping %d alert(s).",
            len(alerts),
        )
        return False

    crit_count = sum(1 for a in alerts if (_alert_field(a, "severity", "") or "").lower() == "critical")
    subject = f"[MediTrack] Clinical Pharmacy Alert ({len(alerts)} Item{'s' if len(alerts) != 1 else ''})"
    if crit_count:
        subject = f"[MediTrack URGENT] {crit_count} Critical / {len(alerts)} Clinical Pharmacy Alert(s)"

    plain_body = _build_plain_body(alerts, details_by_med_id)
    html_body = _build_digest_html(alerts, details_by_med_id)

    try:
        await asyncio.to_thread(_send_smtp_sync, subject, plain_body, html_body, target_recipients)
        msg = f"[SMTP] Dispatched Clinical Pharmacy Alert ({len(alerts)} alerts) to {target_recipients}"
        logger.info(msg)
        print(msg, flush=True)
        return True
    except Exception as exc:
        err_msg = f"[SMTP] ERROR dispatching alert email to {target_recipients}: {exc}"
        logger.error(err_msg)
        print(err_msg, flush=True)
        return False
