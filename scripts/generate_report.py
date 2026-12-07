#!/usr/bin/env python3
"""
Programmatic Academic Project Report Generator for MediTrack.
Generates MediTrack_Project_Report.docx complying strictly with A4 dimensions,
Times New Roman typography, OOXML section breaks, page numbering rules,
formatted tables, and embedded 300 DPI matplotlib diagrams.
"""

from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Mm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT_DIR = Path(__file__).resolve().parent.parent
DIAG_DIR = Path(__file__).resolve().parent / "diagrams"
OUTPUT_DOCX = ROOT_DIR / "MediTrack_Project_Report.docx"

# Printable width for A4 (210mm) - left (31.75mm) - right (25.4mm) = 152.85mm
PRINTABLE_WIDTH_MM = 152.85

NAVY = RGBColor(0x0F, 0x2C, 0x59)
TEAL = RGBColor(0x0D, 0x6E, 0x6E)
BLUE = RGBColor(0x1D, 0x4E, 0xD8)
BLACK = RGBColor(0x11, 0x18, 0x27)
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
BASE_FONT = "Calibri"

_BOOKMARK_COUNTER = 1


# ---------------------------------------------------------------------------
# Low-level OOXML Helpers
# ---------------------------------------------------------------------------

def set_run_font(run, size_pt=11, bold=False, italic=False, color=BLACK, name=BASE_FONT):
    run.font.name = name
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    if color is not None:
        run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), name)
    rFonts.set(qn("w:hAnsi"), name)
    rFonts.set(qn("w:cs"), name)
    rFonts.set(qn("w:eastAsia"), name)


def configure_a4_section(section):
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.top_margin = Inches(1.0)
    section.bottom_margin = Inches(1.0)
    section.right_margin = Inches(1.0)
    section.left_margin = Inches(1.25)
    section.header_distance = Mm(12.7)
    section.footer_distance = Mm(12.7)


def set_page_number_type(section, fmt="decimal", start=1):
    sectPr = section._sectPr
    for child in list(sectPr):
        if child.tag == qn("w:pgNumType"):
            sectPr.remove(child)
    pgNumType = OxmlElement("w:pgNumType")
    pgNumType.set(qn("w:fmt"), fmt)
    if start is not None:
        pgNumType.set(qn("w:start"), str(start))
    sectPr.append(pgNumType)


def clear_header_footer(hf):
    hf.is_linked_to_previous = False
    for p in list(hf.paragraphs):
        p._element.getparent().remove(p._element)
    p = hf.add_paragraph()
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.space_before = Pt(0)


def add_field(paragraph, field_expr, fallback_text="1", size_pt=11, bold=False, color=BLACK, name=BASE_FONT):
    run_begin = paragraph.add_run()
    set_run_font(run_begin, size_pt=size_pt, bold=bold, color=color, name=name)
    fldChar1 = OxmlElement("w:fldChar")
    fldChar1.set(qn("w:fldCharType"), "begin")
    run_begin._r.append(fldChar1)

    run_instr = paragraph.add_run()
    set_run_font(run_instr, size_pt=size_pt, bold=bold, color=color, name=name)
    instrText = OxmlElement("w:instrText")
    instrText.set(qn("xml:space"), "preserve")
    instrText.text = f" {field_expr} "
    run_instr._r.append(instrText)

    run_sep = paragraph.add_run()
    set_run_font(run_sep, size_pt=size_pt, bold=bold, color=color, name=name)
    fldChar2 = OxmlElement("w:fldChar")
    fldChar2.set(qn("w:fldCharType"), "separate")
    run_sep._r.append(fldChar2)

    run_val = paragraph.add_run(fallback_text)
    set_run_font(run_val, size_pt=size_pt, bold=bold, color=color, name=name)

    run_end = paragraph.add_run()
    set_run_font(run_end, size_pt=size_pt, bold=bold, color=color, name=name)
    fldChar3 = OxmlElement("w:fldChar")
    fldChar3.set(qn("w:fldCharType"), "end")
    run_end._r.append(fldChar3)


def add_internal_hyperlink(paragraph, anchor_name, text, size_pt=11, bold=False, italic=False, color=NAVY, underline=False):
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("w:anchor"), anchor_name)
    hyperlink.set(qn("w:history"), "1")

    run_el = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    rFonts = OxmlElement("w:rFonts")
    for attr in ["w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"]:
        rFonts.set(qn(attr), BASE_FONT)
    rPr.append(rFonts)
    if bold:
        rPr.append(OxmlElement("w:b"))
    if italic:
        rPr.append(OxmlElement("w:i"))
    if underline:
        u = OxmlElement("w:u")
        u.set(qn("w:val"), "single")
        rPr.append(u)
    if color is not None:
        c = OxmlElement("w:color")
        c.set(qn("w:val"), f"{color[0]:02X}{color[1]:02X}{color[2]:02X}")
        rPr.append(c)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(int(size_pt * 2)))
    szCs = OxmlElement("w:szCs")
    szCs.set(qn("w:val"), str(int(size_pt * 2)))
    rPr.append(sz)
    rPr.append(szCs)

    t = OxmlElement("w:t")
    t.set(qn("xml:space"), "preserve")
    t.text = text

    run_el.append(rPr)
    run_el.append(t)
    hyperlink.append(run_el)
    paragraph._p.append(hyperlink)


def add_centered_page_number_footer(footer_obj):
    footer_obj.is_linked_to_previous = False
    for p in list(footer_obj.paragraphs):
        p._element.getparent().remove(p._element)
    p = footer_obj.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    add_field(p, "PAGE", fallback_text="", size_pt=11, bold=False, color=MUTED)


def add_running_header_with_toc_link(header_obj):
    header_obj.is_linked_to_previous = False
    for p in list(header_obj.paragraphs):
        p._element.getparent().remove(p._element)
    p = header_obj.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.tab_stops.add_tab_stop(Mm(PRINTABLE_WIDTH_MM), WD_TAB_ALIGNMENT.RIGHT)
    pPr = p._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'<w:bottom w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/>'
        f'</w:pBdr>'
    )
    pPr.append(pBdr)
    r_left = p.add_run("MediTrack — Clinical Pharmacy Inventory & Cloud Observability Platform")
    set_run_font(r_left, size_pt=9, italic=True, color=MUTED)
    r_tab = p.add_run("\t")
    set_run_font(r_tab, size_pt=9, color=MUTED)
    add_internal_hyperlink(p, "bm_toc", "↑ Table of Contents", size_pt=9, bold=True, color=TEAL, underline=False)


def add_bookmark_to_paragraph(paragraph, bookmark_name):
    global _BOOKMARK_COUNTER
    bm_id = str(_BOOKMARK_COUNTER)
    _BOOKMARK_COUNTER += 1
    p_elem = paragraph._p
    bm_start = OxmlElement("w:bookmarkStart")
    bm_start.set(qn("w:id"), bm_id)
    bm_start.set(qn("w:name"), bookmark_name)
    bm_end = OxmlElement("w:bookmarkEnd")
    bm_end.set(qn("w:id"), bm_id)
    pPr = p_elem.find(qn("w:pPr"))
    if pPr is not None:
        pPr.addnext(bm_start)
    else:
        p_elem.insert(0, bm_start)
    p_elem.append(bm_end)


def set_outline_level(paragraph, level: int):
    pPr = paragraph._p.get_or_add_pPr()
    for el in list(pPr):
        if el.tag == qn("w:outlineLvl"):
            pPr.remove(el)
    outline = OxmlElement("w:outlineLvl")
    outline.set(qn("w:val"), str(level))
    pPr.append(outline)


# ---------------------------------------------------------------------------
# High-Level Document Element Builders
# ---------------------------------------------------------------------------

def add_body_para(doc, text="", bold_prefix=None, space_after=6):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.line_spacing = 1.35
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        set_run_font(r_pre, size_pt=11, bold=True, color=NAVY)
    if text:
        r = p.add_run(text)
        set_run_font(r, size_pt=11, bold=False, color=BLACK)
    return p


def add_bullet_para(doc, bold_prefix, text):
    p = doc.add_paragraph(style="List Bullet")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.line_spacing = 1.35
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(4)
    if bold_prefix:
        r1 = p.add_run(bold_prefix)
        set_run_font(r1, size_pt=11, bold=True, color=NAVY)
    r2 = p.add_run(text)
    set_run_font(r2, size_pt=11, bold=False, color=BLACK)
    return p


def add_chapter_heading(doc, title, bookmark_name=None, page_break=True, is_outline=True):
    style_name = "Heading 1" if is_outline else "Normal"
    p = doc.add_paragraph(style=style_name)
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.page_break_before = page_break
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(10)
    pPr = p._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'<w:bottom w:val="single" w:sz="10" w:space="4" w:color="1D4ED8"/>'
        f'</w:pBdr>'
    )
    pPr.append(pBdr)
    r = p.add_run(title)
    set_run_font(r, size_pt=16, bold=True, color=NAVY)
    if bookmark_name:
        add_bookmark_to_paragraph(p, bookmark_name)
    return p


def add_section_heading(doc, title, bookmark_name=None):
    p = doc.add_paragraph(style="Heading 2")
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.line_spacing = 1.25
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(title)
    set_run_font(r, size_pt=12.5, bold=True, color=TEAL)
    if bookmark_name:
        add_bookmark_to_paragraph(p, bookmark_name)
    return p


def set_cell_shading(cell, fill_hex):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def style_table_borders(table, border_color="CBD5E1"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="6" w:space="0" w:color="64748B"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="64748B"/>'
        f'<w:left w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:right w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def add_table_with_caption(doc, table_num, caption_text, headers, rows, col_widths_mm=None, bookmark_name=None):
    # Caption AT THE TOP in Times New Roman 10 pt with keep_with_next = True
    cap_p = doc.add_paragraph()
    cap_p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    cap_p.paragraph_format.keep_with_next = True
    cap_p.paragraph_format.line_spacing = 1.15
    cap_p.paragraph_format.space_before = Pt(8)
    cap_p.paragraph_format.space_after = Pt(4)
    r_lbl = cap_p.add_run(f"Table {table_num}: ")
    set_run_font(r_lbl, size_pt=10, bold=True)
    r_txt = cap_p.add_run(caption_text)
    set_run_font(r_txt, size_pt=10, bold=False)
    if bookmark_name:
        add_bookmark_to_paragraph(cap_p, bookmark_name)

    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    style_table_borders(table)

    # Header row
    hdr_row = table.rows[0]
    trPr = hdr_row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))
    trPr.append(OxmlElement("w:cantSplit"))

    for idx, h_text in enumerate(headers):
        cell = hdr_row.cells[idx]
        if col_widths_mm:
            cell.width = Mm(col_widths_mm[idx])
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, "E2E8F0")
        set_cell_margins(cell, top=90, bottom=90, left=100, right=100)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h_text)
        set_run_font(r, size_pt=10, bold=True, color=NAVY)

    # Data rows
    for r_idx, row_vals in enumerate(rows):
        row = table.rows[r_idx + 1]
        r_trPr = row._tr.get_or_add_trPr()
        r_trPr.append(OxmlElement("w:cantSplit"))
        bg_hex = "F8FAFC" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row_vals):
            cell = row.cells[c_idx]
            if col_widths_mm:
                cell.width = Mm(col_widths_mm[c_idx])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            set_cell_shading(cell, bg_hex)
            set_cell_margins(cell, top=75, bottom=75, left=100, right=100)
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.line_spacing = 1.15
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(str(val))
            set_run_font(r, size_pt=10, bold=(c_idx == 0 and len(headers) <= 4 and len(str(val)) < 26), color=BLACK)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(6)
    spacer.paragraph_format.line_spacing = 1.0
    return table


def add_figure_with_caption(doc, fig_num, caption_text, image_path, width_mm=148, bookmark_name=None):
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.keep_with_next = True
    p_img.paragraph_format.space_before = Pt(8)
    p_img.paragraph_format.space_after = Pt(4)
    p_img.paragraph_format.line_spacing = 1.0
    run_img = p_img.add_run()
    run_img.add_picture(str(image_path), width=Mm(width_mm))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(10)
    p_cap.paragraph_format.line_spacing = 1.15
    r1 = p_cap.add_run(f"Figure {fig_num}: ")
    set_run_font(r1, size_pt=10, bold=True)
    r2 = p_cap.add_run(caption_text)
    set_run_font(r2, size_pt=10, bold=False)
    if bookmark_name:
        add_bookmark_to_paragraph(p_cap, bookmark_name)


