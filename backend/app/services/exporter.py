"""ATS-readable PDF (ReportLab) and editable DOCX (python-docx) exporters."""

from __future__ import annotations

import io
import re
from xml.sax.saxutils import escape

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.schemas import ResumeData, TemplateId


def sanitize_filename(full_name: str, target_role: str, doc_type: str, ext: str) -> str:
    """Create a clean filename like Aisyah_Rahman_Frontend_Developer_Resume.pdf."""

    def _clean(raw: str) -> str:
        tokens = re.findall(r"[A-Za-z0-9]+", raw or "")
        return "_".join(tokens[:4]) if tokens else ""

    parts = [p for p in [_clean(full_name), _clean(target_role), _clean(doc_type)] if p]
    base = "_".join(parts) if parts else "Document"
    clean_ext = ext.lstrip(".")
    return f"{base}.{clean_ext}"


def _esc(text: str) -> str:
    return escape(text or "").replace("\n", "<br/>")


def _contact_line(resume: ResumeData) -> str:
    c = resume.contact
    parts = [p.strip() for p in [c.location, c.email, c.phone, c.linkedin, c.github, c.portfolio] if p and p.strip()]
    return "  |  ".join(parts)


def _date_range(start: str, end: str, is_current: bool = False) -> str:
    end_label = "Present" if is_current else (end or "")
    if start and end_label:
        return f"{start} – {end_label}"
    return start or end_label


# ---------------------------------------------------------------------------
# DOCX Helpers
# ---------------------------------------------------------------------------

def _add_bottom_border(paragraph, color_hex: str = "1E293B", size: str = "8") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), size)
    bottom.set(qn("w:space"), "2")
    bottom.set(qn("w:color"), color_hex)
    pBdr.append(bottom)
    pPr.append(pBdr)


def _docx_theme(template_id: TemplateId) -> dict:
    if template_id == "modern":
        return {
            "font": "Calibri",
            "accent_rgb": RGBColor(15, 118, 110),  # Teal-700
            "accent_hex": "0F766E",
            "name_size": 21,
            "heading_align": WD_ALIGN_PARAGRAPH.LEFT,
            "skills_first": False,
        }
    if template_id == "tech":
        return {
            "font": "Segoe UI",
            "accent_rgb": RGBColor(30, 58, 138),  # Indigo/Blue-900
            "accent_hex": "1E3A8A",
            "name_size": 20,
            "heading_align": WD_ALIGN_PARAGRAPH.LEFT,
            "skills_first": True,
        }
    return {
        "font": "Georgia",
        "accent_rgb": RGBColor(17, 24, 39),  # Classic charcoal
        "accent_hex": "111827",
        "name_size": 21,
        "heading_align": WD_ALIGN_PARAGRAPH.CENTER,
        "skills_first": False,
    }


