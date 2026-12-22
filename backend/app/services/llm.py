"""Unified LLM provider adapter (Gemini, OpenAI, Ollama) with Pydantic schema retry/repair."""

from __future__ import annotations

import json
import os
import re
import time
from typing import Optional, Type, TypeVar

import httpx
from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session

from app.models import AppSettings
from app.schemas import ConnectionTestResponse, ProviderName

T = TypeVar("T", bound=BaseModel)


class LLMNotConfiguredError(RuntimeError):
    """Raised when the selected AI provider lacks required credentials or URL."""


class LLMConnectionError(RuntimeError):
    """Raised when the provider endpoint cannot be reached or returns an error HTTP status."""


class LLMOutputError(RuntimeError):
    """Raised when the LLM fails to return valid schema-conforming JSON after retries."""


def mask_secret(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 8:
        return "•" * len(value)
    return f"{value[:4]}{'•' * 8}{value[-4:]}"


def extract_json_payload(raw_text: str) -> str:
    """Strip markdown code fences and isolate the outermost JSON object or array."""
    text = (raw_text or "").strip()
    if not text:
        return ""

    # Strip ```json ... ``` or ``` ... ``` fences
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    # Fast path if already clean JSON
    if (text.startswith("{") and text.endswith("}")) or (text.startswith("[") and text.endswith("]")):
        return text

    # Locate first '{' and matching last '}'
    obj_start = text.find("{")
    obj_end = text.rfind("}")
    if obj_start != -1 and obj_end != -1 and obj_end > obj_start:
        return text[obj_start : obj_end + 1]

    arr_start = text.find("[")
    arr_end = text.rfind("]")
    if arr_start != -1 and arr_end != -1 and arr_end > arr_start:
        return text[arr_start : arr_end + 1]

    return text


def get_effective_settings(db: Session) -> AppSettings:
    """Fetch singleton settings row with .env fallbacks for missing credentials."""
    row = db.get(AppSettings, 1)
    if row is None:
        row = AppSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)

    # Apply non-persistent fallback copies only if DB field is blank
    if not row.gemini_api_key:
        env_gemini = os.getenv("GEMINI_API_KEY", "").strip()
        if env_gemini:
            row.gemini_api_key = env_gemini
    if not row.openai_api_key:
        env_openai = os.getenv("OPENAI_API_KEY", "").strip()
        if env_openai:
            row.openai_api_key = env_openai
    return row


def is_provider_configured(settings: AppSettings) -> bool:
    if settings.provider == "gemini":
        return bool(settings.gemini_api_key.strip())
    if settings.provider == "openai":
        return bool(settings.openai_api_key.strip())
    if settings.provider == "ollama":
        return bool(settings.ollama_base_url.strip() and settings.ollama_model.strip())
    return False