def add_snapshot_placeholder(doc, fig_num, caption_text, instructions, bookmark_name=None):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="dashed" w:sz="10" w:space="0" w:color="64748B"/>'
        f'<w:bottom w:val="dashed" w:sz="10" w:space="0" w:color="64748B"/>'
        f'<w:left w:val="dashed" w:sz="10" w:space="0" w:color="64748B"/>'
        f'<w:right w:val="dashed" w:sz="10" w:space="0" w:color="64748B"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)
    row = tbl.rows[0]
    row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    trHeight = OxmlElement("w:trHeight")
    trHeight.set(qn("w:val"), "3900")  # ~2.7 in tall placeholder frame
    trHeight.set(qn("w:hRule"), "atLeast")
    row._tr.get_or_add_trPr().append(trHeight)

    cell = row.cells[0]
    cell.width = Mm(148)
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    set_cell_shading(cell, "F8FAFC")
    set_cell_margins(cell, top=180, bottom=180, left=220, right=220)

    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.line_spacing = 1.3
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(4)
    r_title = p.add_run(f"[ INSERT SYSTEM SNAPSHOT — FIGURE {fig_num} ]\n")
    set_run_font(r_title, size_pt=11, bold=True, color=NAVY)
    r_desc = p.add_run(instructions)
    set_run_font(r_desc, size_pt=10, italic=True, color=SLATE)

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(4)
    p_cap.paragraph_format.space_after = Pt(10)
    p_cap.paragraph_format.line_spacing = 1.15
    r1 = p_cap.add_run(f"Figure {fig_num}: ")
    set_run_font(r1, size_pt=10, bold=True)
    r2 = p_cap.add_run(caption_text)
    set_run_font(r2, size_pt=10, bold=False)
    if bookmark_name:
        add_bookmark_to_paragraph(p_cap, bookmark_name)


def add_code_block(doc, title, code_text):
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_title.paragraph_format.keep_with_next = True
    p_title.paragraph_format.space_before = Pt(8)
    p_title.paragraph_format.space_after = Pt(3)
    p_title.paragraph_format.line_spacing = 1.15
    rt = p_title.add_run(title)
    set_run_font(rt, size_pt=10.5, bold=True, color=NAVY)

    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    style_table_borders(tbl, border_color="CBD5E1")
    cell = tbl.rows[0].cells[0]
    cell.width = Mm(152)
    set_cell_shading(cell, "F8FAFC")
    set_cell_margins(cell, top=100, bottom=100, left=130, right=130)

    lines = code_text.rstrip().splitlines()
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.line_spacing = 1.08
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run("\n".join(lines))
    set_run_font(r, size_pt=8.5, bold=False, color=BLACK, name="Courier New")

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(6)
    sp.paragraph_format.line_spacing = 1.0


def add_interactive_banner(doc, text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:left w:val="single" w:sz="18" w:space="0" w:color="1D4ED8"/>'
        f'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)
    cell = tbl.rows[0].cells[0]
    cell.width = Mm(PRINTABLE_WIDTH_MM)
    set_cell_shading(cell, "EFF6FF")
    set_cell_margins(cell, top=80, bottom=80, left=140, right=120)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.line_spacing = 1.2
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(text)
    set_run_font(r, size_pt=9.5, italic=True, color=NAVY)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)
    sp.paragraph_format.line_spacing = 1.0


def add_prelim_nav_bar(doc, active="toc"):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.2

    items = [
        ("toc", "bm_toc", "Table of Contents"),
        ("lot", "bm_lot", "List of Tables"),
        ("lof", "bm_lof", "List of Figures"),
    ]
    for idx, (key, bm, label) in enumerate(items):
        if idx > 0:
            sep = p.add_run("   •   ")
            set_run_font(sep, size_pt=9.5, color=MUTED)
        if key == active:
            r = p.add_run(f"[ {label} ]")
            set_run_font(r, size_pt=9.5, bold=True, color=NAVY)
        else:
            add_internal_hyperlink(p, bm, f"→ {label}", size_pt=9.5, bold=True, color=TEAL)


def build_interactive_toc_table(doc, entries):
    tbl = doc.add_table(rows=1 + len(entries), cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="8" w:space="0" w:color="0F2C59"/>'
        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="0F2C59"/>'
        f'<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        f'<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

    widths = [132.85, 20.0]
    hdr = tbl.rows[0]
    hdr._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))
    hdr._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    for c_idx, title in enumerate(["Chapter / Section Heading (Click to Jump)", "Page"]):
        cell = hdr.cells[c_idx]
        cell.width = Mm(widths[c_idx])
        set_cell_shading(cell, "0F2C59")
        set_cell_margins(cell, top=85, bottom=85, left=110, right=110)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if c_idx == 1 else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(title)
        set_run_font(r, size_pt=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))

    for idx, (label, bm, indent_mm, est_page) in enumerate(entries):
        row = tbl.rows[idx + 1]
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        is_chapter = (indent_mm == 0)
        bg = "F1F5F9" if is_chapter else "FFFFFF"

        c_title = row.cells[0]
        c_title.width = Mm(widths[0])
        set_cell_shading(c_title, bg)
        set_cell_margins(c_title, top=65 if is_chapter else 48, bottom=65 if is_chapter else 48, left=110, right=90)
        p0 = c_title.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p0.paragraph_format.space_before = Pt(0)
        p0.paragraph_format.space_after = Pt(0)
        p0.paragraph_format.line_spacing = 1.15
        if is_chapter:
            add_internal_hyperlink(p0, bm, label, size_pt=10.5, bold=True, color=NAVY)
        else:
            p0.paragraph_format.left_indent = Mm(6)
            r_arr = p0.add_run("↳  ")
            set_run_font(r_arr, size_pt=9.5, color=TEAL)
            add_internal_hyperlink(p0, bm, label, size_pt=10, bold=False, color=SLATE)

        c_pg = row.cells[1]
        c_pg.width = Mm(widths[1])
        set_cell_shading(c_pg, bg)
        set_cell_margins(c_pg, top=65 if is_chapter else 48, bottom=65 if is_chapter else 48, left=60, right=110)
        p1 = c_pg.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p1.paragraph_format.space_before = Pt(0)
        p1.paragraph_format.space_after = Pt(0)
        p1.paragraph_format.line_spacing = 1.15
        add_field(
            p1,
            f"PAGEREF {bm} \\h",
            fallback_text=str(est_page),
            size_pt=10 if is_chapter else 9.5,
            bold=is_chapter,
            color=TEAL if is_chapter else MUTED,
        )


def build_interactive_index_table(doc, entries, kind="Table", accent_hex="0F2C59", row_tint="F8FAFC"):
    tbl = doc.add_table(rows=1 + len(entries), cols=3)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="8" w:space="0" w:color="{accent_hex}"/>'
        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="{accent_hex}"/>'
        f'<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        f'<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

    widths = [24.0, 108.85, 20.0]
    hdr = tbl.rows[0]
    hdr._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))
    hdr._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    for c_idx, title in enumerate([f"{kind} No.", f"{kind} Title (Click to Jump)", "Page"]):
        cell = hdr.cells[c_idx]
        cell.width = Mm(widths[c_idx])
        set_cell_shading(cell, accent_hex)
        set_cell_margins(cell, top=85, bottom=85, left=100, right=100)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if c_idx == 2 else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(title)
        set_run_font(r, size_pt=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))

    for idx, (full_label, bm, est_page) in enumerate(entries):
        row = tbl.rows[idx + 1]
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        bg = row_tint if idx % 2 == 1 else "FFFFFF"
        code, desc = full_label.split(": ", 1)

        c0 = row.cells[0]
        c0.width = Mm(widths[0])
        set_cell_shading(c0, bg)
        set_cell_margins(c0, top=65, bottom=65, left=100, right=60)
        p0 = c0.paragraphs[0]
        p0.paragraph_format.space_before = Pt(0)
        p0.paragraph_format.space_after = Pt(0)
        p0.paragraph_format.line_spacing = 1.15
        add_internal_hyperlink(p0, bm, code, size_pt=10, bold=True, color=TEAL if kind == "Table" else BLUE)

        c1 = row.cells[1]
        c1.width = Mm(widths[1])
        set_cell_shading(c1, bg)
        set_cell_margins(c1, top=65, bottom=65, left=80, right=80)
        p1 = c1.paragraphs[0]
        p1.paragraph_format.space_before = Pt(0)
        p1.paragraph_format.space_after = Pt(0)
        p1.paragraph_format.line_spacing = 1.15
        add_internal_hyperlink(p1, bm, desc, size_pt=10, bold=False, color=BLACK)

        c2 = row.cells[2]
        c2.width = Mm(widths[2])
        set_cell_shading(c2, bg)
        set_cell_margins(c2, top=65, bottom=65, left=60, right=100)
        p2 = c2.paragraphs[0]
        p2.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p2.paragraph_format.space_before = Pt(0)
        p2.paragraph_format.space_after = Pt(0)
        p2.paragraph_format.line_spacing = 1.15
        add_field(p2, f"PAGEREF {bm} \\h", fallback_text=str(est_page), size_pt=10, bold=True, color=NAVY)


def read_slice(rel_path, start_line, end_line):
    path = ROOT_DIR / rel_path
    lines = path.read_text(encoding="utf-8").splitlines()
    slice_lines = lines[start_line - 1 : end_line]
    return "\n".join(f"{idx:>3d} | {ln}" for idx, ln in enumerate(slice_lines, start=start_line))


# ---------------------------------------------------------------------------
# Report Metadata & TOC Registry
# ---------------------------------------------------------------------------

TOC_ENTRIES = [
    ("1. Introduction", "bm_ch1", 0, "1"),
    ("2. Profile of the Problem", "bm_ch2", 0, "3"),
    ("3. Problem Analysis", "bm_ch3", 0, "5"),
    ("3.1 Product definition", "bm_s3_1", 8, "5"),
    ("3.2 Feasibility Analysis", "bm_s3_2", 8, "6"),
    ("3.3 Project Plan", "bm_s3_3", 8, "8"),
    ("4. Software Requirement Analysis", "bm_ch4", 0, "10"),
    ("4.1 Introduction", "bm_s4_1", 8, "10"),
    ("4.2 General Description", "bm_s4_2", 8, "11"),
    ("4.3 Specific Requirements", "bm_s4_3", 8, "12"),
    ("5. Design", "bm_ch5", 0, "15"),
    ("5.1 System Design", "bm_s5_1", 8, "15"),
    ("5.2 Design Notations", "bm_s5_2", 8, "17"),
    ("5.3 Detailed Design", "bm_s5_3", 8, "19"),
    ("5.4 Flowcharts", "bm_s5_4", 8, "24"),
    ("5.5 Pseudo code", "bm_s5_5", 8, "25"),
    ("6. Implementation", "bm_ch6", 0, "28"),
    ("6.1 Implementation of the project", "bm_s6_1", 8, "28"),
    ("6.2 Conversion Plan", "bm_s6_2", 8, "31"),
    ("6.3 Post-Implementation and Software Maintenance", "bm_s6_3", 8, "32"),
    ("7. Project Legacy", "bm_ch7", 0, "34"),
    ("8. Source Code & System Snapshots", "bm_ch8", 0, "36"),
    ("8.1 Key Source Code Listings", "bm_s8_1", 8, "36"),
    ("8.2 System Snapshots", "bm_s8_2", 8, "41"),
    ("9. Bibliography", "bm_ch9", 0, "44"),
]

LOT_ENTRIES = [
    ("Table 1: Feasibility Analysis Summary Matrix for MediTrack", "bm_tbl_1", "7"),
    ("Table 2: Project Work Breakdown Structure (WBS) and Milestone Schedule", "bm_tbl_2", "8"),
    ("Table 3: Project Risk Register and Mitigation Matrix", "bm_tbl_3", "9"),
    ("Table 4: Functional Requirements Specification (FR-1 through FR-10)", "bm_tbl_4", "13"),
    ("Table 5: Non-Functional Requirements Specification (NFR-1 through NFR-6)", "bm_tbl_5", "14"),
    ("Table 6: MediTrack PostgreSQL Database Schema — Core Pharmacy & Batch Tables", "bm_tbl_6", "20"),
    ("Table 7: MediTrack PostgreSQL Database Schema — POS, Alerting & Reorder Tables", "bm_tbl_7", "21"),
    ("Table 8: MediTrack REST API Endpoint Specification Matrix", "bm_tbl_8", "22"),
    ("Table 9: Automated Pytest Verification Suite Summary (20 Test Cases)", "bm_tbl_9", "30"),
    ("Table 10: Legacy Spreadsheet to MediTrack POS CSV Mapping Specification", "bm_tbl_10", "31"),
    ("Table 11: Kubernetes Workload Resource Requests, Limits & HPA Thresholds", "bm_tbl_11", "33"),
]

