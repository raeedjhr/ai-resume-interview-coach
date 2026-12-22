"""Tests for PDF/DOCX parsing, scanned PDF detection, and EN/BM language detection."""

from __future__ import annotations

import io

import pytest
from docx import Document
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.services.parser import (
    EmptyDocumentError,
    ScannedPDFError,
    UnsupportedFileError,
    detect_language,
    extract_resume_text,
)


def _make_text_pdf(text: str) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    for line in text.splitlines():
        c.drawString(50, y, line)
        y -= 16
    c.save()
    return buf.getvalue()


def _make_blank_pdf() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.rect(50, 500, 200, 200, fill=1)  # Graphic only, zero text
    c.save()
    return buf.getvalue()


def _make_docx_with_table() -> bytes:
    doc = Document()
    doc.add_paragraph("Aisyah Rahman — Frontend Engineer")
    doc.add_paragraph("Experience: Kinetix Digital, React & TypeScript")
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Skills"
    table.cell(0, 1).text = "Python, FastAPI, SQL, Playwright"
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_extract_text_pdf_success():
    raw_pdf = _make_text_pdf(
        "Aisyah Rahman\nFrontend Software Engineer\nExperience: Built React dashboards with TypeScript and Tailwind CSS."
    )
    extracted = extract_resume_text("resume.pdf", raw_pdf)
    assert "Aisyah Rahman" in extracted
    assert "Frontend Software Engineer" in extracted


def test_scanned_pdf_raises_helpful_error():
    blank_pdf = _make_blank_pdf()
    with pytest.raises(ScannedPDFError) as exc:
        extract_resume_text("scan.pdf", blank_pdf)
    assert "scanned or image-only" in str(exc.value).lower()


def test_docx_extracts_paragraphs_and_tables():
    raw_docx = _make_docx_with_table()
    extracted = extract_resume_text("profile.docx", raw_docx)
    assert "Aisyah Rahman" in extracted
    assert "Kinetix Digital" in extracted
    assert "Playwright" in extracted


def test_unsupported_extension_raises():
    with pytest.raises(UnsupportedFileError):
        extract_resume_text("resume.txt", b"hello world")


def test_empty_docx_raises():
    doc = Document()
    buf = io.BytesIO()
    doc.save(buf)
    with pytest.raises(EmptyDocumentError):
        extract_resume_text("empty.docx", buf.getvalue())


def test_detect_language_english_and_malay():
    en_jd = "We are looking for a Senior Frontend Engineer experienced with React, TypeScript, and CI/CD pipelines."
    ms_jd = (
        "Jawatan Penganalisis Data. Tanggungjawab: menjalankan analisis data dengan SQL dan Python serta "
        "menyediakan laporan untuk pengurusan syarikat. Kelayakan: mempunyai pengalaman dalam bidang projek."
    )
    assert detect_language(en_jd) == "en"
    assert detect_language(ms_jd) == "ms"
