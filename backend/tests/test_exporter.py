"""Tests for selectable-text PDF and editable DOCX exporters across all 3 templates."""

from __future__ import annotations

import io

import pytest
from docx import Document
from pypdf import PdfReader

from app.schemas import (
    CertificationItem,
    ContactInfo,
    EducationItem,
    ExperienceItem,
    ProjectItem,
    ResumeData,
    SkillCategory,
)
from app.services.exporter import (
    export_cover_letter_docx,
    export_cover_letter_pdf,
    export_resume_docx,
    export_resume_pdf,
    sanitize_filename,
)


def _sample_resume() -> ResumeData:
    return ResumeData(
        contact=ContactInfo(
            full_name="Aisyah Rahman",
            headline="Frontend Engineer & R&D Specialist",
            email="aisyah@example.com",
            phone="+60 12-345 6789",
            location="Kuala Lumpur",
        ),
        summary="Experienced building React <100ms UIs & C++ tools with strong ATS alignment.",
        experience=[
            ExperienceItem(
                company="Kinetix Digital",
                role="Frontend Engineer",
                start_date="Jan 2024",
                end_date="Present",
                is_current=True,
                bullets=["Improved LCP by 38% across R&D merchant dashboards."],
            )
        ],
        projects=[
            ProjectItem(
                name="TransitPulse KL",
                tech_stack=["React", "TypeScript"],
                bullets=["Served [N users] with live rail status."],
            )
        ],
        skills=[SkillCategory(category="Frontend", items=["React", "TypeScript", "Tailwind CSS"])],
        education=[EducationItem(institution="Universiti Malaya", degree="BSc", field_of_study="CS", gpa="3.81")],
        certifications=[CertificationItem(name="Meta Front-End", issuer="Coursera", date="2023")],
    )


@pytest.mark.parametrize("template_id", ["classic", "modern", "tech"])
def test_export_resume_pdf_contains_selectable_text(template_id):
    resume = _sample_resume()
    pdf_bytes = export_resume_pdf(resume, template_id)
    assert pdf_bytes.startswith(b"%PDF")

    reader = PdfReader(io.BytesIO(pdf_bytes))
    assert len(reader.pages) >= 1
    full_text = "\n".join(page.extract_text() or "" for page in reader.pages)
    assert "Aisyah Rahman" in full_text
    assert "Kinetix Digital" in full_text
    assert "R&D" in full_text


@pytest.mark.parametrize("template_id", ["classic", "modern", "tech"])
def test_export_resume_docx_is_valid(template_id):
    resume = _sample_resume()
    docx_bytes = export_resume_docx(resume, template_id)
    doc = Document(io.BytesIO(docx_bytes))
    joined = "\n".join(p.text for p in doc.paragraphs)
    assert "Aisyah Rahman" in joined
    assert "TransitPulse KL" in joined


def test_cover_letter_exports():
    pdf_bytes = export_cover_letter_pdf("Aisyah Rahman", "aisyah@example.com", "Application: Engineer", "Para 1.\n\nPara 2.")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    assert "Para 1" in (reader.pages[0].extract_text() or "")

    docx_bytes = export_cover_letter_docx("Aisyah Rahman", "aisyah@example.com", "Application: Engineer", "Para 1.\n\nPara 2.")
    doc = Document(io.BytesIO(docx_bytes))
    assert any("Para 2." in p.text for p in doc.paragraphs)


def test_sanitize_filename():
    name = sanitize_filename("Aisyah Rahman!", "Frontend/Developer @ Grab", "Resume", "pdf")
    assert name == "Aisyah_Rahman_Frontend_Developer_Grab_Resume.pdf"
