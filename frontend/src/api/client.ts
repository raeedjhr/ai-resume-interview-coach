import type {
  ATSReport,
  AssistAction,
  ConnectionTestResponse,
  CoverLetterRecord,
  CoverLetterTone,
  InterviewAnswerResponse,
  InterviewDifficulty,
  InterviewHintResponse,
  InterviewMode,
  InterviewSession,
  InterviewType,
  LanguageCode,
  LanguagePreference,
  ResumeData,
  ResumeGenerateRequest,
  ResumeRecord,
  SectionAssistResponse,
  SettingsData,
  SettingsUpdatePayload,
  TailorResult,
  TemplateId,
  WorkspaceDetail,
  WorkspaceSummary,
} from '../types'
import { staticApi } from './staticApi'

export const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true'

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  }
  if (init?.body && !(init.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(
      'Cannot reach the backend API server. Make sure FastAPI is running on http://127.0.0.1:8000.',
      0,
      'network_error'
    )
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    let code: string | undefined
    try {
      const errBody = await res.json()
      if (typeof errBody.detail === 'string') {
        detail = errBody.detail
      } else if (Array.isArray(errBody.detail)) {
        detail = errBody.detail.map((e: { msg?: string }) => e.msg).filter(Boolean).join('; ')
      }
      code = errBody.code
    } catch {
      const txt = await res.text().catch(() => '')
      if (txt) detail = txt.slice(0, 240)
    }
    throw new ApiError(detail, res.status, code)
  }

  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const res = await fetch(path)
  if (!res.ok) {
    let msg = `Download failed (${res.status})`
    try {
      const j = await res.json()
      if (j.detail) msg = j.detail
    } catch {
      /* ignore */
    }
    throw new ApiError(msg, res.status)
  }
  const cd = res.headers.get('Content-Disposition') || ''
  const match = cd.match(/filename="?([^";]+)"?/i)
  const filename = match ? match[1] : fallbackName
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