class LLMClient:
    """Provider-agnostic async LLM client supporting Gemini, OpenAI, and Ollama."""

    def __init__(
        self,
        provider: ProviderName,
        gemini_api_key: str = "",
        gemini_model: str = "gemini-2.5-flash",
        openai_api_key: str = "",
        openai_model: str = "gpt-4o-mini",
        ollama_base_url: str = "http://localhost:11434",
        ollama_model: str = "llama3.2",
        timeout: float = 90.0,
    ) -> None:
        self.provider: ProviderName = provider
        self.gemini_api_key = gemini_api_key.strip()
        self.gemini_model = (gemini_model or "gemini-2.5-flash").strip()
        self.openai_api_key = openai_api_key.strip()
        self.openai_model = (openai_model or "gpt-4o-mini").strip()
        self.ollama_base_url = (ollama_base_url or "http://localhost:11434").rstrip("/")
        self.ollama_model = (ollama_model or "llama3.2").strip()
        self.timeout = timeout

    @classmethod
    def from_settings(cls, settings: AppSettings) -> "LLMClient":
        provider = settings.provider if settings.provider in {"gemini", "openai", "ollama"} else "gemini"
        return cls(
            provider=provider,  # type: ignore[arg-type]
            gemini_api_key=settings.gemini_api_key or os.getenv("GEMINI_API_KEY", ""),
            gemini_model=settings.gemini_model or "gemini-2.5-flash",
            openai_api_key=settings.openai_api_key or os.getenv("OPENAI_API_KEY", ""),
            openai_model=settings.openai_model or "gpt-4o-mini",
            ollama_base_url=settings.ollama_base_url or "http://localhost:11434",
            ollama_model=settings.ollama_model or "llama3.2",
        )

    @property
    def active_model(self) -> str:
        if self.provider == "gemini":
            return self.gemini_model
        if self.provider == "openai":
            return self.openai_model
        return self.ollama_model

    def _ensure_configured(self) -> None:
        if self.provider == "gemini" and not self.gemini_api_key:
            raise LLMNotConfiguredError(
                "Gemini API key is not configured. Open Settings to add your Gemini API key, "
                "or switch to OpenAI / Local Ollama."
            )
        if self.provider == "openai" and not self.openai_api_key:
            raise LLMNotConfiguredError(
                "OpenAI API key is not configured. Open Settings to add your OpenAI API key, "
                "or switch to Gemini / Local Ollama."
            )
        if self.provider == "ollama" and not self.ollama_base_url:
            raise LLMNotConfiguredError(
                "Ollama URL is not configured. Open Settings and enter your Ollama server URL "
                "(default: http://localhost:11434)."
            )

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        json_mode: bool = False,
        temperature: float = 0.4,
    ) -> str:
        self._ensure_configured()
        if self.provider == "gemini":
            return await self._call_gemini(system_prompt, user_prompt, json_mode=json_mode, temperature=temperature)
        if self.provider == "openai":
            return await self._call_openai(system_prompt, user_prompt, json_mode=json_mode, temperature=temperature)
        return await self._call_ollama(system_prompt, user_prompt, json_mode=json_mode, temperature=temperature)

    async def _call_gemini(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        json_mode: bool,
        temperature: float,
    ) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.gemini_model}:generateContent"
        )
        generation_config: dict = {"temperature": temperature}
        if json_mode:
            generation_config["responseMimeType"] = "application/json"

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.post(
                    url,
                    params={"key": self.gemini_api_key},
                    json=payload,
                )
        except httpx.RequestError as exc:
            raise LLMConnectionError(f"Could not reach Gemini API: {exc}") from exc

        if resp.status_code >= 400:
            err_detail = _extract_http_error(resp)
            raise LLMConnectionError(f"Gemini API error ({resp.status_code}): {err_detail}")

        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise LLMOutputError("Gemini returned no candidates.")
        parts = candidates[0].get("content", {}).get("parts") or []
        text = "".join(part.get("text", "") for part in parts).strip()
        if not text:
            raise LLMOutputError("Gemini returned an empty response.")
        return text

    async def _call_openai(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        json_mode: bool,
        temperature: float,
    ) -> str:
        url = "https://api.openai.com/v1/chat/completions"
        payload: dict = {
            "model": self.openai_model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {self.openai_api_key}",
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.post(url, headers=headers, json=payload)
        except httpx.RequestError as exc:
            raise LLMConnectionError(f"Could not reach OpenAI API: {exc}") from exc

        if resp.status_code >= 400:
            err_detail = _extract_http_error(resp)
            raise LLMConnectionError(f"OpenAI API error ({resp.status_code}): {err_detail}")

        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            raise LLMOutputError("OpenAI returned no completion choices.")
        content = (choices[0].get("message", {}).get("content") or "").strip()
        if not content:
            raise LLMOutputError("OpenAI returned an empty response.")
        return content

    async def _call_ollama(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        json_mode: bool,
        temperature: float,
    ) -> str:
        url = f"{self.ollama_base_url}/api/chat"
        payload: dict = {
            "model": self.ollama_model,
            "stream": False,
            "options": {"temperature": temperature},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            payload["format"] = "json"

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.post(url, json=payload)
        except httpx.RequestError as exc:
            raise LLMConnectionError(
                f"Could not connect to local Ollama at {self.ollama_base_url}. "
                f"Make sure Ollama is running (`ollama serve`) and model '{self.ollama_model}' is pulled."
            ) from exc

        if resp.status_code >= 400:
            err_detail = _extract_http_error(resp)
            raise LLMConnectionError(f"Ollama error ({resp.status_code}): {err_detail}")

        data = resp.json()
        content = (data.get("message", {}).get("content") or "").strip()
        if not content:
            raise LLMOutputError("Ollama returned an empty response.")
        return content

    async def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        schema_model: Type[T],
        *,
        max_retries: int = 2,
        temperature: float = 0.3,
    ) -> T:
        """Generate strictly validated Pydantic JSON with automatic retry & repair."""
        schema_json = json.dumps(schema_model.model_json_schema(), indent=2)
        strict_system = (
            f"{system_prompt}\n\n"
            "CRITICAL OUTPUT RULES:\n"
            "- Respond with ONLY a valid JSON object matching the schema below.\n"
            "- Do NOT include markdown code fences, commentary, or trailing text.\n"
            f"- JSON Schema:\n{schema_json}"
        )

        last_error: Optional[str] = None
        last_raw: str = ""
        current_prompt = user_prompt

        for attempt in range(max_retries + 1):
            raw = await self.generate_text(
                strict_system,
                current_prompt,
                json_mode=True,
                temperature=temperature if attempt == 0 else 0.1,
            )
            last_raw = raw
            extracted = extract_json_payload(raw)
            try:
                parsed = json.loads(extracted)
                return schema_model.model_validate(parsed)
            except (json.JSONDecodeError, ValidationError) as exc:
                last_error = str(exc)
                if attempt < max_retries:
                    current_prompt = (
                        f"Your previous JSON output failed validation.\n"
                        f"VALIDATION ERROR:\n{last_error}\n\n"
                        f"PREVIOUS OUTPUT:\n{raw[:4000]}\n\n"
                        f"ORIGINAL REQUEST:\n{user_prompt[:4000]}\n\n"
                        "Fix all JSON syntax and schema errors and return ONLY the corrected valid JSON object."
                    )

        raise LLMOutputError(
            f"AI returned invalid structured output after {max_retries + 1} attempts. "
            f"Last error: {last_error} | Snippet: {last_raw[:200]}"
        )

    async def test_connection(self) -> ConnectionTestResponse:
        """Test connectivity and model availability for the active provider."""
        self._ensure_configured()
        started = time.perf_counter()
        available_models: list[str] = []

        if self.provider == "ollama":
            tags_url = f"{self.ollama_base_url}/api/tags"
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.get(tags_url)
                if resp.status_code >= 400:
                    raise LLMConnectionError(f"Ollama returned HTTP {resp.status_code}")
                data = resp.json()
                available_models = [m.get("name", "") for m in (data.get("models") or []) if m.get("name")]
                latency_ms = int((time.perf_counter() - started) * 1000)
                model_found = any(
                    m == self.ollama_model or m.startswith(f"{self.ollama_model}:")
                    for m in available_models
                )
                if model_found:
                    return ConnectionTestResponse(
                        ok=True,
                        provider=self.provider,
                        model=self.ollama_model,
                        latency_ms=latency_ms,
                        message=f"Connected to Ollama! Model '{self.ollama_model}' is ready.",
                        available_models=available_models,
                    )
                return ConnectionTestResponse(
                    ok=False,
                    provider=self.provider,
                    model=self.ollama_model,
                    latency_ms=latency_ms,
                    message=(
                        f"Connected to Ollama, but model '{self.ollama_model}' was not found locally. "
                        f"Run: ollama pull {self.ollama_model}"
                    ),
                    available_models=available_models,
                )
            except httpx.RequestError as exc:
                latency_ms = int((time.perf_counter() - started) * 1000)
                return ConnectionTestResponse(
                    ok=False,
                    provider=self.provider,
                    model=self.ollama_model,
                    latency_ms=latency_ms,
                    message=f"Cannot reach Ollama at {self.ollama_base_url}: {exc}",
                    available_models=[],
                )

        # Gemini / OpenAI lightweight ping
        try:
            reply = await self.generate_text(
                "You are a connectivity check. Reply with the single word OK.",
                "Ping",
                json_mode=False,
                temperature=0.0,
            )
            latency_ms = int((time.perf_counter() - started) * 1000)
            return ConnectionTestResponse(
                ok=True,
                provider=self.provider,
                model=self.active_model,
                latency_ms=latency_ms,
                message=f"Connected to {self.provider.title()} ({self.active_model}) in {latency_ms}ms. Reply: {reply[:40]}",
            )
        except (LLMConnectionError, LLMNotConfiguredError, LLMOutputError) as exc:
            latency_ms = int((time.perf_counter() - started) * 1000)
            return ConnectionTestResponse(
                ok=False,
                provider=self.provider,
                model=self.active_model,
                latency_ms=latency_ms,
                message=str(exc),
            )


def _extract_http_error(resp: httpx.Response) -> str:
    try:
        data = resp.json()
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict):
                return str(err.get("message") or err)
            if err:
                return str(err)
        return resp.text[:300]
    except Exception:
        return resp.text[:300]