LOF_ENTRIES = [
    ("Figure 1: MediTrack Cloud-Native System Architecture on Amazon EKS", "bm_fig_1", "16"),
    ("Figure 2: Level-1 Data Flow Diagram (DFD) for Pharmacy Inventory and Alerting", "bm_fig_2", "18"),
    ("Figure 3: Entity-Relationship (ER) Diagram of the MediTrack PostgreSQL Schema", "bm_fig_3", "19"),
    ("Figure 4: Flowchart of FEFO Batch Allocation and Automated Gmail SMTP Alerting", "bm_fig_4", "24"),
    ("Figure 5: Kubernetes Pod Topology and Prometheus-Grafana Observability Pipeline", "bm_fig_5", "32"),
    ("Figure 6: MediTrack Clinical Dashboard and Pharmacy Inventory User Interface", "bm_fig_6", "41"),
    ("Figure 7: FEFO Order Dispensing and Low-Stock Alert Trigger Execution", "bm_fig_7", "42"),
    ("Figure 8: Gmail SMTP Clinical Pharmacy Alert Digest Email Receipt", "bm_fig_8", "42"),
    ("Figure 9: Grafana MediTrack Pharmacy & API Observability Live Dashboard", "bm_fig_9", "43"),
    ("Figure 10: AWS EKS Cluster Node Status and Kubernetes Workload Verification", "bm_fig_10", "43"),
]


# ---------------------------------------------------------------------------
# Report Content Builders
# ---------------------------------------------------------------------------

def build_cover_page(doc):
    sec1 = doc.sections[0]
    configure_a4_section(sec1)
    sec1.different_first_page_header_footer = True
    clear_header_footer(sec1.header)
    clear_header_footer(sec1.footer)
    clear_header_footer(sec1.first_page_header)
    clear_header_footer(sec1.first_page_footer)

    def add_cover_line(text, size_pt=12, bold=True, space_before=0, space_after=6, color=BLACK):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.line_spacing = 1.35
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        r = p.add_run(text)
        set_run_font(r, size_pt=size_pt, bold=bold, color=color)
        return p

    add_cover_line("[UNIVERSITY / INSTITUTION NAME]", size_pt=14, bold=True, space_before=12, space_after=6)
    add_cover_line("[DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING]", size_pt=12, bold=True, space_after=36)

    add_cover_line("A PROJECT REPORT ON", size_pt=12, bold=True, space_before=18, space_after=14)
    add_cover_line(
        "MEDITRACK: CLINICAL PHARMACY INVENTORY &\nCLOUD OBSERVABILITY PLATFORM",
        size_pt=18, bold=True, space_after=14, color=NAVY
    )
    add_cover_line(
        "A Cloud-Native Full-Stack System Featuring FEFO Batch Dispensing, Automated SMTP Surveillance, "
        "and Kubernetes Observability on Amazon EKS",
        size_pt=12, bold=False, space_after=36
    )

    add_cover_line(
        "Submitted in partial fulfillment of the requirements for the award of the degree of\n"
        "[BACHELOR OF TECHNOLOGY / MASTER OF COMPUTER APPLICATIONS]",
        size_pt=12, bold=False, space_after=36
    )

    add_cover_line("[SUBMITTED BY: RAJDEEP TALUKDAR]", size_pt=12, bold=True, space_after=6)
    add_cover_line("[ROLL / REGISTRATION NO.]", size_pt=12, bold=True, space_after=28)

    add_cover_line("[UNDER THE GUIDANCE OF: SUPERVISOR NAME]", size_pt=12, bold=True, space_after=40)

    add_cover_line("[DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING]", size_pt=12, bold=True, space_after=4)
    add_cover_line("[UNIVERSITY / INSTITUTION NAME]", size_pt=12, bold=True, space_after=4)
    add_cover_line("[DECEMBER 2026]", size_pt=12, bold=True, space_after=0)


def build_preliminary_pages(doc):
    sec2 = doc.add_section(WD_SECTION.NEW_PAGE)
    configure_a4_section(sec2)
    sec2.different_first_page_header_footer = False
    clear_header_footer(sec2.header)
    set_page_number_type(sec2, fmt="lowerRoman", start=1)
    add_centered_page_number_footer(sec2.footer)

    # TABLE OF CONTENTS
    add_chapter_heading(doc, "Table of Contents", bookmark_name="bm_toc", page_break=False, is_outline=False)
    add_prelim_nav_bar(doc, active="toc")
    add_interactive_banner(
        doc,
        "Interactive Navigation: Hold Ctrl + Click (Cmd + Click on macOS) on any chapter, section, or page number below to jump directly to it. Press Ctrl+A then F9 in Word to refresh dynamic page numbers."
    )
    build_interactive_toc_table(doc, TOC_ENTRIES)

    # LIST OF TABLES
    add_chapter_heading(doc, "List of Tables", bookmark_name="bm_lot", page_break=True, is_outline=False)
    add_prelim_nav_bar(doc, active="lot")
    add_interactive_banner(
        doc,
        "Interactive Table Index: Click any table number or title below to jump directly to its corresponding data specification in the report."
    )
    build_interactive_index_table(doc, LOT_ENTRIES, kind="Table", accent_hex="0F2C59", row_tint="F8FAFC")

    # LIST OF FIGURES
    add_chapter_heading(doc, "List of Figures", bookmark_name="bm_lof", page_break=True, is_outline=False)
    add_prelim_nav_bar(doc, active="lof")
    add_interactive_banner(
        doc,
        "Interactive Figure Index: Click any figure number or caption below to jump directly to the architecture diagram, DFD, ER schema, flowchart, or snapshot."
    )
    build_interactive_index_table(doc, LOF_ENTRIES, kind="Figure", accent_hex="0D6E6E", row_tint="F0FDFA")


def build_chapter_1(doc):
    add_chapter_heading(doc, "1. Introduction", bookmark_name="bm_ch1", page_break=False)

    add_body_para(
        doc,
        "Modern hospital pharmacies operate at the critical intersection of clinical safety, regulatory compliance, "
        "and real-time supply chain logistics. A tertiary-care hospital routinely dispenses hundreds of high-alert "
        "formulations daily across Intensive Care Units (ICUs), Emergency Departments, Surgical Theatres, Pediatrics, "
        "and Outpatient Departments (OPDs). Unlike general retail warehousing, clinical pharmacy inventory carries strict "
        "pharmacological constraints: drug potency degrades at expiry, controlled substances such as Schedule H1 and "
        "Narcotic analgesics demand verifiable prescriber attribution, and stockouts of life-saving vasopressors or "
        "broad-spectrum carbapenems pose immediate risks to patient survival."
    )
    add_body_para(
        doc,
        "MediTrack is a production-grade, cloud-native Clinical Pharmacy Inventory and Cloud Observability Platform "
        "engineered to eliminate stock visibility blind spots, enforce First-Expired, First-Out (FEFO) batch "
        "dispensing, automate low-stock and expiry alerting, and expose real-time operational telemetry for DevOps "
        "and clinical administrators. Built with a decoupled three-tier architecture, MediTrack pairs an asynchronous "
        "FastAPI REST backend (Python 3.12 with SQLAlchemy 2.0 Async ORM and Alembic schema migrations) and a React 18 "
        "Single-Page Application (SPA) served behind Nginx 1.27 with a persistent PostgreSQL 16 relational store."
    )
    add_body_para(
        doc,
        "At the clinical operations layer, MediTrack manages an 85-item hospital formulary across eight therapeutic "
        "categories (Antibiotics, Pain Relievers, Vitamins & Supplements, Antiviral Drugs, Diabetes Care, Cardiovascular, "
        "Allergy Medication, and Respiratory Medicines) with full batch-lot expiry tracking, Point-of-Sale (POS) patient "
        "and ward dispensing, OpenFDA official drug label verification, bulk CSV formulary ingestion, and a state-machine-governed "
        "procurement reorder pipeline. Every inventory mutation—whether manual adjustment, CSV bulk restock, order dispensing, "
        "or reorder fulfillment—is atomically recorded in an immutable StockHistory audit ledger."
    )
    add_body_para(
        doc,
        "At the cloud infrastructure and observability layer, MediTrack is containerized via multi-stage Dockerfiles "
        "for both local verification (5-service Docker Compose stack) and production orchestration on Amazon Elastic "
        "Kubernetes Service (Amazon EKS, Kubernetes v1.37 in eu-north-1 Stockholm). Backend pods expose Prometheus "
        "histograms, request counters, and seven live clinical domain gauges on the /metrics endpoint, scraped every "
        "15 seconds by kube-prometheus-stack and visualized in a pre-provisioned 10-panel Grafana dashboard titled "
        "MediTrack Pharmacy & API Observability. Horizontal Pod Autoscaling (HPA v2) scales backend replicas between "
        "1 and 4 pods at a 70% CPU utilization target, while an automated APScheduler job guarded by PostgreSQL advisory "
        "locks evaluates threshold and expiry rules without duplicate execution across replicas."
    )
    add_body_para(
        doc,
        "This project report presents the complete engineering lifecycle of MediTrack. Chapter 2 formalizes the problem "
        "profile, rationale, and study scope. Chapter 3 details product definition, multi-dimensional feasibility, and "
        "project planning. Chapter 4 specifies formal functional and non-functional software requirements. Chapter 5 "
        "presents the system architecture, Data Flow Diagrams, Entity-Relationship schema, database and API specifications, "
        "control flowcharts, and algorithmic pseudo code. Chapter 6 covers backend, frontend, containerization, and AWS EKS "
        "implementation alongside legacy conversion and post-deployment maintenance. Chapters 7, 8, and 9 conclude with "
        "future enhancements, verified source code listings, system snapshot templates, and bibliographic references."
    )


def build_chapter_2(doc):
    add_chapter_heading(
        doc,
        "2. Profile of the Problem",
        bookmark_name="bm_ch2",
        page_break=True,
    )

    add_body_para(
        doc,
        "Despite rapid digitization in electronic medical records (EMRs), many hospital pharmacy departments still rely "
        "on disconnected spreadsheets, paper-based bin cards, or legacy billing terminals that lack batch-level expiry "
        "awareness and proactive alerting. Through analysis of hospital pharmacy workflows, four systemic failure modes "
        "emerge in traditional inventory management:",
    )
    add_bullet_para(
        doc,
        "Manual Stock Ledger Limitations and Audit Blind Spots: ",
        "Spreadsheet-driven stock logs allow unvalidated overwrites, negative stock balances during concurrent billing, "
        "and silent edits without user attribution or reason codes. When discrepancies arise during statutory narcotics "
        "or Schedule H1 inspections, pharmacists cannot reconstruct an immutable chronological trail of who altered "
        "quantities, when the change occurred, or which patient UHID or ward received the batch."
    )
    add_bullet_para(
        doc,
        "Batch Expiry Wastage Due to Lack of FEFO Enforcement: ",
        "Hospital pharmacies frequently hold multiple manufacturing lots of the same generic salt with staggered "
        "expiration dates. Conventional First-In, First-Out (FIFO) or ad-hoc shelf picking often leaves earlier-expiring "
        "vials untouched behind newer shipments, resulting in avoidable pharmaceutical wastage and potential administration "
        "of expired therapeutics."
    )
    add_bullet_para(
        doc,
        "Delayed Reorder Visibility and Alert Fatigue: ",
        "Without automated threshold monitoring, critical ICU drugs (such as Norepinephrine, Vancomycin, or Meropenem) "
        "are discovered to be depleted only when a prescription fails at the dispensing counter. Conversely, naive "
        "polling scripts that regenerate duplicate alerts every hour after a pharmacist has acknowledged an issue cause "
        "notification fatigue and missed escalations."
    )
    add_bullet_para(
        doc,
        "Multi-Role Workflow Gaps and Infrastructure Opacity: ",
        "Hospital operations span administrators, dispensing pharmacists, and read-only clinical viewers, yet legacy "
        "tools rarely enforce granular Role-Based Access Control (RBAC) or token-rotated API security. Furthermore, "
        "traditional deployments lack real-time infrastructure telemetry (API P95 latency, pod CPU saturation, and live "
        "inventory alert gauges), delaying incident response during peak hospital OPD hours."
    )

    add_body_para(
        doc,
        "To design, implement, and deploy an integrated, cloud-native clinical pharmacy inventory and observability "
        "platform that enforces atomic FEFO batch deduction across multi-lot medicine holdings, maintains an immutable "
        "audit history, automates deduplicated threshold/expiry alerting with Gmail STARTTLS email digests and "
        "state-machine-validated procurement reorders, enforces JWT-based RBAC across three clinical roles, and delivers "
        "real-time Kubernetes observability via Prometheus, Grafana, and Horizontal Pod Autoscaling on Amazon EKS.",
        bold_prefix="Formal Problem Statement: ",
    )

    add_body_para(
        doc,
        "The rationale for building MediTrack rests on bridging clinical pharmacy safety with modern cloud-native "
        "Site Reliability Engineering (SRE). Automating FEFO batch selection directly reduces expired drug write-offs, "
        "while mandatory prescriber attribution for Schedule H1 and Narcotic formulations enforces regulatory safety at "
        "the API boundary. Pairing PostgreSQL advisory-locked background scheduling with pre-commit alert snapshotting "
        "ensures reliable email notifications even in multi-replica Kubernetes deployments without blocking HTTP requests.",
        bold_prefix="Rationale of the Study: ",
    )

    add_body_para(
        doc,
        "The scope of this study encompasses the complete software architecture, database modeling, backend API services, "
        "responsive web frontend, automated pytest verification suite, Docker Compose local orchestration, and production "
        "Kubernetes deployment on Amazon EKS (eu-north-1) with kube-prometheus-stack monitoring. The system supports "
        "dual database engines (SQLite for zero-config local development and PostgreSQL 16 for production), external drug "
        "label enrichment via the OpenFDA API, bulk CSV formulary synchronization, and automated Gmail SMTP alert digests. "
        "Direct hospital HL7/FHIR EMR integration and physical hardware barcode scanner drivers are identified as "
        "future extensions outside the current deployment boundary.",
        bold_prefix="Scope of the Study: ",
    )


