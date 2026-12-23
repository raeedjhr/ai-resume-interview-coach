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
import {
  aiAnalyzeATS,
  aiAssistSection,
  aiEvaluateTurn,
  aiGenerateCoverLetter,
  aiGenerateResume,
  aiHint,
  aiOpeningQuestion,
  aiParseResume,
  aiScorecard,
  aiTailorResume,
  testBrowserConnection,
} from './staticLlm'
import {
  allocId,
  buildWorkspaceDetail,
  buildWorkspaceSummary,
  detectLanguage,
  loadDB,
  resolveLanguage,
  saveDB,
  seedDemoIntoDB,
  toSettingsOut,
} from './staticStore'

function nowIso(): string {
  return new Date().toISOString()
}

function getEffectiveResumeForWorkspace(db: ReturnType<typeof loadDB>, wsId: number | null, resumeId?: number | null) {
  const ws = wsId ? db.workspaces.find((w) => w.id === wsId) : undefined
  const candidates = [resumeId, ws?.tailored_resume_id, ws?.base_resume_id]
  for (const id of candidates) {
    if (id) {
      const found = db.resumes.find((r) => r.id === id)
      if (found) return found
    }
  }
  const latestBase = db.resumes.find((r) => r.is_base) || db.resumes[0]
  if (!latestBase) {
    throw new Error('No resume found. Build or upload a master resume first.')
  }
  return latestBase
}