def export_resume_docx(resume: ResumeData, template_id: TemplateId = "classic") -> bytes:
    """Export an editable, ATS-readable .docx resume."""
    theme = _docx_theme(template_id)
    doc = Document()

    for section in doc.sections:
        section.page_width = Inches(8.27)  # A4
        section.page_height = Inches(11.69)
        section.top_margin = Inches(0.55)
        section.bottom_margin = Inches(0.55)
        section.left_margin = Inches(0.6)
        section.right_margin = Inches(0.6)

    normal_style = doc.styles["Normal"]
    normal_style.font.name = theme["font"]
    normal_style.font.size = Pt(9.5)
    normal_style.font.color.rgb = RGBColor(31, 41, 55)

    # Header
    name_p = doc.add_paragraph()
    name_p.alignment = theme["heading_align"]
    name_p.paragraph_format.space_after = Pt(2)
    name_run = name_p.add_run(resume.contact.full_name or "Your Name")
    name_run.bold = True
    name_run.font.size = Pt(theme["name_size"])
    name_run.font.name = theme["font"]
    name_run.font.color.rgb = theme["accent_rgb"]

    if resume.contact.headline:
        hl_p = doc.add_paragraph()
        hl_p.alignment = theme["heading_align"]
        hl_p.paragraph_format.space_after = Pt(2)
        hl_run = hl_p.add_run(resume.contact.headline)
        hl_run.font.size = Pt(10.5)
        hl_run.font.color.rgb = RGBColor(75, 85, 99)

    contact_str = _contact_line(resume)
    if contact_str:
        c_p = doc.add_paragraph()
        c_p.alignment = theme["heading_align"]
        c_p.paragraph_format.space_after = Pt(8)
        c_run = c_p.add_run(contact_str)
        c_run.font.size = Pt(8.5)
        c_run.font.color.rgb = RGBColor(75, 85, 99)

    def add_section_heading(title: str) -> None:
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(8)
        h.paragraph_format.space_after = Pt(3)
        h.paragraph_format.keep_with_next = True
        r = h.add_run(title.upper())
        r.bold = True
        r.font.size = Pt(10)
        r.font.name = theme["font"]
        r.font.color.rgb = theme["accent_rgb"]
        _add_bottom_border(h, theme["accent_hex"], "6")

    def add_bullet(text: str) -> None:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(1.5)
        p.paragraph_format.left_indent = Inches(0.22)
        r = p.add_run(text)
        r.font.name = theme["font"]
        r.font.size = Pt(9.2)

    def add_summary() -> None:
        if not resume.summary.strip():
            return
        add_section_heading("Professional Summary")
        p = doc.add_paragraph(resume.summary.strip())
        p.paragraph_format.space_after = Pt(4)

    def add_skills() -> None:
        if not resume.skills:
            return
        add_section_heading("Technical Skills" if template_id == "tech" else "Skills")
        for cat in resume.skills:
            if not cat.items and not cat.category:
                continue
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(2)
            if cat.category:
                cr = p.add_run(f"{cat.category}: ")
                cr.bold = True
                cr.font.size = Pt(9.2)
            ir = p.add_run(", ".join(cat.items))
            ir.font.size = Pt(9.2)

    def add_experience() -> None:
        if not resume.experience:
            return
        add_section_heading("Experience")
        for exp in resume.experience:
            head = doc.add_paragraph()
            head.paragraph_format.space_before = Pt(4)
            head.paragraph_format.space_after = Pt(1)
            head.paragraph_format.keep_with_next = True
            rr = head.add_run(f"{exp.role}")
            rr.bold = True
            rr.font.size = Pt(9.8)
            if exp.company:
                cr = head.add_run(f" — {exp.company}")
                cr.font.size = Pt(9.5)
                cr.font.color.rgb = RGBColor(55, 65, 81)

            meta_parts = [p for p in [exp.location, _date_range(exp.start_date, exp.end_date, exp.is_current)] if p]
            if meta_parts:
                meta = doc.add_paragraph("  |  ".join(meta_parts))
                meta.paragraph_format.space_after = Pt(1.5)
                meta.paragraph_format.keep_with_next = True
                for run in meta.runs:
                    run.italic = True
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor(107, 114, 128)

            for b in exp.bullets:
                if b.strip():
                    add_bullet(b.strip())

    def add_projects() -> None:
        if not resume.projects:
            return
        add_section_heading("Projects")
        for proj in resume.projects:
            head = doc.add_paragraph()
            head.paragraph_format.space_before = Pt(3)
            head.paragraph_format.space_after = Pt(1)
            head.paragraph_format.keep_with_next = True
            nr = head.add_run(proj.name)
            nr.bold = True
            nr.font.size = Pt(9.6)
            if proj.role:
                rr = head.add_run(f" ({proj.role})")
                rr.font.size = Pt(9)
            if proj.date:
                dr = head.add_run(f"  •  {proj.date}")
                dr.font.size = Pt(8.5)
                dr.font.color.rgb = RGBColor(107, 114, 128)
            if proj.tech_stack:
                tp = doc.add_paragraph(f"Tech: {', '.join(proj.tech_stack)}")
                tp.paragraph_format.space_after = Pt(1)
                tp.paragraph_format.keep_with_next = True
                for run in tp.runs:
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = theme["accent_rgb"]
            for b in proj.bullets:
                if b.strip():
                    add_bullet(b.strip())

    def add_education() -> None:
        if not resume.education:
            return
        add_section_heading("Education")
        for edu in resume.education:
            head = doc.add_paragraph()
            head.paragraph_format.space_before = Pt(3)
            head.paragraph_format.space_after = Pt(1)
            deg_label = " in ".join(p for p in [edu.degree, edu.field_of_study] if p)
            dr = head.add_run(deg_label or edu.institution)
            dr.bold = True
            dr.font.size = Pt(9.5)
            if edu.institution and deg_label:
                ir = head.add_run(f" — {edu.institution}")
                ir.font.size = Pt(9.3)
            meta_parts = [p for p in [edu.location, _date_range(edu.start_date, edu.end_date), f"GPA: {edu.gpa}" if edu.gpa else ""] if p]
            if meta_parts:
                mp = doc.add_paragraph("  |  ".join(meta_parts))
                mp.paragraph_format.space_after = Pt(1.5)
                for run in mp.runs:
                    run.italic = True
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor(107, 114, 128)
            for h in edu.highlights:
                if h.strip():
                    add_bullet(h.strip())

    def add_certifications() -> None:
        if not resume.certifications:
            return
        add_section_heading("Certifications")
        for cert in resume.certifications:
            parts = [p for p in [cert.name, cert.issuer, cert.date] if p]
            if parts:
                add_bullet(" — ".join(parts))

    add_summary()
    if theme["skills_first"]:
        add_skills()
        add_projects()
        add_experience()
        add_education()
        add_certifications()
    else:
        add_experience()
        add_projects()
        add_skills()
        add_education()
        add_certifications()

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# PDF Helpers (ReportLab — selectable text, A4, clean KeepTogether page breaks)
# ---------------------------------------------------------------------------