def build_chapter_3(doc):
    add_chapter_heading(doc, "3. Problem Analysis", bookmark_name="bm_ch3", page_break=True)

    add_section_heading(doc, "3.1 Product definition", bookmark_name="bm_s3_1")
    add_body_para(
        doc,
        "MediTrack is engineered as a modular clinical pharmacy operations suite composed of six tightly integrated "
        "functional subsystems that govern the end-to-end lifecycle of hospital medications from procurement to patient "
        "dispensing and cloud telemetry:"
    )
    add_bullet_para(
        doc,
        "Role-Based Access Control (RBAC) & Authentication Module: ",
        "Implements stateless HS256 JSON Web Tokens (120-minute access tokens and 7-day refresh tokens), bcrypt "
        "password hashing, and strict dependency guards (require_roles) differentiating admin, pharmacist, and viewer "
        "privileges across REST endpoints and React protected routes."
    )
    add_bullet_para(
        doc,
        "Medicine & Batch Master with OpenFDA Enrichment: ",
        "Maintains formulary metadata (generic salt, therapeutic category, clinical department, dosage, unit, INR unit "
        "price, storage requirements, minimum threshold, and regulatory schedule_type) linked to granular ExpiryDate "
        "batch lots, supplemented by a 3.5-second timeout asynchronous OpenFDA drug label lookup client."
    )
    add_bullet_para(
        doc,
        "FEFO Dispensing Engine & Clinical POS Module: ",
        "Processes outpatient (OPD) and inpatient ward orders (#ORDxxx) alongside linked payment records (#TXNxxx). "
        "Enforces Schedule H1/Narcotic prescriber verification, sorts active batches by expiry_date ascending, deducts "
        "quantities sequentially across lots, and writes immutable StockHistory audit entries."
    )
    add_bullet_para(
        doc,
        "Automated Alert & Reorder State-Machine Workflow: ",
        "Evaluates stock against min_threshold and critical_threshold (threshold // 2) plus 7-day/30-day batch "
        "expiry horizons. Deduplicates alerts across both active and acknowledged states, dispatches HTML/plain-text "
        "Gmail SMTP digests via FastAPI BackgroundTasks, and creates pending ReorderRequests governed by a strict "
        "finite state machine (pending -> ordered -> received / cancelled)."
    )
    add_bullet_para(
        doc,
        "CSV Bulk Import & Formulary Synchronization: ",
        "Validates uploaded .csv sheets within a single atomic transaction, resolving existing medicines case-insensitively "
        "to restock balances and register new expiry batches while reporting row-level validation diagnostics."
    )
    add_bullet_para(
        doc,
        "Cloud Observability & Telemetry Pipeline: ",
        "Instruments every HTTP request via PrometheusMiddleware (request counter and latency histogram) and refreshes "
        "seven live clinical gauges on /metrics, feeding Prometheus and a 10-panel Grafana observability dashboard."
    )

    add_section_heading(doc, "3.2 Feasibility Analysis", bookmark_name="bm_s3_2")
    add_body_para(
        doc,
        "Prior to full-scale implementation and AWS cloud provisioning, MediTrack was evaluated across four formal "
        "feasibility dimensions—technical, operational, economic, and schedule—summarized in Table 1."
    )
    add_body_para(
        doc,
        "The selected stack—FastAPI (Python 3.12), React 18 with Vite and Tailwind CSS, PostgreSQL 16, Docker, and "
        "Amazon EKS (Kubernetes v1.37)—uses mature, industry-standard open-source technologies. Dual-engine SQLAlchemy "
        "2.0 ORM support (aiosqlite for local testing and asyncpg for production) ensures seamless parity between "
        "developer workstations and multi-replica EKS pods without proprietary vendor lock-in.",
        bold_prefix="Technical Feasibility: ",
    )
    add_body_para(
        doc,
        "The user interface is modeled around clinical pharmacy terminology (UHID, ward department, schedule badges, "
        "and INR currency formatting) with pre-seeded formulary data (85 medicines) and one-click CSV templates, "
        "minimizing staff onboarding friction. Automated Alembic migrations on container boot eliminate manual DBA steps.",
        bold_prefix="Operational Feasibility: ",
    )
    add_body_para(
        doc,
        "MediTrack eliminates software licensing costs by building exclusively on open-source frameworks (FastAPI, React, "
        "PostgreSQL, Prometheus, Grafana). In the cloud, the cluster is sized for cost efficiency using AWS Free-Tier "
        "eligible m7i-flex.large worker nodes (2 nodes default, autoscaling 1–3) in eu-north-1 (Stockholm) alongside "
        "gp3 EBS volumes (10 GiB for PostgreSQL, 10 GiB for Prometheus, 5 GiB for Grafana) and an automated teardown "
        "script (scripts/teardown-aws.sh) that terminates LoadBalancers and cluster compute immediately after evaluation.",
        bold_prefix="Economic Feasibility: ",
    )
    add_body_para(
        doc,
        "By structuring development into iterative vertical slices—core ORM models and auth, FEFO POS and alerting, "
        "automated pytest verification, Docker Compose integration, and automated EKS deployment scripting—the project "
        "was delivered cleanly within a structured 14-week academic engineering schedule.",
        bold_prefix="Schedule Feasibility: ",
    )

    add_table_with_caption(
        doc,
        1,
        "Feasibility Analysis Summary Matrix for MediTrack",
        ["Dimension", "Evaluation Criteria", "Selected Stack / Strategy", "Feasibility Verdict"],
        [
            [
                "Technical",
                "Async concurrency, FEFO atomicity, multi-arch Docker (arm64 -> amd64), K8s orchestration",
                "FastAPI + SQLAlchemy 2.0 Async, PostgreSQL 16, React 18, Docker buildx, Amazon EKS v1.37",
                "High — Proven async stack with automated migrations and HPA scaling",
            ],
            [
                "Operational",
                "Pharmacist usability, RBAC separation, auditability, zero-downtime rollouts",
                "3 RBAC roles, UHID/Schedule H1 validation, CSV bulk import, K8s readiness probes",
                "High — Minimal training via guided clinical UI and CSV templates",
            ],
            [
                "Economic",
                "Software licensing, cloud compute, storage, and observability tooling cost",
                "100% OSS stack; AWS eu-north-1 m7i-flex.large nodes, gp3 EBS, teardown-aws.sh",
                "High — Zero license cost; controlled AWS usage with one-command teardown",
            ],
            [
                "Schedule",
                "14-week academic delivery across backend, frontend, testing, and cloud DevOps",
                "Modular service-layer architecture, 20 automated pytest tests, scripted IaC deployment",
                "High — All milestones verifiable via automated tests and health checks",
            ],
        ],
        col_widths_mm=[25, 44, 48, 35.85],
        bookmark_name="bm_tbl_1",
    )

    add_section_heading(doc, "3.3 Project Plan", bookmark_name="bm_s3_3")
    add_body_para(
        doc,
        "Project execution followed a five-phase iterative engineering plan combining Agile sprint delivery with "
        "continuous verification. Table 2 outlines the Work Breakdown Structure (WBS) and phased timeline, while "
        "Table 3 documents key technical and operational risks alongside implemented mitigations."
    )

    add_table_with_caption(
        doc,
        2,
        "Project Work Breakdown Structure (WBS) and Milestone Schedule",
        ["Phase", "Work Package & Key Deliverables", "Duration", "Verification Gate"],
        [
            [
                "Phase 1: Inception & Analysis",
                "Clinical workflow study, SRS drafting, ER schema modeling, 85-medicine formulary curation",
                "Weeks 1–2",
                "Approved SRS and 10-table normalized ER design",
            ],
            [
                "Phase 2: Backend Core & Auth",
                "FastAPI setup, SQLAlchemy async models, Alembic migrations, JWT RBAC, Medicine & Stock APIs",
                "Weeks 3–5",
                "Auth & Medicine CRUD pytest cases passing",
            ],
            [
                "Phase 3: FEFO, POS & Alerting",
                "FEFO batch deduction, POS orders/payments, Alert deduplication, Reorder FSM, Gmail SMTP",
                "Weeks 6–8",
                "20/20 pytest integration tests passing",
            ],
            [
                "Phase 4: React SPA & Docker",
                "15 React pages, Axios 401 refresh interceptor, CSV import modal, Nginx 1.27 + 5-service Compose",
                "Weeks 9–11",
                "Vite production build & Docker Compose healthy",
            ],
            [
                "Phase 5: EKS & Observability",
                "ECR amd64 buildx push, EKS v1.37 cluster, EBS CSI gp3, kube-prometheus-stack, Grafana & HPA",
                "Weeks 12–14",
                "Live ELB URL, ServiceMonitor UP, Grafana 10 panels",
            ],
        ],
        col_widths_mm=[34, 62, 22, 34.85],
        bookmark_name="bm_tbl_2",
    )

    add_table_with_caption(
        doc,
        3,
        "Project Risk Register and Mitigation Matrix",
        ["Risk ID", "Identified Engineering / Clinical Risk", "Severity", "Implemented Architectural Mitigation"],
        [
            [
                "R-01",
                "Duplicate background alert emails or scheduler race across 2+ EKS backend replicas",
                "High",
                "PostgreSQL session advisory lock pg_try_advisory_lock(948271) in main.py plus alert deduplication",
            ],
            [
                "R-02",
                "SQLAlchemy DetachedInstanceError when dispatching SMTP emails in BackgroundTasks",
                "Medium",
                "Pre-commit dict snapshotting via prepare_alert_email_payload() before db.commit()",
            ],
            [
                "R-03",
                "Apple Silicon (arm64) Docker images failing with exec format error on EKS x86_64 nodes",
                "High",
                "Cross-platform docker buildx --platform linux/amd64 push pipeline in scripts/deploy-aws.sh",
            ],
            [
                "R-04",
                "OpenFDA external API latency or rate-limit (HTTP 429) stalling medicine creation",
                "Medium",
                "Strict 3.5s httpx AsyncClient timeout and graceful None fallback in services/openfda.py",
            ],
            [
                "R-05",
                "Unintended AWS LoadBalancer or EBS billing after project demonstration",
                "Medium",
                "Automated scripts/teardown-aws.sh deleting namespaces, PVCs, Helm release, and EKS cluster",
            ],
        ],
        col_widths_mm=[16, 48, 20, 68.85],
        bookmark_name="bm_tbl_3",
    )


