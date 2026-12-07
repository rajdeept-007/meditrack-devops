#!/usr/bin/env python3
"""
Generate an 8-slide, 16:9 widescreen executive presentation (MediTrack_Presentation.pptx)
for the MediTrack Clinical Pharmacy & Cloud Observability Platform.
"""

from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.xmlchemy import OxmlElement

ROOT_DIR = Path(__file__).resolve().parent.parent
DIAG_DIR = Path(__file__).resolve().parent / "ppt_diagrams"
OUTPUT_PPTX = ROOT_DIR / "MediTrack_Presentation.pptx"

# Enterprise Clinical Palette
NAVY = RGBColor(0x0F, 0x17, 0x2A)       # #0F172A
BLUE = RGBColor(0x02, 0x84, 0xC7)       # #0284C7
SKY = RGBColor(0x38, 0xBD, 0xF8)        # #38BDF8
TEAL = RGBColor(0x0D, 0x94, 0x88)       # #0D9488
AMBER = RGBColor(0xD9, 0x77, 0x06)      # #D97706
RED = RGBColor(0xDC, 0x26, 0x26)        # #DC2626
SLATE_DARK = RGBColor(0x1E, 0x29, 0x3B) # #1E293B
SLATE_MID = RGBColor(0x47, 0x55, 0x69)  # #475569
SLATE_LIGHT = RGBColor(0xF8, 0xFA, 0xFC)# #F8FAFC
BORDER = RGBColor(0xCB, 0xD5, 0xE1)     # #CBD5E1
WHITE = RGBColor(0xFF, 0xFF, 0xFF)      # #FFFFFF
MUTED_LIGHT = RGBColor(0xCB, 0xD5, 0xE1)

FONT_FAMILY = "Calibri"


def set_slide_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, title_text, slide_num, subtitle_text=None):
    # Top accent bar
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.08))
    bar.fill.solid()
    bar.fill.fore_color.rgb = BLUE
    bar.line.fill.background()

    # Title
    tb = slide.shapes.add_textbox(Inches(0.65), Inches(0.28), Inches(10.6), Inches(0.55))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = title_text
    r.font.name = FONT_FAMILY
    r.font.size = Pt(27)
    r.font.bold = True
    r.font.color.rgb = NAVY

    # Slide number pill on top-right
    pill = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(11.65), Inches(0.32), Inches(1.05), Inches(0.40))
    pill.fill.solid()
    pill.fill.fore_color.rgb = SLATE_LIGHT
    pill.line.color.rgb = BORDER
    pill.line.width = Pt(1)
    ptf = pill.text_frame
    ptf.vertical_anchor = MSO_ANCHOR.MIDDLE
    pp = ptf.paragraphs[0]
    pp.alignment = PP_ALIGN.CENTER
    pr = pp.add_run()
    pr.text = f"0{slide_num} / 08"
    pr.font.name = FONT_FAMILY
    pr.font.size = Pt(14)
    pr.font.bold = True
    pr.font.color.rgb = BLUE

    # Divider line
    rule = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.65), Inches(0.92), Inches(12.03), Inches(0.025))
    rule.fill.solid()
    rule.fill.fore_color.rgb = BORDER
    rule.line.fill.background()

    if subtitle_text:
        sb = slide.shapes.add_textbox(Inches(0.65), Inches(1.02), Inches(12.0), Inches(0.38))
        stf = sb.text_frame
        stf.word_wrap = True
        stf.margin_left = stf.margin_right = stf.margin_top = stf.margin_bottom = 0
        sp = stf.paragraphs[0]
        sr = sp.add_run()
        sr.text = subtitle_text
        sr.font.name = FONT_FAMILY
        sr.font.size = Pt(16)
        sr.font.color.rgb = SLATE_MID

    # Subtle bottom footer
    fb = slide.shapes.add_textbox(Inches(0.65), Inches(7.08), Inches(12.0), Inches(0.28))
    ftf = fb.text_frame
    ftf.margin_left = ftf.margin_right = ftf.margin_top = ftf.margin_bottom = 0
    fp = ftf.paragraphs[0]
    fr = fp.add_run()
    fr.text = "MediTrack  |  Clinical Pharmacy Inventory & Cloud Observability Platform"
    fr.font.name = FONT_FAMILY
    fr.font.size = Pt(12)
    fr.font.color.rgb = SLATE_MID


