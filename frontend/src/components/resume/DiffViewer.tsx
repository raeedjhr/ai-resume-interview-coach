import { Check, CheckCheck, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ResumeData, SectionDiff, TailorResult } from '../../types'

function buildMergedResume(
  original: ResumeData,
  tailored: ResumeData,
  diffs: SectionDiff[],
  acceptedIds: Set<string>,
): ResumeData {
  // The editor owns design, photo, private fields and manual proficiency ratings.
  const skills = tailored.skills.map((skill) => ({
    ...skill,
    proficiency: original.skills.find((old) => old.id === skill.id || old.category === skill.category)
      ?.proficiency,
  }))
  if (diffs.length > 0 && acceptedIds.size === diffs.length) {
    return {
      ...original,
      summary: tailored.summary,
      contact: { ...original.contact, headline: tailored.contact.headline },
      skills,
      experience: tailored.experience,
      projects: tailored.projects,
      education: tailored.education,
      certifications: tailored.certifications,
    }
  }
  const merged: ResumeData = JSON.parse(JSON.stringify(original)) as ResumeData
  for (const diff of diffs) {
    if (!acceptedIds.has(diff.id)) continue
    if (diff.section === 'summary') {
      merged.summary = tailored.summary
    } else if (diff.section === 'experience') {
      const tExp = tailored.experience.find((e) => e.id === diff.item_id)
      const oIdx = merged.experience.findIndex((e) => e.id === diff.item_id)
      if (tExp && oIdx >= 0) merged.experience[oIdx] = tExp
    } else if (diff.section === 'projects') {
      const tProj = tailored.projects.find((p) => p.id === diff.item_id)
      const oIdx = merged.projects.findIndex((p) => p.id === diff.item_id)
      if (tProj && oIdx >= 0) merged.projects[oIdx] = tProj
    } else if (diff.section === 'skills') {
      merged.skills = skills
    } else if (diff.section === 'contact' || diff.section === 'headline') {
      merged.contact.headline = tailored.contact.headline
    }
  }
  return merged
}

export function DiffViewer({
  originalResume,
  tailorResult,
  loading,
  applying,
  onGenerateTailor,
  onApplyMerged,
}: {
  originalResume: ResumeData
  tailorResult: TailorResult | null
  loading: boolean
  applying: boolean
  onGenerateTailor: () => void
  onApplyMerged: (merged: ResumeData, newReport: TailorResult['new_ats_report'] | null) => void
}) {
  const [decisions, setDecisions] = useState<Record<string, 'accept' | 'reject'>>({})

  useEffect(() => {
    if (tailorResult) {
      const init: Record<string, 'accept' | 'reject'> = {}
      tailorResult.section_diffs.forEach((d) => {
        init[d.id] = 'accept'
      })
      setDecisions(init)
    }
  }, [tailorResult])

  if (!tailorResult) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center space-y-3">
        <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            One-Click Anti-Hallucination Auto-Tailor
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-md mx-auto leading-relaxed">
            Rewrites your summary, experience, projects, and skills to match the Job Description—never
            inventing fake companies, dates, or degrees. Missing metrics become editable{' '}
            <span className="placeholder-chip text-[11px]">[X%]</span> placeholders.
          </p>
        </div>
        <button
          onClick={onGenerateTailor}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? 'Tailoring Resume...' : 'Auto-Tailor Entire Resume'}
        </button>
      </div>
    )
  }

  const acceptedIds = new Set(
    tailorResult.section_diffs.filter((d) => decisions[d.id] !== 'reject').map((d) => d.id),
  )

  return (
    <div className="space-y-4 pb-10">
      {/* Header banner */}
      <div className="rounded-xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/40 p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-teal-900 dark:text-teal-200">
            Projected ATS Score: {tailorResult.new_ats_report.overall_score}%
          </div>
          <div className="text-[11px] text-teal-700 dark:text-teal-300">
            {acceptedIds.size} of {tailorResult.section_diffs.length} changes accepted
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const all: Record<string, 'accept' | 'reject'> = {}
              tailorResult.section_diffs.forEach((d) => (all[d.id] = 'accept'))
              setDecisions(all)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-zinc-900 border border-teal-200 dark:border-teal-700 text-teal-700 dark:text-teal-300"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Accept All
          </button>
          <button
            onClick={() => {
              const merged = buildMergedResume(
                originalResume,
                tailorResult.tailored_resume,
                tailorResult.section_diffs,
                acceptedIds,
              )
              onApplyMerged(merged, acceptedIds.size > 0 ? tailorResult.new_ats_report : null)
            }}
            disabled={applying || acceptedIds.size === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-60"
          >
            {applying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Apply Accepted
          </button>
        </div>
      </div>

      {/* Anti-hallucination notes */}
      {tailorResult.anti_hallucination_notes.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <ShieldCheck className="w-4 h-4" /> Anti-Hallucination & Truthfulness Check
          </div>
          <ul className="list-disc pl-5 text-[11px] text-amber-900/90 dark:text-amber-200/90 space-y-0.5">
            {tailorResult.anti_hallucination_notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Diff Cards */}
      <div className="space-y-3">
        {tailorResult.section_diffs.map((diff) => {
          const accepted = decisions[diff.id] !== 'reject'
          return (
            <div
              key={diff.id}
              className={`rounded-xl border p-3.5 space-y-2 transition-opacity ${
                accepted
                  ? 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                  : 'border-slate-200/60 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/40 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mr-2">
                    {diff.section}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                    {diff.label}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setDecisions((p) => ({ ...p, [diff.id]: 'accept' }))}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border ${
                      accepted
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : 'text-slate-500 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    <Check className="w-3 h-3" /> Accept
                  </button>
                  <button
                    onClick={() => setDecisions((p) => ({ ...p, [diff.id]: 'reject' }))}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border ${
                      !accepted
                        ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : 'text-slate-500 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    <X className="w-3 h-3" /> Reject
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs">
                <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/50 p-2.5 text-rose-900 dark:text-rose-200 whitespace-pre-wrap">
                  <div className="text-[10px] font-semibold uppercase text-rose-600 dark:text-rose-400 mb-0.5">
                    Before
                  </div>
                  {diff.before || '(empty)'}
                </div>
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 p-2.5 text-emerald-900 dark:text-emerald-200 whitespace-pre-wrap">
                  <div className="text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400 mb-0.5">
                    After (Tailored)
                  </div>
                  {diff.after}
                </div>
              </div>

              {(diff.reason || diff.placeholders_added.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                  <span>{diff.reason}</span>
                  {diff.placeholders_added.length > 0 && (
                    <span className="placeholder-chip text-[10px]">
                      Confirm: {diff.placeholders_added.join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <button
        onClick={onGenerateTailor}
        disabled={loading}
        className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
      >
        {loading && <Loader2 className="w-3 h-3 animate-spin" />} Regenerate fresh tailoring
      </button>
    </div>
  )
}