def build_chapter_4(doc):
    add_chapter_heading(doc, "4. Software Requirement Analysis", bookmark_name="bm_ch4", page_break=True)

    add_section_heading(doc, "4.1 Introduction", bookmark_name="bm_s4_1")
    add_body_para(
        doc,
        "This Software Requirements Specification (SRS) defines the functional, behavioral, interface, and quality "
        "attributes of the MediTrack Clinical Pharmacy Inventory and Cloud Observability Platform. It serves as the "
        "authoritative engineering contract between clinical stakeholders and system developers."
    )
    add_body_para(
        doc,
        "The intended audience of this specification comprises: (1) Hospital Pharmacists responsible for daily drug "
        "dispensing, batch verification, alert acknowledgment, and stock reconciliation; (2) Pharmacy Administrators "
        "managing staff RBAC accounts, formulary catalogs, supplier reorders, and SMTP notifications; and (3) DevOps "
        "and System Administrators overseeing container deployments, Kubernetes HPA scaling, and Prometheus/Grafana "
        "observability. Throughout this chapter, requirements are uniquely indexed as FR-1 through FR-10 for functional "
        "capabilities and NFR-1 through NFR-6 for non-functional constraints."
    )

    add_section_heading(doc, "4.2 General Description", bookmark_name="bm_s4_2")
    add_body_para(
        doc,
        "MediTrack operates as a self-contained web application backed by an asynchronous RESTful API and relational "
        "database, interfacing externally only with the OpenFDA Drug Label API (read-only metadata enrichment) and "
        "Gmail's SMTP server (outbound clinical alert digests). All client-to-backend traffic is routed through Nginx "
        "on port 80, which serves static Vite-compiled assets and reverse-proxies /api/, /metrics, and /health requests "
        "to the FastAPI service on port 8000.",
        bold_prefix="Product Perspective: ",
    )
    add_body_para(
        doc,
        "The system enforces three distinct user classes stored in the users table: Admin (full access including "
        "/api/users/ staff CRUD, test-email triggers, medicine deletion, and operational overrides), Pharmacist "
        "(formulary updates, POS order dispensing, stock adjustments with mandatory reason codes, alert acknowledgment, "
        "and reorder lifecycle approvals), and Viewer (strictly read-only access to the dashboard, medicine catalog, "
        "analytics charts, and stock audit logs).",
        bold_prefix="User Classes and Characteristics: ",
    )
    add_body_para(
        doc,
        "Local development runs on macOS/Linux with Python 3.10+ (verified on Python 3.15.2 in venv and Python 3.12-slim "
        "in Docker), Node.js 20, and SQLite or Docker Compose v2. Production deployment targets Amazon EKS (Kubernetes "
        "v1.37) in eu-north-1 on managed m7i-flex.large Linux/amd64 nodes with EBS CSI storage (gp3 StorageClass) and "
        "Helm-managed kube-prometheus-stack.",
        bold_prefix="Operating Environment: ",
    )
    add_body_para(
        doc,
        "Key design constraints include strict non-negative inventory invariants, immutable audit logging on all stock "
        "changes, stateless JWT authentication (preventing server-side session affinity issues under Kubernetes HPA), "
        "and 72-byte password truncation safety required by bcrypt. Assumptions include valid network egress from EKS "
        "nodes to smtp.gmail.com:587 and api.fda.gov when external integrations are enabled.",
        bold_prefix="Design Constraints and Assumptions: ",
    )

    add_section_heading(doc, "4.3 Specific Requirements", bookmark_name="bm_s4_3")
    add_body_para(
        doc,
        "Table 4 enumerates the ten core functional requirements implemented and verified in the MediTrack platform, "
        "and Table 5 specifies the six non-functional quality, security, and observability requirements."
    )

    add_table_with_caption(
        doc,
        4,
        "Functional Requirements Specification (FR-1 through FR-10)",
        ["Req. ID", "Module / Feature", "Detailed Functional Specification", "Primary Actors"],
        [
            [
                "FR-1",
                "JWT Authentication & RBAC",
                "Authenticate users via bcrypt hashes; issue HS256 access (120m) & refresh (7d) JWTs; enforce role guards on API routes.",
                "All Users",
            ],
            [
                "FR-2",
                "Staff Account Management",
                "Allow Admins to create, update, deactivate, and assign roles/departments for staff accounts while rejecting duplicate emails.",
                "Admin",
            ],
            [
                "FR-3",
                "Medicine & Batch Master",
                "Support full formulary CRUD, therapeutic filtering, schedule classification (OTC/H/H1/Narcotic), and ExpiryDate lot tracking.",
                "Admin, Pharmacist",
            ],
            [
                "FR-4",
                "OpenFDA Drug Label Lookup",
                "Query api.fda.gov/drug/label.json with 3.5s timeout to auto-populate generic salt, manufacturer, dosage form, and storage.",
                "Admin, Pharmacist",
            ],
            [
                "FR-5",
                "FEFO Order Dispensing & POS",
                "Deduct dispensed quantities from earliest-expiring active batches first; enforce doctor name for Schedule H1/Narcotic; create #ORD & #TXN.",
                "Pharmacist, Admin",
            ],
            [
                "FR-6",
                "Stock Audit & Non-Negative Guard",
                "Reject negative stock mutations (HTTP 400); write immutable StockHistory logs capturing old/new qty, reason, user, and notes.",
                "Pharmacist, Admin",
            ],
            [
                "FR-7",
                "Low-Stock & Expiry Alert Engine",
                "Generate WARNING (<= threshold or <= 30d expiry) and CRITICAL (<= threshold/2, 0 stock, or <= 7d expiry) alerts without duplicates.",
                "System Scheduler",
            ],
            [
                "FR-8",
                "Gmail SMTP Alert Digest",
                "Dispatch HTML + plain-text alert digests over smtp.gmail.com:587 STARTTLS asynchronously via BackgroundTasks on new alerts.",
                "System / Admin",
            ],
            [
                "FR-9",
                "Automated Reorder FSM",
                "Auto-create pending ReorderRequests (max(threshold*3, 50)); enforce pending -> ordered -> received/cancelled; restock on receipt.",
                "Pharmacist, Admin",
            ],
            [
                "FR-10",
                "POS CSV Bulk Import & Analytics",
                "Provide downloadable CSV template; atomically import/restock medicines from CSV; compute department health, KPIs, and sales velocity.",
                "Admin, Pharmacist",
            ],
        ],
        col_widths_mm=[15, 36, 73.85, 28],
        bookmark_name="bm_tbl_4",
    )

    add_table_with_caption(
        doc,
        5,
        "Non-Functional Requirements Specification (NFR-1 through NFR-6)",
        ["NFR ID", "Quality Attribute", "Measurable Target & Architectural Enforcement"],
        [
            [
                "NFR-1",
                "Performance & Concurrency",
                "Async FastAPI + SQLAlchemy asyncpg pool (size 10, max overflow 20); non-blocking SMTP via asyncio.to_thread and BackgroundTasks.",
            ],
            [
                "NFR-2",
                "High Availability & Probes",
                "2 initial backend & frontend replicas; busybox PostgreSQL readiness initContainer; HTTP /health liveness (30s) & readiness (15s) probes.",
            ],
            [
                "NFR-3",
                "Horizontal Autoscaling",
                "Kubernetes HPA v2 (meditrack-backend-hpa) dynamically scales backend Deployment between 1 and 4 pods at 70% average CPU utilization.",
            ],
            [
                "NFR-4",
                "Security & Data Integrity",
                "Bcrypt salted hashing, OAuth2 Bearer JWT validation, parameterized SQLAlchemy queries, ACID rollbacks, and K8s Opaque Secrets.",
            ],
            [
                "NFR-5",
                "Observability & Telemetry",
                "PrometheusMiddleware instruments request count & latency histograms; ServiceMonitor scrapes /metrics every 15s into 15-day TSDB & Grafana.",
            ],
            [
                "NFR-6",
                "Portability & Maintainability",
                "Multi-stage linux/amd64 Dockerfiles, Alembic versioned migrations, dual SQLite/PostgreSQL support, and 20 automated pytest specs.",
            ],
        ],
        col_widths_mm=[16, 38, 98.85],
        bookmark_name="bm_tbl_5",
    )


