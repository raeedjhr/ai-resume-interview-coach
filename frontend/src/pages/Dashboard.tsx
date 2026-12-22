import {
  AlertCircle,
  Briefcase,
  FileText,
  Loader2,
  Mail,
  Mic,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'

export function Dashboard() {
  const {
    workspaces,
    resumes,
    settings,
    setPage,
    refreshWorkspaces,
    refreshResumes,
    openWorkspaceInStudio,
    openWorkspaceInCoverLetter,
    openWorkspaceInInterview,
    toast,
  } = useApp()

  const [showNewModal, setShowNewModal] = useState(false)
  const [company, setCompany] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [jd, setJd] = useState('')
  const [baseResumeId, setBaseResumeId] = useState<number | ''>('')
  const [creating, setCreating] = useState(false)
  const [seeding, setSeeding] = useState(false)

  const baseResumes = resumes.filter((r) => r.is_base)

  const handleLoadDemo = async () => {
    setSeeding(true)
    try {
      const res = await api.seedDemo()
      await Promise.all([refreshWorkspaces(), refreshResumes()])
      toast(res.message, res.already_seeded ? 'info' : 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed to load demo data.', 'error')
    } finally {
      setSeeding(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleTitle.trim() && !company.trim()) {
      toast('Enter a role title or company name.', 'info')
      return
    }
    setCreating(true)
    try {
      const created = await api.createWorkspace({
        company: company.trim(),
        role_title: roleTitle.trim(),
        job_description: jd.trim(),
        base_resume_id: baseResumeId === '' ? null : Number(baseResumeId),
      })
      await refreshWorkspaces()
      setShowNewModal(false)
      setCompany('')
      setRoleTitle('')
      setJd('')
      toast(`Created workspace: ${created.title}`, 'success')
      openWorkspaceInStudio(created.id, created.base_resume_id)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create workspace.', 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: number, title: string) => {
    if (!confirm(`Delete workspace "${title}" and its tailored versions?`)) return
    try {
      await api.deleteWorkspace(id)
      await Promise.all([refreshWorkspaces(), refreshResumes()])
      toast('Workspace deleted.', 'info')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Delete failed.', 'error')
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Job Workspaces
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Each workspace tracks one application: Job Description, ATS Score, Tailored Resume, Cover Letter & Mock Interviews.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleLoadDemo}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-teal-400 disabled:opacity-60"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-teal-600" />}
            Load Sample Demo
          </button>
          <button
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Job Workspace
          </button>
        </div>
      </div>

      {/* API Setup Banner */}
      {settings && !settings.is_configured && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Connect an AI Provider to Unlock Generation & Coaching
              </div>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                Add a Gemini API key, OpenAI API key, or point to local Ollama in Settings. You can still load the sample demo anytime!
              </p>
            </div>
          </div>
          <button
            onClick={() => setPage('settings')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shrink-0"
          >
            Configure AI Settings
          </button>
        </div>
      )}

      {/* Workspace Cards */}
      {workspaces.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/50 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Start your first job application workspace
            </h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
              Create a master resume from scratch or upload a PDF/DOCX, or click <strong>Load Sample Demo</strong> to explore
              both English (Grab) and Bahasa Melayu (Petronas) workspaces right away.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              onClick={handleLoadDemo}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
            >
              <Sparkles className="w-3.5 h-3.5" /> Load Sample Demo
            </button>
            <button
              onClick={() => setPage('profile')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200"
            >
              Build or Upload Resume
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workspaces.map((ws) => (
            <div
              key={ws.id}
              className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-teal-400/80 dark:hover:border-teal-700 transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {ws.title}
                      </h3>
                      {ws.is_demo && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                          DEMO
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-2">
                      <span>{ws.company || 'Target Company'}</span>
                      <span>·</span>
                      <span className="uppercase font-medium text-teal-600 dark:text-teal-400">
                        {ws.detected_language}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(ws.id, ws.title)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 transition-opacity"
                    title="Delete workspace"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Metrics row */}
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold border ${
                      ws.ats_score === null
                        ? 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                        : ws.ats_score >= 80
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                    }`}
                  >
                    ATS: {ws.ats_score !== null ? `${ws.ats_score}%` : 'Pending'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700">
                    {ws.has_tailored_resume ? 'Tailored ✓' : 'Draft'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700">
                    {ws.has_cover_letter ? 'Cover Letter ✓' : 'No Letter'}
                  </span>
                  {ws.interview_count > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800">
                      Interview: {ws.latest_interview_score !== null ? `${ws.latest_interview_score}/100` : `${ws.interview_count} run`}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  onClick={() => openWorkspaceInStudio(ws.id, ws.tailored_resume_id || ws.base_resume_id)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-teal-50 text-teal-700 hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-950"
                >
                  <FileText className="w-3.5 h-3.5" /> Studio
                </button>
                <button
                  onClick={() => openWorkspaceInCoverLetter(ws.id)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Mail className="w-3.5 h-3.5" /> Letter
                </button>
                <button
                  onClick={() => openWorkspaceInInterview(ws.id)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Mic className="w-3.5 h-3.5" /> Coach
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Workspace Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">New Job Workspace</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Role Title</label>
                <input
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Frontend Developer"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Company</label>
                <input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Grab"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {baseResumes.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  Starting Master Resume
                </label>
                <select
                  value={baseResumeId}
                  onChange={(e) => setBaseResumeId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="">Latest Master Resume</option>
                  {baseResumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Job Description (English or Bahasa Melayu — auto-detected)
              </label>
              <textarea
                rows={7}
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the full job posting here for instant ATS scoring, Auto-Tailor, Cover Letter, and tailored Mock Interviews..."
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-60"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Create & Open Studio
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