export const staticApi = {
  health: async () => ({ status: 'ok' }),

  getSettings: async (): Promise<SettingsData> => {
    const db = loadDB()
    return toSettingsOut(db.settings)
  },

  updateSettings: async (payload: SettingsUpdatePayload): Promise<SettingsData> => {
    const db = loadDB()
    const s = db.settings
    if (payload.provider) s.provider = payload.provider
    if (payload.gemini_api_key !== undefined && !payload.gemini_api_key.includes('•')) {
      s.gemini_api_key = payload.gemini_api_key.trim()
    }
    if (payload.gemini_model) s.gemini_model = payload.gemini_model.trim()
    if (payload.openai_api_key !== undefined && !payload.openai_api_key.includes('•')) {
      s.openai_api_key = payload.openai_api_key.trim()
    }
    if (payload.openai_model) s.openai_model = payload.openai_model.trim()
    if (payload.ollama_base_url) s.ollama_base_url = payload.ollama_base_url.trim()
    if (payload.ollama_model) s.ollama_model = payload.ollama_model.trim()
    if (payload.default_language) s.default_language = payload.default_language
    if (payload.voice_enabled !== undefined) s.voice_enabled = payload.voice_enabled
    if (payload.voice_auto_speak !== undefined) s.voice_auto_speak = payload.voice_auto_speak
    if (payload.voice_rate !== undefined) s.voice_rate = payload.voice_rate
    saveDB(db, true)
    return toSettingsOut(s)
  },

  testConnection: async (payload?: SettingsUpdatePayload): Promise<ConnectionTestResponse> => {
    const db = loadDB()
    const merged = { ...db.settings }
    if (payload?.provider) merged.provider = payload.provider
    if (payload?.gemini_api_key && !payload.gemini_api_key.includes('•')) merged.gemini_api_key = payload.gemini_api_key
    if (payload?.gemini_model) merged.gemini_model = payload.gemini_model
    if (payload?.openai_api_key && !payload.openai_api_key.includes('•')) merged.openai_api_key = payload.openai_api_key
    if (payload?.openai_model) merged.openai_model = payload.openai_model
    if (payload?.ollama_base_url) merged.ollama_base_url = payload.ollama_base_url
    if (payload?.ollama_model) merged.ollama_model = payload.ollama_model
    return testBrowserConnection(merged)
  },

  listWorkspaces: async (): Promise<WorkspaceSummary[]> => {
    const db = loadDB()
    return [...db.workspaces]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((w) => buildWorkspaceSummary(db, w))
  },

  getWorkspace: async (id: number): Promise<WorkspaceDetail> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === id)
    if (!ws) throw new Error(`Workspace ${id} not found.`)
    return buildWorkspaceDetail(db, ws)
  },

  createWorkspace: async (payload: {
    title?: string
    company: string
    role_title: string
    job_description: string
    base_resume_id?: number | null
  }): Promise<WorkspaceDetail> => {
    const db = loadDB()
    const now = nowIso()
    const title =
      payload.title?.trim() ||
      (payload.role_title && payload.company
        ? `${payload.role_title.trim()} @ ${payload.company.trim()}`
        : payload.role_title.trim() || payload.company.trim() || 'New Job Application')
    const baseId = payload.base_resume_id ?? db.resumes.find((r) => r.is_base)?.id ?? null
    const ws = {
      id: allocId(db),
      title,
      company: payload.company.trim(),
      role_title: payload.role_title.trim(),
      job_description: payload.job_description.trim(),
      detected_language: detectLanguage(payload.job_description),
      base_resume_id: baseId,
      tailored_resume_id: null,
      ats_report: null,
      ats_score: null,
      status: 'draft',
      is_demo: false,
      created_at: now,
      updated_at: now,
    }
    db.workspaces.unshift(ws)
    saveDB(db)
    return buildWorkspaceDetail(db, ws)
  },

  updateWorkspace: async (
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
  ): Promise<WorkspaceDetail> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === id)
    if (!ws) throw new Error(`Workspace ${id} not found.`)
    if (payload.title !== undefined) ws.title = payload.title
    if (payload.company !== undefined) ws.company = payload.company
    if (payload.role_title !== undefined) ws.role_title = payload.role_title
    if (payload.job_description !== undefined) {
      ws.job_description = payload.job_description
      if (!payload.detected_language) ws.detected_language = detectLanguage(payload.job_description)
    }
    if (payload.detected_language) ws.detected_language = payload.detected_language
    if (payload.base_resume_id !== undefined) ws.base_resume_id = payload.base_resume_id
    if (payload.status) ws.status = payload.status
    ws.updated_at = nowIso()
    saveDB(db)
    return buildWorkspaceDetail(db, ws)
  },

  deleteWorkspace: async (id: number): Promise<void> => {
    const db = loadDB()
    db.workspaces = db.workspaces.filter((w) => w.id !== id)
    db.resumes = db.resumes.filter((r) => r.workspace_id !== id)
    db.coverLetters = db.coverLetters.filter((c) => c.workspace_id !== id)
    db.interviews = db.interviews.filter((i) => i.workspace_id !== id)
    saveDB(db)
  },

  seedDemo: async () => {
    const db = loadDB()
    const res = seedDemoIntoDB(db)
    saveDB(db)
    return res
  },

  analyzeATS: async (workspaceId: number, resumeId?: number | null, language: LanguagePreference = 'auto'): Promise<ATSReport> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === workspaceId)
    if (!ws) throw new Error('Workspace not found.')
    if (!ws.job_description.trim()) throw new Error('Please add a Job Description first.')
    const resume = getEffectiveResumeForWorkspace(db, workspaceId, resumeId)
    const lang = resolveLanguage(language, ws.job_description)
    const report = await aiAnalyzeATS(db.settings, resume.content, ws.job_description, lang)
    ws.detected_language = lang
    ws.ats_score = report.overall_score
    ws.ats_report = report
    ws.updated_at = nowIso()
    saveDB(db)
    return report
  },

  tailorResume: async (workspaceId: number, resumeId?: number | null, language: LanguagePreference = 'auto'): Promise<TailorResult> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === workspaceId)
    if (!ws) throw new Error('Workspace not found.')
    if (!ws.job_description.trim()) throw new Error('Please add a Job Description before tailoring.')
    const resume = getEffectiveResumeForWorkspace(db, workspaceId, resumeId ?? ws.base_resume_id)
    const lang = resolveLanguage(language, ws.job_description)
    return aiTailorResume(db.settings, resume.content, ws.job_description, lang)
  },

  applyTailor: async (
    workspaceId: number,
    payload: {
      tailored_resume: ResumeData
      ats_report?: ATSReport | null
      template_id?: TemplateId
      language?: LanguageCode
    }
  ): Promise<WorkspaceDetail> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === workspaceId)
    if (!ws) throw new Error('Workspace not found.')
    const now = nowIso()
    const existing = ws.tailored_resume_id ? db.resumes.find((r) => r.id === ws.tailored_resume_id) : undefined
    if (existing) {
      existing.content = payload.tailored_resume
      if (payload.template_id) existing.template_id = payload.template_id
      if (payload.language) existing.language = payload.language
      existing.updated_at = now
    } else {
      const id = allocId(db)
      db.resumes.unshift({
        id,
        title: `${payload.tailored_resume.contact.full_name || 'Candidate'} — ${ws.title}`,
        is_base: false,
        workspace_id: ws.id,
        template_id: payload.template_id || 'modern',
        language: payload.language || ws.detected_language,
        content: payload.tailored_resume,
        source_filename: null,
        created_at: now,
        updated_at: now,
      })
      ws.tailored_resume_id = id
    }
    if (payload.ats_report) {
      ws.ats_score = payload.ats_report.overall_score
      ws.ats_report = payload.ats_report
    }
    ws.status = 'tailored'
    ws.updated_at = now
    saveDB(db)
    return buildWorkspaceDetail(db, ws)
  },

  listResumes: async (params?: { is_base?: boolean; workspace_id?: number }): Promise<ResumeRecord[]> => {
    const db = loadDB()
    let list = [...db.resumes].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    if (params?.is_base !== undefined) list = list.filter((r) => r.is_base === params.is_base)
    if (params?.workspace_id !== undefined) list = list.filter((r) => r.workspace_id === params.workspace_id)
    return list
  },

  getResume: async (id: number): Promise<ResumeRecord> => {
    const db = loadDB()
    const r = db.resumes.find((x) => x.id === id)
    if (!r) throw new Error(`Resume ${id} not found.`)
    return r
  },

  createResume: async (payload: {
    title: string
    is_base?: boolean
    workspace_id?: number | null
    template_id?: TemplateId
    language?: LanguageCode
    content: ResumeData
  }): Promise<ResumeRecord> => {
    const db = loadDB()
    const now = nowIso()
    const rec: ResumeRecord = {
      id: allocId(db),
      title: payload.title || 'Untitled Resume',
      is_base: payload.is_base ?? true,
      workspace_id: payload.workspace_id ?? null,
      template_id: payload.template_id ?? 'modern',
      language: payload.language ?? 'en',
      content: payload.content,
      source_filename: null,
      created_at: now,
      updated_at: now,
    }
    db.resumes.unshift(rec)
    saveDB(db)
    return rec
  },

  updateResume: async (
    id: number,
    payload: Partial<{ title: string; template_id: TemplateId; language: LanguageCode; content: ResumeData }>
  ): Promise<ResumeRecord> => {
    const db = loadDB()
    const rec = db.resumes.find((r) => r.id === id)
    if (!rec) throw new Error(`Resume ${id} not found.`)
    if (payload.title !== undefined) rec.title = payload.title
    if (payload.template_id) rec.template_id = payload.template_id
    if (payload.language) rec.language = payload.language
    if (payload.content) rec.content = payload.content
    rec.updated_at = nowIso()
    saveDB(db)
    return rec
  },

  deleteResume: async (id: number): Promise<void> => {
    const db = loadDB()
    db.resumes = db.resumes.filter((r) => r.id !== id)
    db.workspaces.forEach((ws) => {
      if (ws.base_resume_id === id) ws.base_resume_id = null
      if (ws.tailored_resume_id === id) ws.tailored_resume_id = null
    })
    saveDB(db)
  },

  generateResume: async (payload: ResumeGenerateRequest): Promise<ResumeRecord> => {
    const db = loadDB()
    const refText = [payload.job_description, payload.quick_notes, payload.guided?.experience_notes || ''].join(' ')
    const lang = resolveLanguage(payload.language, refText)
    const content = await aiGenerateResume(db.settings, payload, lang)
    const now = nowIso()
    const rec: ResumeRecord = {
      id: allocId(db),
      title:
        payload.title && payload.title !== 'Master Resume'
          ? payload.title
          : [content.contact.full_name, payload.target_role || content.contact.headline].filter(Boolean).join(' — ') ||
            'Master Resume',
      is_base: true,
      workspace_id: null,
      template_id: payload.template_id,
      language: lang,
      content,
      source_filename: null,
      created_at: now,
      updated_at: now,
    }
    db.resumes.unshift(rec)
    saveDB(db)
    return rec
  },

  uploadResume: async (
    file: File,
    language: LanguagePreference = 'auto',
    templateId: TemplateId = 'classic'
  ): Promise<ResumeRecord> => {
    const db = loadDB()
    const text = await (await import('./staticDocs')).extractTextFromBrowserFile(file)
    const lang = resolveLanguage(language, text)
    const content = await aiParseResume(db.settings, text, lang)
    const now = nowIso()
    const rec: ResumeRecord = {
      id: allocId(db),
      title: `${content.contact.full_name || file.name.replace(/\.[^.]+$/, '')} (Uploaded)`,
      is_base: true,
      workspace_id: null,
      template_id: templateId,
      language: lang,
      content,
      source_filename: file.name,
      created_at: now,
      updated_at: now,
    }
    db.resumes.unshift(rec)
    saveDB(db)
    return rec
  },

  assistSection: async (
    resumeId: number,
    payload: {
      action: AssistAction
      section_type: string
      content: string | string[]
      job_description?: string
      language?: LanguagePreference
    }
  ): Promise<SectionAssistResponse> => {
    const db = loadDB()
    const rec = db.resumes.find((r) => r.id === resumeId)
    const ref = Array.isArray(payload.content) ? payload.content.join(' ') : payload.content
    const lang = resolveLanguage(
      payload.language && payload.language !== 'auto' ? payload.language : rec?.language || 'en',
      ref
    )
    return aiAssistSection(db.settings, payload.action, payload.section_type, payload.content, payload.job_description || '', lang)
  },

  downloadResumePdf: async (_id: number, _template: TemplateId, _role = ''): Promise<void> => {
    window.print()
  },

  downloadResumeDocx: async (id: number, template: TemplateId, role = ''): Promise<void> => {
    const db = loadDB()
    const rec = db.resumes.find((r) => r.id === id)
    if (!rec) throw new Error('Resume not found.')
    await (await import('./staticDocs')).exportResumeDocxBrowser(rec.content, template, role,rec.language)
  },

  listCoverLetters: async (workspaceId?: number): Promise<CoverLetterRecord[]> => {
    const db = loadDB()
    return db.coverLetters
      .filter((c) => !workspaceId || c.workspace_id === workspaceId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  },

  generateCoverLetter: async (payload: {
    workspace_id: number
    resume_id?: number | null
    tone: CoverLetterTone
    language: LanguagePreference
    extra_notes?: string
  }): Promise<CoverLetterRecord> => {
    const db = loadDB()
    const ws = db.workspaces.find((w) => w.id === payload.workspace_id)
    if (!ws) throw new Error('Workspace not found.')
    const resume = getEffectiveResumeForWorkspace(db, ws.id, payload.resume_id)
    const lang = resolveLanguage(payload.language, ws.job_description)
    const out = await aiGenerateCoverLetter(
      db.settings,
      resume.content,
      ws.job_description,
      ws.company,
      ws.role_title || ws.title,
      payload.tone,
      lang,
      payload.extra_notes || ''
    )
    const now = nowIso()
    const rec: CoverLetterRecord = {
      id: allocId(db),
      workspace_id: ws.id,
      resume_id: resume.id,
      tone: payload.tone,
      language: lang,
      subject: out.subject,
      body: out.body,
      created_at: now,
      updated_at: now,
    }
    db.coverLetters.unshift(rec)
    saveDB(db)
    return rec
  },

  updateCoverLetter: async (
    id: number,
    payload: Partial<{ subject: string; body: string; tone: CoverLetterTone; language: LanguageCode }>
  ): Promise<CoverLetterRecord> => {
    const db = loadDB()
    const rec = db.coverLetters.find((c) => c.id === id)
    if (!rec) throw new Error('Cover letter not found.')
    if (payload.subject !== undefined) rec.subject = payload.subject
    if (payload.body !== undefined) rec.body = payload.body
    if (payload.tone) rec.tone = payload.tone
    if (payload.language) rec.language = payload.language
    rec.updated_at = nowIso()
    saveDB(db)
    return rec
  },

  deleteCoverLetter: async (id: number): Promise<void> => {
    const db = loadDB()
    db.coverLetters = db.coverLetters.filter((c) => c.id !== id)
    saveDB(db)
  },

  downloadCoverLetterPdf: async (id: number): Promise<void> => {
    const db = loadDB()
    const rec = db.coverLetters.find((c) => c.id === id)
    if (!rec) throw new Error('Cover letter not found.')
    const resume = rec.resume_id ? db.resumes.find((r) => r.id === rec.resume_id) : undefined
    const { exportCoverLetterPdfPrint } = await import('./staticDocs')
    exportCoverLetterPdfPrint(resume?.content.contact.full_name || 'Applicant', rec.subject, rec.body)
  },

  downloadCoverLetterDocx: async (id: number): Promise<void> => {
    const db = loadDB()
    const rec = db.coverLetters.find((c) => c.id === id)
    if (!rec) throw new Error('Cover letter not found.')
    const ws = db.workspaces.find((w) => w.id === rec.workspace_id)
    const resume = rec.resume_id ? db.resumes.find((r) => r.id === rec.resume_id) : undefined
    await (await import('./staticDocs')).exportCoverLetterDocxBrowser(
      resume?.content.contact.full_name || 'Applicant',
      rec.subject,
      rec.body,
      ws?.role_title || ''
    )
  },

  listInterviews: async (workspaceId?: number): Promise<InterviewSession[]> => {
    const db = loadDB()
    return db.interviews
      .filter((s) => !workspaceId || s.workspace_id === workspaceId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  },

  getInterview: async (id: number): Promise<InterviewSession> => {
    const db = loadDB()
    const s = db.interviews.find((x) => x.id === id)
    if (!s) throw new Error('Interview not found.')
    return s
  },

  startInterview: async (payload: {
    workspace_id?: number | null
    resume_id?: number | null
    title?: string
    interview_type: InterviewType
    difficulty: InterviewDifficulty
    target_question_count: number
    mode: InterviewMode
    language: LanguagePreference
    retry_questions?: string[]
  }): Promise<InterviewSession> => {
    const db = loadDB()
    const ws = payload.workspace_id ? db.workspaces.find((w) => w.id === payload.workspace_id) : undefined
    const resume = getEffectiveResumeForWorkspace(db, payload.workspace_id ?? null, payload.resume_id)
    const lang = resolveLanguage(payload.language, ws?.job_description || '')
    const retryQs = (payload.retry_questions || []).filter((q) => q.trim())
    const q1 = await aiOpeningQuestion(
      db.settings,
      resume.content,
      ws?.job_description || '',
      payload.interview_type,
      payload.difficulty,
      lang,
      retryQs.length ? retryQs : undefined
    )
    const now = nowIso()
    const session: InterviewSession = {
      id: allocId(db),
      workspace_id: payload.workspace_id ?? null,
      resume_id: resume.id,
      title: payload.title || `${ws?.title || 'General Practice'} — ${retryQs.length ? 'Retry Weak Questions' : payload.interview_type.toUpperCase()}`,
      interview_type: payload.interview_type,
      difficulty: payload.difficulty,
      target_question_count: retryQs.length || payload.target_question_count,
      mode: payload.mode,
      language: lang,
      status: 'in_progress',
      current_question_index: 1,
      followup_used_for_current: false,
      is_retry_session: retryQs.length > 0,
      messages: [
        {
          id: `msg_${Date.now()}`,
          role: 'interviewer',
          content: q1,
          timestamp: now,
          question_number: 1,
          is_followup: false,
          duration_seconds: null,
        },
      ],
      scorecard: null,
      overall_score: null,
      created_at: now,
      updated_at: now,
    }
    if (retryQs.length) {
      sessionStorage.setItem(`cc_retry_${session.id}`, JSON.stringify(retryQs))
    }
    db.interviews.unshift(session)
    saveDB(db)
    return session
  },

  submitAnswer: async (id: number, answer: string, durationSeconds?: number): Promise<InterviewAnswerResponse> => {
    const db = loadDB()
    const session = db.interviews.find((s) => s.id === id)
    if (!session) throw new Error('Interview not found.')
    const ws = session.workspace_id ? db.workspaces.find((w) => w.id === session.workspace_id) : undefined
    const resume = getEffectiveResumeForWorkspace(db, session.workspace_id, session.resume_id)
    const now = nowIso()
    session.messages.push({
      id: `msg_${Date.now()}`,
      role: 'candidate',
      content: answer.trim(),
      timestamp: now,
      question_number: session.current_question_index,
      is_followup: session.followup_used_for_current,
      duration_seconds: durationSeconds ?? null,
    })

    const retryRaw = sessionStorage.getItem(`cc_retry_${session.id}`)
    const retryQs = retryRaw ? (JSON.parse(retryRaw) as string[]) : undefined
    const isLast = session.current_question_index >= session.target_question_count

    if (isLast && (session.followup_used_for_current || retryQs)) {
      const sc = await aiScorecard(
        db.settings,
        session.messages,
        resume.content,
        ws?.job_description || '',
        session.interview_type,
        session.difficulty,
        session.language
      )
      session.scorecard = sc
      session.overall_score = sc.overall_score
      session.status = 'completed'
      session.updated_at = now
      saveDB(db)
      return { session, completed: true, followup_asked: false }
    }

    const decision = await aiEvaluateTurn(
      db.settings,
      resume.content,
      ws?.job_description || '',
      session.interview_type,
      session.difficulty,
      session.language,
      session.messages,
      session.current_question_index,
      session.target_question_count,
      session.followup_used_for_current,
      retryQs
    )

    if (isLast && !decision.should_followup) {
      const sc = await aiScorecard(
        db.settings,
        session.messages,
        resume.content,
        ws?.job_description || '',
        session.interview_type,
        session.difficulty,
        session.language
      )
      session.scorecard = sc
      session.overall_score = sc.overall_score
      session.status = 'completed'
      session.updated_at = now
      saveDB(db)
      return { session, completed: true, followup_asked: false }
    }

    const followup = Boolean(decision.should_followup && !session.followup_used_for_current)
    if (followup) {
      session.followup_used_for_current = true
    } else {
      session.current_question_index += 1
      session.followup_used_for_current = false
    }
    const text = [decision.brief_acknowledgment, decision.next_question].filter(Boolean).join(' ').trim()
    session.messages.push({
      id: `msg_${Date.now() + 1}`,
      role: 'interviewer',
      content: text || 'Tell me about another achievement you are proud of.',
      timestamp: now,
      question_number: session.current_question_index,
      is_followup: followup,
      duration_seconds: null,
    })
    session.updated_at = now
    saveDB(db)
    return { session, completed: false, followup_asked: followup }
  },

  getHint: async (id: number): Promise<InterviewHintResponse> => {
    const db = loadDB()
    const session = db.interviews.find((s) => s.id === id)
    if (!session) throw new Error('Interview not found.')
    const ws = session.workspace_id ? db.workspaces.find((w) => w.id === session.workspace_id) : undefined
    const resume = getEffectiveResumeForWorkspace(db, session.workspace_id, session.resume_id)
    const lastQ = [...session.messages].reverse().find((m) => m.role === 'interviewer')?.content || ''
    return aiHint(db.settings, lastQ, resume.content, ws?.job_description || '', session.language)
  },

  finishInterview: async (id: number): Promise<InterviewSession> => {
    const db = loadDB()
    const session = db.interviews.find((s) => s.id === id)
    if (!session) throw new Error('Interview not found.')
    if (!session.messages.some((m) => m.role === 'candidate')) {
      throw new Error('Answer at least one question before generating a scorecard.')
    }
    const ws = session.workspace_id ? db.workspaces.find((w) => w.id === session.workspace_id) : undefined
    const resume = getEffectiveResumeForWorkspace(db, session.workspace_id, session.resume_id)
    const sc = await aiScorecard(
      db.settings,
      session.messages,
      resume.content,
      ws?.job_description || '',
      session.interview_type,
      session.difficulty,
      session.language
    )
    session.scorecard = sc
    session.overall_score = sc.overall_score
    session.status = 'completed'
    session.updated_at = nowIso()
    saveDB(db)
    return session
  },

  deleteInterview: async (id: number): Promise<void> => {
    const db = loadDB()
    db.interviews = db.interviews.filter((s) => s.id !== id)
    saveDB(db)
  },
}
