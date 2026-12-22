"""ATS-readable PDF (ReportLab) and editable DOCX (python-docx) exporters."""

from __future__ import annotations

import io
import base64
from PIL import Image as PILImage, ImageDraw, ImageOps
from reportlab.lib.pagesizes import LETTER
from reportlab.platypus import Image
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

from app.schemas import ResumeData, TemplateId, ResumeStyleConfig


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
    parts = [
        p.strip()
        for p in [c.location, c.email, c.phone, c.linkedin, c.github, c.portfolio]
        if p and p.strip()
    ]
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


def _sections(d, s, bm):
    def join(*values):
        return " · ".join(v for v in values if v)

    def dates(a, b):
        return " – ".join(filter(None, [a, b]))

    def entry(head="", detail="", bullets=()):
        return [head, detail, *["• " + x for x in bullets if x]]

    labels = {
        "summary": (
            ("Personal Profile", "Profil Peribadi")
            if s.preset == "uk"
            else ("Professional Summary", "Ringkasan Profesional")
        ),
        "experience": ("Experience", "Pengalaman Kerja"),
        "projects": ("Projects", "Projek"),
        "skills": ("Skills", "Kemahiran"),
        "education": ("Education", "Pendidikan"),
        "certifications": ("Certifications", "Pensijilan"),
        "languages": ("Languages", "Bahasa"),
        "personal_details": ("Personal details", "Maklumat peribadi"),
        "awards": ("Awards & Co-curricular", "Anugerah & Kokurikulum"),
        "references": ("References", "Rujukan"),
    }
    fields = {
        "notice_period": "Tempoh notis",
        "availability": "Ketersediaan",
        "transport": "Pengangkutan",
        "driving_license": "Lesen memandu",
        "nationality": "Kewarganegaraan",
        "visa_status": "Status visa",
        "date_of_birth": "Tarikh lahir",
        "marital_status": "Status perkahwinan",
        "expected_salary": "Gaji diminta",
    }
    personal = d.personal_details.model_dump()
    rows = {
        "summary": [entry("", d.summary)],
        "experience": [
            entry(
                join(
                    e.role,
                    e.company,
                    dates(
                        e.start_date,
                        ("Kini" if bm else "Present") if e.is_current else e.end_date,
                    ),
                ),
                e.location,
                e.bullets,
            )
            for e in d.experience
        ],
        "projects": [
            entry(
                join(e.name, e.role, e.date),
                join(", ".join(e.tech_stack), e.url),
                e.bullets,
            )
            for e in d.projects
        ],
        "skills": [
            entry(
                e.category,
                join(
                    ", ".join(e.items),
                    (
                        f"{e.proficiency}%"
                        if s.skills == "proficiency-bars" and e.proficiency is not None
                        else ""
                    ),
                ),
            )
            for e in d.skills
        ],
        "education": [
            entry(
                join(
                    e.degree,
                    e.field_of_study,
                    e.institution,
                    dates(e.start_date, e.end_date),
                ),
                join(e.location, "CGPA " + e.gpa if e.gpa else ""),
                e.highlights,
            )
            for e in d.education
        ],
        "certifications": [
            entry(join(e.name, e.issuer, e.date), e.credential_url)
            for e in d.certifications
        ],
        "languages": [entry("", join(e.language, e.proficiency)) for e in d.languages],
        "personal_details": [
            entry(
                "",
                join(
                    fields[k] if bm else k.replace("_", " ").capitalize(), personal[k]
                ),
            )
            for k in s.fields
            if k in fields and personal.get(k)
        ],
        "awards": [
            entry(join(e.title, e.issuer, e.date), e.description) for e in d.awards
        ],
        "references": (
            [
                entry(
                    "",
                    (
                        "Rujukan disediakan atas permintaan"
                        if bm
                        else "References available upon request"
                    ),
                )
            ]
            if d.references_on_request
            else [
                entry(e.name, join(e.title, e.company, e.email, e.phone))
                for e in d.references
            ]
        ),
    }
    for c in d.custom_sections:
        if c.id not in labels:
            labels[c.id] = (c.title, c.title)
            rows[c.id] = [
                entry(join(i.heading, i.date), i.subheading, i.bullets) for i in c.items
            ]
    for k in dict.fromkeys([*s.order, *rows]):
        entries = [e for e in rows.get(k, []) if any(e)]
        if k not in s.hidden and entries:
            yield k, s.titles.get(k) or labels[k][bm], entries


