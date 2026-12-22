"""Document parsing (PDF / DOCX) and English / Bahasa Melayu language detection."""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Literal

import pdfplumber
from docx import Document
from pypdf import PdfReader


class UnsupportedFileError(ValueError):
    """Raised when an uploaded file has an unsupported extension."""


class ScannedPDFError(ValueError):
    """Raised when a PDF appears to be image-only/scanned with no selectable text."""


class EmptyDocumentError(ValueError):
    """Raised when a document contains insufficient readable text."""


MALAY_KEYWORDS = {
    "pengalaman",
    "kemahiran",
    "pendidikan",
    "tanggungjawab",
    "kelayakan",
    "syarikat",
    "jawatan",
    "kerja",
    "bidang",
    "mahir",
    "berpengalaman",
    "mempunyai",
    "dengan",
    "untuk",
    "yang",
    "serta",
    "keperluan",
    "calon",
    "projek",
    "pasukan",
    "skop",
    "tugas",
    "memerlukan",
    "pengurusan",
    "analisis",
    "pembangunan",
    "bahasa",
    "melayu",
    "gaji",
    "lokasi",
}


def detect_language(text: str) -> Literal["en", "ms"]:
    """Detect whether text is primarily English ('en') or Bahasa Melayu ('ms')."""
    if not text or not text.strip():
        return "en"
    tokens = re.findall(r"[a-zA-Z]+", text.lower())
    if not tokens:
        return "en"
    malay_hits = sum(1 for tok in tokens if tok in MALAY_KEYWORDS)
    distinct_hits = len({tok for tok in tokens if tok in MALAY_KEYWORDS})
    ratio = malay_hits / max(len(tokens), 1)
    if distinct_hits >= 3 and ratio >= 0.04:
        return "ms"
    if malay_hits >= 8:
        return "ms"
    return "en"


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract selectable text from a PDF using pdfplumber with pypdf fallback."""
    if not file_bytes:
        raise EmptyDocumentError("The uploaded PDF file is empty.")

    pages_text: list[str] = []
    page_count = 0

    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            page_count = len(pdf.pages)
            for page in pdf.pages:
                text = page.extract_text() or ""
                if text.strip():
                    pages_text.append(text.strip())
    except Exception:
        pages_text = []

    combined = "\n\n".join(pages_text).strip()
    alnum_count = len(re.findall(r"[A-Za-z0-9]", combined))

    if alnum_count < 40:
        # Fallback to pypdf for edge-case PDF structures
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            page_count = max(page_count, len(reader.pages))
            pypdf_pages = []
            for page in reader.pages:
                txt = page.extract_text() or ""
                if txt.strip():
                    pypdf_pages.append(txt.strip())
            combined_fallback = "\n\n".join(pypdf_pages).strip()
            if len(re.findall(r"[A-Za-z0-9]", combined_fallback)) > alnum_count:
                combined = combined_fallback
                alnum_count = len(re.findall(r"[A-Za-z0-9]", combined))
        except Exception as exc:
            if page_count == 0:
                raise EmptyDocumentError(
                    "Could not read this PDF file. Please verify it is not corrupted or password-protected."
                ) from exc

    if page_count > 0 and alnum_count < 40:
        raise ScannedPDFError(
            "This PDF appears to be scanned or image-only (no selectable text found). "
            "Please upload a text-based PDF/DOCX, run OCR first, or paste your resume details in 'Build From Scratch'."
        )
    if alnum_count < 20:
        raise EmptyDocumentError("The uploaded PDF did not contain enough readable text.")

    return combined


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract readable text from DOCX paragraphs and tables."""
    if not file_bytes:
        raise EmptyDocumentError("The uploaded DOCX file is empty.")

    try:
        doc = Document(io.BytesIO(file_bytes))
    except Exception as exc:
        raise EmptyDocumentError(
            "Could not open this DOCX file. Please ensure it is a valid Microsoft Word (.docx) document."
        ) from exc

    blocks: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            blocks.append(text)

    for table in doc.tables:
        for row in table.rows:
            row_cells: list[str] = []
            prev = None
            for cell in row.cells:
                val = " ".join(p.text.strip() for p in cell.paragraphs if p.text.strip())
                if val and val != prev:
                    row_cells.append(val)
                prev = val
            if row_cells:
                blocks.append(" | ".join(row_cells))

    combined = "\n".join(blocks).strip()
    if len(re.findall(r"[A-Za-z0-9]", combined)) < 20:
        raise EmptyDocumentError("The uploaded DOCX file did not contain enough readable text.")

    return combined


def extract_resume_text(filename: str, file_bytes: bytes) -> str:
    """Route uploaded resume bytes to the appropriate parser based on file extension."""
    ext = Path(filename or "").suffix.lower()
    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    if ext == ".docx":
        return extract_text_from_docx(file_bytes)
    raise UnsupportedFileError(
        f"Unsupported file type '{ext or 'unknown'}'. Please upload a .pdf or .docx resume."
    )
