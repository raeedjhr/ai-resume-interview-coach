# CareerCraft AI — Resume Builder, Tailor & Interview Coach

> **Live Demo (Free on GitHub Pages):** https://raeedjhr.github.io/ai-resume-interview-coach/
>
> Runs directly in your browser with optional sample data (English & Bahasa Melayu), client-side PDF/DOCX parsing & DOCX export, printable vector A4 PDFs, and `localStorage` persistence. Add your own free **Google Gemini API key** in **Settings** to enable AI generation and mock interviews! *(Requests send your key and relevant content directly to the selected provider.)*

A complete, local-first web application that acts as an end-to-end **AI Career Companion**. Build an ATS-friendly resume from scratch or upload an existing PDF/DOCX, pair it with any target **Job Description (JD)**, get an instant **ATS Match Score & gap analysis**, **auto-tailor the entire resume with anti-hallucination guardrails**, generate a matching **Cover Letter**, export clean **selectable-text PDF & editable DOCX** files, and practice with an **interactive AI Mock Interviewer (Text & Voice)** in **English or Bahasa Melayu**.

On GitHub Pages, provider keys live in memory until you reload or close the tab. Older stored keys move into memory on first use. Use Clear keys in Settings to remove them immediately. Documents persist in browser storage shared by sites on the same origin.

In server mode, all profiles, resumes, job workspaces, cover letters, interview transcripts, and settings are stored locally in **SQLite**.

---

## Features

### Dual Onboarding
- **Build From Scratch:** Choose between *Quick Notes Dump* (rough background text) or a *Guided Form* to generate a complete, structured, ATS-optimized resume in one click.
- **Upload & Parse Existing Resume:** Drag-and-drop `.pdf` or `.docx` files parsed with `pdfplumber` / `pypdf` and `python-docx` into editable structured sections (with clear detection & guidance for scanned/image-only PDFs).

### ATS Match Analyzer & One-Click Auto-Tailor
- **ATS Score Dashboard (0–100%):** Sub-scores for *Keyword Match*, *Experience Alignment*, *Impact & Metrics*, and *Formatting & Clarity*.
- **Keyword Chips:** Green matched keywords vs. amber missing/weak keywords.
- **Actionable Bullet Upgrades:** Side-by-side weak original vs. stronger rewritten bullets with one-click Apply.
- **Strict Anti-Hallucination Auto-Tailor:** Never invents fake companies, degrees, dates, or job titles. Where real metrics are missing, editable bracket placeholders like `[X%]` or `[N users]` are inserted and highlighted for user confirmation.
- **Before vs. After Diff Viewer:** Review every modified section and accept/reject individually or accept all.

### Live Resume Studio, Templates & Export
- **Split-Screen Workspace:** Structured collapsible editor on the left + real-time **Live A4 Resume Preview** on the right.
- **Inline AI Assist Buttons:** One-click *"Make Stronger"*, *"Shorten"*, *"Quantify Impact"*, and *"Translate EN ↔ BM"* on summary, experience, and project sections, with Undo support.
- **3 ATS-Friendly Templates:**
  1. **Classic Executive** — single-column traditional typography for maximum ATS parseability.
  2. **Modern Clean** — crisp sans-serif hierarchy with subtle teal accents.
  3. **Tech / Fresh Grad** — elevates *Technical Skills* and *Key Projects* right below the summary.
- **Clean File Export:** Download selectable-text A4 **PDF** (ReportLab with `KeepTogether` page breaks) and editable **DOCX** (`python-docx`) with sanitized filenames like `Aisyah_Rahman_Frontend_Developer_Resume.pdf`, plus print-optimized A4 print CSS.

### Tailored Cover Letter Generator
- Generates concise, role-specific cover letters grounded in your active resume + JD.
- Tone selector: **Professional**, **Confident**, or **Startup / Friendly**.
- Edit inline, copy to clipboard, or export as PDF / DOCX.

### Interactive AI Mock Interview Coach (Text & Voice)
- **Setup:** Pulls context from your active resume + JD. Choose *Interview Type* (`HR Screening`, `Behavioral (STAR)`, `Technical / Role-Specific`, `Mixed`), *Difficulty* (`Friendly`, `Standard`, `Tough`), *Length* (`5`, `8`, or `12` questions), *Mode* (`Text` or `Voice`), and *Language* (`Auto`, `English`, `Bahasa Melayu`).
- **Realistic Interview Loop:** References real projects/experience from your resume, asks dynamic follow-up probes when answers are brief, includes a **"Get a Hint"** button (STAR prompts + resume hooks), and tracks answer time.
- **Voice Support:** Zero-setup browser **Web Speech API** (`SpeechRecognition` + `SpeechSynthesis`) with live transcript, AI read-aloud toggle, and graceful text-mode fallback if unsupported.
- **Post-Interview Scorecard & Coaching Report:** 0–100 Readiness Score, 5 category scores (*Relevance*, *STAR Structure*, *Clarity*, *Role Depth*, *Communication*), per-question feedback with personalized **Model Answers**, and one-click **"Retry Weak Questions"** mode.

