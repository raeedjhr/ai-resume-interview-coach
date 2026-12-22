"""End-to-end API tests mocking LLM calls."""

from __future__ import annotations

import io
from unittest.mock import AsyncMock, patch

from docx import Document

from app.schemas import (
    ATSReport,
    ATSScoreBreakdown,
    CoverLetterLLMOutput,
    InterviewCategoryScores,
    InterviewHintResponse,
    InterviewScorecard,
    InterviewTurnDecision,
    QuestionEvaluation,
    ResumeData,
    SectionAssistResponse,
    SectionDiff,
    TailorResult,
)


def test_health_and_settings(client):
    assert client.get("/api/health").json()["status"] == "ok"
    res = client.get("/api/settings")
    assert res.status_code == 200
    body = res.json()
    assert body["has_gemini_key"] is True
    assert "•" in body["gemini_api_key_masked"]

    upd = client.put("/api/settings", json={"provider": "ollama", "ollama_model": "qwen2.5:7b"})
    assert upd.status_code == 200
    assert upd.json()["provider"] == "ollama"
    assert upd.json()["ollama_model"] == "qwen2.5:7b"


def test_demo_seed_idempotent_and_exports(client):
    r1 = client.post("/api/workspaces/demo-seed")
    assert r1.status_code == 200
    assert r1.json()["already_seeded"] is False

    r2 = client.post("/api/workspaces/demo-seed")
    assert r2.status_code == 200
    assert r2.json()["already_seeded"] is True

    workspaces = client.get("/api/workspaces").json()
    assert len(workspaces) == 2
    langs = {w["detected_language"] for w in workspaces}
    assert langs == {"en", "ms"}

    resumes = client.get("/api/resumes").json()
    rid = resumes[0]["id"]
    pdf_res = client.get(f"/api/resumes/{rid}/export/pdf?template=tech")
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF")
    assert "attachment" in pdf_res.headers.get("Content-Disposition", "")

    docx_res = client.get(f"/api/resumes/{rid}/export/docx?template=modern")
    assert docx_res.status_code == 200
    assert docx_res.content[:2] == b"PK"

    # Cover letter export
    cls = client.get("/api/cover-letters").json()
    assert len(cls) == 2
    cl_pdf = client.get(f"/api/cover-letters/{cls[0]['id']}/export/pdf")
    assert cl_pdf.status_code == 200
    assert cl_pdf.content.startswith(b"%PDF")


