import { Award, Clock, History, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { ChatInterface } from '../components/interview/ChatInterface'
import { InterviewSetup } from '../components/interview/InterviewSetup'
import { ScorecardReport } from '../components/interview/ScorecardReport'
import { useApp } from '../context/AppContext'
import type {
  InterviewDifficulty,
  InterviewMode,
  InterviewSession,
  InterviewType,
  LanguagePreference,
} from '../types'

export function InterviewCoach() {
  const {
    workspaces,
    resumes,
    settings,
    activeWorkspaceId,
    setActiveWorkspaceId,
    refreshWorkspaces,
    toast,
  } = useApp()

  const [resumeId, setResumeId] = useState<number | null>(null)
  const [interviewType, setInterviewType] = useState<InterviewType>('mixed')
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('standard')
  const [length, setLength] = useState<number>(5)
  const [mode, setMode] = useState<InterviewMode>('text')
  const [language, setLanguage] = useState<LanguagePreference>('auto')

  const [history, setHistory] = useState<InterviewSession[]>([])
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null)
  const [starting, setStarting] = useState(false)
  const [retrying, setRetrying] = useState(false)

  const loadHistory = async () => {
    try {
      const list = await api.listInterviews(activeWorkspaceId ?? undefined)
      setHistory(list)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    void loadHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId])

  const handleStart = async () => {
    setStarting(true)
    try {
      const session = await api.startInterview({
        workspace_id: activeWorkspaceId,
        resume_id: resumeId,
        interview_type: interviewType,
        difficulty,
        target_question_count: length,
        mode,
        language,
      })
      setActiveSession(session)
      await loadHistory()
      await refreshWorkspaces()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start mock interview.', 'error')
    } finally {
      setStarting(false)
    }
  }

  const handleRetryWeak = async (weakQuestions: string[]) => {
    setRetrying(true)
    try {
      const session = await api.startInterview({
        workspace_id: activeSession?.workspace_id ?? activeWorkspaceId,
        resume_id: activeSession?.resume_id ?? resumeId,
        interview_type: activeSession?.interview_type ?? interviewType,
        difficulty: activeSession?.difficulty ?? difficulty,
        target_question_count: weakQuestions.length,
        mode: activeSession?.mode ?? mode,
        language: activeSession?.language ?? language,
        retry_questions: weakQuestions,
      })
      setActiveSession(session)
      await loadHistory()
      toast(`Started retry session with ${weakQuestions.length} weak question(s).`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Retry session failed to start.', 'error')
    } finally {
      setRetrying(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.deleteInterview(id)
      setHistory((prev) => prev.filter((s) => s.id !== id))
      if (activeSession?.id === id) setActiveSession(null)
      await refreshWorkspaces()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Delete failed.', 'error')
    }
  }

  if (activeSession && activeSession.status === 'completed' && activeSession.scorecard) {
    return (
      <div className="max-w-5xl mx-auto p-6 lg:p-8">
        <ScorecardReport
          session={activeSession}
          retrying={retrying}
          onRetryWeak={handleRetryWeak}
          onBackToSetup={() => {
            setActiveSession(null)
            void loadHistory()
          }}
        />
      </div>
    )
  }

  if (activeSession) {
    return (
      <div className="max-w-4xl mx-auto p-4 lg:p-6">
        <ChatInterface
          session={activeSession}
          voiceRate={settings?.voice_rate ?? 1.0}
          initialAutoSpeak={settings?.voice_auto_speak ?? true}
          onSessionUpdate={(updated) => {
            setActiveSession(updated)
            setHistory((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
            if (updated.status === 'completed') void refreshWorkspaces()
          }}
          onBackToSetup={() => {
            setActiveSession(null)
            void loadHistory()
          }}
        />
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          AI Mock Interview Coach
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Practice in Text or Voice mode with dynamic follow-up probing, hints, bilingual EN/BM support, and STAR scorecards.
        </p>
      </div>

      <InterviewSetup
        workspaces={workspaces}
        resumes={resumes}
        workspaceId={activeWorkspaceId}
        setWorkspaceId={setActiveWorkspaceId}
        resumeId={resumeId}
        setResumeId={setResumeId}
        interviewType={interviewType}
        setInterviewType={setInterviewType}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        length={length}
        setLength={setLength}
        mode={mode}
        setMode={setMode}
        language={language}
        setLanguage={setLanguage}
        starting={starting}
        onStart={handleStart}
      />

      {/* Interview History */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">
          <History className="w-4 h-4 text-teal-600" />
          Recent Practice Sessions {history.length > 0 && `(${history.length})`}
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
            No mock interview sessions recorded yet for this selection.
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{s.title}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                    <span className="uppercase">{s.interview_type}</span>
                    <span>·</span>
                    <span className="capitalize">{s.difficulty}</span>
                    <span>·</span>
                    <span className="uppercase">{s.language}</span>
                    <span>·</span>
                    <span>{s.mode}</span>
                    {s.overall_score !== null ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <Award className="w-3 h-3" /> {s.overall_score}/100
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Clock className="w-3 h-3" /> In Progress
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveSession(s)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300"
                  >
                    {s.status === 'completed' ? 'View Scorecard' : 'Resume'}
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
