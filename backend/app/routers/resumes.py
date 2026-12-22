"""Resumes CRUD, AI generation, file upload parsing, section assist, and PDF/DOCX export."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import JobWorkspace, Resume
from app.schemas import (
    ResumeCreate,
    ResumeData,
    ResumeGenerateRequest,
    ResumeOut,
    ResumeUpdate,
    SectionAssistRequest,
    SectionAssistResponse,
    TemplateId,
)
from app.services.exporter import export_resume_docx, export_resume_pdf, sanitize_filename
from app.services.llm import LLMClient, get_effective_settings
from app.services.parser import extract_resume_text
from app.services.resume_ai import (
    assist_section,
    generate_resume_from_scratch,
    parse_resume_text,
    resolve_language,
)

router = APIRouter(prefix="/api/resumes", tags=["resumes"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def _serialize_resume(row: Resume) -> ResumeOut:
    content = row.resume_data()
    template_id: TemplateId = row.template_id if row.template_id in {"classic", "modern", "tech"} else "classic"  # type: ignore[assignment]
    lang = row.language if row.language in {"en", "ms"} else "en"
    return ResumeOut(
        id=row.id,
        title=row.title,
        is_base=row.is_base,
        workspace_id=row.workspace_id,
        template_id=template_id,
        language=lang,  # type: ignore[arg-type]
        content=content,
        source_filename=row.source_filename,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _get_resume_or_404(db: Session, resume_id: int) -> Resume:
    row = db.get(Resume, resume_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Resume {resume_id} not found.")
    return row


@router.get("", response_model=list[ResumeOut])
def list_resumes(
    is_base: bool | None = Query(default=None),
    workspace_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ResumeOut]:
    stmt = select(Resume).order_by(desc(Resume.updated_at), desc(Resume.id))
    if is_base is not None:
        stmt = stmt.where(Resume.is_base.is_(is_base))
    if workspace_id is not None:
        stmt = stmt.where(Resume.workspace_id == workspace_id)
    rows = db.scalars(stmt).all()
    return [_serialize_resume(r) for r in rows]


@router.post("", response_model=ResumeOut, status_code=201)
def create_resume(payload: ResumeCreate, db: Session = Depends(get_db)) -> ResumeOut:
    row = Resume(
        title=payload.title.strip() or "Untitled Resume",
        is_base=payload.is_base,
        workspace_id=payload.workspace_id,
        template_id=payload.template_id,
        language=payload.language,
        content_json=payload.content.model_dump_json(),
        source_filename=payload.source_filename,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_resume(row)


@router.get("/{resume_id}", response_model=ResumeOut)
def get_resume(resume_id: int, db: Session = Depends(get_db)) -> ResumeOut:
    return _serialize_resume(_get_resume_or_404(db, resume_id))


@router.put("/{resume_id}", response_model=ResumeOut)
def update_resume(resume_id: int, payload: ResumeUpdate, db: Session = Depends(get_db)) -> ResumeOut:
    row = _get_resume_or_404(db, resume_id)
    if payload.title is not None:
        row.title = payload.title.strip() or row.title
    if payload.template_id is not None:
        row.template_id = payload.template_id
    if payload.language is not None:
        row.language = payload.language
    if payload.content is not None:
        row.content_json = payload.content.model_dump_json()
    db.commit()
    db.refresh(row)
    return _serialize_resume(row)


@router.delete("/{resume_id}", status_code=204)
def delete_resume(resume_id: int, db: Session = Depends(get_db)) -> Response:
    row = _get_resume_or_404(db, resume_id)
    # Detach references from workspaces if any
    for ws in db.scalars(select(JobWorkspace).where(JobWorkspace.base_resume_id == resume_id)).all():
        ws.base_resume_id = None
    for ws in db.scalars(select(JobWorkspace).where(JobWorkspace.tailored_resume_id == resume_id)).all():
        ws.tailored_resume_id = None
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@router.post("/generate", response_model=ResumeOut, status_code=201)
async def generate_resume(payload: ResumeGenerateRequest, db: Session = Depends(get_db)) -> ResumeOut:
    if payload.mode == "quick_notes" and len(payload.quick_notes.strip()) < 10:
        raise HTTPException(status_code=422, detail="Please enter at least a few lines about your background.")

    ref_text = " ".join(
        [
            payload.job_description,
            payload.quick_notes,
            payload.guided.experience_notes if payload.guided else "",
            payload.guided.summary_notes if payload.guided else "",
        ]
    )
    language = resolve_language(payload.language, ref_text)
    client = LLMClient.from_settings(get_effective_settings(db))
    generated = await generate_resume_from_scratch(client, payload, language)

    title = payload.title.strip()
    if not title or title == "Master Resume":
        name = generated.contact.full_name.strip()
        role = payload.target_role.strip() or generated.contact.headline.strip()
        parts = [p for p in [name, role] if p]
        title = " — ".join(parts) if parts else "Master Resume"

    row = Resume(
        title=title[:200],
        is_base=True,
        workspace_id=None,
        template_id=payload.template_id,
        language=language,
        content_json=generated.model_dump_json(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_resume(row)


@router.post("/upload", response_model=ResumeOut, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    language: str = Query(default="auto"),
    template_id: TemplateId = Query(default="classic"),
    db: Session = Depends(get_db),
) -> ResumeOut:
    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum allowed size of 10 MB.")

    filename = file.filename or "resume.pdf"
    extracted_text = extract_resume_text(filename, raw_bytes)
    resolved_lang = resolve_language(language, extracted_text)

    client = LLMClient.from_settings(get_effective_settings(db))
    parsed = await parse_resume_text(client, extracted_text, resolved_lang)

    title = parsed.contact.full_name.strip() or filename.rsplit(".", 1)[0]
    row = Resume(
        title=f"{title} (Uploaded)"[:200],
        is_base=True,
        workspace_id=None,
        template_id=template_id,
        language=resolved_lang,
        content_json=parsed.model_dump_json(),
        source_filename=filename[:256],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_resume(row)


@router.post("/{resume_id}/assist", response_model=SectionAssistResponse)
async def section_assist(
    resume_id: int,
    payload: SectionAssistRequest,
    db: Session = Depends(get_db),
) -> SectionAssistResponse:
    row = _get_resume_or_404(db, resume_id)
    ref_text = " ".join(payload.content) if isinstance(payload.content, list) else payload.content
    resolved_lang = resolve_language(
        payload.language if payload.language != "auto" else row.language,
        ref_text,
    )
    client = LLMClient.from_settings(get_effective_settings(db))
    return await assist_section(client, payload, resolved_lang)


@router.get("/{resume_id}/export/pdf")
def export_pdf(
    resume_id: int,
    template: TemplateId | None = Query(default=None),
    role: str = Query(default=""),
    ats_plain: bool = False,
    db: Session = Depends(get_db),
) -> Response:
    row = _get_resume_or_404(db, resume_id)
    data = row.resume_data()
    tpl: TemplateId = template or (row.template_id if row.template_id in {"classic", "modern", "tech"} else "classic")  # type: ignore[assignment]
    pdf_bytes = export_resume_pdf(data, tpl, row.language, ats_plain)
    target_role = role or data.contact.headline or "Resume"
    filename = sanitize_filename(data.contact.full_name or row.title, target_role if role else "", "Resume", "pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{resume_id}/export/docx")
def export_docx(
    resume_id: int,
    template: TemplateId | None = Query(default=None),
    role: str = Query(default=""),
    ats_plain: bool = False,
    db: Session = Depends(get_db),
) -> Response:
    row = _get_resume_or_404(db, resume_id)
    data = row.resume_data()
    tpl: TemplateId = template or (row.template_id if row.template_id in {"classic", "modern", "tech"} else "classic")  # type: ignore[assignment]
    docx_bytes = export_resume_docx(data, tpl, row.language, ats_plain)
    target_role = role or data.contact.headline or ""
    filename = sanitize_filename(data.contact.full_name or row.title, target_role if role else "", "Resume", "docx")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