def build_chapter_5(doc):
    add_chapter_heading(doc, "5. Design", bookmark_name="bm_ch5", page_break=True)

    add_section_heading(doc, "5.1 System Design", bookmark_name="bm_s5_1")
    add_body_para(
        doc,
        "MediTrack adopts a decoupled, three-tier microservices-ready architecture engineered for both local Docker "
        "Compose execution and cloud-native orchestration on Amazon EKS. As illustrated in Figure 1, incoming clinical "
        "client traffic enters through an AWS LoadBalancer Service (port 80) targeting the meditrack-frontend Deployment "
        "(2 replicas running Nginx 1.27 Alpine). Nginx serves the compiled React 18 SPA bundle from /usr/share/nginx/html "
        "with gzip compression and HTML5 history fallback, while reverse-proxying /api/, /metrics, and /health paths "
        "to the internal ClusterIP Service backend:8000."
    )
    add_body_para(
        doc,
        "The application tier consists of the meditrack-backend Deployment (2 initial replicas managed by an HPA v2 "
        "policy scaling from 1 to 4 replicas at 70% CPU). Each pod runs an initContainer (busybox:1.36) polling "
        "postgres:5432 before booting Uvicorn over FastAPI. On startup, the container runs alembic upgrade head and "
        "executes the FastAPI lifespan hook, which seeds initial formulary data if empty and launches an AsyncIOScheduler "
        "interval job (every 1 hour). In PostgreSQL deployments, the scheduler acquires a session-level advisory lock "
        "(pg_try_advisory_lock(948271)) so only one replica evaluates expiry and stock alerts per cycle."
    )
    add_body_para(
        doc,
        "The persistence tier runs PostgreSQL 16 (postgres:16-alpine) as a Kubernetes StatefulSet backed by a 10 GiB "
        "gp3 EBS PersistentVolumeClaim provisioned dynamically by the aws-ebs-csi-driver addon. A dedicated monitoring "
        "namespace hosts kube-prometheus-stack, discovering backend pods via a ServiceMonitor CRD and visualizing "
        "15-second metric scrapes in Grafana."
    )

    add_figure_with_caption(
        doc,
        1,
        "MediTrack Cloud-Native System Architecture on Amazon EKS",
        DIAG_DIR / "fig1_system_architecture.png",
        width_mm=150,
        bookmark_name="bm_fig_1",
    )

    add_section_heading(doc, "5.2 Design Notations", bookmark_name="bm_s5_2")
    add_body_para(
        doc,
        "System data movement and relational persistence are modeled using standard Data Flow Diagram (DFD) and "
        "Entity-Relationship (ER) notations. At Level 0 (Context Level), MediTrack acts as a unified clinical pharmacy "
        "hub exchanging authentication tokens, prescriptions, CSV batches, and inventory reports with Hospital Staff "
        "and Patients/Wards, while consuming drug label metadata from OpenFDA, emitting alert digests to Gmail SMTP, "
        "and exposing telemetry to Prometheus."
    )
    add_body_para(
        doc,
        "Figure 2 decomposes the system into its Level-1 DFD comprising six core processes—1.0 Auth & RBAC, "
        "2.0 Formulary & CSV, 3.0 FEFO Dispensing, 4.0 Alert & Reorder, 5.0 Email Dispatcher, and 6.0 Telemetry Export—"
        "interacting with five logical PostgreSQL data stores (D1 users, D2 medicines & expiry_dates, D3 stock_levels "
        "& stock_history, D4 customer_orders & payments, and D5 alerts & reorder_requests). Figure 3 depicts the "
        "complete 10-table ER schema notation with UUIDv4 primary keys, foreign-key relationships, and cardinalities."
    )

    add_figure_with_caption(
        doc,
        2,
        "Level-1 Data Flow Diagram (DFD) for Pharmacy Inventory and Alerting",
        DIAG_DIR / "fig2_dfd_level1.png",
        width_mm=150,
        bookmark_name="bm_fig_2",
    )

    add_figure_with_caption(
        doc,
        3,
        "Entity-Relationship (ER) Diagram of the MediTrack PostgreSQL Schema",
        DIAG_DIR / "fig3_er_diagram.png",
        width_mm=150,
        bookmark_name="bm_fig_3",
    )

    add_section_heading(doc, "5.3 Detailed Design", bookmark_name="bm_s5_3")
    add_body_para(
        doc,
        "The PostgreSQL database schema is implemented via SQLAlchemy 2.0 declarative models under backend/app/models/ "
        "and versioned via three Alembic migrations (16e6ff7dc57d_initial_schema, b36c88fc83c5_add_clinical_schedule_and_ward_fields, "
        "and fa904527e08d_add_pos_customers_orders_payments_and_). Every entity uses 36-character UUID primary keys "
        "and UTC timestamps. Table 6 documents the core inventory, batch (expiry_dates), and audit adjustment "
        "(stock_history) tables; Table 7 documents the POS customer, dispensing order (customer_orders with embedded "
        "JSON order_items including batch_used), payment, alert, and reorder tables."
    )

    add_table_with_caption(
        doc,
        6,
        "MediTrack PostgreSQL Database Schema — Core Pharmacy & Batch Tables",
        ["Table Name", "Key Columns & Data Types", "Keys & Constraints", "Domain Role"],
        [
            [
                "users",
                "id VARCHAR(36), name VARCHAR(100), email VARCHAR(150), password_hash VARCHAR(255), role VARCHAR(20), department VARCHAR(100), employee_id VARCHAR(50), email_notifications BOOL, is_active BOOL, created_at TIMESTAMP",
                "PK(id); UQ(email) INDEX; NOT NULL(name, email, password_hash, role)",
                "Staff authentication credentials, RBAC role enforcement, and alert opt-in status",
            ],
            [
                "medicines",
                "id VARCHAR(36), name VARCHAR(200), generic_name VARCHAR(200), category VARCHAR(100), department VARCHAR(100), dosage VARCHAR(50), unit VARCHAR(20), unit_price FLOAT, supplier_name VARCHAR(150), min_threshold INT, schedule_type VARCHAR(30), batch_number VARCHAR(100), storage_req VARCHAR(100), is_active BOOL, created_by VARCHAR(36)",
                "PK(id); FK(created_by -> users.id); INDEX(name, generic_name, category, department)",
                "Master hospital formulary catalog with INR pricing, threshold, and drug schedule",
            ],
            [
                "expiry_dates (batches)",
                "id VARCHAR(36), medicine_id VARCHAR(36), batch_number VARCHAR(100), quantity INT, expiry_date DATE, added_by VARCHAR(36), added_at TIMESTAMP",
                "PK(id); FK(medicine_id -> medicines.id); FK(added_by -> users.id); NOT NULL(batch_number, expiry_date)",
                "Lot-level batch quantities and expiration dates sorted ascending for FEFO dispensing",
            ],
            [
                "stock_levels",
                "id VARCHAR(36), medicine_id VARCHAR(36), quantity INT, updated_by VARCHAR(36), updated_at TIMESTAMP",
                "PK(id); UQ FK(medicine_id -> medicines.id); FK(updated_by -> users.id)",
                "1:1 current on-hand aggregate quantity guarded against negative balances",
            ],
            [
                "stock_history (adjustments)",
                "id VARCHAR(36), medicine_id VARCHAR(36), old_quantity INT, new_quantity INT, change_reason VARCHAR(100), changed_by VARCHAR(36), changed_at TIMESTAMP, notes TEXT",
                "PK(id); FK(medicine_id -> medicines.id); FK(changed_by -> users.id)",
                "Immutable chronological audit ledger of every restock, adjustment, and FEFO deduction",
            ],
        ],
        col_widths_mm=[28, 56, 36, 32.85],
        bookmark_name="bm_tbl_6",
    )

    add_table_with_caption(
        doc,
        7,
        "MediTrack PostgreSQL Database Schema — POS, Alerting & Reorder Tables",
        ["Table Name", "Key Columns & Data Types", "Keys & Constraints", "Domain Role"],
        [
            [
                "customers",
                "id VARCHAR(36), customer_code VARCHAR(20), uhid VARCHAR(30), patient_type VARCHAR(30), ward_department VARCHAR(100), full_name VARCHAR(150), email VARCHAR(150), phone VARCHAR(30), address TEXT",
                "PK(id); UQ(customer_code) INDEX; INDEX(uhid, full_name, email)",
                "OPD/IPD patient and hospital ward profiles linked to dispensing orders",
            ],
            [
                "customer_orders (orders + items)",
                "id VARCHAR(36), order_code VARCHAR(20), customer_id VARCHAR(36), uhid VARCHAR(30), patient_type VARCHAR(30), doctor_name VARCHAR(150), ward_department VARCHAR(100), items_json TEXT, total_amount FLOAT, payment_status VARCHAR(20), order_status VARCHAR(20), created_by VARCHAR(36)",
                "PK(id); UQ(order_code); FK(customer_id -> customers.id); FK(created_by -> users.id)",
                "Dispensing orders (#ORDxxx); items_json stores line items (order_items) with FEFO batch_used",
            ],
            [
                "payments",
                "id VARCHAR(36), transaction_code VARCHAR(20), order_id VARCHAR(36), customer_id VARCHAR(36), amount FLOAT, status VARCHAR(20), payment_method VARCHAR(30), created_at TIMESTAMP",
                "PK(id); UQ(transaction_code); FK(order_id -> customer_orders.id); FK(customer_id -> customers.id)",
                "Synchronized billing transactions (#TXNxxx) supporting UPI, Card, Cash, Ward & CGHS",
            ],
            [
                "alerts",
                "id VARCHAR(36), medicine_id VARCHAR(36), alert_type VARCHAR(50), severity VARCHAR(20), message TEXT, triggered_at TIMESTAMP, acknowledged_by VARCHAR(36), acknowledged_at TIMESTAMP, is_active BOOL",
                "PK(id); FK(medicine_id -> medicines.id); FK(acknowledged_by -> users.id)",
                "Deduplicated low_stock and expiring alerts with severity escalation and acknowledgment",
            ],
            [
                "reorder_requests (reorders)",
                "id VARCHAR(36), medicine_id VARCHAR(36), requested_qty INT, current_stock INT, status VARCHAR(20), priority VARCHAR(20), created_by VARCHAR(36), ordered_at TIMESTAMP, expected_date DATE, received_at TIMESTAMP",
                "PK(id); FK(medicine_id -> medicines.id); FK(created_by -> users.id)",
                "Automated & manual supplier procurement requisitions validated by a 4-state FSM",
            ],
        ],
        col_widths_mm=[30, 54, 36, 32.85],
        bookmark_name="bm_tbl_7",
    )

    add_body_para(
        doc,
        "The FastAPI service layer exposes 10 domain routers mounted via backend/app/routers/api.py alongside /health "
        "and /metrics monitoring endpoints. Table 8 summarizes the complete REST API specification, HTTP methods, "
        "RBAC authorization requirements, and functional behaviors."
    )

    add_table_with_caption(
        doc,
        8,
        "MediTrack REST API Endpoint Specification Matrix",
        ["Router Group", "Method & Endpoint Path", "RBAC Guard", "Operation & Response Behavior"],
        [
            ["Auth", "POST /api/auth/login, /register, /refresh, /logout; GET /me", "Public / Bearer", "Issue HS256 access & refresh JWTs; inspect active profile"],
            ["Users", "GET/POST /api/users/; PUT/DELETE /{user_id}; PUT /me/profile", "Admin / Self", "Manage staff RBAC accounts; update personal profile & password"],
            ["Medicines", "GET/POST /api/medicines/; GET/PUT/DELETE /{med_id}", "All / Admin+Pharm", "Formulary search/filter; create with initial batch; soft delete"],
            ["OpenFDA & CSV", "GET /openfda/lookup; GET /import-template; POST /import-csv", "Admin, Pharmacist", "Fetch FDA drug labels (3.5s timeout); atomic CSV bulk restock"],
            ["Stock", "GET /api/stock/; POST /adjust; PUT /{id}; GET /history", "All / Admin+Pharm", "View levels; adjust stock with reason; read immutable audit trail"],
            ["Orders (FEFO)", "GET/POST /api/orders/; PUT/PATCH/DELETE /{order_id}", "All / Admin+Pharm", "Atomic FEFO multi-batch deduction, Schedule H1 guard, POS billing"],
            ["Customers & Pay", "GET/POST/PUT/DELETE /api/customers/; GET/POST /api/payments/", "All / Admin+Pharm", "Manage patient/ward UHID profiles and billing transactions"],
            ["Alerts", "GET /api/alerts/; GET /history; POST /test-email; POST /{id}/acknowledge", "All / Admin", "Evaluate expiry/low stock; acknowledge; dispatch test SMTP email"],
            ["Reorders", "GET/POST /api/reorders/; PUT/PATCH /{id}; GET /history", "All / Admin+Pharm", "FSM transitions (pending -> ordered -> received/cancelled) & restock"],
            ["Analytics & Ops", "GET /api/analytics/{summary,overview,departments,critical,consumption}; /health; /metrics", "Authenticated / Public Ops", "Compute hospital KPIs, sales velocity; expose K8s probes & Prometheus gauges"],
        ],
        col_widths_mm=[24, 52, 26, 50.85],
        bookmark_name="bm_tbl_8",
    )

    add_section_heading(doc, "5.4 Flowcharts", bookmark_name="bm_s5_4")
    add_body_para(
        doc,
        "Figure 4 presents the dual-lane control flowchart governing MediTrack's two most critical transactional "
        "pipelines: (A) FEFO Batch Selection and Atomic Dispensing in services/order.py, and (B) Threshold Evaluation, "
        "Alert Deduplication, Auto-Reorder Generation, and Background Gmail SMTP Dispatch in services/alert.py and "
        "services/email.py. Notice that email payload serialization occurs before database commit so background tasks "
        "never encounter detached SQLAlchemy session errors, while SMTP network I/O executes strictly after commit."
    )

    add_figure_with_caption(
        doc,
        4,
        "Flowchart of FEFO Batch Allocation and Automated Gmail SMTP Alerting",
        DIAG_DIR / "fig4_fefo_alert_flowchart.png",
        width_mm=150,
        bookmark_name="bm_fig_4",
    )

    add_section_heading(doc, "5.5 Pseudo code", bookmark_name="bm_s5_5")
    add_body_para(
        doc,
        "The structured pseudo code below formalizes the three core algorithms implemented in MediTrack: FEFO "
        "multi-batch stock deduction, deduplicated threshold and expiry alert evaluation, and the Kubernetes "
        "telemetry scrape and autoscaling loop."
    )

    add_code_block(
        doc,
        "Algorithm 1: FEFO Multi-Batch Stock Deduction (dispense_order_fefo)",
        """PROCEDURE dispense_order_fefo(db, order_in, user_id, background_tasks):
    VALIDATE order_in.payment_method, order_in.payment_status, order_in.order_status
    FETCH customer WHERE id == order_in.customer_id; IF NOT FOUND -> RAISE HTTP 404
    GENERATE sequential order_code (#ORDxxx) AND txn_code (#TXNxxx)
    BEGIN ATOMIC TRANSACTION:
        total_amount <- 0.0; resolved_items <- []; updated_meds <- []
        FOR EACH item IN order_in.items:
            FETCH med WITH stock_level, expiry_batches WHERE id == item.medicine_id
            IF med IS NULL OR NOT med.is_active -> RAISE HTTP 404
            IF med.schedule_type IN {"Schedule H1", "Narcotic"} AND doctor_name IS EMPTY:
                RAISE HTTP 400 ("Prescribing Doctor Name required")
            current_qty <- med.stock_level.quantity IF med.stock_level ELSE 0
            IF current_qty < item.quantity -> RAISE HTTP 400 ("Insufficient stock")

            // First-Expired, First-Out (FEFO) batch allocation
            remaining <- item.quantity; batches_used <- []
            active_batches <- SORT([b IN med.expiry_batches WHERE b.quantity > 0],
                                   KEY = b.expiry_date ASC)
            FOR EACH batch IN active_batches:
                IF remaining <= 0: BREAK
                take <- MIN(batch.quantity, remaining)
                batch.quantity <- batch.quantity - take
                remaining <- remaining - take
                APPEND f"{batch.batch_number} ({take})" TO batches_used

            new_qty <- current_qty - item.quantity
            UPDATE med.stock_level.quantity <- new_qty
            INSERT StockHistory(old=current_qty, new=new_qty, reason="Customer Order Sale",
                                notes=f"Dispensed {order_code} | FEFO Batch: {batches_used}")
            total_amount <- total_amount + ROUND(med.unit_price * item.quantity, 2)
            APPEND (med.id, new_qty) TO updated_meds
        INSERT CustomerOrder(..., items_json=JSON(resolved_items), total_amount=total_amount)
        INSERT Payment(transaction_code=txn_code, order_id=order.id, amount=total_amount)
        FLUSH db

        created_alerts <- []
        FOR EACH (med_id, new_qty) IN updated_meds:
            created_alerts.EXTEND(evaluate_stock_alerts(db, med_id, new_qty, user_id))
        email_payload <- prepare_alert_email_payload(db, created_alerts)
        COMMIT db
        dispatch_prepared_alert_email(email_payload, background_tasks)
        RETURN serialize_order(order)
    ON ERROR -> ROLLBACK db; RAISE HTTPException
END PROCEDURE""",
    )

    add_code_block(
        doc,
        "Algorithm 2: Low-Stock, Expiry & Auto-Reorder Evaluator (evaluate_stock_alerts)",
        """PROCEDURE evaluate_stock_alerts(db, medicine_id, new_quantity, user_id):
    FETCH med WHERE id == medicine_id; IF NOT med OR NOT med.is_active -> RETURN []
    threshold <- med.min_threshold OR 20
    critical_threshold <- threshold // 2
    all_low_stock <- SELECT Alert WHERE medicine_id == med.id AND alert_type == "low_stock"
    created_alerts <- []

    IF new_quantity <= 0:
        IF NOT ANY("OUT OF STOCK" IN a.message FOR a IN all_low_stock):
            DEACTIVATE active alerts IN all_low_stock
            ADD Alert(severity="critical", message=f"OUT OF STOCK: {med.name} reached 0")
    ELSE IF new_quantity <= critical_threshold:
        IF NOT ANY(a.severity == "critical" FOR a IN all_low_stock):
            DEACTIVATE active warning alerts IN all_low_stock
            ADD Alert(severity="critical", message=f"CRITICAL: {med.name} at {new_quantity}")
    ELSE IF new_quantity <= threshold:
        IF NOT ANY(a.severity IN {"warning", "critical"} FOR a IN all_low_stock):
            ADD Alert(severity="warning", message=f"WARNING: {med.name} low at {new_quantity}")
    ELSE:
        DEACTIVATE all active alerts IN all_low_stock

    IF new_quantity <= threshold:
        existing_rr <- SELECT ReorderRequest WHERE medicine_id == med.id
                       AND status IN {"pending", "ordered"}
        IF existing_rr IS NULL:
            rec_qty <- MAX(threshold * 3, 50)
            priority <- "critical" IF new_quantity <= critical_threshold ELSE "high"
            ADD ReorderRequest(requested_qty=rec_qty, current_stock=new_quantity,
                               status="pending", priority=priority)
    FLUSH db
    RETURN created_alerts
END PROCEDURE""",
    )

    add_code_block(
        doc,
        "Algorithm 3: Telemetry Scrape & Kubernetes HPA Scaling Pipeline",
        """// FastAPI Request Middleware + /metrics Gauge Refresh
ON EVERY HTTP REQUEST(req):
    IF req.path IN {"/metrics", "/health"}: PASS THROUGH
    t0 <- NOW()
    response <- AWAIT call_next(req)
    endpoint <- NORMALIZE_UUID_OR_INT_SUFFIX(req.path, "/{id}")
    COUNTER("meditrack_http_requests_total", req.method, endpoint, response.status).INC()
    HISTOGRAM("meditrack_http_request_duration_seconds", req.method, endpoint).OBSERVE(NOW() - t0)

ON GET /metrics (Scraped every 15s by Prometheus ServiceMonitor):
    QUERY active_medicines, SUM(stock_levels.quantity), critical/warning counts,
          active critical/warning alerts, pending reorders -> SET 7 Prometheus Gauges
    RETURN prometheus_client.generate_latest()

// Kubernetes HorizontalPodAutoscaler (autoscaling/v2) Control Loop
EVERY 15s (kube-controller-manager):
    avg_cpu_util <- MEAN(pod_cpu_usage / 200m_request FOR pod IN meditrack-backend)
    desired_replicas <- CEIL(current_replicas * (avg_cpu_util / 70%))
    CLAMP desired_replicas TO [minReplicas=1, maxReplicas=4]
    IF desired_replicas != current_replicas -> SCALE Deployment/meditrack-backend""",
    )