def add_bullet_items(text_frame, items, font_size=17, space_after=14, bullet_color=BLUE, text_color=SLATE_DARK):
    text_frame.word_wrap = True
    for idx, (lead, body) in enumerate(items):
        p = text_frame.paragraphs[0] if idx == 0 else text_frame.add_paragraph()
        p.space_before = Pt(0)
        p.space_after = Pt(space_after)
        p.line_spacing = 1.25

        r_bul = p.add_run()
        r_bul.text = "▪  "
        r_bul.font.name = FONT_FAMILY
        r_bul.font.size = Pt(font_size)
        r_bul.font.bold = True
        r_bul.font.color.rgb = bullet_color

        r_lead = p.add_run()
        r_lead.text = f"{lead} "
        r_lead.font.name = FONT_FAMILY
        r_lead.font.size = Pt(font_size)
        r_lead.font.bold = True
        r_lead.font.color.rgb = NAVY

        r_body = p.add_run()
        r_body.text = body
        r_body.font.name = FONT_FAMILY
        r_body.font.size = Pt(font_size)
        r_body.font.bold = False
        r_body.font.color.rgb = text_color


def set_dashed_border(shape):
    ln = shape.line._get_or_add_ln()
    prstDash = OxmlElement("a:prstDash")
    prstDash.set("val", "dash")
    ln.append(prstDash)


# ---------------------------------------------------------------------------
# Slide Builders
# ---------------------------------------------------------------------------

def build_slide_1_title(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, NAVY)

    # Left vertical clinical accent bars
    b1 = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.28), Inches(7.5))
    b1.fill.solid()
    b1.fill.fore_color.rgb = BLUE
    b1.line.fill.background()

    b2 = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.28), Inches(0), Inches(0.10), Inches(7.5))
    b2.fill.solid()
    b2.fill.fore_color.rgb = TEAL
    b2.line.fill.background()

    # Category pill
    tag = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.05), Inches(1.25), Inches(3.9), Inches(0.45))
    tag.fill.solid()
    tag.fill.fore_color.rgb = RGBColor(0x1E, 0x29, 0x3B)
    tag.line.color.rgb = BLUE
    tag.line.width = Pt(1.2)
    ttf = tag.text_frame
    ttf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tp = ttf.paragraphs[0]
    tp.alignment = PP_ALIGN.CENTER
    tr = tp.add_run()
    tr.text = "ACADEMIC CAPSTONE PROJECT  |  2026"
    tr.font.name = FONT_FAMILY
    tr.font.size = Pt(14)
    tr.font.bold = True
    tr.font.color.rgb = SKY

    # Main Title
    tb = slide.shapes.add_textbox(Inches(1.05), Inches(2.05), Inches(11.4), Inches(1.8))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.line_spacing = 1.15
    r = p.add_run()
    r.text = "MediTrack: Cloud-Native Clinical Pharmacy & Inventory Observability Platform"
    r.font.name = FONT_FAMILY
    r.font.size = Pt(36)
    r.font.bold = True
    r.font.color.rgb = WHITE

    # Subtitle
    sb = slide.shapes.add_textbox(Inches(1.05), Inches(3.95), Inches(11.2), Inches(0.8))
    stf = sb.text_frame
    stf.word_wrap = True
    sp = stf.paragraphs[0]
    sr = sp.add_run()
    sr.text = "Automated FEFO Dispensing, Real-Time SMTP Alerting & Kubernetes Telemetry"
    sr.font.name = FONT_FAMILY
    sr.font.size = Pt(20)
    sr.font.bold = False
    sr.font.color.rgb = SKY

    # Divider line
    div = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.05), Inches(5.15), Inches(11.2), Inches(0.03))
    div.fill.solid()
    div.fill.fore_color.rgb = RGBColor(0x33, 0x41, 0x55)
    div.line.fill.background()

    # Footer metadata
    fb = slide.shapes.add_textbox(Inches(1.05), Inches(5.45), Inches(11.2), Inches(1.2))
    ftf = fb.text_frame
    ftf.word_wrap = True
    fp1 = ftf.paragraphs[0]
    fp1.space_after = Pt(6)
    fr1 = fp1.add_run()
    fr1.text = "Rajdeep Talukdar  |  Department of Computer Science & Engineering  |  December 2026"
    fr1.font.name = FONT_FAMILY
    fr1.font.size = Pt(18)
    fr1.font.bold = True
    fr1.font.color.rgb = WHITE

    fp2 = ftf.add_paragraph()
    fr2 = fp2.add_run()
    fr2.text = "[Roll No.]   |   Under the Guidance of: [Guide Name]"
    fr2.font.name = FONT_FAMILY
    fr2.font.size = Pt(16)
    fr2.font.color.rgb = MUTED_LIGHT


