"""Strict Pydantic v2 schemas for resumes, ATS scoring, cover letters, interviews, and settings."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional, Union
from uuid import uuid4

from pydantic import BaseModel, Field


def new_id(prefix: str = "item") -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


LanguageCode = Literal["en", "ms"]
LanguagePreference = Literal["auto", "en", "ms"]
TemplateId = Literal["classic", "modern", "tech"]
ProviderName = Literal["gemini", "openai", "ollama"]
CoverLetterTone = Literal["professional", "confident", "startup_friendly"]
InterviewType = Literal["hr", "behavioral", "technical", "mixed"]
InterviewDifficulty = Literal["friendly", "standard", "tough"]
InterviewMode = Literal["text", "voice"]
AssistAction = Literal[
    "strengthen", "shorten", "quantify", "translate_en_ms", "translate_ms_en"
]


# ---------------------------------------------------------------------------
# Resume Structured JSON
# ---------------------------------------------------------------------------


class ContactInfo(BaseModel):
    full_name: str = ""
    headline: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin: str = ""
    github: str = ""
    portfolio: str = ""


class ExperienceItem(BaseModel):
    id: str = Field(default_factory=lambda: new_id("exp"))
    company: str = ""
    role: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    is_current: bool = False
    bullets: list[str] = Field(default_factory=list)


class ProjectItem(BaseModel):
    id: str = Field(default_factory=lambda: new_id("proj"))
    name: str = ""
    role: str = ""
    tech_stack: list[str] = Field(default_factory=list)
    url: str = ""
    date: str = ""
    bullets: list[str] = Field(default_factory=list)


class SkillCategory(BaseModel):
    proficiency: int | None = Field(None, ge=0, le=100)
    id: str = Field(default_factory=lambda: new_id("skill"))
    category: str = ""
    items: list[str] = Field(default_factory=list)


class EducationItem(BaseModel):
    id: str = Field(default_factory=lambda: new_id("edu"))
    institution: str = ""
    degree: str = ""
    field_of_study: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    gpa: str = ""
    highlights: list[str] = Field(default_factory=list)


class CertificationItem(BaseModel):
    id: str = Field(default_factory=lambda: new_id("cert"))
    name: str = ""
    issuer: str = ""
    date: str = ""
    credential_url: str = ""


class PersonalDetails(BaseModel):
    notice_period: str = ""
    nationality: str = ""
    visa_status: str = ""
    driving_license: str = ""
    date_of_birth: str = ""
    marital_status: str = ""
    expected_salary: str = ""
    transport: str = ""
    availability: str = ""


class LanguageItem(BaseModel):
    id: str = Field(default_factory=new_id)
    language: str = ""
    proficiency: str = ""


class Award(BaseModel):
    id: str = Field(default_factory=new_id)
    title: str = ""
    issuer: str = ""
    date: str = ""
    description: str = ""


class Referee(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str = ""
    title: str = ""
    company: str = ""
    email: str = ""
    phone: str = ""


class CustomItem(BaseModel):
    heading: str = ""
    subheading: str = ""
    date: str = ""
    bullets: list[str] = Field(default_factory=list)


class CustomSection(BaseModel):
    id: str = Field(default_factory=new_id)
    title: str = ""
    items: list[CustomItem] = Field(default_factory=list)


class ResumeStyleConfig(BaseModel):
    preset: str = "my"
    layout: Literal[
        "single-column",
        "sidebar-left",
        "sidebar-right",
        "top-banner",
        "split-grid",
        "formal-table",
    ] = "single-column"
    bannerColumns: Literal[1, 2] = 1
    sidebarWidth: Literal[30, 35] = 30
    surface: Literal["tinted", "white", "dark"] = "tinted"
    align: Literal["left", "center", "split"] = "center"
    accent: str = Field("#183153", pattern="^#[0-9a-fA-F]{6}$")
    font: str = "Georgia"
    size: Literal["compact", "normal", "comfortable"] = "normal"
    line: Literal["tight", "normal", "relaxed"] = "normal"
    paper: Literal["A4", "Letter"] = "A4"
    margin: Literal["narrow", "standard", "wide"] = "standard"
    gap: int = Field(9, ge=0, le=40)
    heading: Literal[
        "underline", "left-bar", "shaded-band", "uppercase-minimal", "boxed"
    ] = "underline"
    skills: Literal[
        "categorized-inline", "pills", "two-column-list", "proficiency-bars"
    ] = "categorized-inline"
    icons: bool = False
    dates: Literal["right", "inline"] = "right"
    photo: bool = False
    position: Literal["top-left", "top-right", "top-center", "sidebar-top"] = (
        "top-right"
    )
    shape: Literal["circle", "rounded", "square", "passport"] = "passport"
    photoSize: Literal["sm", "md", "lg"] = "md"
    ring: bool = False
    grayscale: bool = False
    zoom: float = Field(1, ge=1, le=3)
    x: int = Field(50, ge=0, le=100)
    y: int = Field(50, ge=0, le=100)
    fields: list[str] = ["notice_period"]
    order: list[str] = []
    hidden: list[str] = []
    side: list[str] = ["skills", "languages", "certifications", "personal_details"]
    titles: dict[str, str] = {}

    @classmethod
    def legacy(cls, template: str):
        if template == "classic":
            return cls()
        tech = template == "tech"
        return cls(
            preset=template,
            align="left",
            font="Inter",
            accent="#1d4ed8" if tech else "#0f766e",
            order=["summary", "projects", "skills"] if tech else [],
        )


class ResumeData(BaseModel):
    photo_data_url: str = Field(
        "",
        max_length=500000,
        pattern="^(data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$",
    )
    style_config: ResumeStyleConfig | None = None
    personal_details: PersonalDetails = Field(default_factory=PersonalDetails)
    languages: list[LanguageItem] = Field(default_factory=list)
    awards: list[Award] = Field(default_factory=list)
    references: list[Referee] = Field(default_factory=list)
    references_on_request: bool = False
    custom_sections: list[CustomSection] = Field(default_factory=list)

    def prompt_json(self) -> str:
        return self.model_dump_json(
            exclude={
                "photo_data_url",
                "style_config",
                "personal_details",
                "references",
            },
            indent=2,
        )

    contact: ContactInfo = Field(default_factory=ContactInfo)
    summary: str = ""
    experience: list[ExperienceItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    skills: list[SkillCategory] = Field(default_factory=list)
    education: list[EducationItem] = Field(default_factory=list)
    certifications: list[CertificationItem] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Resume API DTOs
# ---------------------------------------------------------------------------


class ResumeCreate(BaseModel):
    title: str = "Untitled Resume"
    is_base: bool = True
    workspace_id: Optional[int] = None
    template_id: TemplateId = "classic"
    language: LanguageCode = "en"
    content: ResumeData = Field(default_factory=ResumeData)
    source_filename: Optional[str] = None


class ResumeUpdate(BaseModel):
    title: Optional[str] = None
    template_id: Optional[TemplateId] = None
    language: Optional[LanguageCode] = None
    content: Optional[ResumeData] = None


class ResumeOut(BaseModel):
    id: int
    title: str
    is_base: bool
    workspace_id: Optional[int] = None
    template_id: TemplateId
    language: LanguageCode
    content: ResumeData
    source_filename: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class GuidedProfileInput(BaseModel):
    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin: str = ""
    github: str = ""
    portfolio: str = ""
    summary_notes: str = ""
    experience_notes: str = ""
    projects_notes: str = ""
    skills_notes: str = ""
    education_notes: str = ""
    certifications_notes: str = ""


class ResumeGenerateRequest(BaseModel):
    mode: Literal["guided", "quick_notes"] = "quick_notes"
    title: str = "Master Resume"
    target_role: str = ""
    job_description: str = ""
    quick_notes: str = ""
    guided: Optional[GuidedProfileInput] = None
    language: LanguagePreference = "auto"
    template_id: TemplateId = "modern"


class SectionAssistRequest(BaseModel):
    action: AssistAction
    section_type: str = "bullet"
    content: Union[str, list[str]]
    job_description: str = ""
    language: LanguagePreference = "auto"


class SectionAssistResponse(BaseModel):
    improved_content: Union[str, list[str]]
    explanation: str = ""
    placeholders_added: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# ATS Analysis & Auto-Tailor DTOs
# ---------------------------------------------------------------------------


class ATSScoreBreakdown(BaseModel):
    keyword_match: int = Field(default=0, ge=0, le=100)
    experience_alignment: int = Field(default=0, ge=0, le=100)
    impact_metrics: int = Field(default=0, ge=0, le=100)
    formatting_clarity: int = Field(default=0, ge=0, le=100)


class BulletSuggestion(BaseModel):
    section: str = "experience"
    item_label: str = ""
    original: str = ""
    suggested: str = ""
    reason: str = ""


class ATSReport(BaseModel):
    overall_score: int = Field(default=0, ge=0, le=100)
    breakdown: ATSScoreBreakdown = Field(default_factory=ATSScoreBreakdown)
    matched_keywords: list[str] = Field(default_factory=list)
    missing_keywords: list[str] = Field(default_factory=list)
    bullet_suggestions: list[BulletSuggestion] = Field(default_factory=list)
    summary_feedback: str = ""
    detected_language: LanguageCode = "en"


class SectionDiff(BaseModel):
    id: str = Field(default_factory=lambda: new_id("diff"))
    section: str = "summary"
    item_id: str = ""
    label: str = ""
    before: str = ""
    after: str = ""
    reason: str = ""
    placeholders_added: list[str] = Field(default_factory=list)


class TailorResult(BaseModel):
    tailored_resume: ResumeData
    section_diffs: list[SectionDiff] = Field(default_factory=list)
    anti_hallucination_notes: list[str] = Field(default_factory=list)
    new_ats_report: ATSReport = Field(default_factory=ATSReport)


class ATSAnalyzeRequest(BaseModel):
    resume_id: Optional[int] = None
    language: LanguagePreference = "auto"


class TailorRequest(BaseModel):
    resume_id: Optional[int] = None
    language: LanguagePreference = "auto"


class ApplyTailorRequest(BaseModel):
    tailored_resume: ResumeData
    ats_report: Optional[ATSReport] = None
    template_id: Optional[TemplateId] = None
    language: Optional[LanguageCode] = None


# ---------------------------------------------------------------------------
# Workspace DTOs
# ---------------------------------------------------------------------------


class WorkspaceCreate(BaseModel):
    title: str = ""
    company: str = ""
    role_title: str = ""
    job_description: str = ""
    base_resume_id: Optional[int] = None
    detected_language: Optional[LanguageCode] = None


class WorkspaceUpdate(BaseModel):
    title: Optional[str] = None
    company: Optional[str] = None
    role_title: Optional[str] = None
    job_description: Optional[str] = None
    detected_language: Optional[LanguageCode] = None
    base_resume_id: Optional[int] = None
    status: Optional[str] = None


class WorkspaceSummaryOut(BaseModel):
    id: int
    title: str
    company: str
    role_title: str
    detected_language: LanguageCode
    ats_score: Optional[int] = None
    status: str
    is_demo: bool
    base_resume_id: Optional[int] = None
    tailored_resume_id: Optional[int] = None
    has_tailored_resume: bool = False
    has_cover_letter: bool = False
    interview_count: int = 0
    latest_interview_score: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class WorkspaceDetailOut(WorkspaceSummaryOut):
    job_description: str = ""
    ats_report: Optional[ATSReport] = None


# ---------------------------------------------------------------------------
# Cover Letter DTOs
# ---------------------------------------------------------------------------


class CoverLetterGenerateRequest(BaseModel):
    workspace_id: int
    resume_id: Optional[int] = None
    tone: CoverLetterTone = "professional"
    language: LanguagePreference = "auto"
    extra_notes: str = ""


class CoverLetterUpdate(BaseModel):
    subject: Optional[str] = None
    body: Optional[str] = None
    tone: Optional[CoverLetterTone] = None
    language: Optional[LanguageCode] = None


class CoverLetterOut(BaseModel):
    id: int
    workspace_id: int
    resume_id: Optional[int] = None
    tone: CoverLetterTone
    language: LanguageCode
    subject: str
    body: str
    created_at: datetime
    updated_at: datetime


class CoverLetterLLMOutput(BaseModel):
    subject: str = ""
    body: str = ""


# ---------------------------------------------------------------------------
# Interview DTOs
# ---------------------------------------------------------------------------


class InterviewMessage(BaseModel):
    id: str = Field(default_factory=lambda: new_id("msg"))
    role: Literal["interviewer", "candidate"]
    content: str
    timestamp: str = Field(
        default_factory=lambda: datetime.now().isoformat(timespec="seconds")
    )
    question_number: Optional[int] = None
    is_followup: bool = False
    duration_seconds: Optional[int] = None


class InterviewStartRequest(BaseModel):
    workspace_id: Optional[int] = None
    resume_id: Optional[int] = None
    title: Optional[str] = None
    interview_type: InterviewType = "mixed"
    difficulty: InterviewDifficulty = "standard"
    target_question_count: int = Field(default=5, ge=3, le=15)
    mode: InterviewMode = "text"
    language: LanguagePreference = "auto"
    retry_questions: Optional[list[str]] = None


class InterviewAnswerRequest(BaseModel):
    answer: str = Field(min_length=1)
    duration_seconds: Optional[int] = None


class InterviewHintResponse(BaseModel):
    hint: str
    star_prompts: list[str] = Field(default_factory=list)
    resume_references: list[str] = Field(default_factory=list)


class InterviewTurnDecision(BaseModel):
    should_followup: bool = False
    brief_acknowledgment: str = ""
    next_question: str = ""
    rationale: str = ""


class QuestionEvaluation(BaseModel):
    question_number: int = 1
    question: str = ""
    user_answer: str = ""
    score: int = Field(default=0, ge=0, le=100)
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    model_answer: str = ""


class InterviewCategoryScores(BaseModel):
    relevance: int = Field(default=0, ge=0, le=100)
    star_structure: int = Field(default=0, ge=0, le=100)
    clarity: int = Field(default=0, ge=0, le=100)
    role_depth: int = Field(default=0, ge=0, le=100)
    communication: int = Field(default=0, ge=0, le=100)


class InterviewScorecard(BaseModel):
    overall_score: int = Field(default=0, ge=0, le=100)
    readiness_label: str = "Developing"
    categories: InterviewCategoryScores = Field(default_factory=InterviewCategoryScores)
    executive_summary: str = ""
    top_strengths: list[str] = Field(default_factory=list)
    priority_improvements: list[str] = Field(default_factory=list)
    question_evaluations: list[QuestionEvaluation] = Field(default_factory=list)
    weak_question_prompts: list[str] = Field(default_factory=list)


class InterviewSessionOut(BaseModel):
    id: int
    workspace_id: Optional[int] = None
    resume_id: Optional[int] = None
    title: str
    interview_type: InterviewType
    difficulty: InterviewDifficulty
    target_question_count: int
    mode: InterviewMode
    language: LanguageCode
    status: str
    current_question_index: int
    followup_used_for_current: bool
    is_retry_session: bool = False
    messages: list[InterviewMessage] = Field(default_factory=list)
    scorecard: Optional[InterviewScorecard] = None
    overall_score: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class InterviewAnswerResponse(BaseModel):
    session: InterviewSessionOut
    completed: bool = False
    followup_asked: bool = False


class OpeningQuestionLLMOutput(BaseModel):
    question: str
    focus_area: str = ""


# ---------------------------------------------------------------------------
# Settings DTOs
# ---------------------------------------------------------------------------


class SettingsOut(BaseModel):
    provider: ProviderName
    gemini_api_key_masked: str = ""
    has_gemini_key: bool = False
    gemini_model: str
    openai_api_key_masked: str = ""
    has_openai_key: bool = False
    openai_model: str
    ollama_base_url: str
    ollama_model: str
    default_language: LanguagePreference
    voice_enabled: bool
    voice_auto_speak: bool
    voice_rate: float
    is_configured: bool = False


class SettingsUpdate(BaseModel):
    provider: Optional[ProviderName] = None
    gemini_api_key: Optional[str] = None
    gemini_model: Optional[str] = None
    openai_api_key: Optional[str] = None
    openai_model: Optional[str] = None
    ollama_base_url: Optional[str] = None
    ollama_model: Optional[str] = None
    default_language: Optional[LanguagePreference] = None
    voice_enabled: Optional[bool] = None
    voice_auto_speak: Optional[bool] = None
    voice_rate: Optional[float] = Field(default=None, ge=0.6, le=1.6)


class ConnectionTestResponse(BaseModel):
    ok: bool
    provider: ProviderName
    model: str
    latency_ms: int
    message: str
    available_models: list[str] = Field(default_factory=list)
