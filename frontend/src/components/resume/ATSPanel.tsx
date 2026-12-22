import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import type { ATSReport, BulletSuggestion } from '../../types'

function ScoreRing({ score }: { score: number }) {
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference
  const color = score >= 80 ? '#059669' : score >= 65 ? '#d97706' : '#dc2626'

  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-200 dark:text-zinc-800" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{score}%</span>
        <span className="text-[10px] font-medium text-slate-500 dark:text-zinc-400">ATS Match</span>
      </div>
    </div>
  )
}

function MetricBar({ label, value }: { label: string; value: number }) {
  const barColor = value >= 80 ? 'bg-emerald-500' : value >= 65 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600 dark:text-zinc-300 font-medium">{label}</span>
        <span className="font-semibold text-slate-900 dark:text-zinc-100">{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

export function ATSPanel({
  report,
  loading,
  hasJD,
  onAnalyze,
  onApplySuggestion,
  onStartTailor,
}: {
  report: ATSReport | null
  loading: boolean
  hasJD: boolean
  onAnalyze: () => void
  onApplySuggestion: (suggestion: BulletSuggestion) => void
  onStartTailor: () => void
}) {
  if (!hasJD) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-6 text-center space-y-2">
        <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">No Job Description Paired</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Select or create a Job Workspace with a pasted Job Description to run ATS scoring and Auto-Tailor.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <button
          onClick={onAnalyze}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {report ? 'Re-Run ATS Scan' : 'Run ATS Match Score'}
        </button>
        <button
          onClick={onStartTailor}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5" /> Auto-Tailor Entire Resume
        </button>
      </div>

      {!report && !loading && (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
          Click <strong>Run ATS Match Score</strong> to see keyword gaps, section breakdown, and actionable bullet rewrites.
        </div>
      )}

      {report && (
        <>
          {/* Score Overview */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-col sm:flex-row items-center gap-5">
            <ScoreRing score={report.overall_score} />
            <div className="flex-1 w-full space-y-2.5">
              <MetricBar label="Keyword Match" value={report.breakdown.keyword_match} />
              <MetricBar label="Experience Alignment" value={report.breakdown.experience_alignment} />
              <MetricBar label="Impact & Metrics" value={report.breakdown.impact_metrics} />
              <MetricBar label="Formatting & Clarity" value={report.breakdown.formatting_clarity} />
            </div>
          </div>

          {report.summary_feedback && (
            <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/70 px-4 py-3 text-xs text-slate-700 dark:text-zinc-200 leading-relaxed">
              {report.summary_feedback}
            </div>
          )}

          {/* Keywords */}
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" /> Matched Keywords ({report.matched_keywords.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {report.matched_keywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2">
                <AlertTriangle className="w-3.5 h-3.5" /> Missing / Weak Keywords ({report.missing_keywords.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {report.missing_keywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Bullet Suggestions */}
          {report.bullet_suggestions.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Actionable Bullet Upgrades
              </h3>
              {report.bullet_suggestions.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-zinc-200">
                      {s.item_label || s.section}
                    </span>
                    <button
                      onClick={() => onApplySuggestion(s)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                    >
                      Apply <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/60 px-2.5 py-2 text-rose-900 dark:text-rose-200">
                    <span className="font-semibold text-[10px] uppercase mr-1">Before:</span>
                    {s.original}
                  </div>
                  <div className="text-xs rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/60 px-2.5 py-2 text-emerald-900 dark:text-emerald-200">
                    <span className="font-semibold text-[10px] uppercase mr-1">After:</span>
                    {s.suggested}
                  </div>
                  {s.reason && <p className="text-[11px] text-slate-500 dark:text-zinc-400">{s.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
