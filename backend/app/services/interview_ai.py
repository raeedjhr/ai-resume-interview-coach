"""AI workflows for interactive mock interviews, dynamic follow-ups, hints, and scorecards."""

from __future__ import annotations

import json
from typing import Optional

from app.schemas import (
    InterviewDifficulty,
    InterviewHintResponse,
    InterviewMessage,
    InterviewScorecard,
    InterviewTurnDecision,
    InterviewType,
    LanguageCode,
    OpeningQuestionLLMOutput,
    ResumeData,
)
from app.services.llm import LLMClient


def _lang_name(code: LanguageCode) -> str:
    return "Bahasa Melayu (Malay)" if code == "ms" else "English"


def _interview_style(interview_type: InterviewType, difficulty: InterviewDifficulty) -> str:
    type_map = {
        "hr": "HR screening focusing on motivation, culture fit, career trajectory, and strengths/growth areas",
        "behavioral": "behavioral interview using the STAR method (Situation, Task, Action, Result)",
        "technical": "technical & role-specific interview probing architecture, problem-solving, trade-offs, and hands-on projects",
        "mixed": "balanced mix of HR, behavioral (STAR), and role-specific technical questions",
    }
    diff_map = {
        "friendly": "supportive, warm, encouraging interviewer suited for confidence building",
        "standard": "professional, realistic hiring manager with balanced expectations",
        "tough": "rigorous, sharp senior bar-raiser who probes assumptions, metrics, and edge cases",
    }
    return f"Type: {type_map[interview_type]}. Tone/Difficulty: {diff_map[difficulty]}."


async def generate_opening_question(
    client: LLMClient,
    resume: ResumeData,
    job_description: str,
    interview_type: InterviewType,
    difficulty: InterviewDifficulty,
    language: LanguageCode,
    retry_questions: Optional[list[str]] = None,
) -> str:
    if retry_questions:
        lead = (
            "Mari kita cuba semula soalan yang anda ingin perbaiki. "
            if language == "ms"
            else "Let's retry the questions you want to sharpen. "
        )
        return f"{lead}{retry_questions[0]}"

    target_lang = _lang_name(language)
    system_prompt = (
        f"You are conducting a realistic live job interview in {target_lang}.\n"
        f"{_interview_style(interview_type, difficulty)}\n"
        "Ask ONE strong, welcoming opening question (Question 1) tailored to the candidate's actual resume and the target role.\n"
        "Reference a specific role, project, or skill from the resume if helpful. Keep it under 3 sentences."
    )
    user_prompt = (
        f"TARGET JOB DESCRIPTION:\n{job_description[:8000] or 'General role alignment'}\n\n"
        f"CANDIDATE RESUME:\n{resume.model_dump_json(indent=2)[:10000]}"
    )
    out = await client.generate_structured(system_prompt, user_prompt, OpeningQuestionLLMOutput, temperature=0.55)
    return out.question.strip()


async def evaluate_turn_and_generate_next(
    client: LLMClient,
    resume: ResumeData,
    job_description: str,
    interview_type: InterviewType,
    difficulty: InterviewDifficulty,
    language: LanguageCode,
    messages: list[InterviewMessage],
    current_question_index: int,
    target_question_count: int,
    followup_used_for_current: bool,
    retry_questions: Optional[list[str]] = None,
) -> InterviewTurnDecision:
    # Deterministic progression for Retry Weak Questions mode
    if retry_questions:
        next_idx = current_question_index  # 0-based index of the upcoming retry question
        if next_idx < len(retry_questions):
            ack = (
                "Terima kasih atas jawapan yang lebih terperinci itu."
                if language == "ms"
                else "Thanks for taking another pass at that one."
            )
            return InterviewTurnDecision(
                should_followup=False,
                brief_acknowledgment=ack,
                next_question=retry_questions[next_idx],
                rationale="Advancing to next weak question in retry mode.",
            )
        return InterviewTurnDecision(
            should_followup=False,
            brief_acknowledgment="",
            next_question="",
            rationale="All retry questions answered.",
        )

    target_lang = _lang_name(language)
    transcript = "\n".join(
        f"{'Interviewer' if m.role == 'interviewer' else 'Candidate'}"
        f"{' (Follow-up)' if m.is_followup else ''}: {m.content}"
        for m in messages[-12:]
    )
    remaining_main = target_question_count - current_question_index
    can_followup = not followup_used_for_current

    system_prompt = (
        f"You are conducting a live mock interview in {target_lang}.\n"
        f"{_interview_style(interview_type, difficulty)}\n"
        f"Progress: Just received the candidate's answer for main question {current_question_index} of {target_question_count}.\n"
        f"Can ask follow-up now: {'YES' if can_followup else 'NO (must advance to a new main question)'}.\n"
        "Rules:\n"
        "1. If `can_followup` is YES and the candidate's answer is noticeably brief, vague, or lacks measurable outcome/depth, "
        "set `should_followup: true` and ask ONE sharp, natural follow-up question probing deeper.\n"
        "2. Otherwise set `should_followup: false` and ask the next distinct tailored question referencing the resume & JD "
        "(avoid repeating topics already covered).\n"
        f"3. Remaining main questions after this turn: {remaining_main}.\n"
        "4. Include a short, natural 1-sentence `brief_acknowledgment` without giving away grades or full coaching yet."
    )
    user_prompt = (
        f"RECENT TRANSCRIPT:\n{transcript}\n\n"
        f"JOB DESCRIPTION:\n{job_description[:6000] or 'General'}\n\n"
        f"CANDIDATE RESUME:\n{resume.model_dump_json(indent=2)[:8000]}"
    )
    decision = await client.generate_structured(system_prompt, user_prompt, InterviewTurnDecision, temperature=0.5)
    if not can_followup:
        decision.should_followup = False
    return decision


