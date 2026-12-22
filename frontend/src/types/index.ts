export type LanguageCode = 'en' | 'ms'
export type LanguagePreference = 'auto' | 'en' | 'ms'
export type TemplateId = 'classic' | 'modern' | 'tech'
export type ProviderName = 'gemini' | 'openai' | 'ollama'
export type CoverLetterTone = 'professional' | 'confident' | 'startup_friendly'
export type InterviewType = 'hr' | 'behavioral' | 'technical' | 'mixed'
export type InterviewDifficulty = 'friendly' | 'standard' | 'tough'
export type InterviewMode = 'text' | 'voice'
export type AssistAction =
  | 'strengthen'
  | 'shorten'
  | 'quantify'
  | 'translate_en_ms'
  | 'translate_ms_en'

export type NavPage =
  | 'dashboard'
  | 'profile'
  | 'studio'
  | 'cover-letter'
  | 'interview'
  | 'settings'

export interface ContactInfo {
  full_name: string
  headline: string
  email: string
  phone: string
  location: string
  linkedin: string
  github: string
  portfolio: string
}

export interface ExperienceItem {
  id: string
  company: string
  role: string
  location: string
  start_date: string
  end_date: string
  is_current: boolean
  bullets: string[]
}

export interface ProjectItem {
  id: string
  name: string
  role: string
  tech_stack: string[]
  url: string
  date: string
  bullets: string[]
}

export interface SkillCategory {
  id: string
  category: string
  items: string[]
}

export interface EducationItem {
  id: string
  institution: string
  degree: string
  field_of_study: string
  location: string
  start_date: string
  end_date: string
  gpa: string
  highlights: string[]
}

export interface CertificationItem {
  id: string
  name: string
  issuer: string
  date: string
  credential_url: string
}

export interface ResumeData {
  contact: ContactInfo
  summary: string
  experience: ExperienceItem[]
  projects: ProjectItem[]
  skills: SkillCategory[]
  education: EducationItem[]
  certifications: CertificationItem[]
}

export interface ResumeRecord {
  id: number
  title: string
  is_base: boolean
  workspace_id: number | null
  template_id: TemplateId
  language: LanguageCode
  content: ResumeData
  source_filename: string | null
  created_at: string
  updated_at: string
}

export interface GuidedProfileInput {
  full_name: string
  email: string
  phone: string
  location: string
  linkedin: string
  github: string
  portfolio: string
  summary_notes: string
  experience_notes: string
  projects_notes: string
  skills_notes: string
  education_notes: string
  certifications_notes: string
}

export interface ResumeGenerateRequest {
  mode: 'guided' | 'quick_notes'
  title: string
  target_role: string
  job_description: string
  quick_notes: string
  guided?: GuidedProfileInput
  language: LanguagePreference
  template_id: TemplateId
}

export interface SectionAssistResponse {
  improved_content: string | string[]
  explanation: string
  placeholders_added: string[]
}

export interface ATSScoreBreakdown {
  keyword_match: number
  experience_alignment: number
  impact_metrics: number
  formatting_clarity: number
}

export interface BulletSuggestion {
  section: string
  item_label: string
  original: string
  suggested: string
  reason: string
}

export interface ATSReport {
  overall_score: number
  breakdown: ATSScoreBreakdown
  matched_keywords: string[]
  missing_keywords: string[]
  bullet_suggestions: BulletSuggestion[]
  summary_feedback: string
  detected_language: LanguageCode
}

export interface SectionDiff {
  id: string
  section: string
  item_id: string
  label: string
  before: string
  after: string
  reason: string
  placeholders_added: string[]
}

export interface TailorResult {
  tailored_resume: ResumeData
  section_diffs: SectionDiff[]
  anti_hallucination_notes: string[]
  new_ats_report: ATSReport
}

export interface WorkspaceSummary {
  id: number
  title: string
  company: string
  role_title: string
  detected_language: LanguageCode
  ats_score: number | null
  status: string
  is_demo: boolean
  base_resume_id: number | null
  tailored_resume_id: number | null
  has_tailored_resume: boolean
  has_cover_letter: boolean
  interview_count: number
  latest_interview_score: number | null
  created_at: string
  updated_at: string
}

export interface WorkspaceDetail extends WorkspaceSummary {
  job_description: string
  ats_report: ATSReport | null
}

export interface CoverLetterRecord {
  id: number
  workspace_id: number
  resume_id: number | null
  tone: CoverLetterTone
  language: LanguageCode
  subject: string
  body: string
  created_at: string
  updated_at: string
}

export interface InterviewMessage {
  id: string
  role: 'interviewer' | 'candidate'
  content: string
  timestamp: string
  question_number: number | null
  is_followup: boolean
  duration_seconds: number | null
}

export interface InterviewHintResponse {
  hint: string
  star_prompts: string[]
  resume_references: string[]
}

export interface QuestionEvaluation {
  question_number: number
  question: string
  user_answer: string
  score: number
  strengths: string[]
  improvements: string[]
  model_answer: string
}

export interface InterviewCategoryScores {
  relevance: number
  star_structure: number
  clarity: number
  role_depth: number
  communication: number
}

export interface InterviewScorecard {
  overall_score: number
  readiness_label: string
  categories: InterviewCategoryScores
  executive_summary: string
  top_strengths: string[]
  priority_improvements: string[]
  question_evaluations: QuestionEvaluation[]
  weak_question_prompts: string[]
}

export interface InterviewSession {
  id: number
  workspace_id: number | null
  resume_id: number | null
  title: string
  interview_type: InterviewType
  difficulty: InterviewDifficulty
  target_question_count: number
  mode: InterviewMode
  language: LanguageCode
  status: string
  current_question_index: number
  followup_used_for_current: boolean
  is_retry_session: boolean
  messages: InterviewMessage[]
  scorecard: InterviewScorecard | null
  overall_score: number | null
  created_at: string
  updated_at: string
}

export interface InterviewAnswerResponse {
  session: InterviewSession
  completed: boolean
  followup_asked: boolean
}

export interface SettingsData {
  provider: ProviderName
  gemini_api_key_masked: string
  has_gemini_key: boolean
  gemini_model: string
  openai_api_key_masked: string
  has_openai_key: boolean
  openai_model: string
  ollama_base_url: string
  ollama_model: string
  default_language: LanguagePreference
  voice_enabled: boolean
  voice_auto_speak: boolean
  voice_rate: number
  is_configured: boolean
}

export interface SettingsUpdatePayload {
  provider?: ProviderName
  gemini_api_key?: string
  gemini_model?: string
  openai_api_key?: string
  openai_model?: string
  ollama_base_url?: string
  ollama_model?: string
  default_language?: LanguagePreference
  voice_enabled?: boolean
  voice_auto_speak?: boolean
  voice_rate?: number
}

export interface ConnectionTestResponse {
  ok: boolean
  provider: ProviderName
  model: string
  latency_ms: number
  message: string
  available_models: string[]
}

export function createEmptyResumeData(): ResumeData {
  return {
    contact: {
      full_name: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
    summary: '',
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
  }
}