def build_chapter_6(doc):
    add_chapter_heading(doc, "6. Implementation", bookmark_name="bm_ch6", page_break=True)

    add_section_heading(doc, "6.1 Implementation of the project", bookmark_name="bm_s6_1")
    add_body_para(
        doc,
        "The backend service is implemented in Python using FastAPI and SQLAlchemy 2.0 Async ORM under backend/app/. "
        "Database connectivity in app/database.py adapts dynamically to settings.DATABASE_URL: local development uses "
        "SQLite (sqlite+aiosqlite) with check_same_thread=False, while containerized and EKS environments use "
        "PostgreSQL 16 (postgresql+asyncpg) configured with pool_pre_ping=True, pool_size=10, and max_overflow=20. "
        "Schema evolution is managed through Alembic async migrations executed automatically on container boot via "
        "the Docker CMD entrypoint (alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000)."
    )
    add_body_para(
        doc,
        "Domain business rules are cleanly isolated from FastAPI routers inside backend/app/services/. "
        "Specifically, services/order.py implements atomic FEFO multi-batch deduction, order editing with delta-based "
        "StockHistory reconciliation, and order deletion with automatic stock restoration. Services/alert.py "
        "evaluates both stock thresholds and 7-day/30-day batch expiration windows while checking both active and "
        "acknowledged records to guarantee idempotency. Services/email.py constructs responsive HTML and plain-text "
        "MIME multipart digests and executes smtplib.SMTP(smtp.gmail.com, 587) with EHLO and STARTTLS inside "
        "asyncio.to_thread, triggered safely post-commit via FastAPI BackgroundTasks. Telemetry is captured by "
        "PrometheusMiddleware in app/middleware/metrics.py."
    )
    add_body_para(
        doc,
        "The frontend SPA is implemented in React 18.3.1, Vite 5.4.14, and Tailwind CSS 3.4.17 under frontend/src/. "
        "Global state is structured across five React Contexts (AuthContext, ThemeContext, NotificationContext, "
        "SearchContext, and LanguageContext), routing across 15 domain views including Dashboard, Medicines, "
        "MedicineDetail, Orders, Sales/Analytics, Customers, Payments, StockManagement, Alerts, Reorders, Settings, "
        "Profile, and admin-restricted Users. The Axios client in src/api/client.js injects Bearer tokens on every "
        "request and automatically intercepts HTTP 401 responses to perform silent /api/auth/refresh token rotation "
        "before replaying the failed request."
    )
    add_body_para(
        doc,
        "Containerization uses two-stage multi-stage builds: backend/Dockerfile compiles wheel dependencies in a "
        "builder stage and copies /opt/venv into python:3.12-slim, while frontend/Dockerfile builds the Vite bundle "
        "on node:20-alpine and copies dist/ into nginx:1.27-alpine configured by frontend/nginx.conf. Local "
        "end-to-end verification runs a 5-container Docker Compose topology (postgres, backend, frontend on :8080, "
        "prometheus on :9090, and grafana on :3001). For cloud production, scripts/deploy-aws.sh automates ECR "
        "repository creation, cross-platform linux/amd64 image builds via docker buildx, Amazon EKS v1.37 cluster "
        "provisioning in eu-north-1 (2x m7i-flex.large nodes with OIDC), aws-ebs-csi-driver installation with gp3 "
        "StorageClass, Helm installation of kube-prometheus-stack, and application of k8s/*.yaml and monitoring/*.yaml."
    )
    add_body_para(
        doc,
        "Backend correctness was verified against an isolated temporary SQLite test database using pytest and "
        "pytest-asyncio. All 20 automated test cases across four test modules passed in 3.56 seconds, as summarized "
        "in Table 9."
    )

    add_table_with_caption(
        doc,
        9,
        "Automated Pytest Verification Suite Summary (20 Test Cases)",
        ["Test Module", "Test Cases Covered", "Count", "Observed Result"],
        [
            [
                "test_auth.py",
                "Login success/failure, /me guard, token refresh, RBAC 403 enforcement, admin user create & duplicate email 400",
                "8",
                "8 Passed",
            ],
            [
                "test_medicines_stock.py",
                "Medicine CRUD lifecycle, stock adjustment audit trail, negative stock HTTP 400 rejection, OpenFDA empty list handling",
                "3",
                "3 Passed",
            ],
            [
                "test_alerts_reorders.py",
                "Alert severity escalation & acknowledgment, reorder state machine integrity, non-regeneration of acknowledged alerts",
                "3",
                "3 Passed",
            ],
            [
                "test_pos_csv_email.py",
                "CSV template & atomic bulk import, synthetic 25-row CSV import, POS orders/payments/analytics, OOS auto-reorder & Gmail SMTP trigger",
                "6",
                "6 Passed",
            ],
        ],
        col_widths_mm=[38, 72, 16, 26.85],
        bookmark_name="bm_tbl_9",
    )

    add_section_heading(doc, "6.2 Conversion Plan", bookmark_name="bm_s6_2")
    add_body_para(
        doc,
        "Transitioning a hospital pharmacy from legacy manual ledgers or Excel spreadsheets to MediTrack requires a "
        "zero-loss, auditable migration strategy. MediTrack implements a structured Point-of-Sale (POS) CSV bulk "
        "ingestion pipeline (/api/medicines/import-template and /api/medicines/import-csv) validated in "
        "synthetic_medicines_import.csv (25 real-world Indian formulary entries). Legacy spreadsheets are normalized "
        "against the 12-column template summarized in Table 10."
    )
    add_body_para(
        doc,
        "During cutover, the pharmacy follows a three-stage parallel rollout: (1) Pre-Migration Validation—export "
        "legacy drug sheets, verify UTF-8 encoding, ISO YYYY-MM-DD expiry dates, and non-negative quantities; "
        "(2) Atomic Staging Import—execute POST /api/medicines/import-csv inside a single SQLAlchemy transaction that "
        "creates missing medicines, case-insensitively restocks existing SKUs, inserts ExpiryDate batch lots, logs "
        "CSV Initial Stock Import / CSV Bulk Restock entries in StockHistory, and triggers check_low_stock_alerts(); "
        "and (3) Parallel Cutover Verification—operate MediTrack alongside legacy sheets for 48 hours, reconciling "
        "daily StockHistory totals and POS #ORD totals before retiring manual ledgers."
    )

    add_table_with_caption(
        doc,
        10,
        "Legacy Spreadsheet to MediTrack POS CSV Mapping Specification",
        ["CSV Column Header", "Required?", "Target ORM Table & Column", "Validation & Default Fallback Rule"],
        [
            ["name", "Yes", "medicines.name", "Case-insensitive match for restock vs new SKU creation"],
            ["quantity", "Yes", "stock_levels.quantity / expiry_dates.quantity", "Parsed as int >= 0; invalid rows skipped and reported"],
            ["generic_name, category, department", "No", "medicines.{generic_name, category, department}", "Defaults: category='General', department='General Medicine'"],
            ["schedule_type, unit, unit_price", "No", "medicines.{schedule_type, unit, unit_price}", "Defaults: 'Schedule H', 'units', 0.0 (validated >= 0)"],
            ["min_threshold, supplier_name", "No", "medicines.{min_threshold, supplier_name}", "Default min_threshold=20; supplier_name nullable"],
            ["batch_number, expiry_date", "No", "expiry_dates.{batch_number, expiry_date}", "ISO YYYY-MM-DD parsed; auto-generates CSV-YYYYMMDD-row tag"],
        ],
        col_widths_mm=[42, 18, 46, 46.85],
        bookmark_name="bm_tbl_10",
    )

    add_section_heading(doc, "6.3 Post-Implementation and Software Maintenance", bookmark_name="bm_s6_3")
    add_body_para(
        doc,
        "Once deployed on Amazon EKS, MediTrack relies on automated Kubernetes self-healing, continuous Prometheus "
        "scraping, Grafana visualization, and lifecycle teardown scripts to ensure high reliability and controlled "
        "cloud expenditure. Figure 5 illustrates the pod-level instrumentation and observability pipeline, while "
        "Table 11 details the production resource allocations and autoscaling policies."
    )
    add_body_para(
        doc,
        "Liveness and readiness probes on GET /health detect stalled Uvicorn workers or PostgreSQL connection losses "
        "within 10–15 seconds, preventing traffic routing to unready pods. Prometheus scrapes /metrics every 15 seconds "
        "via the meditrack-backend ServiceMonitor, storing 15 days of time-series history on a 10 GiB gp3 EBS volume. "
        "Grafana automatically loads the MediTrack Pharmacy & API Observability dashboard via its sidecar watcher "
        "(label grafana_dashboard: '1'), displaying seven live pharmacy KPIs (Total Medicines, Total Stock Units, "
        "Critical/Warning Stock Counts, Active Critical/Warning Alerts, Pending Reorders) alongside HTTP 5-minute "
        "request rates and P95 latency curves. For lifecycle maintenance and AWS cost governance, scripts/teardown-aws.sh "
        "cleanly uninstalls the Helm release, deletes LoadBalancer services and PVCs across the meditrack and "
        "monitoring namespaces, and deletes the meditrack-eks cluster."
    )

    add_figure_with_caption(
        doc,
        5,
        "Kubernetes Pod Topology and Prometheus-Grafana Observability Pipeline",
        DIAG_DIR / "fig5_k8s_observability.png",
        width_mm=150,
        bookmark_name="bm_fig_5",
    )

    add_table_with_caption(
        doc,
        11,
        "Kubernetes Workload Resource Requests, Limits & HPA Thresholds",
        ["Kubernetes Workload", "Replicas / Scaling", "CPU & Memory Allocation", "Storage / Probes / Governance"],
        [
            [
                "StatefulSet: postgres",
                "1 Replica (ClusterIP :5432)",
                "Req: 100m / 256Mi; Lim: 500m / 512Mi",
                "10Gi gp3 EBS PVC; pg_isready liveness (20s) & readiness (10s)",
            ],
            [
                "Deployment: meditrack-backend",
                "2 Initial; HPA 1–4 @ 70% CPU",
                "Req: 200m / 256Mi; Lim: 500m / 512Mi",
                "Init busybox:1.36; HTTP /health liveness (30s) & readiness (15s)",
            ],
            [
                "Deployment: meditrack-frontend",
                "2 Replicas (LoadBalancer :80)",
                "Req: 100m / 128Mi; Lim: 250m / 256Mi",
                "Nginx 1.27 Alpine; HTTP / liveness (15s) & readiness (5s)",
            ],
            [
                "Helm: kube-prometheus-stack",
                "Prometheus + Grafana (monitoring ns)",
                "Cluster-managed on 2x m7i-flex.large",
                "Prometheus 10Gi gp3 (15d retention); Grafana 5Gi gp3 + sidecar",
            ],
        ],
        col_widths_mm=[38, 36, 36, 42.85],
        bookmark_name="bm_tbl_11",
    )