const backendApi = {
  // Health & Settings
  health: () => request<{ status: string }>('/api/health'),
  getSettings: () => request<SettingsData>('/api/settings'),
  updateSettings: (payload: SettingsUpdatePayload) =>
    request<SettingsData>('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  testConnection: (payload?: SettingsUpdatePayload) =>
    request<ConnectionTestResponse>('/api/settings/test-connection', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  // Workspaces
  listWorkspaces: () => request<WorkspaceSummary[]>('/api/workspaces'),
  getWorkspace: (id: number) => request<WorkspaceDetail>(`/api/workspaces/${id}`),
  createWorkspace: (payload: {
    title?: string
    company: string
    role_title: string
    job_description: string
    base_resume_id?: number | null
  }) => request<WorkspaceDetail>('/api/workspaces', { method: 'POST', body: JSON.stringify(payload) }),
  updateWorkspace: (
    id: number,
    payload: Partial<{
      title: string
      company: string
      role_title: string
      job_description: string
      detected_language: LanguageCode
      base_resume_id: number | null
      status: string
    }>
  ) => request<WorkspaceDetail>(`/api/workspaces/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteWorkspace: (id: number) => request<void>(`/api/workspaces/${id}`, { method: 'DELETE' }),
  seedDemo: () =>
    request<{ already_seeded: boolean; workspace_ids: number[]; message: string }>('/api/workspaces/demo-seed', {
      method: 'POST',
    }),
  analyzeATS: (workspaceId: number, resumeId?: number | null, language: LanguagePreference = 'auto') =>
    request<ATSReport>(`/api/workspaces/${workspaceId}/ats-analyze`, {
      method: 'POST',
      body: JSON.stringify({ resume_id: resumeId ?? null, language }),
    }),
  tailorResume: (workspaceId: number, resumeId?: number | null, language: LanguagePreference = 'auto') =>
    request<TailorResult>(`/api/workspaces/${workspaceId}/tailor`, {
      method: 'POST',
      body: JSON.stringify({ resume_id: resumeId ?? null, language }),
    }),
  applyTailor: (
    workspaceId: number,
    payload: {
      tailored_resume: ResumeData
      ats_report?: ATSReport | null
      template_id?: TemplateId
      language?: LanguageCode
    }
  ) =>
    request<WorkspaceDetail>(`/api/workspaces/${workspaceId}/apply-tailor`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Resumes
  listResumes: (params?: { is_base?: boolean; workspace_id?: number }) => {
    const q = new URLSearchParams()
    if (params?.is_base !== undefined) q.set('is_base', String(params.is_base))
    if (params?.workspace_id !== undefined) q.set('workspace_id', String(params.workspace_id))
    const suffix = q.toString() ? `?${q.toString()}` : ''
    return request<ResumeRecord[]>(`/api/resumes${suffix}`)
  },
  getResume: (id: number) => request<ResumeRecord>(`/api/resumes/${id}`),
  createResume: (payload: {
    title: string
    is_base?: boolean
    workspace_id?: number | null
    template_id?: TemplateId
    language?: LanguageCode
    content: ResumeData
  }) => request<ResumeRecord>('/api/resumes', { method: 'POST', body: JSON.stringify(payload) }),
  updateResume: (
    id: number,
    payload: Partial<{ title: string; template_id: TemplateId; language: LanguageCode; content: ResumeData }>
  ) => request<ResumeRecord>(`/api/resumes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteResume: (id: number) => request<void>(`/api/resumes/${id}`, { method: 'DELETE' }),
  generateResume: (payload: ResumeGenerateRequest) =>
    request<ResumeRecord>('/api/resumes/generate', { method: 'POST', body: JSON.stringify(payload) }),
  uploadResume: (file: File, language: LanguagePreference = 'auto', templateId: TemplateId = 'classic') => {
    const fd = new FormData()
    fd.append('file', file)
    return request<ResumeRecord>(`/api/resumes/upload?language=${language}&template_id=${templateId}`, {
      method: 'POST',
      body: fd,
    })
  },
  assistSection: (
    resumeId: number,
    payload: {
      action: AssistAction
      section_type: string
      content: string | string[]
      job_description?: string
      language?: LanguagePreference
    }
  ) =>
    request<SectionAssistResponse>(`/api/resumes/${resumeId}/assist`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadResumePdf: (id: number, template: TemplateId, role = '') => {
    const q = new URLSearchParams({ template })
    if (role) q.set('role', role)
    return downloadFile(`/api/resumes/${id}/export/pdf?${q.toString()}`, `Resume_${id}.pdf`)
  },
  downloadResumeDocx: (id: number, template: TemplateId, role = '') => {
    const q = new URLSearchParams({ template })
    if (role) q.set('role', role)
    return downloadFile(`/api/resumes/${id}/export/docx?${q.toString()}`, `Resume_${id}.docx`)
  },

  // Cover Letters
  listCoverLetters: (workspaceId?: number) => {
    const q = workspaceId ? `?workspace_id=${workspaceId}` : ''
    return request<CoverLetterRecord[]>(`/api/cover-letters${q}`)
  },
  generateCoverLetter: (payload: {
    workspace_id: number
    resume_id?: number | null
    tone: CoverLetterTone
    language: LanguagePreference
    extra_notes?: string
  }) =>
    request<CoverLetterRecord>('/api/cover-letters/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCoverLetter: (
    id: number,
    payload: Partial<{ subject: string; body: string; tone: CoverLetterTone; language: LanguageCode }>
  ) => request<CoverLetterRecord>(`/api/cover-letters/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCoverLetter: (id: number) => request<void>(`/api/cover-letters/${id}`, { method: 'DELETE' }),
  downloadCoverLetterPdf: (id: number) =>
    downloadFile(`/api/cover-letters/${id}/export/pdf`, `Cover_Letter_${id}.pdf`),
  downloadCoverLetterDocx: (id: number) =>
    downloadFile(`/api/cover-letters/${id}/export/docx`, `Cover_Letter_${id}.docx`),

  // Interviews
  listInterviews: (workspaceId?: number) => {
    const q = workspaceId ? `?workspace_id=${workspaceId}` : ''
    return request<InterviewSession[]>(`/api/interviews${q}`)
  },
  getInterview: (id: number) => request<InterviewSession>(`/api/interviews/${id}`),
  startInterview: (payload: {
    workspace_id?: number | null
    resume_id?: number | null
    title?: string
    interview_type: InterviewType
    difficulty: InterviewDifficulty
    target_question_count: number
    mode: InterviewMode
    language: LanguagePreference
    retry_questions?: string[]
  }) => request<InterviewSession>('/api/interviews/start', { method: 'POST', body: JSON.stringify(payload) }),
  submitAnswer: (id: number, answer: string, durationSeconds?: number) =>
    request<InterviewAnswerResponse>(`/api/interviews/${id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer, duration_seconds: durationSeconds ?? null }),
    }),
  getHint: (id: number) => request<InterviewHintResponse>(`/api/interviews/${id}/hint`, { method: 'POST' }),
  finishInterview: (id: number) => request<InterviewSession>(`/api/interviews/${id}/finish`, { method: 'POST' }),
  deleteInterview: (id: number) => request<void>(`/api/interviews/${id}`, { method: 'DELETE' }),
}

export const api = IS_STATIC_MODE ? staticApi : backendApi
