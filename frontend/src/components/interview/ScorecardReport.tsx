import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import type { InterviewSession } from '../../types'

function CategoryBar({ label, value }: { label: string; value: number }) {
  const color = value >= 80 ? 'bg-emerald-500' : value >= 65 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="font-medium text-slate-600 dark:text-zinc-300">{label}</span>
        <span className="font-semibold text-slate-900 dark:text-zinc-100">{value}/100</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

export function ScorecardReport({
  session,
  retrying,
  onRetryWeak,
  onBackToSetup,
}: {
  session: InterviewSession
  retrying: boolean
  onRetryWeak: (questions: string[]) => void
  onBackToSetup: () => void
}) {
  const sc = session.scorecard
  const [openIdx, setOpenIdx] = useState<number | null>(0)

  if (!sc) return null

  const badgeTone =
    sc.overall_score >= 82
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      : sc.overall_score >= 68
      ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
      : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            onClick={onBackToSetup}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 mb-1"
          >
            ← Back to Interview Coach
          </button>
          <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">{session.title}</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Post-Interview Readiness Scorecard · {session.interview_type.toUpperCase()} · {session.difficulty}
          </p>
        </div>

        {sc.weak_question_prompts.length > 0 && (
          <button
            onClick={() => onRetryWeak(sc.weak_question_prompts)}
            disabled={retrying}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
          >
            {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
            Retry Weak Questions ({sc.weak_question_prompts.length})
          </button>
        )}
      </div>

      {/* Overall Score & Breakdown */}
      <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-center shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="w-28 h-28 rounded-full border-8 border-teal-500/20 bg-teal-50/40 dark:bg-teal-950/30 flex flex-col items-center justify-center">
            <Award className="w-5 h-5 text-teal-600 dark:text-teal-400 mb-0.5" />
            <span className="text-3xl font-bold text-slate-900 dark:text-zinc-100">{sc.overall_score}</span>
            <span className="text-[10px] text-slate-500 dark:text-zinc-400">out of 100</span>
          </div>
          <span className={`mt-3 px-3 py-1 rounded-full text-xs font-semibold border ${badgeTone}`}>
            {sc.readiness_label}
          </span>
        </div>

        <div className="space-y-3">
          <CategoryBar label="Relevance to JD & Role" value={sc.categories.relevance} />
          <CategoryBar label="STAR Structure" value={sc.categories.star_structure} />
          <CategoryBar label="Clarity & Conciseness" value={sc.categories.clarity} />
          <CategoryBar label="Role / Technical Depth" value={sc.categories.role_depth} />
          <CategoryBar label="Communication" value={sc.categories.communication} />
        </div>
      </div>

      {sc.executive_summary && (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 p-4 text-sm text-slate-700 dark:text-zinc-200 leading-relaxed">
          {sc.executive_summary}
        </div>
      )}

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" /> Top Strengths
          </div>
          <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-zinc-200 space-y-1">
            {sc.top_strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/25 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <TrendingUp className="w-4 h-4" /> Priority Improvements
          </div>
          <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-zinc-200 space-y-1">
            {sc.priority_improvements.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Per-question Coaching */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Per-Question Coaching & Model Answers</h3>
        {sc.question_evaluations.map((ev, idx) => {
          const isOpen = openIdx === idx
          const isWeak = ev.score < 75
          return (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
            >
              <button
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-zinc-800/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-bold shrink-0 ${
                      isWeak
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    }`}
                  >
                    {ev.score}
                  </span>
                  <span className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                    Q{ev.question_number}: {ev.question}
                  </span>
                </div>
                {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-zinc-800 space-y-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-500 dark:text-zinc-400 uppercase text-[10px] mb-1">
                      Your Answer
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/70 p-3 text-slate-800 dark:text-zinc-200 whitespace-pre-wrap">
                      {ev.user_answer || '(No answer recorded)'}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Strengths</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-zinc-300">
                        {ev.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Areas to Improve</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-zinc-300">
                        {ev.improvements.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {ev.model_answer && (
                    <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/70 p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300 mb-1">
                        <Sparkles className="w-3.5 h-3.5" /> Personalized Model Answer (Grounded in Your Resume)
                      </div>
                      <p className="text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                        {ev.model_answer}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
