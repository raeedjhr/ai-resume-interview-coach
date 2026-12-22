"""Interactive AI Mock Interview Coach API router."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import InterviewSession, JobWorkspace, Resume
from app.schemas import (
    InterviewAnswerRequest,
    InterviewAnswerResponse,
    InterviewHintResponse,
    InterviewMessage,
    InterviewScorecard,
    InterviewSessionOut,
    InterviewStartRequest,
    ResumeData,
)
from app.services.interview_ai import (
    evaluate_turn_and_generate_next,
    generate_hint,
    generate_opening_question,
    generate_scorecard,
)
from app.services.llm import LLMClient, get_effective_settings
from app.services.resume_ai import resolve_language

router = APIRouter(prefix="/api/interviews", tags=["interviews"])


def _serialize(row: InterviewSession) -> InterviewSessionOut:
    raw_messages = json.loads(row.messages_json or "[]")
    messages = [InterviewMessage.model_validate(m) for m in raw_messages]
    scorecard = InterviewScorecard.model_validate_json(row.scorecard_json) if row.scorecard_json else None
    retry_qs = json.loads(row.retry_questions_json) if row.retry_questions_json else []
    itype = row.interview_type if row.interview_type in {"hr", "behavioral", "technical", "mixed"} else "mixed"
    diff = row.difficulty if row.difficulty in {"friendly", "standard", "tough"} else "standard"
    mode = row.mode if row.mode in {"text", "voice"} else "text"
    lang = row.language if row.language in {"en", "ms"} else "en"
    return InterviewSessionOut(
        id=row.id,
        workspace_id=row.workspace_id,
        resume_id=row.resume_id,
        title=row.title,
        interview_type=itype,  # type: ignore[arg-type]
        difficulty=diff,  # type: ignore[arg-type]
        target_question_count=row.target_question_count,
        mode=mode,  # type: ignore[arg-type]
        language=lang,  # type: ignore[arg-type]
        status=row.status,
        current_question_index=row.current_question_index,
        followup_used_for_current=row.followup_used_for_current,
        is_retry_session=bool(retry_qs),
        messages=messages,
        scorecard=scorecard,
        overall_score=row.overall_score,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _get_or_404(db: Session, session_id: int) -> InterviewSession:
    row = db.get(InterviewSession, session_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Interview session {session_id} not found.")
    return row


def _resolve_context(db: Session, workspace_id: int | None, resume_id: int | None) -> tuple[ResumeData, str, int | None, str]:
    ws = db.get(JobWorkspace, workspace_id) if workspace_id else None
    jd = ws.job_description if ws else ""
    label = ws.title if ws else "General Practice"
    chosen_resume = None
    candidates = [resume_id, ws.tailored_resume_id if ws else None, ws.base_resume_id if ws else None]
    for rid in candidates:
        if rid is not None:
            chosen_resume = db.get(Resume, rid)
            if chosen_resume is not None:
                break
    if chosen_resume is None:
        chosen_resume = db.scalars(select(Resume).where(Resume.is_base.is_(True)).order_by(desc(Resume.updated_at))).first()
    if chosen_resume is None:
        raise HTTPException(status_code=400, detail="Please create or upload a resume before starting a mock interview.")
    return ResumeData.model_validate_json(chosen_resume.content_json), jd, chosen_resume.id, label


@router.get("", response_model=list[InterviewSessionOut])
def list_interviews(
    workspace_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[InterviewSessionOut]:
    stmt = select(InterviewSession).order_by(desc(InterviewSession.updated_at), desc(InterviewSession.id))
    if workspace_id is not None:
        stmt = stmt.where(InterviewSession.workspace_id == workspace_id)
    return [_serialize(r) for r in db.scalars(stmt).all()]


@router.get("/{session_id}", response_model=InterviewSessionOut)
def get_interview(session_id: int, db: Session = Depends(get_db)) -> InterviewSessionOut:
    return _serialize(_get_or_404(db, session_id))


@router.delete("/{session_id}", status_code=204)
def delete_interview(session_id: int, db: Session = Depends(get_db)) -> Response:
    row = _get_or_404(db, session_id)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@router.post("/start", response_model=InterviewSessionOut, status_code=201)
async def start_interview(payload: InterviewStartRequest, db: Session = Depends(get_db)) -> InterviewSessionOut:
    resume_data, jd, resolved_resume_id, label = _resolve_context(db, payload.workspace_id, payload.resume_id)
    language = resolve_language(payload.language, jd)
    retry_qs = [q.strip() for q in (payload.retry_questions or []) if q.strip()]
    target_count = len(retry_qs) if retry_qs else payload.target_question_count

    client = LLMClient.from_settings(get_effective_settings(db))
    first_question = await generate_opening_question(
        client,
        resume_data,
        jd,
        payload.interview_type,
        payload.difficulty,
        language,
        retry_questions=retry_qs or None,
    )

    first_msg = InterviewMessage(role="interviewer", content=first_question, question_number=1, is_followup=False)
    default_title = f"{label} — {'Retry Weak Questions' if retry_qs else payload.interview_type.title()}"
    row = InterviewSession(
        workspace_id=payload.workspace_id,
        resume_id=resolved_resume_id,
        title=(payload.title or default_title)[:200],
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        target_question_count=target_count,
        mode=payload.mode,
        language=language,
        status="in_progress",
        current_question_index=1,
        followup_used_for_current=False,
        retry_questions_json=json.dumps(retry_qs) if retry_qs else None,
        messages_json=json.dumps([first_msg.model_dump()]),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.post("/{session_id}/answer", response_model=InterviewAnswerResponse)
async def submit_answer(
    session_id: int,
    payload: InterviewAnswerRequest,
    db: Session = Depends(get_db),
) -> InterviewAnswerResponse:
    row = _get_or_404(db, session_id)
    if row.status == "completed":
        return InterviewAnswerResponse(session=_serialize(row), completed=True, followup_asked=False)

    resume_data, jd, _, _ = _resolve_context(db, row.workspace_id, row.resume_id)
    messages = [InterviewMessage.model_validate(m) for m in json.loads(row.messages_json or "[]")]
    retry_qs = json.loads(row.retry_questions_json) if row.retry_questions_json else None

    candidate_msg = InterviewMessage(
        role="candidate",
        content=payload.answer.strip(),
        question_number=row.current_question_index,
        is_followup=row.followup_used_for_current,
        duration_seconds=payload.duration_seconds,
    )
    messages.append(candidate_msg)

    client = LLMClient.from_settings(get_effective_settings(db))
    lang = row.language if row.language in {"en", "ms"} else "en"
    itype = row.interview_type if row.interview_type in {"hr", "behavioral", "technical", "mixed"} else "mixed"
    diff = row.difficulty if row.difficulty in {"friendly", "standard", "tough"} else "standard"

    is_last_main = row.current_question_index >= row.target_question_count

    # If on the last question and follow-up already used (or in retry mode), finish and score right away
    if is_last_main and (row.followup_used_for_current or retry_qs):
        scorecard = await generate_scorecard(client, messages, resume_data, jd, itype, diff, lang)  # type: ignore[arg-type]
        row.messages_json = json.dumps([m.model_dump() for m in messages])
        row.scorecard_json = scorecard.model_dump_json()
        row.overall_score = scorecard.overall_score
        row.status = "completed"
        db.commit()
        db.refresh(row)
        return InterviewAnswerResponse(session=_serialize(row), completed=True, followup_asked=False)

    decision = await evaluate_turn_and_generate_next(
        client=client,
        resume=resume_data,
        job_description=jd,
        interview_type=itype,  # type: ignore[arg-type]
        difficulty=diff,  # type: ignore[arg-type]
        language=lang,  # type: ignore[arg-type]
        messages=messages,
        current_question_index=row.current_question_index,
        target_question_count=row.target_question_count,
        followup_used_for_current=row.followup_used_for_current,
        retry_questions=retry_qs,
    )

    if is_last_main and not decision.should_followup:
        scorecard = await generate_scorecard(client, messages, resume_data, jd, itype, diff, lang)  # type: ignore[arg-type]
        row.messages_json = json.dumps([m.model_dump() for m in messages])
        row.scorecard_json = scorecard.model_dump_json()
        row.overall_score = scorecard.overall_score
        row.status = "completed"
        db.commit()
        db.refresh(row)
        return InterviewAnswerResponse(session=_serialize(row), completed=True, followup_asked=False)

    followup_asked = bool(decision.should_followup and not row.followup_used_for_current)
    if followup_asked:
        row.followup_used_for_current = True
        q_num = row.current_question_index
    else:
        row.current_question_index += 1
        row.followup_used_for_current = False
        q_num = row.current_question_index

    next_text = " ".join(p for p in [decision.brief_acknowledgment.strip(), decision.next_question.strip()] if p)
    messages.append(
        InterviewMessage(
            role="interviewer",
            content=next_text or "Could you elaborate on another relevant achievement from your resume?",
            question_number=q_num,
            is_followup=followup_asked,
        )
    )
    row.messages_json = json.dumps([m.model_dump() for m in messages])
    db.commit()
    db.refresh(row)
    return InterviewAnswerResponse(session=_serialize(row), completed=False, followup_asked=followup_asked)


@router.post("/{session_id}/hint", response_model=InterviewHintResponse)
async def get_hint(session_id: int, db: Session = Depends(get_db)) -> InterviewHintResponse:
    row = _get_or_404(db, session_id)
    messages = [InterviewMessage.model_validate(m) for m in json.loads(row.messages_json or "[]")]
    last_q = next((m.content for m in reversed(messages) if m.role == "interviewer"), "")
    if not last_q:
        raise HTTPException(status_code=400, detail="No active interview question to generate a hint for.")

    resume_data, jd, _, _ = _resolve_context(db, row.workspace_id, row.resume_id)
    lang = row.language if row.language in {"en", "ms"} else "en"
    client = LLMClient.from_settings(get_effective_settings(db))
    return await generate_hint(client, last_q, resume_data, jd, lang)  # type: ignore[arg-type]


@router.post("/{session_id}/finish", response_model=InterviewSessionOut)
async def finish_interview(session_id: int, db: Session = Depends(get_db)) -> InterviewSessionOut:
    row = _get_or_404(db, session_id)
    messages = [InterviewMessage.model_validate(m) for m in json.loads(row.messages_json or "[]")]
    has_candidate_reply = any(m.role == "candidate" for m in messages)
    if not has_candidate_reply:
        raise HTTPException(status_code=400, detail="Answer at least one question before generating a scorecard.")

    resume_data, jd, _, _ = _resolve_context(db, row.workspace_id, row.resume_id)
    lang = row.language if row.language in {"en", "ms"} else "en"
    itype = row.interview_type if row.interview_type in {"hr", "behavioral", "technical", "mixed"} else "mixed"
    diff = row.difficulty if row.difficulty in {"friendly", "standard", "tough"} else "standard"
    client = LLMClient.from_settings(get_effective_settings(db))
    scorecard = await generate_scorecard(client, messages, resume_data, jd, itype, diff, lang)  # type: ignore[arg-type]
    row.scorecard_json = scorecard.model_dump_json()
    row.overall_score = scorecard.overall_score
    row.status = "completed"
    db.commit()
    db.refresh(row)
    return _serialize(row)