def test_resume_generate_upload_and_assist(client):
    sample_resume = ResumeData(summary="Built scalable web apps.")
    sample_resume.contact.full_name = "Budi Santoso"
    sample_resume.contact.headline = "Backend Engineer"

    with patch("app.routers.resumes.generate_resume_from_scratch", new=AsyncMock(return_value=sample_resume)):
        gen = client.post(
            "/api/resumes/generate",
            json={"mode": "quick_notes", "quick_notes": "Python, FastAPI, 3 years experience at Acme Corp"},
        )
    assert gen.status_code == 201
    rid = gen.json()["id"]
    assert gen.json()["content"]["contact"]["full_name"] == "Budi Santoso"

    # Upload DOCX
    doc = Document()
    doc.add_paragraph("Budi Santoso — Software Engineer with Python and FastAPI experience.")
    buf = io.BytesIO()
    doc.save(buf)

    with patch("app.routers.resumes.parse_resume_text", new=AsyncMock(return_value=sample_resume)):
        up = client.post(
            "/api/resumes/upload",
            files={"file": ("cv.docx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        )
    assert up.status_code == 201
    assert up.json()["source_filename"] == "cv.docx"

    # Section Assist
    assist_out = SectionAssistResponse(
        improved_content="Engineered scalable Python web services handling [N req/sec].",
        explanation="Added measurable placeholder.",
        placeholders_added=["[N req/sec]"],
    )
    with patch("app.routers.resumes.assist_section", new=AsyncMock(return_value=assist_out)):
        ares = client.post(
            f"/api/resumes/{rid}/assist",
            json={"action": "quantify", "section_type": "bullet", "content": "Built scalable web apps."},
        )
    assert ares.status_code == 200
    assert "[N req/sec]" in ares.json()["placeholders_added"]


def test_workspace_ats_tailor_and_cover_letter_flow(client):
    seed = client.post("/api/workspaces/demo-seed").json()
    ws_id = seed["workspace_ids"][0]

    report = ATSReport(
        overall_score=91,
        breakdown=ATSScoreBreakdown(keyword_match=90, experience_alignment=92, impact_metrics=88, formatting_clarity=94),
        matched_keywords=["React", "TypeScript"],
        missing_keywords=["GraphQL"],
        summary_feedback="Excellent fit.",
        detected_language="en",
    )
    with patch("app.routers.workspaces.analyze_ats_match", new=AsyncMock(return_value=report)):
        res = client.post(f"/api/workspaces/{ws_id}/ats-analyze")
    assert res.status_code == 200
    assert res.json()["overall_score"] == 91

    tailored = ResumeData(summary="Tailored summary with [X%] improvement.")
    tailored.contact.full_name = "Aisyah Rahman"
    tailor_out = TailorResult(
        tailored_resume=tailored,
        section_diffs=[
            SectionDiff(
                section="summary",
                item_id="summary",
                label="Professional Summary",
                before="Old",
                after="Tailored summary with [X%] improvement.",
                reason="Mirrors JD goals.",
                placeholders_added=["[X%]"],
            )
        ],
        anti_hallucination_notes=["Inserted [X%] placeholder where metrics were absent."],
        new_ats_report=report,
    )
    with patch("app.routers.workspaces.tailor_resume", new=AsyncMock(return_value=tailor_out)):
        tres = client.post(f"/api/workspaces/{ws_id}/tailor")
    assert tres.status_code == 200
    assert len(tres.json()["section_diffs"]) == 1

    apply_res = client.post(
        f"/api/workspaces/{ws_id}/apply-tailor",
        json={"tailored_resume": tailored.model_dump(), "ats_report": report.model_dump()},
    )
    assert apply_res.status_code == 200
    assert apply_res.json()["status"] == "tailored"

    cl_out = CoverLetterLLMOutput(subject="Application: Frontend Dev", body="Dear team,\n\nExcited to apply.")
    with patch("app.routers.cover_letters.generate_cover_letter", new=AsyncMock(return_value=cl_out)):
        cl_res = client.post(
            "/api/cover-letters/generate",
            json={"workspace_id": ws_id, "tone": "startup_friendly", "language": "en"},
        )
    assert cl_res.status_code == 201
    assert cl_res.json()["tone"] == "startup_friendly"


def test_interview_full_lifecycle_and_retry_mode(client):
    seed = client.post("/api/workspaces/demo-seed").json()
    ws_id = seed["workspace_ids"][0]

    with patch("app.routers.interviews.generate_opening_question", new=AsyncMock(return_value="Tell me about TransitPulse KL.")):
        start_res = client.post(
            "/api/interviews/start",
            json={"workspace_id": ws_id, "interview_type": "mixed", "difficulty": "standard", "target_question_count": 3},
        )
    assert start_res.status_code == 201
    sid = start_res.json()["id"]

    hint = InterviewHintResponse(hint="Focus on user impact.", star_prompts=["Situation", "Action"], resume_references=["TransitPulse KL"])
    with patch("app.routers.interviews.generate_hint", new=AsyncMock(return_value=hint)):
        hres = client.post(f"/api/interviews/{sid}/hint")
    assert hres.status_code == 200
    assert "TransitPulse KL" in hres.json()["resume_references"]

    followup = InterviewTurnDecision(
        should_followup=True,
        brief_acknowledgment="Interesting.",
        next_question="What specific metrics did you track?",
        rationale="Brief answer",
    )
    with patch("app.routers.interviews.evaluate_turn_and_generate_next", new=AsyncMock(return_value=followup)):
        ans1 = client.post(f"/api/interviews/{sid}/answer", json={"answer": "I built it in React."})
    assert ans1.status_code == 200
    assert ans1.json()["followup_asked"] is True
    assert ans1.json()["completed"] is False

    scorecard = InterviewScorecard(
        overall_score=74,
        readiness_label="Developing",
        categories=InterviewCategoryScores(relevance=80, star_structure=68, clarity=75, role_depth=72, communication=75),
        executive_summary="Good start.",
        question_evaluations=[
            QuestionEvaluation(question_number=1, question="Tell me about TransitPulse KL.", user_answer="I built it in React.", score=65)
        ],
        weak_question_prompts=["Tell me about TransitPulse KL."],
    )
    with patch("app.routers.interviews.generate_scorecard", new=AsyncMock(return_value=scorecard)):
        fin = client.post(f"/api/interviews/{sid}/finish")
    assert fin.status_code == 200
    assert fin.json()["status"] == "completed"
    assert fin.json()["overall_score"] == 74

    # Retry weak questions session
    with patch("app.routers.interviews.generate_opening_question", new=AsyncMock(return_value="Retry: Tell me about TransitPulse KL.")):
        retry_res = client.post(
            "/api/interviews/start",
            json={
                "workspace_id": ws_id,
                "retry_questions": fin.json()["scorecard"]["weak_question_prompts"],
            },
        )
    assert retry_res.status_code == 201
    assert retry_res.json()["is_retry_session"] is True
    assert retry_res.json()["target_question_count"] == 1