def build_chapter_7(doc):
    add_chapter_heading(doc, "7. Project Legacy", bookmark_name="bm_ch7", page_break=True)

    add_body_para(
        doc,
        "MediTrack establishes a resilient, modular foundation for digital hospital pharmacy management and "
        "cloud-native healthcare observability. Beyond fulfilling its immediate clinical inventory and telemetry "
        "objectives, the platform's strict separation between domain services, asynchronous database abstractions, "
        "and declarative Kubernetes manifests positions it for seamless long-term evolution."
    )
    add_body_para(
        doc,
        "Five high-impact enhancements have been identified for future versions of the platform:",
        bold_prefix="Future Enhancements: ",
    )
    add_bullet_para(
        doc,
        "HL7 / FHIR Hospital EMR Integration: ",
        "Integrating HL7 FHIR MedicationRequest and MedicationDispense webhooks would allow inpatient ward orders "
        "from hospital EMR terminals to stream directly into MediTrack's FEFO dispensing queue without manual UHID "
        "re-entry."
    )
    add_bullet_para(
        doc,
        "GS1 Barcode and QR Batch Scanning: ",
        "Adding WebRTC/USB barcode scanner bindings to the StockManagement and Orders pages would decode GS1 GTIN, "
        "lot numbers, and expiry dates directly at the receiving dock and dispensing counter."
    )
    add_bullet_para(
        doc,
        "Machine Learning Demand Forecasting: ",
        "Leveraging historical StockHistory and CustomerOrder time-series records in PostgreSQL to train seasonal "
        "ARIMA or Prophet consumption models, replacing static min_threshold rules with dynamic safety-stock "
        "recommendations ahead of seasonal respiratory or infectious outbreaks."
    )
    add_bullet_para(
        doc,
        "Multi-Branch Warehouse Federation: ",
        "Extending the schema with a branch_id tenant key and inter-pharmacy stock transfer workflows to coordinate "
        "central warehouse distribution across satellite clinics."
    )
    add_bullet_para(
        doc,
        "Automated Supplier EDI / Webhook Ordering: ",
        "Enhancing the ReorderRequest FSM so transitioning a request to ordered automatically dispatches signed "
        "Electronic Data Interchange (EDI) purchase orders to integrated pharmaceutical distributors."
    )

    add_body_para(
        doc,
        "Engineering MediTrack yielded several critical architectural insights. First, snapshotting ORM attributes "
        "into plain Python dictionaries prior to database commits is essential when pairing async SQLAlchemy with "
        "FastAPI BackgroundTasks to prevent post-commit lazy-load failures. Second, multi-replica Kubernetes deployments "
        "must coordinate periodic background jobs—achieved here via PostgreSQL advisory locks—to prevent duplicate "
        "alert generation and email storms. Finally, building cross-architecture linux/amd64 images via docker buildx "
        "and embedding Prometheus domain gauges directly alongside HTTP histograms dramatically compresses both "
        "deployment debugging and operational observability.",
        bold_prefix="Lessons Learned: ",
    )


def build_chapter_8_source_and_snapshots(doc):
    add_chapter_heading(
        doc,
        "8. Source Code & System Snapshots",
        bookmark_name="bm_ch8",
        page_break=True,
    )

    add_section_heading(doc, "8.1 Key Source Code Listings", bookmark_name="bm_s8_1")
    add_body_para(
        doc,
        "The following curated listings present verified, production source code excerpts directly extracted from the "
        "MediTrack codebase covering FEFO multi-batch dispensing, alert threshold evaluation, asynchronous Gmail SMTP "
        "dispatch, and Kubernetes Deployment and HorizontalPodAutoscaler manifests."
    )

    add_code_block(
        doc,
        "Listing 1: FEFO Multi-Batch Order Dispensing Logic (backend/app/services/order.py, Lines 206–296)",
        read_slice("backend/app/services/order.py", 206, 296),
    )

    add_code_block(
        doc,
        "Listing 2: Low-Stock Alert & Auto-Reorder Evaluator (backend/app/services/alert.py, Lines 20–145)",
        read_slice("backend/app/services/alert.py", 20, 145),
    )

    add_code_block(
        doc,
        "Listing 3: Gmail SMTP STARTTLS Dispatcher (backend/app/services/email.py, Lines 151–233)",
        read_slice("backend/app/services/email.py", 151, 233),
    )

    add_code_block(
        doc,
        "Listing 4: Kubernetes Backend Deployment & Service (k8s/03-backend.yaml, Lines 1–76)",
        read_slice("k8s/03-backend.yaml", 1, 76),
    )

    add_code_block(
        doc,
        "Listing 5: Kubernetes HorizontalPodAutoscaler Manifest (k8s/05-hpa.yaml, Lines 1–21)",
        read_slice("k8s/05-hpa.yaml", 1, 21),
    )

    add_section_heading(doc, "8.2 System Snapshots", bookmark_name="bm_s8_2")
    add_body_para(
        doc,
        "The five bordered frames below reserve exact figure placements for live operational screenshots captured "
        "from the deployed MediTrack web interface, Gmail alert inbox, Grafana observability dashboard, and AWS EKS "
        "CLI verification output."
    )

    add_snapshot_placeholder(
        doc,
        6,
        "MediTrack Clinical Dashboard and Pharmacy Inventory User Interface",
        "Capture full-browser screenshot of http://localhost:8080 (or AWS ELB URL) showing KPI summary cards, "
        "category inventory breakdown, and active clinical status badges.",
        bookmark_name="bm_fig_6",
    )

    add_snapshot_placeholder(
        doc,
        7,
        "FEFO Order Dispensing and Low-Stock Alert Trigger Execution",
        "Capture screenshot of the Orders / Stock Management modal dispensing a multi-batch medicine and triggering "
        "an active WARNING/CRITICAL alert banner in the Alerts center.",
        bookmark_name="bm_fig_7",
    )

    add_snapshot_placeholder(
        doc,
        8,
        "Gmail SMTP Clinical Pharmacy Alert Digest Email Receipt",
        "Capture screenshot of the received '[MediTrack URGENT] Clinical Pharmacy Alert' HTML digest email in Gmail "
        "showing Medicine & Salt, Stock vs Threshold, and Batch/Auto-Reorder columns.",
        bookmark_name="bm_fig_8",
    )

    add_snapshot_placeholder(
        doc,
        9,
        "Grafana MediTrack Pharmacy & API Observability Live Dashboard",
        "Capture screenshot of Grafana (port-forward svc/kube-prometheus-stack-grafana 3000:80) showing all 7 stat "
        "panels and HTTP Request Rate / P95 Latency time-series graphs.",
        bookmark_name="bm_fig_9",
    )

    add_snapshot_placeholder(
        doc,
        10,
        "AWS EKS Cluster Node Status and Kubernetes Workload Verification",
        "Capture terminal screenshot executing 'kubectl get nodes' and 'kubectl get all,pvc,hpa -n meditrack' "
        "showing 2 Ready m7i-flex.large nodes, Running pods, Bound 10Gi gp3 PVC, and active HPA.",
        bookmark_name="bm_fig_10",
    )


def build_chapter_9_bibliography(doc):
    add_chapter_heading(doc, "9. Bibliography", bookmark_name="bm_ch9", page_break=True)

    refs = [
        "[1] Ramirez, S., \"FastAPI Framework Documentation: Asynchronous REST APIs, Dependency Injection, and OpenAPI,\" Tiangolo, 2025. Available: https://fastapi.tiangolo.com/",
        "[2] Bayer, M., \"SQLAlchemy 2.0 Documentation: Asynchronous I/O (asyncio) and Declarative ORM Mapping,\" SQLAlchemy Project, 2025. Available: https://docs.sqlalchemy.org/",
        "[3] Meta Open Source, \"React 18 Official Documentation: Concurrent Rendering, Hooks, and Context API,\" 2025. Available: https://react.dev/",
        "[4] The PostgreSQL Global Development Group, \"PostgreSQL 16 Documentation: Advisory Locks, ACID Transactions, and Indexing,\" 2025. Available: https://www.postgresql.org/docs/16/",
        "[5] Cloud Native Computing Foundation (CNCF), \"Kubernetes Documentation: StatefulSets, HorizontalPodAutoscaler v2, and Container Probes,\" 2026. Available: https://kubernetes.io/docs/",
        "[6] Amazon Web Services, \"Amazon EKS User Guide: Managed Node Groups, IAM OIDC Providers, and AWS EBS CSI Driver (gp3),\" AWS Documentation, 2026. Available: https://docs.aws.amazon.com/eks/",
        "[7] Prometheus Authors & Grafana Labs, \"kube-prometheus-stack, ServiceMonitor CRDs, PromQL, and Grafana Dashboard Sidecar Provisioning,\" CNCF / Grafana Labs, 2026. Available: https://prometheus.io/docs/",
        "[8] U.S. Food and Drug Administration (FDA), \"openFDA Drug Labeling API Endpoint Reference (api.fda.gov/drug/label.json),\" U.S. Department of Health and Human Services, 2025. Available: https://open.fda.gov/apis/drug/label/",
        "[9] Docker Inc., \"Docker Multi-Stage Builds and Buildx Cross-Platform Image Compilation (linux/amd64),\" 2025. Available: https://docs.docker.com/build/",
        "[10] World Health Organization (WHO) & Management Sciences for Health, \"MDS-3: Managing Access to Medicines and Health Technologies — Inventory Management, FEFO Stock Rotation, and Hospital Formulary Control,\" Kumarian Press, 2012.",
    ]

    for ref in refs:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = 1.5
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.left_indent = Mm(8)
        p.paragraph_format.first_line_indent = Mm(-8)
        r = p.add_run(ref)
        set_run_font(r, size_pt=12, bold=False, color=BLACK)


# ---------------------------------------------------------------------------
# Main Entrypoint
# ---------------------------------------------------------------------------

def configure_base_styles(doc):
    normal = doc.styles["Normal"]
    normal.font.name = BASE_FONT
    normal.font.size = Pt(11)
    normal.font.color.rgb = BLACK
    normal.paragraph_format.line_spacing = 1.35
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    rPr = normal.element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ["w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"]:
        rFonts.set(qn(attr), BASE_FONT)

    h1 = doc.styles["Heading 1"]
    h1.font.name = BASE_FONT
    h1.font.size = Pt(16)
    h1.font.bold = True
    h1.font.color.rgb = NAVY
    h1.paragraph_format.keep_with_next = True
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(10)
    h1_rPr = h1.element.get_or_add_rPr()
    h1_rFonts = h1_rPr.find(qn("w:rFonts"))
    if h1_rFonts is None:
        h1_rFonts = OxmlElement("w:rFonts")
        h1_rPr.insert(0, h1_rFonts)
    for attr in ["w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"]:
        h1_rFonts.set(qn(attr), BASE_FONT)

    h2 = doc.styles["Heading 2"]
    h2.font.name = BASE_FONT
    h2.font.size = Pt(12.5)
    h2.font.bold = True
    h2.font.color.rgb = TEAL
    h2.paragraph_format.keep_with_next = True
    h2.paragraph_format.space_before = Pt(10)
    h2.paragraph_format.space_after = Pt(4)
    h2_rPr = h2.element.get_or_add_rPr()
    h2_rFonts = h2_rPr.find(qn("w:rFonts"))
    if h2_rFonts is None:
        h2_rFonts = OxmlElement("w:rFonts")
        h2_rPr.insert(0, h2_rFonts)
    for attr in ["w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"]:
        h2_rFonts.set(qn(attr), BASE_FONT)


def main():
    doc = Document()
    configure_base_styles(doc)

    # Section 1: Cover Page
    build_cover_page(doc)

    # Section 2: Preliminary Pages (Interactive TOC, List of Tables, List of Figures)
    build_preliminary_pages(doc)

    # Section 3: Main Body Chapters (1 through 9)
    sec3 = doc.add_section(WD_SECTION.NEW_PAGE)
    configure_a4_section(sec3)
    sec3.different_first_page_header_footer = True
    clear_header_footer(sec3.first_page_header)
    clear_header_footer(sec3.first_page_footer)  # Suppress page "1" on first page of Chapter 1
    add_running_header_with_toc_link(sec3.header)
    set_page_number_type(sec3, fmt="decimal", start=1)
    add_centered_page_number_footer(sec3.footer)

    build_chapter_1(doc)
    build_chapter_2(doc)
    build_chapter_3(doc)
    build_chapter_4(doc)
    build_chapter_5(doc)
    build_chapter_6(doc)
    build_chapter_7(doc)
    build_chapter_8_source_and_snapshots(doc)
    build_chapter_9_bibliography(doc)

    # Enable updateFields on open so Word refreshes PAGEREF numbers automatically
    settings_el = doc.settings.element
    if settings_el.find(qn("w:updateFields")) is None:
        upd = OxmlElement("w:updateFields")
        upd.set(qn("w:val"), "true")
        settings_el.append(upd)

    doc.save(str(OUTPUT_DOCX))
    print(f"Successfully generated {OUTPUT_DOCX}")


if __name__ == "__main__":
    main()
