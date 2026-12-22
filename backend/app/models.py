"""SQLAlchemy ORM models for the local-first career companion database."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AppSettings(Base):
    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    provider: Mapped[str] = mapped_column(String(32), default="gemini", nullable=False)
    gemini_api_key: Mapped[str] = mapped_column(String(256), default="", nullable=False)
    gemini_model: Mapped[str] = mapped_column(String(128), default="gemini-2.5-flash", nullable=False)
    openai_api_key: Mapped[str] = mapped_column(String(256), default="", nullable=False)
    openai_model: Mapped[str] = mapped_column(String(128), default="gpt-4o-mini", nullable=False)
    ollama_base_url: Mapped[str] = mapped_column(String(256), default="http://localhost:11434", nullable=False)
    ollama_model: Mapped[str] = mapped_column(String(128), default="llama3.2", nullable=False)
    default_language: Mapped[str] = mapped_column(String(16), default="auto", nullable=False)
    voice_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    voice_auto_speak: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    voice_rate: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class JobWorkspace(Base):
    __tablename__ = "job_workspaces"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    company: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    role_title: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    job_description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    detected_language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    base_resume_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tailored_resume_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ats_report_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    ats_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    is_base: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    workspace_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("job_workspaces.id", ondelete="CASCADE"), nullable=True
    )
    template_id: Mapped[str] = mapped_column(String(32), default="classic", nullable=False)
    language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    # Keep design and photo in the same versioned JSON payload as the resume text.
    def resume_data(self):
        from app.schemas import ResumeData, ResumeStyleConfig
        data = ResumeData.model_validate_json(self.content_json)
        if data.style_config is None:
            data.style_config = ResumeStyleConfig.legacy(self.template_id)
        return data

    content_json: Mapped[str] = mapped_column(Text, nullable=False)
    source_filename: Mapped[str | None] = mapped_column(String(256), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class CoverLetter(Base):
    __tablename__ = "cover_letters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    workspace_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("job_workspaces.id", ondelete="CASCADE"), nullable=False
    )
    resume_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tone: Mapped[str] = mapped_column(String(32), default="professional", nullable=False)
    language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    subject: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    body: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    workspace_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("job_workspaces.id", ondelete="CASCADE"), nullable=True
    )
    resume_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    interview_type: Mapped[str] = mapped_column(String(32), default="mixed", nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), default="standard", nullable=False)
    target_question_count: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    mode: Mapped[str] = mapped_column(String(16), default="text", nullable=False)
    language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="in_progress", nullable=False)
    current_question_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    followup_used_for_current: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    retry_questions_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    messages_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    scorecard_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    overall_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