def _pdf_theme(template_id: TemplateId) -> dict:
    if template_id == "modern":
        return {
            "font": "Helvetica",
            "font_bold": "Helvetica-Bold",
            "font_italic": "Helvetica-Oblique",
            "accent": colors.HexColor("#0F766E"),
            "name_align": TA_LEFT,
            "skills_first": False,
        }
    if template_id == "tech":
        return {
            "font": "Helvetica",
            "font_bold": "Helvetica-Bold",
            "font_italic": "Helvetica-Oblique",
            "accent": colors.HexColor("#1E3A8A"),
            "name_align": TA_LEFT,
            "skills_first": True,
        }
    return {
        "font": "Times-Roman",
        "font_bold": "Times-Bold",
        "font_italic": "Times-Italic",
        "accent": colors.HexColor("#111827"),
        "name_align": TA_CENTER,
        "skills_first": False,
    }


def export_resume_pdf(resume: ResumeData, template_id: TemplateId = "classic") -> bytes:
    """Export an ATS-readable selectable-text A4 PDF using ReportLab."""
    theme = _pdf_theme(template_id)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title=f"{resume.contact.full_name or 'Resume'} - Resume",
        author=resume.contact.full_name or "",
    )

    body_color = colors.HexColor("#1F2937")
    muted = colors.HexColor("#4B5563")

    s_name = ParagraphStyle(
        "Name",
        fontName=theme["font_bold"],
        fontSize=18,
        leading=21,
        textColor=theme["accent"],
        alignment=theme["name_align"],
        spaceAfter=2,
    )
    s_headline = ParagraphStyle(
        "Headline",
        fontName=theme["font"],
        fontSize=10,
        leading=13,
        textColor=muted,
        alignment=theme["name_align"],
        spaceAfter=2,
    )
    s_contact = ParagraphStyle(
        "Contact",
        fontName=theme["font"],
        fontSize=8.2,
        leading=11,
        textColor=muted,
        alignment=theme["name_align"],
        spaceAfter=6,
    )
    s_sec = ParagraphStyle(
        "Section",
        fontName=theme["font_bold"],
        fontSize=9.6,
        leading=12,
        textColor=theme["accent"],
        spaceBefore=7,
        spaceAfter=2,
    )
    s_body = ParagraphStyle(
        "Body",
        fontName=theme["font"],
        fontSize=8.9,
        leading=12.4,
        textColor=body_color,
        spaceAfter=2,
    )
    s_item_title = ParagraphStyle(
        "ItemTitle",
        fontName=theme["font_bold"],
        fontSize=9.3,
        leading=12,
        textColor=colors.HexColor("#111827"),
    )
    s_item_date = ParagraphStyle(
        "ItemDate",
        fontName=theme["font_italic"],
        fontSize=8.3,
        leading=11,
        textColor=muted,
        alignment=TA_RIGHT,
    )
    s_sub = ParagraphStyle(
        "Sub",
        fontName=theme["font_italic"],
        fontSize=8.3,
        leading=11,
        textColor=muted,
        spaceAfter=1.5,
    )
    s_bullet = ParagraphStyle(
        "Bullet",
        fontName=theme["font"],
        fontSize=8.8,
        leading=12,
        textColor=body_color,
        leftIndent=10,
        bulletIndent=2,
        spaceAfter=1.4,
    )

    story: list = []
    story.append(Paragraph(_esc(resume.contact.full_name or "Your Name"), s_name))
    if resume.contact.headline:
        story.append(Paragraph(_esc(resume.contact.headline), s_headline))
    contact_str = _contact_line(resume)
    if contact_str:
        story.append(Paragraph(_esc(contact_str), s_contact))
    if template_id == "modern":
        story.append(HRFlowable(width="100%", thickness=1.2, color=theme["accent"], spaceAfter=5))

    avail_width = A4[0] - 28 * mm

    def add_heading(title: str) -> None:
        story.append(Paragraph(_esc(title.upper()), s_sec))
        story.append(HRFlowable(width="100%", thickness=0.6, color=theme["accent"], spaceAfter=3))

    def row_header(left_html: str, right_text: str) -> Table:
        tbl = Table(
            [[Paragraph(left_html, s_item_title), Paragraph(_esc(right_text), s_item_date)]],
            colWidths=[avail_width * 0.72, avail_width * 0.28],
        )
        tbl.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 1),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 0.5),
                ]
            )
        )
        return tbl

    def add_summary() -> None:
        if not resume.summary.strip():
            return
        add_heading("Professional Summary")
        story.append(Paragraph(_esc(resume.summary.strip()), s_body))

    def add_skills() -> None:
        if not resume.skills:
            return
        add_heading("Technical Skills" if template_id == "tech" else "Skills")
        for cat in resume.skills:
            if not cat.category and not cat.items:
                continue
            label = f"<b>{_esc(cat.category)}:</b> " if cat.category else ""
            story.append(Paragraph(f"{label}{_esc(', '.join(cat.items))}", s_body))

    def add_experience() -> None:
        if not resume.experience:
            return
        add_heading("Experience")
        for exp in resume.experience:
            left = _esc(exp.role)
            if exp.company:
                left += f"  <font color='#4B5563'>|  {_esc(exp.company)}</font>"
            block = [row_header(left, _date_range(exp.start_date, exp.end_date, exp.is_current))]
            if exp.location:
                block.append(Paragraph(_esc(exp.location), s_sub))
            bullets = [b.strip() for b in exp.bullets if b.strip()]
            if bullets:
                block.append(Paragraph(_esc(bullets[0]), s_bullet, bulletText="•"))
            story.append(KeepTogether(block))
            for b in bullets[1:]:
                story.append(Paragraph(_esc(b), s_bullet, bulletText="•"))
            story.append(Spacer(1, 3))

    def add_projects() -> None:
        if not resume.projects:
            return
        add_heading("Projects")
        for proj in resume.projects:
            left = _esc(proj.name)
            if proj.role:
                left += f"  <font color='#4B5563'>({_esc(proj.role)})</font>"
            block = [row_header(left, proj.date)]
            if proj.tech_stack:
                block.append(
                    Paragraph(
                        f"<font color='{theme['accent'].hexval()}'>Tech: {_esc(', '.join(proj.tech_stack))}</font>",
                        s_sub,
                    )
                )
            bullets = [b.strip() for b in proj.bullets if b.strip()]
            if bullets:
                block.append(Paragraph(_esc(bullets[0]), s_bullet, bulletText="•"))
            story.append(KeepTogether(block))
            for b in bullets[1:]:
                story.append(Paragraph(_esc(b), s_bullet, bulletText="•"))
            story.append(Spacer(1, 2.5))

    def add_education() -> None:
        if not resume.education:
            return
        add_heading("Education")
        for edu in resume.education:
            deg = " in ".join(p for p in [edu.degree, edu.field_of_study] if p)
            left = _esc(deg or edu.institution)
            if edu.institution and deg:
                left += f"  <font color='#4B5563'>— {_esc(edu.institution)}</font>"
            block = [row_header(left, _date_range(edu.start_date, edu.end_date))]
            sub_parts = [p for p in [edu.location, f"GPA: {edu.gpa}" if edu.gpa else ""] if p]
            if sub_parts:
                block.append(Paragraph(_esc("  |  ".join(sub_parts)), s_sub))
            story.append(KeepTogether(block))
            for h in edu.highlights:
                if h.strip():
                    story.append(Paragraph(_esc(h.strip()), s_bullet, bulletText="•"))

    def add_certifications() -> None:
        if not resume.certifications:
            return
        add_heading("Certifications")
        for cert in resume.certifications:
            parts = [p for p in [cert.name, cert.issuer, cert.date] if p]
            if parts:
                story.append(Paragraph(_esc(" — ".join(parts)), s_bullet, bulletText="•"))

    add_summary()
    if theme["skills_first"]:
        add_skills()
        add_projects()
        add_experience()
        add_education()
        add_certifications()
    else:
        add_experience()
        add_projects()
        add_skills()
        add_education()
        add_certifications()

    doc.build(story)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Cover Letter Exporters
