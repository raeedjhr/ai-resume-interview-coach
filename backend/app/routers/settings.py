"""Settings API router."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AppSettings
from app.schemas import ConnectionTestResponse, SettingsOut, SettingsUpdate
from app.services.llm import (
    LLMClient,
    get_effective_settings,
    is_provider_configured,
    mask_secret,
)

router = APIRouter(prefix="/api/settings", tags=["settings"])


def _to_settings_out(row: AppSettings) -> SettingsOut:
    effective_gemini = row.gemini_api_key
    effective_openai = row.openai_api_key
    return SettingsOut(
        provider=row.provider if row.provider in {"gemini", "openai", "ollama"} else "gemini",  # type: ignore[arg-type]
        gemini_api_key_masked=mask_secret(effective_gemini),
        has_gemini_key=bool(effective_gemini.strip()),
        gemini_model=row.gemini_model,
        openai_api_key_masked=mask_secret(effective_openai),
        has_openai_key=bool(effective_openai.strip()),
        openai_model=row.openai_model,
        ollama_base_url=row.ollama_base_url,
        ollama_model=row.ollama_model,
        default_language=row.default_language if row.default_language in {"auto", "en", "ms"} else "auto",  # type: ignore[arg-type]
        voice_enabled=row.voice_enabled,
        voice_auto_speak=row.voice_auto_speak,
        voice_rate=row.voice_rate,
        is_configured=is_provider_configured(row),
    )


@router.get("", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)) -> SettingsOut:
    row = get_effective_settings(db)
    return _to_settings_out(row)


@router.put("", response_model=SettingsOut)
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)) -> SettingsOut:
    row = db.get(AppSettings, 1)
    if row is None:
        row = AppSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)

    data = payload.model_dump(exclude_unset=True)
    for key, val in data.items():
        if key in {"gemini_api_key", "openai_api_key"} and val is not None:
            # Allow clearing by sending empty string, or updating with a real non-masked key
            if "•" in val:
                continue
            setattr(row, key, val.strip())
        elif val is not None:
            setattr(row, key, val.strip() if isinstance(val, str) else val)

    db.commit()
    db.refresh(row)
    effective = get_effective_settings(db)
    return _to_settings_out(effective)


@router.post("/test-connection", response_model=ConnectionTestResponse)
async def test_connection(
    payload: SettingsUpdate | None = None,
    db: Session = Depends(get_db),
) -> ConnectionTestResponse:
    row = get_effective_settings(db)
    provider = payload.provider if payload and payload.provider else row.provider
    gemini_key = row.gemini_api_key
    if payload and payload.gemini_api_key is not None and "•" not in payload.gemini_api_key:
        gemini_key = payload.gemini_api_key
    openai_key = row.openai_api_key
    if payload and payload.openai_api_key is not None and "•" not in payload.openai_api_key:
        openai_key = payload.openai_api_key

    client = LLMClient(
        provider=provider if provider in {"gemini", "openai", "ollama"} else "gemini",  # type: ignore[arg-type]
        gemini_api_key=gemini_key,
        gemini_model=(payload.gemini_model if payload and payload.gemini_model else row.gemini_model),
        openai_api_key=openai_key,
        openai_model=(payload.openai_model if payload and payload.openai_model else row.openai_model),
        ollama_base_url=(payload.ollama_base_url if payload and payload.ollama_base_url else row.ollama_base_url),
        ollama_model=(payload.ollama_model if payload and payload.ollama_model else row.ollama_model),
    )
    return await client.test_connection()
