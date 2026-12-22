"""AI workflows for resume generation, parsing, ATS scoring, anti-hallucination tailoring, assist, and cover letters."""

from __future__ import annotations

import json
from typing import Literal

from app.schemas import (
    ATSReport,
    CoverLetterLLMOutput,
    CoverLetterTone,
    LanguageCode,
    ResumeData,
    ResumeGenerateRequest,
    SectionAssistRequest,
    SectionAssistResponse,
    TailorResult,
)
from app.services.llm import LLMClient
from app.services.parser import detect_language


def _lang_name(code: LanguageCode) -> str:
    return "Bahasa Melayu (Malay)" if code == "ms" else "English"


def resolve_language(pref: str, reference_text: str = "") -> LanguageCode:
    if pref in {"en", "ms"}:
        return pref  # type: ignore[return-value]
    return detect_language(reference_text)


async def generate_resume_from_scratch(
    client: LLMClient,
    req: ResumeGenerateRequest,
    language: LanguageCode,
) -> ResumeData:
    target_lang = _lang_name(language)
    system_prompt = (
        f"You are an expert ATS resume writer and career strategist. Write the entire resume in {target_lang}.\n"
        "Strict rules:\n"
        "1. NEVER fabricate fake companies, degrees, institutions, dates, or certifications.\n"
        "2. Use strong action verbs, concise impact-driven bullets, and clear ATS-friendly section phrasing.\n"
        "3. Where the user has not provided exact metrics or numbers, insert editable bracket placeholders "
        "like [X%], [N users], [RM X], or [N weeks] rather than inventing numbers.\n"
        "4. Categorize skills cleanly (e.g., Languages, Frameworks, Cloud & Tools, Core Competencies).\n"
        "5. Provide short stable string IDs for each array item (e.g., exp_1, proj_1, skill_1, edu_1, cert_1)."
    )

    if req.mode == "guided" and req.guided is not None:
        g = req.guided
        user_payload = (
            f"Target Role: {req.target_role or 'General'}\n"
            f"Target Job Description (optional):\n{req.job_description or 'N/A'}\n\n"
            f"Contact Info:\n"
            f"- Name: {g.full_name}\n- Email: {g.email}\n- Phone: {g.phone}\n"
            f"- Location: {g.location}\n- LinkedIn: {g.linkedin}\n"
            f"- GitHub: {g.github}\n- Portfolio: {g.portfolio}\n\n"
            f"Summary Notes:\n{g.summary_notes}\n\n"
            f"Experience Notes:\n{g.experience_notes}\n\n"
            f"Projects Notes:\n{g.projects_notes}\n\n"
            f"Skills Notes:\n{g.skills_notes}\n\n"
            f"Education Notes:\n{g.education_notes}\n\n"
            f"Certifications Notes:\n{g.certifications_notes}"
        )
    else:
        user_payload = (
            f"Target Role: {req.target_role or 'Infer from notes'}\n"
            f"Target Job Description (optional):\n{req.job_description or 'N/A'}\n\n"
            f"Candidate Quick Notes / Rough Background:\n{req.quick_notes}"
        )

    return await client.generate_structured(
        system_prompt,
        f"Build a complete, polished, ATS-optimized ResumeData JSON from the following background:\n\n{user_payload}",
        ResumeData,
    )


async def parse_resume_text(
    client: LLMClient,
    raw_text: str,
    language: LanguageCode,
) -> ResumeData:
    system_prompt = (
        "You are a precision resume parser. Extract every factual detail from the raw resume text into the ResumeData JSON schema.\n"
        f"Preserve the original language (detected: {_lang_name(language)}).\n"
        "Strict rules:\n"
        "1. Do NOT invent, exaggerate, or fill in missing dates, companies, degrees, or metrics.\n"
        "2. Preserve all email, phone, links, bullet points, GPA, certifications, and project tech stacks accurately.\n"
        "3. Group skills into clean categories where obvious (otherwise use 'Core Skills').\n"
        "4. Assign unique short IDs (exp_1, proj_1, skill_1, edu_1, cert_1) to every list entry."
    )
    return await client.generate_structured(
        system_prompt,
        f"Parse the following extracted resume text:\n\n{raw_text[:18000]}",
        ResumeData,
        temperature=0.1,
    )


async def analyze_ats_match(
    client: LLMClient,
    resume: ResumeData,
    job_description: str,
    language: LanguageCode,
) -> ATSReport:
    target_lang = _lang_name(language)
    system_prompt = (
        f"You are a senior technical recruiter and ATS scoring engine. Respond in {target_lang}.\n"
        "Evaluate how well the candidate's resume matches the target Job Description.\n"
        "Scoring rubric (0-100 each):\n"
        "- keyword_match: exact & semantic coverage of required skills, tools, frameworks, domain terms.\n"
        "- experience_alignment: relevance of past roles, seniority, responsibilities, and projects.\n"
        "- impact_metrics: quantifiable outcomes, clear ownership, strong action verbs.\n"
        "- formatting_clarity: concise bullets, logical structure, ATS readability.\n"
        "- overall_score: weighted average (35% keyword_match, 30% experience_alignment, 20% impact_metrics, 15% formatting_clarity).\n"
        "Provide:\n"
        "- matched_keywords (up to 20 concrete keywords present in both)\n"
        "- missing_keywords (up to 15 important JD keywords missing or weak in the resume)\n"
        "- bullet_suggestions (3-6 concrete weak original vs. stronger rewritten bullets grounded strictly in the resume; "
        "use [X%] / [N users] placeholders where metrics are missing)\n"
        "- summary_feedback (2-3 crisp sentences)\n"
        f"- detected_language: '{language}'"
    )
    user_prompt = (
        f"JOB DESCRIPTION:\n{job_description[:12000]}\n\n"
        f"CANDIDATE RESUME JSON:\n{resume.prompt_json()[:16000]}"
    )
    report = await client.generate_structured(system_prompt, user_prompt, ATSReport, temperature=0.2)
    report.detected_language = language
    return report