### Local Job Workspaces & Bilingual Support
- Save multiple job applications (e.g., *Frontend Developer @ Grab*, *Data Analyst @ Petronas*).
- Auto-detects **English** or **Bahasa Melayu** directly from the pasted Job Description (with manual override everywhere).
- Built-in **"Load Sample Demo"** button lets you explore both EN and BM workspaces immediately before even entering an API key.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| Backend | Python, FastAPI, Uvicorn, Pydantic v2 |
| Database | SQLite + SQLAlchemy 2.0 (local-first) |
| Parsing | `pdfplumber`, `pypdf`, `python-docx` |
| Export | `reportlab` (selectable-text A4 PDF), `python-docx` (editable DOCX) |
| AI Providers | Google Gemini API, OpenAI API, or local Ollama (configurable in Settings) |
| Voice | Browser Web Speech API (`SpeechRecognition` & `SpeechSynthesis`) |
| Testing | `pytest`, FastAPI `TestClient`, mocked LLM adapter |

---

## Project Structure

```text
ai-resume-interview-coach/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI app, CORS, error handlers
│   │   ├── database.py            # SQLite engine, sessions, init_db
│   │   ├── models.py              # SQLAlchemy ORM models
│   │   ├── schemas.py             # Pydantic v2 schemas
│   │   ├── routers/               # resumes, workspaces, cover_letters, interviews, settings
│   │   └── services/              # parser, llm, resume_ai, interview_ai, exporter, demo_seed
│   ├── tests/                     # pytest unit & API tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.ts          # Typed API client + blob downloader
│   │   ├── context/AppContext.tsx # Theme, state, toasts, navigation
│   │   ├── types/index.ts         # TypeScript schema mirrors
│   │   ├── components/
│   │   │   ├── layout/            # Collapsible Sidebar
│   │   │   ├── resume/            # ResumeForm, LivePreview, 3 Templates, ATSPanel, DiffViewer
│   │   │   └── interview/         # InterviewSetup, ChatInterface, VoiceControls, ScorecardReport
│   │   └── pages/                 # Dashboard, BaseProfilePage, ResumeStudio, CoverLetterPage, InterviewCoach, Settings
│   └── vite.config.ts
├── .gitignore
└── README.md
```

---

## Local Setup

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**
- One of: a free **Google Gemini API key**, an **OpenAI API key**, or local **Ollama** (`https://ollama.com`)

### 1. Backend Setup

**Windows (PowerShell):**
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env   # optional — you can also configure keys in the in-app Settings page
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional — or configure inside Settings
uvicorn app.main:app --reload --port 8000
```

The backend API runs at `http://127.0.0.1:8000` (interactive docs at `http://127.0.0.1:8000/docs`).

### 2. Frontend Setup

Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite automatically proxies `/api` requests to `http://127.0.0.1:8000`.

---

## Environment Variables (`backend/.env`)

All keys can be saved directly inside the **Settings** tab (stored locally in SQLite) or supplied via `backend/.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./career_companion.db` | SQLite database path |
| `AI_PROVIDER` | `gemini` | `gemini`, `openai`, or `ollama` |
| `GEMINI_API_KEY` | *(empty)* | Google AI Studio API key |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model name |
| `OPENAI_API_KEY` | *(empty)* | OpenAI API key |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model name |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | `llama3.2` | Pulled Ollama model (e.g., `llama3.2` or `qwen2.5:7b`) |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated allowed origins |

### Using Local Ollama (100% Free & Offline)
```bash
ollama pull llama3.2
# or for stronger Bahasa Melayu support:
ollama pull qwen2.5:7b
```
Then select **Local Ollama** in the in-app **Settings** page and click **Test Connection**.

---

## Quick Demo Guide
1. Start both backend and frontend and open `http://localhost:5173`.
2. On the **Job Workspaces** dashboard, click **Load Sample Demo**.
3. Explore:
   - **Frontend Developer @ Grab (English):** Tailored resume with editable `[X%]` placeholders, 86% ATS report, confident Cover Letter, and a completed Mock Interview Scorecard with a weak question ready for **Retry Weak Questions**.
   - **Data Analyst @ Petronas (Bahasa Melayu):** Auto-detected BM workspace with tailored BM resume, ATS report, and BM cover letter.
4. Click **Studio** → test switching between *Classic Executive*, *Modern Clean*, and *Tech / Fresh Grad* templates and export selectable-text **PDF** or **DOCX**.

---

## Running Tests & Production Build

**Backend tests (`pytest`):**
```bash
cd backend
# Windows: .\.venv\Scripts\pytest.exe -v
pytest -v
```

**Frontend production build:**
```bash
cd frontend
npm run build
```

---

## Privacy & Local-First Guarantee
- `.env`, `*.db`, `*.sqlite*`, `.venv/`, `node_modules/`, and uploaded files are strictly excluded via `.gitignore`.
- Your resumes, job descriptions, API keys, and interview transcripts live exclusively on your machine and are only sent to the LLM provider you choose in Settings.