async def generate_hint(
    client: LLMClient,
    question: str,
    resume: ResumeData,
    job_description: str,
    language: LanguageCode,
) -> InterviewHintResponse:
    target_lang = _lang_name(language)
    system_prompt = (
        f"You are a friendly interview coach whispering a quick hint in {target_lang}.\n"
        "Provide:\n"
        "- `hint`: 1-2 crisp sentences on how to frame a standout answer.\n"
        "- `star_prompts`: 3-4 short bullet prompts guiding Situation, Task, Action, and Result.\n"
        "- `resume_references`: 2-3 specific real projects, roles, or skills from the candidate's resume they should cite."
    )
    user_prompt = (
        f"CURRENT INTERVIEW QUESTION:\n{question}\n\n"
        f"JOB DESCRIPTION:\n{job_description[:4000] or 'General'}\n\n"
        f"CANDIDATE RESUME:\n{resume.model_dump_json(indent=2)[:8000]}"
    )
    return await client.generate_structured(system_prompt, user_prompt, InterviewHintResponse, temperature=0.4)


async def generate_scorecard(
    client: LLMClient,
    messages: list[InterviewMessage],
    resume: ResumeData,
    job_description: str,
    interview_type: InterviewType,
    difficulty: InterviewDifficulty,
    language: LanguageCode,
) -> InterviewScorecard:
    target_lang = _lang_name(language)
    pairs: list[dict] = []
    q_num = 0
    for idx, msg in enumerate(messages):
        if msg.role == "interviewer":
            answer = ""
            if idx + 1 < len(messages) and messages[idx + 1].role == "candidate":
                answer = messages[idx + 1].content
            q_num += 1
            pairs.append(
                {
                    "question_number": msg.question_number or q_num,
                    "is_followup": msg.is_followup,
                    "question": msg.content,
                    "candidate_answer": answer,
                }
            )

    system_prompt = (
        f"You are an expert interview evaluator creating a detailed Post-Interview Coaching Scorecard in {target_lang}.\n"
        f"{_interview_style(interview_type, difficulty)}\n"
        "Grade honestly and constructively (0-100) across:\n"
        "- relevance, star_structure, clarity, role_depth, communication\n"
        "- overall_score (0-100) and readiness_label (e.g., 'Interview Ready', 'Strong Foundation', 'Developing', 'Needs Practice')\n"
        "For EACH answered question pair in `question_evaluations`:\n"
        "- Copy `question_number`, `question`, and `user_answer` accurately.\n"
        "- Score 0-100, list concrete `strengths` and `improvements`.\n"
        "- Write a strong, natural `model_answer` grounded STRICTLY in the candidate's real resume (use [X%] where metrics are missing).\n"
        "- Populate `weak_question_prompts` with the exact question text of any question scoring below 75."
    )
    user_prompt = (
        f"Q&A PAIRS:\n{json.dumps(pairs, ensure_ascii=False, indent=2)[:14000]}\n\n"
        f"JOB DESCRIPTION:\n{job_description[:6000] or 'General'}\n\n"
        f"CANDIDATE RESUME:\n{resume.model_dump_json(indent=2)[:10000]}"
    )
    scorecard = await client.generate_structured(system_prompt, user_prompt, InterviewScorecard, temperature=0.25)

    # Guarantee weak_question_prompts stays synced with <75 evaluations if LLM omitted any
    if not scorecard.weak_question_prompts:
        scorecard.weak_question_prompts = [
            ev.question for ev in scorecard.question_evaluations if ev.score < 75 and ev.question.strip()
        ]
    return scorecard