# ---------------------------------------------------------------------------

def export_cover_letter_docx(
    full_name: str,
    contact_line: str,
    subject: str,
    body: str,
) -> bytes:
    doc = Document()
    for section in doc.sections:
        section.page_width = Inches(8.27)
        section.page_height = Inches(11.69)
        section.top_margin = Inches(0.85)
        section.bottom_margin = Inches(0.85)
        section.left_margin = Inches(0.85)
        section.right_margin = Inches(0.85)

    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10.5)
    style.font.color.rgb = RGBColor(31, 41, 55)

    name_p = doc.add_paragraph()
    name_run = name_p.add_run(full_name or "Applicant")
    name_run.bold = True
    name_run.font.size = Pt(18)
    name_run.font.color.rgb = RGBColor(15, 118, 110)
    if contact_line:
        cp = doc.add_paragraph(contact_line)
        cp.paragraph_format.space_after = Pt(12)
        for r in cp.runs:
            r.font.size = Pt(9)
            r.font.color.rgb = RGBColor(100, 116, 139)

    if subject:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(12)
        sr = sp.add_run(f"Subject: {subject}")
        sr.bold = True

    for para_text in (body or "").split("\n\n"):
        cleaned = para_text.strip()
        if cleaned:
            p = doc.add_paragraph(cleaned)
            p.paragraph_format.space_after = Pt(8)
            p.paragraph_format.line_spacing = 1.2

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def export_cover_letter_pdf(
    full_name: str,
    contact_line: str,
    subject: str,
    body: str,
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        title=f"{full_name or 'Cover Letter'} - Cover Letter",
    )
    s_name = ParagraphStyle(
        "CLName",
        fontName="Helvetica-Bold",
        fontSize=17,
        leading=21,
        textColor=colors.HexColor("#0F766E"),
        spaceAfter=2,
    )
    s_contact = ParagraphStyle(
        "CLContact",
        fontName="Helvetica",
        fontSize=8.8,
        leading=12,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=10,
    )
    s_subject = ParagraphStyle(
        "CLSubject",
        fontName="Helvetica-Bold",
        fontSize=10.5,
        leading=14,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=12,
    )
    s_body = ParagraphStyle(
        "CLBody",
        fontName="Helvetica",
        fontSize=10.2,
        leading=15,
        textColor=colors.HexColor("#1F2937"),
        spaceAfter=10,
    )

    story = [Paragraph(_esc(full_name or "Applicant"), s_name)]
    if contact_line:
        story.append(Paragraph(_esc(contact_line), s_contact))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#0F766E"), spaceAfter=12))
    if subject:
        story.append(Paragraph(f"Subject: {_esc(subject)}", s_subject))

    for para_text in (body or "").split("\n\n"):
        cleaned = para_text.strip()
        if cleaned:
            story.append(Paragraph(_esc(cleaned), s_body))

    doc.build(story)
    return buf.getvalue()