def build_slide_2_intro(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(slide, "Introduction & System Overview", 2)

    # Left Column Card
    left_card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.65), Inches(1.30), Inches(6.55), Inches(5.45))
    left_card.fill.solid()
    left_card.fill.fore_color.rgb = SLATE_LIGHT
    left_card.line.color.rgb = BORDER
    left_card.line.width = Pt(1.2)

    lh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.65), Inches(1.30), Inches(6.55), Inches(0.55))
    lh.fill.solid()
    lh.fill.fore_color.rgb = NAVY
    lh.line.fill.background()
    ltf = lh.text_frame
    ltf.vertical_anchor = MSO_ANCHOR.MIDDLE
    ltf.margin_left = Inches(0.25)
    lp = ltf.paragraphs[0]
    lr = lp.add_run()
    lr.text = "Platform Capabilities"
    lr.font.name = FONT_FAMILY
    lr.font.size = Pt(18)
    lr.font.bold = True
    lr.font.color.rgb = WHITE

    lb = slide.shapes.add_textbox(Inches(0.95), Inches(2.10), Inches(6.0), Inches(4.4))
    add_bullet_items(lb.text_frame, [
        ("Clinical Inventory Hub:", "Manages 85+ formulary drugs, batch lots, and POS orders."),
        ("Role-Based Security:", "Enforces JWT authentication across Admin, Pharmacist, and Viewer roles."),
        ("Automated Stock Control:", "Executes FEFO batch deduction, expiry scans, and reorder workflows."),
        ("Cloud-Native Delivery:", "Runs containerized on AWS EKS with live Prometheus telemetry."),
    ], font_size=17, space_after=22, bullet_color=BLUE)

    # Right Column: Tech Stack Summary Card
    right_card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(7.50), Inches(1.30), Inches(5.18), Inches(5.45))
    right_card.fill.solid()
    right_card.fill.fore_color.rgb = WHITE
    right_card.line.color.rgb = TEAL
    right_card.line.width = Pt(1.8)

    rh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(7.50), Inches(1.30), Inches(5.18), Inches(0.55))
    rh.fill.solid()
    rh.fill.fore_color.rgb = TEAL
    rh.line.fill.background()
    rtf = rh.text_frame
    rtf.vertical_anchor = MSO_ANCHOR.MIDDLE
    rtf.margin_left = Inches(0.25)
    rp = rtf.paragraphs[0]
    rr = rp.add_run()
    rr.text = "Production Tech Stack"
    rr.font.name = FONT_FAMILY
    rr.font.size = Pt(18)
    rr.font.bold = True
    rr.font.color.rgb = WHITE

    stack_rows = [
        ("Frontend + Proxy", "React 18, Vite, Tailwind CSS, Nginx 1.27", BLUE),
        ("Backend API", "FastAPI, SQLAlchemy 2.0 Async, Alembic", TEAL),
        ("Database Layer", "PostgreSQL 16 (gp3 EBS) + SQLite Local", NAVY),
        ("Cloud & Telemetry", "AWS EKS v1.37, HPA, Prometheus & Grafana", AMBER),
    ]
    for idx, (layer, tech, accent) in enumerate(stack_rows):
        y = 2.08 + idx * 1.12
        box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(7.78), Inches(y), Inches(4.62), Inches(0.92))
        box.fill.solid()
        box.fill.fore_color.rgb = SLATE_LIGHT
        box.line.color.rgb = BORDER
        box.line.width = Pt(1)

        strip = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(7.78), Inches(y), Inches(0.10), Inches(0.92))
        strip.fill.solid()
        strip.fill.fore_color.rgb = accent
        strip.line.fill.background()

        tb = slide.shapes.add_textbox(Inches(8.02), Inches(y + 0.10), Inches(4.25), Inches(0.75))
        tf = tb.text_frame
        tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        p1 = tf.paragraphs[0]
        p1.space_after = Pt(2)
        r1 = p1.add_run()
        r1.text = layer
        r1.font.name = FONT_FAMILY
        r1.font.size = Pt(16)
        r1.font.bold = True
        r1.font.color.rgb = NAVY

        p2 = tf.add_paragraph()
        r2 = p2.add_run()
        r2.text = tech
        r2.font.name = FONT_FAMILY
        r2.font.size = Pt(16)
        r2.font.color.rgb = SLATE_MID