def _photo(d, s):
    if not s.photo or not d.photo_data_url:
        return None
    try:
        raw = base64.b64decode(d.photo_data_url.split(",")[1], validate=True)
        with PILImage.open(io.BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as img:
            if max(img.size) > 2048:
                return None
            w = {"sm": 128, "md": 180, "lg": 232}[s.photoSize]
            h = round(w * 4 / 3) if s.shape == "passport" else w
            scale = max(w / img.width, h / img.height) * s.zoom
            x = (img.width - w / scale) * s.x / 100
            y = (img.height - h / scale) * s.y / 100
            image = img.convert("RGB").resize(
                (w, h),
                box=(
                    max(0, x),
                    max(0, y),
                    min(img.width, x + w / scale),
                    min(img.height, y + h / scale),
                ),
            )
            if s.grayscale:
                image = ImageOps.grayscale(image).convert("RGB")
            radius = {"circle": w // 2, "rounded": 20}.get(s.shape, 0)
            mask = PILImage.new("L", (w, h))
            ImageDraw.Draw(mask).rounded_rectangle(
                (0, 0, w - 1, h - 1), radius, fill=255
            )
            image.putalpha(mask)
            if s.ring:
                ImageDraw.Draw(image).rounded_rectangle(
                    (0, 0, w - 1, h - 1), radius, outline=s.accent, width=4
                )
            out = io.BytesIO()
            image.save(out, "PNG")
            out.seek(0)
            return out, w * 0.375, h * 0.375
    except (OSError, ValueError, PILImage.DecompressionBombError):
        return None


def _contrast(accent):
    r, g, b = bytes.fromhex(accent[1:])
    return "111827" if r * 0.299 + g * 0.587 + b * 0.114 > 155 else "FFFFFF"


def _settings(d, t, ats):
    s = d.style_config or ResumeStyleConfig.legacy(t)
    if ats:
        s = s.model_copy(
            update=dict(
                layout="single-column",
                photo=False,
                align="left",
                accent="#000000",
                skills="categorized-inline",
                heading="underline",
                icons=False,
                font="Arial",
            )
        )
    return (
        s,
        LETTER if s.paper == "Letter" else A4,
        {"narrow": 9, "standard": 14, "wide": 20}[s.margin] * mm,
        {"compact": 9, "normal": 9.5, "comfortable": 11}[s.size],
        {"tight": 1.18, "normal": 1.27, "relaxed": 1.55}[s.line],
    )


def _columns(s):
    return s.layout.startswith("sidebar") or (
        s.layout == "top-banner" and s.bannerColumns == 2
    )


def export_resume_docx(
    resume: ResumeData,
    template_id: TemplateId = "classic",
    language="en",
    ats_plain=False,
) -> bytes:
    s, (w, h), margin, size, line = _settings(resume, template_id, ats_plain)
    doc = Document()
    page = doc.sections[0]
    page.page_width, page.page_height = Pt(w), Pt(h)
    page.left_margin = page.right_margin = page.top_margin = page.bottom_margin = Pt(
        margin
    )
    style = doc.styles["Normal"]
    style.font.name = s.font
    style.font.size = Pt(size)
    style.paragraph_format.line_spacing = line
    style.paragraph_format.space_after = Pt(2)

    def text(parent, value, bold=False, heading=0, center=False, inverse=False):
        if not value:
            return
        p = parent.add_paragraph()
        if center:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(value)
        run.bold = bold
        if inverse:
            run.font.color.rgb = RGBColor.from_string(_contrast(s.accent))
        elif heading:
            run.font.color.rgb = RGBColor.from_string(s.accent[1:])
        if heading:
            run.font.size = Pt(heading)
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_before = Pt(s.gap * 0.65)
        return p

    def cells(fraction):
        table = doc.add_table(rows=1, cols=2)
        table.autofit = False
        for i, f in enumerate((fraction, 1 - fraction)):
            table.columns[i].width = table.cell(0, i).width = Pt((w - 2 * margin) * f)
        return table.rows[0].cells

    def shade(cell, fill):
        el = OxmlElement("w:shd")
        el.set(qn("w:fill"), fill)
        cell._tc.get_or_add_tcPr().append(el)

    def picture(parent):
        p = parent.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(photo[0], width=Pt(photo[1]))

    photo = _photo(resume, s)
    columns = _columns(s)
    in_side = columns and s.position == "sidebar-top"
    header = doc
    banner = s.layout == "top-banner"
    if photo and not in_side:
        if s.position == "top-center":
            picture(doc)
        else:
            left = s.position == "top-left"
            pair = cells(0.23 if left else 0.77)
            picture(pair[0 if left else 1])
            header = pair[1 if left else 0]
    if banner:
        if header is doc:
            header = doc.add_table(rows=1, cols=1).cell(0, 0)
        shade(header, s.accent[1:])
    center = s.align == "center"
    text(header, resume.contact.full_name, True, size * 2, center, banner)
    text(header, resume.contact.headline, False, 0, center, banner)
    text(header, _contact_line(resume), False, 0, center, banner)
    main = side = doc
    if columns:
        left = s.layout != "sidebar-right"
        a, b = cells(s.sidebarWidth / 100 if left else 1 - s.sidebarWidth / 100)
        side, main = (a, b) if left else (b, a)
        if s.surface != "white":
            shade(side, s.accent[1:] if s.surface == "dark" else "EDF3F6")
        if photo and in_side:
            picture(side)
    for k, label, entries in _sections(resume, s, language == "ms"):
        target = side if columns and k in s.side else main
        inverse = columns and target is side and s.surface == "dark"
        label_target = target
        if s.layout == "split-grid":
            label_target, target = cells(0.26)
        if s.layout == "formal-table":
            box = doc.add_table(rows=1, cols=1)
            box.style = "Table Grid"
            label_target = target = box.cell(0, 0)
        p = text(label_target, label, True, size + 1, inverse=inverse)
        if p and s.heading == "underline" and not inverse:
            _add_bottom_border(p, s.accent[1:])
        for entry in entries:
            for i, v in enumerate(entry):
                text(target, v, i == 0, inverse=inverse)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def export_resume_pdf(
    resume: ResumeData,
    template_id: TemplateId = "classic",
    language="en",
    ats_plain=False,
) -> bytes:
    s, paper, margin, size, line = _settings(resume, template_id, ats_plain)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=paper,
        leftMargin=margin,
        rightMargin=margin,
        topMargin=margin,
        bottomMargin=margin,
    )
    width = doc.width - 12
    ink = colors.HexColor(s.accent)
    serif = s.font in ("Georgia", "Merriweather", "Source Serif 4")

    def para(value, bold=False, heading=0, center=False, inverse=False):
        font = (
            ("Times-Bold" if bold else "Times-Roman")
            if serif
            else ("Helvetica-Bold" if bold else "Helvetica")
        )
        style = ParagraphStyle(
            "resume",
            fontName=font,
            fontSize=heading or size,
            leading=(heading or size) * line,
            textColor=(
                colors.HexColor("#" + _contrast(s.accent))
                if inverse
                else ink if heading else colors.HexColor("#192536")
            ),
            alignment=TA_CENTER if center else TA_LEFT,
            spaceBefore=s.gap * 0.65 if heading else 0,
            spaceAfter=2,
            keepWithNext=bool(heading),
        )
        return Paragraph(_esc(value), style)

    def table(row, widths, extra=()):
        return Table(
            [row],
            colWidths=widths,
            splitInRow=1,
            style=TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), *extra]),
        )

    center = s.align == "center"
    banner = s.layout == "top-banner"
    header = [
        para(resume.contact.full_name, True, size * 2, center, banner),
        para(resume.contact.headline, False, 0, center, banner),
        para(_contact_line(resume), False, 0, center, banner),
    ]
    story = []
    side = []
    body = []
    columns = _columns(s)
    photo = _photo(resume, s)
    if photo:
        image = Image(*photo, mask="auto")
        if columns and s.position == "sidebar-top":
            side.append(image)
        elif s.position == "top-center":
            header.insert(0, image)
        else:
            pw = photo[1] + 14
            left = s.position == "top-left"
            row = [image, header] if left else [header, image]
            widths = [pw, width - pw] if left else [width - pw, pw]
            header = [
                table(
                    row,
                    widths,
                    [("BACKGROUND", (0, 0), (-1, -1), ink)] if banner else [],
                )
            ]
            banner = False
    if banner:
        story.append(table([header], [width], [("BACKGROUND", (0, 0), (-1, -1), ink)]))
    else:
        story.extend(header)
    for k, label, entries in _sections(resume, s, language == "ms"):
        dest = side if columns and k in s.side else body
        inverse = dest is side and s.surface == "dark"
        title = para(
            label.upper() if s.heading == "uppercase-minimal" else label,
            True,
            size + 1,
            inverse=inverse,
        )
        blocks = []
        for entry in entries:
            parts = [para(v, i == 0, inverse=inverse) for i, v in enumerate(entry) if v]
            blocks.extend(
                parts
                if columns or s.layout in ("split-grid", "formal-table")
                else [KeepTogether(parts)]
            )
        if s.layout == "split-grid":
            body.append(
                table(
                    [title, blocks],
                    [width * 0.26, width * 0.74],
                    [("LINEABOVE", (0, 0), (-1, -1), 0.5, ink)],
                )
            )
        elif s.layout == "formal-table":
            body.append(
                table(
                    [[title, *blocks]], [width], [("BOX", (0, 0), (-1, -1), 0.5, ink)]
                )
            )
        else:
            dest.append(title)
            if s.heading == "underline":
                dest.append(
                    HRFlowable(
                        width="100%",
                        thickness=0.6,
                        color=colors.white if inverse else ink,
                        spaceAfter=3,
                    )
                )
            dest.extend(blocks)
    if columns and side:
        left = s.layout != "sidebar-right"
        col = 0 if left else 1
        sw = width * s.sidebarWidth / 100
        fill = {
            "dark": ink,
            "white": colors.white,
            "tinted": colors.HexColor("#edf3f6"),
        }[s.surface]
        story.append(
            table(
                [side, body] if left else [body, side],
                [sw, width - sw] if left else [width - sw, sw],
                [("BACKGROUND", (col, 0), (col, 0), fill)],
            )
        )
    else:
        story.extend(body)
    doc.build(story)
    return buf.getvalue()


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
    story.append(
        HRFlowable(
            width="100%", thickness=1, color=colors.HexColor("#0F766E"), spaceAfter=12
        )
    )
    if subject:
        story.append(Paragraph(f"Subject: {_esc(subject)}", s_subject))

    for para_text in (body or "").split("\n\n"):
        cleaned = para_text.strip()
        if cleaned:
            story.append(Paragraph(_esc(cleaned), s_body))

    doc.build(story)
    return buf.getvalue()
