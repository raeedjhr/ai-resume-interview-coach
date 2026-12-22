"""Shared pytest fixtures with isolated SQLite DB."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Configure temp database before importing app modules
_TEST_DIR = Path(tempfile.mkdtemp(prefix="career_coach_test_"))
_TEST_DB = _TEST_DIR / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB.as_posix()}"

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import AppSettings  # noqa: E402


@pytest.fixture()
def db_session(tmp_path: Path):
    db_file = tmp_path / "case.db"
    eng = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(eng, "connect")
    def _fk(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=eng)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)
    session = TestingSession()
    session.add(
        AppSettings(
            id=1,
            provider="gemini",
            gemini_api_key="test-key-1234567890",
            gemini_model="gemini-2.5-flash",
            openai_api_key="",
            openai_model="gpt-4o-mini",
            ollama_base_url="http://localhost:11434",
            ollama_model="llama3.2",
        )
    )
    session.commit()
    try:
        yield session
    finally:
        session.close()
        eng.dispose()


@pytest.fixture()
def client(db_session):
    def _override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
