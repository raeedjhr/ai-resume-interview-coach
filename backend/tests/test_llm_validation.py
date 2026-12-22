"""Tests for LLM JSON extraction, Pydantic validation, and retry/repair logic."""

from __future__ import annotations

import asyncio

import pytest
from pydantic import BaseModel, Field

from app.services.llm import (
    LLMClient,
    LLMNotConfiguredError,
    LLMOutputError,
    extract_json_payload,
)


class SampleSchema(BaseModel):
    title: str
    score: int = Field(ge=0, le=100)


def test_extract_json_payload_strips_fences_and_prose():
    raw = 'Here is your JSON:\n```json\n{"title": "Great", "score": 88}\n```\nHope this helps!'
    assert extract_json_payload(raw) == '{"title": "Great", "score": 88}'


def test_generate_structured_retries_and_repairs_malformed_json():
    client = LLMClient(provider="gemini", gemini_api_key="dummy-key")
    responses = [
        '{"title": "Broken", "score": "not-an-int"}',  # fails Pydantic validation
        '```json\n{"title": "Fixed", "score": 92}\n```',  # succeeds on retry
    ]
    calls = {"count": 0}

    async def fake_generate_text(_sys, user_prompt, **_kwargs):
        idx = calls["count"]
        calls["count"] += 1
        if idx == 1:
            assert "VALIDATION ERROR" in user_prompt
        return responses[idx]

    client.generate_text = fake_generate_text  # type: ignore[method-assign]
    result = asyncio.run(client.generate_structured("sys", "usr", SampleSchema, max_retries=2))
    assert result.title == "Fixed"
    assert result.score == 92
    assert calls["count"] == 2


def test_generate_structured_raises_after_max_retries():
    client = LLMClient(provider="openai", openai_api_key="dummy-key")

    async def always_bad(*_args, **_kwargs):
        return "totally not json at all"

    client.generate_text = always_bad  # type: ignore[method-assign]
    with pytest.raises(LLMOutputError):
        asyncio.run(client.generate_structured("sys", "usr", SampleSchema, max_retries=1))


def test_missing_api_key_raises_not_configured():
    client = LLMClient(provider="gemini", gemini_api_key="")
    with pytest.raises(LLMNotConfiguredError):
        asyncio.run(client.generate_text("sys", "usr"))