def build_slide_3_problem(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(
        slide,
        "Problem Statement & Rationale",
        3,
        "Critical operational gaps in legacy spreadsheet and paper-based hospital pharmacy workflows",
    )

    cards = [
        ("01  |  Manual Stock Tracking",
         "Delayed visibility into live ward and pharmacy medicine counts across departments.",
         BLUE),
        ("02  |  Expiry Wastage",
         "Lack of automated First-Expired-First-Out (FEFO) batch selection during dispensing.",
         TEAL),
        ("03  |  Reactive Reordering",
         "Critical drug stockouts discovered only when prescriptions fail at the counter.",
         AMBER),
        ("04  |  Zero Operational Telemetry",
         "No real-time API health, P95 latency, or pod autoscaling visibility.",
         RED),
    ]

    coords = [
        (0.65, 1.62),
        (6.85, 1.62),
        (0.65, 4.30),
        (6.85, 4.30),
    ]

    for (title, desc, accent), (x, y) in zip(cards, coords):
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(5.83), Inches(2.38))
        card.fill.solid()
        card.fill.fore_color.rgb = SLATE_LIGHT
        card.line.color.rgb = BORDER
        card.line.width = Pt(1.2)

        top_bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(5.83), Inches(0.10))
        top_bar.fill.solid()
        top_bar.fill.fore_color.rgb = accent
        top_bar.line.fill.background()

        tb = slide.shapes.add_textbox(Inches(x + 0.30), Inches(y + 0.32), Inches(5.23), Inches(1.85))
        tf = tb.text_frame
        tf.word_wrap = True
        p1 = tf.paragraphs[0]
        p1.space_after = Pt(12)
        r1 = p1.add_run()
        r1.text = title
        r1.font.name = FONT_FAMILY
        r1.font.size = Pt(20)
        r1.font.bold = True
        r1.font.color.rgb = NAVY

        p2 = tf.add_paragraph()
        p2.line_spacing = 1.3
        r2 = p2.add_run()
        r2.text = desc
        r2.font.name = FONT_FAMILY
        r2.font.size = Pt(17)
        r2.font.color.rgb = SLATE_DARK


def build_slide_4_architecture(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(
        slide,
        "End-to-End System Architecture",
        4,
        "Multi-namespace Amazon EKS deployment isolating application workloads and Prometheus observability",
    )
    slide.shapes.add_picture(
        str(DIAG_DIR / "ppt_arch_flow.png"),
        Inches(0.55), Inches(1.52), width=Inches(12.23)
    )


def build_slide_5_program_flow(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(
        slide,
        "Core Program Flow: FEFO Dispensing & Alert Engine",
        5,
        "Runtime execution from JWT authentication and atomic FEFO batch deduction to SMTP alerts and /metrics",
    )
    slide.shapes.add_picture(
        str(DIAG_DIR / "ppt_program_flow.png"),
        Inches(0.55), Inches(1.52), width=Inches(12.23)
    )


def build_slide_6_devops(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(
        slide,
        "Cloud Deployment & DevOps Pipeline Flow",
        6,
        "Automated multi-stage AMD64 container delivery, EKS orchestration, gp3 storage, and HPA scaling",
    )
    slide.shapes.add_picture(
        str(DIAG_DIR / "ppt_devops_flow.png"),
        Inches(0.55), Inches(1.65), width=Inches(12.23)
    )


def build_slide_7_snapshots(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(
        slide,
        "Live Observability & Verification Snapshots",
        7,
        "Drop-in verification frames for live AWS ELB UI, Gmail clinical alert, and Grafana dashboard",
    )

    panels = [
        ("Panel A: Live AWS Cloud App", "eu-north-1 ELB Endpoint",
         "Insert Screenshot:\n\nLive MediTrack Web UI\nserved via AWS Classic ELB\n(http://<elb-hostname>)", NAVY),
        ("Panel B: Gmail Clinical Alert", "Automated STARTTLS Digest",
         "Insert Screenshot:\n\n[MediTrack URGENT] Email\nwith Stock vs Threshold,\nBatch & Auto-Reorder Status", BLUE),
        ("Panel C: Grafana Observability", "10-Panel Live Dashboard",
         "Insert Screenshot:\n\nMediTrack Pharmacy & API\nObservability (KPIs, RPS\n& P95 Latency Graphs)", TEAL),
    ]

    xs = [0.65, 4.78, 8.91]
    w = 3.77
    for (title, sub, hint, hdr_col), x in zip(panels, xs):
        outer = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.58), Inches(w), Inches(5.15))
        outer.fill.solid()
        outer.fill.fore_color.rgb = SLATE_LIGHT
        outer.line.color.rgb = BORDER
        outer.line.width = Pt(1.2)

        hdr = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(1.58), Inches(w), Inches(0.82))
        hdr.fill.solid()
        hdr.fill.fore_color.rgb = hdr_col
        hdr.line.fill.background()
        htf = hdr.text_frame
        htf.vertical_anchor = MSO_ANCHOR.MIDDLE
        hp1 = htf.paragraphs[0]
        hp1.alignment = PP_ALIGN.CENTER
        hr1 = hp1.add_run()
        hr1.text = title
        hr1.font.name = FONT_FAMILY
        hr1.font.size = Pt(17)
        hr1.font.bold = True
        hr1.font.color.rgb = WHITE

        hp2 = htf.add_paragraph()
        hp2.alignment = PP_ALIGN.CENTER
        hr2 = hp2.add_run()
        hr2.text = sub
        hr2.font.name = FONT_FAMILY
        hr2.font.size = Pt(14)
        hr2.font.color.rgb = MUTED_LIGHT

        drop = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x + 0.22), Inches(2.62), Inches(w - 0.44), Inches(3.85))
        drop.fill.solid()
        drop.fill.fore_color.rgb = WHITE
        drop.line.color.rgb = SLATE_MID
        drop.line.width = Pt(1.5)
        set_dashed_border(drop)
        dtf = drop.text_frame
        dtf.word_wrap = True
        dtf.vertical_anchor = MSO_ANCHOR.MIDDLE
        dp = dtf.paragraphs[0]
        dp.alignment = PP_ALIGN.CENTER
        dp.line_spacing = 1.3
        dr = dp.add_run()
        dr.text = hint
        dr.font.name = FONT_FAMILY
        dr.font.size = Pt(16)
        dr.font.color.rgb = SLATE_MID


