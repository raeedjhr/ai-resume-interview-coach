"""FastAPI entrypoint for the AI Resume Builder, Tailor & Interview Coach backend."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import init_db
from app.routers import cover_letters, interviews, resumes, settings, workspaces
from app.services.llm import LLMConnectionError, LLMNotConfiguredError, LLMOutputError
from app.services.parser import EmptyDocumentError, ScannedPDFError, UnsupportedFileError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AI Resume Builder, Tailor & Interview Coach API",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(LLMNotConfiguredError)
async def handle_not_configured(_request: Request, exc: LLMNotConfiguredError):
    return JSONResponse(status_code=400, content={"detail": str(exc), "code": "llm_not_configured"})


@app.exception_handler(LLMConnectionError)
async def handle_connection_error(_request: Request, exc: LLMConnectionError):
    return JSONResponse(status_code=503, content={"detail": str(exc), "code": "llm_connection_error"})


@app.exception_handler(LLMOutputError)
async def handle_output_error(_request: Request, exc: LLMOutputError):
    return JSONResponse(status_code=502, content={"detail": str(exc), "code": "llm_output_error"})


@app.exception_handler(ScannedPDFError)
async def handle_scanned_pdf(_request: Request, exc: ScannedPDFError):
    return JSONResponse(status_code=422, content={"detail": str(exc), "code": "scanned_pdf"})


@app.exception_handler(EmptyDocumentError)
async def handle_empty_doc(_request: Request, exc: EmptyDocumentError):
    return JSONResponse(status_code=422, content={"detail": str(exc), "code": "empty_document"})


@app.exception_handler(UnsupportedFileError)
async def handle_unsupported(_request: Request, exc: UnsupportedFileError):
    return JSONResponse(status_code=422, content={"detail": str(exc), "code": "unsupported_file"})


app.include_router(settings.router)
app.include_router(resumes.router)
app.include_router(workspaces.router)
app.include_router(cover_letters.router)
app.include_router(interviews.router)


@app.get("/api/health")
def health_check() -> dict:
    return {"status": "ok", "service": "ai-resume-interview-coach"}
