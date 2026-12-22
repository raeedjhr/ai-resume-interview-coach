import { Loader2, MessageSquare, Mic, Play } from 'lucide-react'
import type {
  InterviewDifficulty,
  InterviewMode,
  InterviewType,
  LanguagePreference,
  ResumeRecord,
  WorkspaceSummary,
} from '../../types'

const INTERVIEW_TYPES: { id: InterviewType; label: string; desc: string }[] = [
  { id: 'hr', label: 'HR Screening', desc: 'Motivation, fit & background' },
  { id: 'behavioral', label: 'Behavioral (STAR)', desc: 'Past stories & impact' },
  { id: 'technical', label: 'Technical / Role', desc: 'Depth, craft & trade-offs' },
  { id: 'mixed', label: 'Mixed Loop', desc: 'Balanced realistic interview' },
]

const DIFFICULTIES: { id: InterviewDifficulty; label: string }[] = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'standard', label: 'Standard' },
  { id: 'tough', label: 'Tough' },
]

const LENGTHS = [5, 8, 12]

export function InterviewSetup({
  workspaces,
  resumes,
  workspaceId,
  setWorkspaceId,
  resumeId,
  setResumeId,
  interviewType,
  setInterviewType,
  difficulty,
  setDifficulty,
  length,
  setLength,
  mode,
  setMode,
  language,
  setLanguage,
  starting,
  onStart,
}: {
  workspaces: WorkspaceSummary[]
  resumes: ResumeRecord[]
  workspaceId: number | null
  setWorkspaceId: (id: number | null) => void
  resumeId: number | null
  setResumeId: (id: number | null) => void
  interviewType: InterviewType
  setInterviewType: (v: InterviewType) => void
  difficulty: InterviewDifficulty
  setDifficulty: (v: InterviewDifficulty) => void
  length: number
  setLength: (v: number) => void
  mode: InterviewMode
  setMode: (v: InterviewMode) => void
  language: LanguagePreference
  setLanguage: (v: LanguagePreference) => void
  starting: boolean
  onStart: () => void
}) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">Configure Mock Interview</h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          Questions dynamically reference your actual projects, experience, and target Job Description.
        </p>
      </div>

      {/* Context */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
            Target Job Workspace
          </label>
          <select
            value={workspaceId ?? ''}
            onChange={(e) => setWorkspaceId(e.target.value ? Number(e.target.value) : null)}
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100"
          >
            <option value="">General Practice (no JD)</option>
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.title} ({ws.detected_language.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Resume Context</label>
          <select
            value={resumeId ?? ''}
            onChange={(e) => setResumeId(e.target.value ? Number(e.target.value) : null)}
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100"
          >
            <option value="">Auto-select workspace / latest resume</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Type */}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-2">Interview Type</label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {INTERVIEW_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setInterviewType(t.id)}
              className={`text-left p-3 rounded-xl border transition-all ${
                interviewType === t.id
                  ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50 ring-1 ring-teal-500/40'
                  : 'border-slate-200 dark:border-zinc-700 hover:border-slate-300 dark:hover:border-zinc-600'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{t.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">{t.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Difficulty, Length, Mode, Language */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">Difficulty</label>
          <div className="flex gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDifficulty(d.id)}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  difficulty === d.id
                    ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">Length</label>
          <div className="flex gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
            {LENGTHS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLength(n)}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  length === n
                    ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {n} Qs
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">Mode</label>
          <div className="flex gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium ${
                mode === 'text'
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Text
            </button>
            <button
              type="button"
              onClick={() => setMode('voice')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium ${
                mode === 'voice'
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> Voice
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">Language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs text-slate-900 dark:text-zinc-100 h-[34px]"
          >
            <option value="auto">Auto-detect from JD</option>
            <option value="en">English</option>
            <option value="ms">Bahasa Melayu</option>
          </select>
        </div>
      </div>

      <div className="pt-1">
        <button
          onClick={onStart}
          disabled={starting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
        >
          {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {starting ? 'Preparing Question 1...' : 'Start Mock Interview'}
        </button>
      </div>
    </div>
  )
}
