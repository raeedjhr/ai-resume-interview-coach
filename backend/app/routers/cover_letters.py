"""Cover Letter generation, editing, and PDF/DOCX export."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CoverLetter, JobWorkspace, Resume
from app.schemas import CoverLetterGenerateRequest, CoverLetterOut, CoverLetterUpdate, ResumeData
from app.services.exporter import export_cover_letter_docx, export_cover_letter_pdf, sanitize_filename
from app.services.llm import LLMClient, get_effective_settings
from app.services.resume_ai import generate_cover_letter, resolve_language

router = APIRouter(prefix="/api/cover-letters", tags=["cover-letters"])


def _serialize(row: CoverLetter) -> CoverLetterOut:
    tone = row.tone if row.tone in {"professional", "confident", "startup_friendly"} else "professional"
    lang = row.language if row.language in {"en", "ms"} else "en"
    return CoverLetterOut(
        id=row.id,
        workspace_id=row.workspace_id,
        resume_id=row.resume_id,
        tone=tone,  # type: ignore[arg-type]
        language=lang,  # type: ignore[arg-type]
        subject=row.subject,
        body=row.body,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _get_or_404(db: Session, cl_id: int) -> CoverLetter:
    row = db.get(CoverLetter, cl_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Cover letter {cl_id} not found.")
    return row


def _contact_header(db: Session, row: CoverLetter) -> tuple[str, str, str]:
    ws = db.get(JobWorkspace, row.workspace_id)
    resume = db.get(Resume, row.resume_id) if row.resume_id else None
    if resume is None and ws is not None:
        rid = ws.tailored_resume_id or ws.base_resume_id
        resume = db.get(Resume, rid) if rid else None
    full_name = "Applicant"
    contact_line = ""
    role_title = ws.role_title if ws else ""
    if resume is not None:
        data = ResumeData.model_validate_json(resume.content_json)
        full_name = data.contact.full_name or "Applicant"
        contact_line = "  |  ".join(
            p for p in [data.contact.location, data.contact.email, data.contact.phone, data.contact.linkedin] if p
        )
    return full_name, contact_line, role_title


@router.get("", response_model=list[CoverLetterOut])
def list_cover_letters(
    workspace_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[CoverLetterOut]:
    stmt = select(CoverLetter).order_by(desc(CoverLetter.updated_at), desc(CoverLetter.id))
    if workspace_id is not None:
        stmt = stmt.where(CoverLetter.workspace_id == workspace_id)
    return [_serialize(r) for r in db.scalars(stmt).all()]


@router.get("/{cl_id}", response_model=CoverLetterOut)
def get_cover_letter(cl_id: int, db: Session = Depends(get_db)) -> CoverLetterOut:
    return _serialize(_get_or_404(db, cl_id))


@router.post("/generate", response_model=CoverLetterOut, status_code=201)
async def create_generated_cover_letter(
    payload: CoverLetterGenerateRequest,
    db: Session = Depends(get_db),
) -> CoverLetterOut:
    ws = db.get(JobWorkspace, payload.workspace_id)
    if ws is None:
        raise HTTPException(status_code=404, detail=f"Workspace {payload.workspace_id} not found.")

    resume = None
    for rid in [payload.resume_id, ws.tailored_resume_id, ws.base_resume_id]:
        if rid is not None:
            resume = db.get(Resume, rid)
            if resume is not None:
                break
    if resume is None:
        resume = db.scalars(select(Resume).where(Resume.is_base.is_(True)).order_by(desc(Resume.updated_at))).first()
    if resume is None:
        raise HTTPException(status_code=400, detail="Please create or upload a resume first.")

    resume_data = ResumeData.model_validate_json(resume.content_json)
    language = resolve_language(payload.language, ws.job_description)

    client = LLMClient.from_settings(get_effective_settings(db))
    out = await generate_cover_letter(
        client,
        resume_data,
        ws.job_description,
        ws.company,
        ws.role_title or ws.title,
        payload.tone,
        language,
        payload.extra_notes,
    )

    row = CoverLetter(
        workspace_id=ws.id,
        resume_id=resume.id,
        tone=payload.tone,
        language=language,
        subject=out.subject.strip()[:300],
        body=out.body.strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.put("/{cl_id}", response_model=CoverLetterOut)
def update_cover_letter(cl_id: int, payload: CoverLetterUpdate, db: Session = Depends(get_db)) -> CoverLetterOut:
    row = _get_or_404(db, cl_id)
    if payload.subject is not None:
        row.subject = payload.subject.strip()[:300]
    if payload.body is not None:
        row.body = payload.body
    if payload.tone is not None:
        row.tone = payload.tone
    if payload.language is not None:
        row.language = payload.language
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.delete("/{cl_id}", status_code=204)
def delete_cover_letter(cl_id: int, db: Session = Depends(get_db)) -> Response:
    row = _get_or_404(db, cl_id)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@router.get("/{cl_id}/export/pdf")
def export_pdf(cl_id: int, db: Session = Depends(get_db)) -> Response:
    row = _get_or_404(db, cl_id)
    full_name, contact_line, role_title = _contact_header(db, row)
    pdf_bytes = export_cover_letter_pdf(full_name, contact_line, row.subject, row.body)
    filename = sanitize_filename(full_name, role_title, "Cover_Letter", "pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{cl_id}/export/docx")
def export_docx(cl_id: int, db: Session = Depends(get_db)) -> Response:
    row = _get_or_404(db, cl_id)
    full_name, contact_line, role_title = _contact_header(db, row)
    docx_bytes = export_cover_letter_docx(full_name, contact_line, row.subject, row.body)
    filename = sanitize_filename(full_name, role_title, "Cover_Letter", "docx")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