async def tailor_resume(
    client: LLMClient,
    resume: ResumeData,
    job_description: str,
    language: LanguageCode,
) -> TailorResult:
    target_lang = _lang_name(language)
    system_prompt = (
        f"You are an ethical, elite ATS Resume Tailor. Write the tailored resume and all diff reasons in {target_lang}.\n"
        "STRICT ANTI-HALLUCINATION RULES (MANDATORY):\n"
        "1. NEVER invent fake companies, job titles, dates, degrees, universities, certifications, or fake metrics.\n"
        "2. Do NOT claim the candidate used a tool/technology they did not mention unless clearly framed as a transferable concept "
        "or left as a missing keyword note.\n"
        "3. Wherever a bullet would benefit from a concrete metric that is NOT in the original resume, insert an editable "
        "bracket placeholder like [X%], [N users], [RM X], [N hours/week], or [N ms] and list those placeholders in `placeholders_added`.\n"
        "4. Optimize the Professional Summary, reorder/emphasize relevant Experience & Project bullets, mirror authentic JD terminology, "
        "and reorganize Skills so the strongest relevant matches appear first.\n"
        "5. Populate `section_diffs` with clear Before vs. After comparisons for every changed summary, experience entry, project, or skill category "
        "(use the exact matching `item_id` from the original resume when modifying an existing item).\n"
        "6. Populate `anti_hallucination_notes` explaining what was preserved truthfully and where the user should fill in `[placeholders]`.\n"
        f"7. Return `new_ats_report` estimating the improved ATS score with `detected_language: '{language}'`."
    )
    user_prompt = (
        f"TARGET JOB DESCRIPTION:\n{job_description[:12000]}\n\n"
        f"CURRENT RESUME JSON:\n{resume.prompt_json()[:16000]}"
    )
    result = await client.generate_structured(system_prompt, user_prompt, TailorResult, temperature=0.25)
    for field in ("style_config", "photo_data_url", "personal_details", "languages", "awards", "references", "references_on_request", "custom_sections"):
        setattr(result.tailored_resume, field, getattr(resume, field))
    result.new_ats_report.detected_language = language
    return result


async def assist_section(
    client: LLMClient,
    req: SectionAssistRequest,
    language: LanguageCode,
) -> SectionAssistResponse:
    action_instructions = {
        "strengthen": "Rewrite using stronger action verbs, sharper clarity, and executive impact. Do not invent facts.",
        "shorten": "Tighten into concise, punchy wording while preserving all key achievements and technical keywords.",
        "quantify": (
            "Highlight measurable outcomes. Where exact numbers are missing from the source text, "
            "insert editable bracket placeholders like [X%], [N users], or [RM X] and list them in `placeholders_added`."
        ),
        "translate_en_ms": "Translate accurately and naturally into professional Bahasa Melayu (Malay) suitable for corporate resumes.",
        "translate_ms_en": "Translate accurately and naturally into crisp professional English suitable for ATS resumes.",
    }
    instruction = action_instructions[req.action]
    preserve_type = "a JSON array of strings (same number of items)" if isinstance(req.content, list) else "a single string"

    system_prompt = (
        f"You are an expert resume editor. Output language preference: {_lang_name(language)} "
        "(unless the action specifically asks to translate to another language).\n"
        f"Task: {instruction}\n"
        f"Return `improved_content` as {preserve_type}.\n"
        "Never fabricate fake companies, roles, dates, or fake numbers."
    )
    user_prompt = (
        f"Section type: {req.section_type}\n"
        f"Target Job Description (optional context):\n{req.job_description[:4000] or 'N/A'}\n\n"
        f"Current content:\n{json.dumps(req.content, ensure_ascii=False, indent=2)}"
    )
    return await client.generate_structured(system_prompt, user_prompt, SectionAssistResponse, temperature=0.3)


async def generate_cover_letter(
    client: LLMClient,
    resume: ResumeData,
    job_description: str,
    company: str,
    role_title: str,
    tone: CoverLetterTone,
    language: LanguageCode,
    extra_notes: str = "",
) -> CoverLetterLLMOutput:
    tone_desc = {
        "professional": "polished, respectful, structured, and executive-ready",
        "confident": "bold, outcome-focused, persuasive, and direct without sounding arrogant",
        "startup_friendly": "warm, energetic, concise, human, and builder-minded",
    }[tone]

    target_lang = _lang_name(language)
    system_prompt = (
        f"You are a master career coach. Write a tailored, natural-sounding Cover Letter in {target_lang}.\n"
        f"Tone: {tone_desc}.\n"
        "Rules:\n"
        "1. Keep it concise (250–380 words), 3–4 focused paragraphs with a compelling opening and clear closing CTA.\n"
        "2. Connect specific achievements, projects, and skills from the candidate's REAL resume directly to the JD.\n"
        "3. NEVER invent fake employers, degrees, metrics, or experiences.\n"
        "4. Include a crisp email/application `subject` line and full `body` with clean paragraph breaks (\\n\\n)."
    )
    user_prompt = (
        f"Company: {company or 'the hiring team'}\n"
        f"Role Title: {role_title or 'the advertised role'}\n"
        f"Extra Candidate Notes: {extra_notes or 'None'}\n\n"
        f"JOB DESCRIPTION:\n{job_description[:10000]}\n\n"
        f"CANDIDATE RESUME JSON:\n{resume.prompt_json()[:14000]}"
    )
    return await client.generate_structured(system_prompt, user_prompt, CoverLetterLLMOutput, temperature=0.5)
