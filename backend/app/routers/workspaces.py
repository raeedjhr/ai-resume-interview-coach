"""Job Workspaces CRUD, ATS scoring, anti-hallucination auto-tailoring, and sample demo seeding."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CoverLetter, InterviewSession, JobWorkspace, Resume
from app.schemas import (
    ApplyTailorRequest,
    ATSAnalyzeRequest,
    ATSReport,
    ResumeData,
    TailorRequest,
    TailorResult,
    WorkspaceCreate,
    WorkspaceDetailOut,
    WorkspaceSummaryOut,
    WorkspaceUpdate,
)
from app.services.demo_seed import seed_demo_data
from app.services.llm import LLMClient, get_effective_settings
from app.services.parser import detect_language
from app.services.resume_ai import analyze_ats_match, resolve_language, tailor_resume

router = APIRouter(prefix="/api/workspaces", tags=["workspaces"])


def _get_workspace_or_404(db: Session, workspace_id: int) -> JobWorkspace:
    ws = db.get(JobWorkspace, workspace_id)
    if ws is None:
        raise HTTPException(status_code=404, detail=f"Workspace {workspace_id} not found.")
    return ws


def _resolve_active_resume(db: Session, ws: JobWorkspace, requested_resume_id: int | None) -> Resume:
    candidates = [requested_resume_id, ws.tailored_resume_id, ws.base_resume_id]
    for rid in candidates:
        if rid is not None:
            r = db.get(Resume, rid)
            if r is not None:
                return r
    fallback = db.scalars(select(Resume).where(Resume.is_base.is_(True)).order_by(desc(Resume.updated_at))).first()
    if fallback is not None:
        return fallback
    raise HTTPException(
        status_code=400,
        detail="No resume found for this workspace. Build or upload a master resume first.",
    )


def _build_summary(db: Session, ws: JobWorkspace) -> WorkspaceSummaryOut:
    cl_exists = (
        db.scalars(select(CoverLetter.id).where(CoverLetter.workspace_id == ws.id).limit(1)).first() is not None
    )
    interviews = db.scalars(
        select(InterviewSession)
        .where(InterviewSession.workspace_id == ws.id)
        .order_by(desc(InterviewSession.updated_at))
    ).all()
    scored = [s.overall_score for s in interviews if s.overall_score is not None]
    lang = ws.detected_language if ws.detected_language in {"en", "ms"} else "en"
    return WorkspaceSummaryOut(
        id=ws.id,
        title=ws.title,
        company=ws.company,
        role_title=ws.role_title,
        detected_language=lang,  # type: ignore[arg-type]
        ats_score=ws.ats_score,
        status=ws.status,
        is_demo=ws.is_demo,
        base_resume_id=ws.base_resume_id,
        tailored_resume_id=ws.tailored_resume_id,
        has_tailored_resume=ws.tailored_resume_id is not None and db.get(Resume, ws.tailored_resume_id) is not None,
        has_cover_letter=cl_exists,
        interview_count=len(interviews),
        latest_interview_score=scored[0] if scored else None,
        created_at=ws.created_at,
        updated_at=ws.updated_at,
    )


def _build_detail(db: Session, ws: JobWorkspace) -> WorkspaceDetailOut:
    summary = _build_summary(db, ws)
    ats_report = ATSReport.model_validate_json(ws.ats_report_json) if ws.ats_report_json else None
    return WorkspaceDetailOut(**summary.model_dump(), job_description=ws.job_description, ats_report=ats_report)


@router.get("", response_model=list[WorkspaceSummaryOut])
def list_workspaces(db: Session = Depends(get_db)) -> list[WorkspaceSummaryOut]:
    rows = db.scalars(select(JobWorkspace).order_by(desc(JobWorkspace.updated_at), desc(JobWorkspace.id))).all()
    return [_build_summary(db, ws) for ws in rows]


@router.post("/demo-seed")
def load_demo_seed(db: Session = Depends(get_db)) -> dict:
    return seed_demo_data(db)


@router.post("", response_model=WorkspaceDetailOut, status_code=201)
def create_workspace(payload: WorkspaceCreate, db: Session = Depends(get_db)) -> WorkspaceDetailOut:
    detected = payload.detected_language or detect_language(payload.job_description)
    title = payload.title.strip()
    if not title:
        if payload.role_title and payload.company:
            title = f"{payload.role_title.strip()} @ {payload.company.strip()}"
        else:
            title = payload.role_title.strip() or payload.company.strip() or "New Job Application"

    base_id = payload.base_resume_id
    if base_id is None:
        latest_base = db.scalars(
            select(Resume.id).where(Resume.is_base.is_(True)).order_by(desc(Resume.updated_at)).limit(1)
        ).first()
        base_id = latest_base

    ws = JobWorkspace(
        title=title[:200],
        company=payload.company.strip()[:150],
        role_title=payload.role_title.strip()[:150],
        job_description=payload.job_description.strip(),
        detected_language=detected,
        base_resume_id=base_id,
        status="draft",
    )
    db.add(ws)
    db.commit()
    db.refresh(ws)
    return _build_detail(db, ws)


@router.get("/{workspace_id}", response_model=WorkspaceDetailOut)
def get_workspace(workspace_id: int, db: Session = Depends(get_db)) -> WorkspaceDetailOut:
    return _build_detail(db, _get_workspace_or_404(db, workspace_id))


@router.put("/{workspace_id}", response_model=WorkspaceDetailOut)
def update_workspace(workspace_id: int, payload: WorkspaceUpdate, db: Session = Depends(get_db)) -> WorkspaceDetailOut:
    ws = _get_workspace_or_404(db, workspace_id)
    if payload.title is not None:
        ws.title = payload.title.strip() or ws.title
    if payload.company is not None:
        ws.company = payload.company.strip()
    if payload.role_title is not None:
        ws.role_title = payload.role_title.strip()
    if payload.job_description is not None:
        ws.job_description = payload.job_description
        if payload.detected_language is None:
            ws.detected_language = detect_language(payload.job_description)
    if payload.detected_language is not None:
        ws.detected_language = payload.detected_language
    if payload.base_resume_id is not None:
        ws.base_resume_id = payload.base_resume_id
    if payload.status is not None:
        ws.status = payload.status
    db.commit()
    db.refresh(ws)
    return _build_detail(db, ws)


@router.delete("/{workspace_id}", status_code=204)
def delete_workspace(workspace_id: int, db: Session = Depends(get_db)) -> Response:
    ws = _get_workspace_or_404(db, workspace_id)
    db.delete(ws)
    db.commit()
    return Response(status_code=204)


@router.post("/{workspace_id}/ats-analyze", response_model=ATSReport)
async def ats_analyze(
    workspace_id: int,
    payload: ATSAnalyzeRequest | None = None,
    db: Session = Depends(get_db),
) -> ATSReport:
    ws = _get_workspace_or_404(db, workspace_id)
    if not ws.job_description.strip():
        raise HTTPException(status_code=400, detail="Please add a Job Description to this workspace first.")

    resume_row = _resolve_active_resume(db, ws, payload.resume_id if payload else None)
    resume_data = ResumeData.model_validate_json(resume_row.content_json)
    language = resolve_language(payload.language if payload else "auto", ws.job_description)

    client = LLMClient.from_settings(get_effective_settings(db))
    report = await analyze_ats_match(client, resume_data, ws.job_description, language)

    ws.detected_language = language
    ws.ats_score = report.overall_score
    ws.ats_report_json = report.model_dump_json()
    db.commit()
    return report


@router.post("/{workspace_id}/tailor", response_model=TailorResult)
async def auto_tailor(
    workspace_id: int,
    payload: TailorRequest | None = None,
    db: Session = Depends(get_db),
) -> TailorResult:
    ws = _get_workspace_or_404(db, workspace_id)
    if not ws.job_description.strip():
        raise HTTPException(status_code=400, detail="Please add a Job Description before tailoring.")

    # Always prefer explicit resume_id or base resume when generating fresh tailored diffs
    base_candidate = (payload.resume_id if payload and payload.resume_id else ws.base_resume_id)
    resume_row = _resolve_active_resume(db, ws, base_candidate)
    resume_data = ResumeData.model_validate_json(resume_row.content_json)
    language = resolve_language(payload.language if payload else "auto", ws.job_description)

    client = LLMClient.from_settings(get_effective_settings(db))
    return await tailor_resume(client, resume_data, ws.job_description, language)


@router.post("/{workspace_id}/apply-tailor", response_model=WorkspaceDetailOut)
def apply_tailor(
    workspace_id: int,
    payload: ApplyTailorRequest,
    db: Session = Depends(get_db),
) -> WorkspaceDetailOut:
    ws = _get_workspace_or_404(db, workspace_id)
    base_resume = db.get(Resume, ws.base_resume_id) if ws.base_resume_id else None
    template_id = payload.template_id or (base_resume.template_id if base_resume else "modern")
    lang = payload.language or ws.detected_language

    if ws.tailored_resume_id and (existing := db.get(Resume, ws.tailored_resume_id)) is not None:
        existing.content_json = payload.tailored_resume.model_dump_json()
        existing.template_id = template_id
        existing.language = lang
    else:
        name = payload.tailored_resume.contact.full_name.strip() or "Candidate"
        tailored = Resume(
            title=f"{name} — {ws.title}"[:200],
            is_base=False,
            workspace_id=ws.id,
            template_id=template_id,
            language=lang,
            content_json=payload.tailored_resume.model_dump_json(),
        )
        db.add(tailored)
        db.flush()
        ws.tailored_resume_id = tailored.id

    if payload.ats_report is not None:
        ws.ats_score = payload.ats_report.overall_score
        ws.ats_report_json = payload.ats_report.model_dump_json()
    ws.status = "tailored"
    db.commit()
    db.refresh(ws)
    return _build_detail(db, ws)