def build_slide_8_conclusion(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, WHITE)
    add_header(slide, "Conclusion & Future Scope", 8)

    cols = [
        ("Key Outcomes", TEAL, 0.65, [
            ("Zero-Wastage FEFO:", "Earliest-expiring batches deducted atomically across multi-lot stock."),
            ("Automated Clinical Alerts:", "Deduplicated threshold warnings trigger instant Gmail SMTP digests."),
            ("Resilient Cloud Scaling:", "Multi-pod AWS EKS deployment with HPA (1–4) and advisory locks."),
            ("Live SRE Observability:", "15-second Prometheus scraping drives 10-panel Grafana dashboards."),
        ]),
        ("Future Enhancements", BLUE, 6.85, [
            ("Barcode & QR Scanning:", "Capture GS1 batch numbers and expiry dates at receiving."),
            ("HL7 / FHIR Integration:", "Stream inpatient ward prescriptions directly from hospital EMRs."),
            ("ML Demand Forecasting:", "Predict seasonal consumption spikes to compute dynamic thresholds."),
            ("Multi-Branch Federation:", "Coordinate central warehouse stock transfers across satellite clinics."),
        ]),
    ]

    for title, hdr_col, x, items in cols:
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(1.38), Inches(5.83), Inches(5.35))
        card.fill.solid()
        card.fill.fore_color.rgb = SLATE_LIGHT
        card.line.color.rgb = hdr_col
        card.line.width = Pt(1.6)

        hdr = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(1.38), Inches(5.83), Inches(0.62))
        hdr.fill.solid()
        hdr.fill.fore_color.rgb = hdr_col
        hdr.line.fill.background()
        htf = hdr.text_frame
        htf.vertical_anchor = MSO_ANCHOR.MIDDLE
        htf.margin_left = Inches(0.28)
        hp = htf.paragraphs[0]
        hr = hp.add_run()
        hr.text = title
        hr.font.name = FONT_FAMILY
        hr.font.size = Pt(20)
        hr.font.bold = True
        hr.font.color.rgb = WHITE

        tb = slide.shapes.add_textbox(Inches(x + 0.30), Inches(2.25), Inches(5.23), Inches(4.25))
        add_bullet_items(tb.text_frame, items, font_size=17, space_after=22, bullet_color=hdr_col)


def main():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    build_slide_1_title(prs)
    build_slide_2_intro(prs)
    build_slide_3_problem(prs)
    build_slide_4_architecture(prs)
    build_slide_5_program_flow(prs)
    build_slide_6_devops(prs)
    build_slide_7_snapshots(prs)
    build_slide_8_conclusion(prs)

    prs.save(str(OUTPUT_PPTX))
    print(f"Successfully generated {OUTPUT_PPTX}")


if __name__ == "__main__":
    main()
