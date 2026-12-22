"""Database engine, session factory, and initialization for SQLite."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Generator

from dotenv import load_dotenv
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

_raw_db_url = os.getenv("DATABASE_URL", "").strip()
if not _raw_db_url:
    _default_db_path = (BACKEND_DIR / "career_companion.db").resolve().as_posix()
    DATABASE_URL = f"sqlite:///{_default_db_path}"
elif _raw_db_url.startswith("sqlite:///./"):
    _rel = _raw_db_url.removeprefix("sqlite:///./")
    _abs = (BACKEND_DIR / _rel).resolve().as_posix()
    DATABASE_URL = f"sqlite:///{_abs}"
else:
    DATABASE_URL = _raw_db_url


def _make_engine(url: str) -> Engine:
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    eng = create_engine(url, connect_args=connect_args, future=True)

    if url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return eng


engine = _make_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    """Declarative base for all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped DB session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create tables and ensure the singleton AppSettings row exists."""
    from app import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        settings_row = db.get(models.AppSettings, 1)
        if settings_row is None:
            env_provider = os.getenv("AI_PROVIDER", "gemini").strip().lower()
            if env_provider not in {"gemini", "openai", "ollama"}:
                env_provider = "gemini"
            settings_row = models.AppSettings(
                id=1,
                provider=env_provider,
                gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
                gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash",
                openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
                openai_model=os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini",
                ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").strip() or "http://localhost:11434",
                ollama_model=os.getenv("OLLAMA_MODEL", "llama3.2").strip() or "llama3.2",
                default_language="auto",
                voice_enabled=True,
                voice_auto_speak=True,
                voice_rate=1.0,
            )
            db.add(settings_row)
            db.commit()
