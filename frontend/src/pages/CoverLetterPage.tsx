import { Check, Copy, Download, FileDown, Loader2, Save, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { CoverLetterRecord, CoverLetterTone, LanguagePreference } from '../types'

const TONES: { id: CoverLetterTone; label: string; desc: string }[] = [
  { id: 'professional', label: 'Professional', desc: 'Polished & executive' },
  { id: 'confident', label: 'Confident', desc: 'Bold & impact-driven' },
  { id: 'startup_friendly', label: 'Startup / Friendly', desc: 'Warm & builder-minded' },
]

export function CoverLetterPage() {
  const { workspaces, activeWorkspaceId, setActiveWorkspaceId, refreshWorkspaces, toast } = useApp()
  const [tone, setTone] = useState<CoverLetterTone>('professional')
  const [language, setLanguage] = useState<LanguagePreference>('auto')
  const [extraNotes, setExtraNotes] = useState('')
  const [letters, setLetters] = useState<CoverLetterRecord[]>([])
  const [activeLetter, setActiveLetter] = useState<CoverLetterRecord | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!activeWorkspaceId && workspaces.length > 0) {
      setActiveWorkspaceId(workspaces[0].id)
    }
  }, [activeWorkspaceId, workspaces, setActiveWorkspaceId])

  useEffect(() => {
    if (!activeWorkspaceId) {
      setLetters([])
      setActiveLetter(null)
      setSubject('')
      setBody('')
      return
    }
    api
      .listCoverLetters(activeWorkspaceId)
      .then((list) => {
        setLetters(list)
        if (list.length > 0) {
          setActiveLetter(list[0])
          setSubject(list[0].subject)
          setBody(list[0].body)
          setTone(list[0].tone)
        } else {
          setActiveLetter(null)
          setSubject('')
          setBody('')
        }
      })
      .catch(() => {})
  }, [activeWorkspaceId])

  const handleGenerate = async () => {
    if (!activeWorkspaceId) {
      toast('Select a Job Workspace first.', 'info')
      return
    }
    setGenerating(true)
    try {
      const created = await api.generateCoverLetter({
        workspace_id: activeWorkspaceId,
        tone,
        language,
        extra_notes: extraNotes,
      })
      setLetters((prev) => [created, ...prev])
      setActiveLetter(created)
      setSubject(created.subject)
      setBody(created.body)
      await refreshWorkspaces()
      toast('Generated tailored Cover Letter!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Generation failed.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleSave = async () => {
    if (!activeLetter) return
    setSaving(true)
    try {
      const updated = await api.updateCoverLetter(activeLetter.id, { subject, body, tone })
      setActiveLetter(updated)
      setLetters((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
      toast('Cover letter saved!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Save failed.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(`${subject ? `Subject: ${subject}\n\n` : ''}${body}`)
    setCopied(true)
    toast('Copied to clipboard!', 'success')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="max-w-5xl mx-auto p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Tailored Cover Letter
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Generate a natural, role-specific cover letter grounded in your resume and paired Job Description.
        </p>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Job Workspace</label>
            <select
              value={activeWorkspaceId ?? ''}
              onChange={(e) => setActiveWorkspaceId(e.target.value ? Number(e.target.value) : null)}
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">Select workspace...</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.title} ({ws.detected_language.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="auto">Auto-detect from JD</option>
              <option value="en">English</option>
              <option value="ms">Bahasa Melayu</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">Tone</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTone(t.id)}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  tone === t.id
                    ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50'
                    : 'border-slate-200 dark:border-zinc-700 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{t.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Optional Notes (e.g. referral name, relocation note)
            </label>
            <input
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Mention why you admire their product or a specific team..."
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating || !activeWorkspaceId}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60 shrink-0"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Writing Letter...' : 'Generate Cover Letter'}
          </button>
        </div>
      </div>

      {/* Editor */}
      {activeLetter && (
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50 dark:bg-zinc-800/50 border-b border-slate-200 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              {letters.length > 1 && (
                <select
                  value={activeLetter.id}
                  onChange={(e) => {
                    const found = letters.find((l) => l.id === Number(e.target.value))
                    if (found) {
                      setActiveLetter(found)
                      setSubject(found.subject)
                      setBody(found.body)
                    }
                  }}
                  className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs"
                >
                  {letters.map((l, idx) => (
                    <option key={l.id} value={l.id}>
                      Draft #{letters.length - idx} ({l.tone}, {l.language.toUpperCase()})
                    </option>
                  ))}
                </select>
              )}
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 uppercase">
                {activeLetter.language} · {activeLetter.tone.replace('_', ' ')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
              <button
                onClick={() => api.downloadCoverLetterDocx(activeLetter.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <FileDown className="w-3.5 h-3.5" /> DOCX
              </button>
              <button
                onClick={() => api.downloadCoverLetterPdf(activeLetter.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save
              </button>
            </div>
          </div>

          <div className="p-5 space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Subject Line
              </label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">Body</label>
              <textarea
                rows={15}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-4 py-3 text-sm leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
