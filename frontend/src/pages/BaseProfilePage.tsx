import {
  FileText,
  FileUp,
  Loader2,
  PenLine,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { GuidedProfileInput, LanguagePreference, TemplateId } from '../types'

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500'

const EMPTY_GUIDED: GuidedProfileInput = {
  full_name: '',
  email: '',
  phone: '',
  location: '',
  linkedin: '',
  github: '',
  portfolio: '',
  summary_notes: '',
  experience_notes: '',
  projects_notes: '',
  skills_notes: '',
  education_notes: '',
  certifications_notes: '',
}

export function BaseProfilePage() {
  const { resumes, refreshResumes, setActiveResumeId, setPage, toast } = useApp()
  const [tab, setTab] = useState<'scratch' | 'upload' | 'library'>('scratch')
  const [scratchMode, setScratchMode] = useState<'quick_notes' | 'guided'>('quick_notes')
  const [title, setTitle] = useState('Master Resume')
  const [targetRole, setTargetRole] = useState('')
  const [jd, setJd] = useState('')
  const [quickNotes, setQuickNotes] = useState('')
  const [guided, setGuided] = useState<GuidedProfileInput>(EMPTY_GUIDED)
  const [language, setLanguage] = useState<LanguagePreference>('auto')
  const [templateId, setTemplateId] = useState<TemplateId>('modern')
  const [generating, setGenerating] = useState(false)

  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const masterResumes = resumes.filter((r) => r.is_base)

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (scratchMode === 'quick_notes' && quickNotes.trim().length < 10) {
      toast('Enter a few lines about your background first.', 'info')
      return
    }
    setGenerating(true)
    try {
      const created = await api.generateResume({
        mode: scratchMode,
        title: title.trim() || 'Master Resume',
        target_role: targetRole.trim(),
        job_description: jd.trim(),
        quick_notes: quickNotes.trim(),
        guided: scratchMode === 'guided' ? guided : undefined,
        language,
        template_id: templateId,
      })
      await refreshResumes()
      setActiveResumeId(created.id)
      toast('Generated complete ATS-ready resume!', 'success')
      setPage('studio')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Resume generation failed.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleFile = async (file: File) => {
    setUploadError(null)
    setUploading(true)
    try {
      const created = await api.uploadResume(file, language, templateId)
      await refreshResumes()
      setActiveResumeId(created.id)
      toast(`Parsed "${file.name}" into structured sections!`, 'success')
      setPage('studio')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse uploaded file.'
      setUploadError(msg)
      toast(msg, 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id: number, rTitle: string) => {
    if (!confirm(`Delete "${rTitle}"?`)) return
    try {
      await api.deleteResume(id)
      await refreshResumes()
      toast('Resume deleted.', 'info')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Delete failed.', 'error')
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Base Profile & Master Resume
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Build an ATS-optimized resume from rough notes or a guided form, or upload an existing PDF/DOCX resume.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 w-fit">
        {[
          { id: 'scratch' as const, label: 'Build From Scratch', icon: Sparkles },
          { id: 'upload' as const, label: 'Upload PDF / DOCX', icon: FileUp },
          { id: 'library' as const, label: `Saved Master Resumes (${masterResumes.length})`, icon: FileText },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === id
                ? 'bg-white dark:bg-zinc-800 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* Shared Language & Template Controls */}
      {tab !== 'library' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
              className={inputCls}
            >
              <option value="auto">Auto-detect (English / Bahasa Melayu)</option>
              <option value="en">English</option>
              <option value="ms">Bahasa Melayu</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
              Starting Template
            </label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value as TemplateId)}
              className={inputCls}
            >
              <option value="classic">Classic Executive</option>
              <option value="modern">Modern Clean</option>
              <option value="tech">Tech / Fresh Grad</option>
            </select>
          </div>
        </div>
      )}

      {/* Tab 1: Build From Scratch */}
      {tab === 'scratch' && (
        <form
          onSubmit={handleGenerate}
          className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setScratchMode('quick_notes')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                  scratchMode === 'quick_notes'
                    ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                Quick Notes Dump
              </button>
              <button
                type="button"
                onClick={() => setScratchMode('guided')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                  scratchMode === 'guided'
                    ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                Guided Form
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400 inline-flex items-center gap-1">
              <PenLine className="w-3.5 h-3.5" /> Missing metrics stay as editable [X%] placeholders
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Resume Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Target Role</label>
              <input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Frontend Developer / Data Analyst"
                className={inputCls}
              />
            </div>
          </div>

          {scratchMode === 'quick_notes' ? (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Rough Background Notes (education, roles, projects, tools, achievements)
              </label>
              <textarea
                rows={8}
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder={
                  'Example:\nName: Daniel Tan, KL, daniel@email.com\nStudied BSc CS at UTM (2020-2024, GPA 3.7)\nInterned at PayNet (6 months) working on React & REST APIs\nBuilt a budgeting web app using Next.js, Tailwind, SQL\nSkills: Python, JavaScript, TypeScript, React, SQL, Git'
                }
                className={inputCls}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  className={inputCls}
                  placeholder="Full Name"
                  value={guided.full_name}
                  onChange={(e) => setGuided({ ...guided, full_name: e.target.value })}
                />
                <input
                  className={inputCls}
                  placeholder="Email"
                  value={guided.email}
                  onChange={(e) => setGuided({ ...guided, email: e.target.value })}
                />
                <input
                  className={inputCls}
                  placeholder="Phone"
                  value={guided.phone}
                  onChange={(e) => setGuided({ ...guided, phone: e.target.value })}
                />
                <input
                  className={inputCls}
                  placeholder="Location"
                  value={guided.location}
                  onChange={(e) => setGuided({ ...guided, location: e.target.value })}
                />
              </div>
              <textarea
                rows={3}
                className={inputCls}
                placeholder="Experience notes (company, role, dates, what you built)"
                value={guided.experience_notes}
                onChange={(e) => setGuided({ ...guided, experience_notes: e.target.value })}
              />
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Projects & tech stacks"
                value={guided.projects_notes}
                onChange={(e) => setGuided({ ...guided, projects_notes: e.target.value })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <textarea
                  rows={2}
                  className={inputCls}
                  placeholder="Skills (comma-separated)"
                  value={guided.skills_notes}
                  onChange={(e) => setGuided({ ...guided, skills_notes: e.target.value })}
                />
                <textarea
                  rows={2}
                  className={inputCls}
                  placeholder="Education & Certifications"
                  value={guided.education_notes}
                  onChange={(e) => setGuided({ ...guided, education_notes: e.target.value })}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Target Job Description (optional)
            </label>
            <textarea
              rows={4}
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste a JD to tailor the generated resume immediately..."
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Generating Complete Resume...' : 'Generate Complete Resume'}
          </button>
        </form>
      )}

      {/* Tab 2: Upload PDF/DOCX */}
      {tab === 'upload' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const f = e.dataTransfer.files?.[0]
              if (f) void handleFile(f)
            }}
            onClick={() => !uploading && fileRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-12 text-center transition-colors ${
              dragging
                ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
                : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-teal-400'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleFile(f)
              }}
            />
            {uploading ? (
              <div className="space-y-2">
                <Loader2 className="w-9 h-9 text-teal-600 animate-spin mx-auto" />
                <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                  Extracting & structuring your resume with AI...
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400">This usually takes 5–15 seconds.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-9 h-9 text-teal-600 mx-auto" />
                <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                  Drop your PDF or DOCX resume here, or click to browse
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Supports selectable-text PDF and Word (.docx) files up to 10 MB.
                </p>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-800 dark:text-red-200">
              {uploadError}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Master Resume Library */}
      {tab === 'library' && (
        <div className="space-y-3">
          {masterResumes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
              No master resumes saved yet. Build one from scratch or upload a file.
            </div>
          ) : (
            masterResumes.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{r.title}</div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-2">
                    <span className="uppercase">{r.language}</span>
                    <span>·</span>
                    <span className="capitalize">{r.template_id} template</span>
                    {r.source_filename && (
                      <>
                        <span>·</span>
                        <span className="truncate">{r.source_filename}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setActiveResumeId(r.id)
                      setPage('studio')
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
                  >
                    Open in Studio
                  </button>
                  <button
                    onClick={() => handleDelete(r.id, r.title)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
