import { Design, Extras } from '../components/resume/DesignPanel'
import { styleFor } from '../components/resume/design'
import { BarChart3, Edit3, Loader2, Save, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { ATSPanel } from '../components/resume/ATSPanel'
import { DiffViewer } from '../components/resume/DiffViewer'
import { LivePreview } from '../components/resume/LivePreview'
import { ResumeForm } from '../components/resume/ResumeForm'
import { useApp } from '../context/AppContext'
import {
  type ATSReport,
  type BulletSuggestion,
  type LanguageCode,
  type ResumeData,
  type TailorResult,
  type TemplateId,
  type WorkspaceDetail,
  createEmptyResumeData,
} from '../types'

export function ResumeStudio() {
  const {
    resumes,
    workspaces,
    activeResumeId,
    setActiveResumeId,
    activeWorkspaceId,
    setActiveWorkspaceId,
    refreshResumes,
    refreshWorkspaces,
    setPage,
    toast,
  } = useApp()

  const [leftTab, setLeftTab] = useState<'editor' | 'design' | 'ats' | 'tailor'>('editor')
  const [resumeData, setResumeData] = useState<ResumeData>(createEmptyResumeData())
  const [resumeTitle, setResumeTitle] = useState('Untitled Resume')
  const [templateId, setTemplateId] = useState<TemplateId>('modern')
  const [language, setLanguage] = useState<LanguageCode>('en')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const [workspaceDetail, setWorkspaceDetail] = useState<WorkspaceDetail | null>(null)
  const [atsReport, setAtsReport] = useState<ATSReport | null>(null)
  const [atsLoading, setAtsLoading] = useState(false)
  const [tailorResult, setTailorResult] = useState<TailorResult | null>(null)
  const [tailorLoading, setTailorLoading] = useState(false)
  const [applyingTailor, setApplyingTailor] = useState(false)

  const change = (next: ResumeData) => {
    setResumeData(next)
    setDirty(true)
  }
  const bm = language === 'ms'
  // Pick initial resume if none selected
  useEffect(() => {
    if (!activeResumeId && resumes.length > 0) {
      setActiveResumeId(resumes[0].id)
    }
  }, [activeResumeId, resumes, setActiveResumeId])

  // Load active resume record
  useEffect(() => {
    if (!activeResumeId) return
    const rec = resumes.find((r) => r.id === activeResumeId)
    if (rec) {
      setResumeData({ ...rec.content, style_config: styleFor(rec.content, rec.template_id) })
      setTailorResult(null)
      setResumeTitle(rec.title)
      setTemplateId(rec.template_id)
      setLanguage(rec.language)
      setDirty(false)
    }
  }, [activeResumeId, resumes])

  // Load workspace detail when activeWorkspaceId changes
  useEffect(() => {
    if (!activeWorkspaceId) {
      setWorkspaceDetail(null)
      setAtsReport(null)
      setTailorResult(null)
      return
    }
    let cancelled = false
    api
      .getWorkspace(activeWorkspaceId)
      .then((detail) => {
        if (!cancelled) {
          setWorkspaceDetail(detail)
          setAtsReport(detail.ats_report)
          setTailorResult(null)
        }
      })
      .catch(() => {
        if (!cancelled) setWorkspaceDetail(null)
      })
    return () => {
      cancelled = true
    }
  }, [activeWorkspaceId])

  const handleSave = async () => {
    if (!activeResumeId) {
      setSaving(true)
      try {
        const created = await api.createResume({
          title: resumeTitle,
          template_id: templateId,
          language,
          content: resumeData,
        })
        await refreshResumes()
        setActiveResumeId(created.id)
        setDirty(false)
        toast('Resume saved!', 'success')
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Save failed.', 'error')
      } finally {
        setSaving(false)
      }
      return
    }
    setSaving(true)
    try {
      await api.updateResume(activeResumeId, {
        title: resumeTitle,
        template_id: templateId,
        language,
        content: resumeData,
      })
      await refreshResumes()
      setDirty(false)
      toast('Changes saved!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Save failed.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAnalyzeATS = async () => {
    if (!activeWorkspaceId) return
    setAtsLoading(true)
    try {
      if (dirty && activeResumeId) await handleSave()
      const report = await api.analyzeATS(activeWorkspaceId, activeResumeId, 'auto')
      setAtsReport(report)
      await refreshWorkspaces()
      toast(`ATS Match Score: ${report.overall_score}%`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'ATS scan failed.', 'error')
    } finally {
      setAtsLoading(false)
    }
  }

  const handleTailor = async () => {
    if (!activeWorkspaceId) return
    setLeftTab('tailor')
    setTailorLoading(true)
    try {
      const res = await api.tailorResume(
        activeWorkspaceId,
        activeResumeId ?? workspaceDetail?.base_resume_id ?? null,
        'auto',
      )
      setTailorResult(res)
      toast('Tailored diff ready for review!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Auto-Tailor failed.', 'error')
    } finally {
      setTailorLoading(false)
    }
  }

  const handleApplyTailor = async (merged: ResumeData, newReport: ATSReport | null) => {
    if (!activeWorkspaceId) return
    setApplyingTailor(true)
    try {
      const updatedWs = await api.applyTailor(activeWorkspaceId, {
        tailored_resume: merged,
        ats_report: newReport,
        template_id: templateId,
        language: newReport?.detected_language || language,
      })
      await Promise.all([refreshResumes(), refreshWorkspaces()])
      setWorkspaceDetail(updatedWs)
      if (updatedWs.ats_report) setAtsReport(updatedWs.ats_report)
      if (updatedWs.tailored_resume_id) setActiveResumeId(updatedWs.tailored_resume_id)
      setResumeData(merged)
      setDirty(false)
      setTailorResult(null)
      setLeftTab('editor')
      toast('Applied tailored changes! Review any highlighted [X%] placeholders.', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not apply tailored changes.', 'error')
    } finally {
      setApplyingTailor(false)
    }
  }

  const handleApplySuggestion = (s: BulletSuggestion) => {
    const next: ResumeData = JSON.parse(JSON.stringify(resumeData)) as ResumeData
    let applied = false
    for (const exp of next.experience) {
      const idx = exp.bullets.findIndex((b) => b.trim() === s.original.trim())
      if (idx >= 0) {
        exp.bullets[idx] = s.suggested
        applied = true
        break
      }
    }
    if (!applied) {
      for (const proj of next.projects) {
        const idx = proj.bullets.findIndex((b) => b.trim() === s.original.trim())
        if (idx >= 0) {
          proj.bullets[idx] = s.suggested
          applied = true
          break
        }
      }
    }
    if (applied) {
      setResumeData(next)
      setDirty(true)
      toast('Applied bullet upgrade — remember to save!', 'success')
    } else if (next.experience.length > 0) {
      next.experience[0].bullets.push(s.suggested)
      setResumeData(next)
      setDirty(true)
      toast('Added suggested bullet to first experience role.', 'info')
    }
  }

  if (resumes.length === 0 && !activeResumeId) {
    return (
      <div className="max-w-lg mx-auto p-12 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">No Resume Loaded Yet</h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Build a resume from scratch, upload a PDF/DOCX, or load the sample demo from the dashboard.
        </p>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => setPage('profile')}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700"
          >
            Build / Upload Resume
          </button>
          <button
            onClick={() => setPage('dashboard')}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-zinc-700"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col lg:flex-row h-full overflow-auto">
      {/* Left Pane: Controls + Editor / ATS / Auto-Tailor */}
      <div className="no-print w-full lg:w-[48%] xl:w-[46%] flex flex-col border-r border-slate-200 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-950 shrink-0 h-[75%] lg:h-full overflow-hidden">
        {/* Top Selector Bar */}
        <div className="px-4 py-3 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <select
                value={activeResumeId ?? ''}
                onChange={(e) => setActiveResumeId(e.target.value ? Number(e.target.value) : null)}
                className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-zinc-100 min-w-0 max-w-[230px] truncate"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.is_base ? '★ ' : ''}
                    {r.title}
                  </option>
                ))}
              </select>

              <select
                value={activeWorkspaceId ?? ''}
                onChange={(e) => setActiveWorkspaceId(e.target.value ? Number(e.target.value) : null)}
                className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-200 min-w-0 max-w-[210px] truncate"
              >
                <option value="">{bm ? 'Tiada padanan JD' : 'No JD Paired'}</option>
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    JD: {w.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                dirty
                  ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-200'
              }`}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {dirty ? (bm ? 'Simpan*' : 'Save*') : bm ? 'Disimpan' : 'Saved'}
            </button>
          </div>

          <div className="flex justify-end text-xs gap-2 items-center">
            <select
              aria-label="Resume language"
              className="bg-transparent"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as LanguageCode)
                setDirty(true)
              }}
            >
              <option value="en">English</option>
              <option value="ms">Bahasa Melayu</option>
            </select>
          </div>
          {/* Sub-tabs */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
            <button
              onClick={() => setLeftTab('editor')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                leftTab === 'editor'
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" /> {bm ? 'Penyunting' : 'Editor'}
            </button>
            <button
              onClick={() => setLeftTab('design')}
              className={
                'flex-1 py-1.5 text-xs rounded-md ' +
                (leftTab === 'design' ? 'bg-white text-teal-700 shadow-sm' : '')
              }
            >
              {bm ? 'Reka bentuk' : 'Design'}
            </button>
            <button
              onClick={() => setLeftTab('ats')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                leftTab === 'ats'
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> {bm ? 'Skor ATS' : 'ATS Score'}
              {atsReport && (
                <span className="px-1.5 py-0.2 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200 text-[10px] font-bold">
                  {atsReport.overall_score}%
                </span>
              )}
            </button>
            <button
              onClick={() => setLeftTab('tailor')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                leftTab === 'tailor'
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> {bm ? 'Suai automatik' : 'Auto-Tailor'}
            </button>
          </div>
        </div>

        {/* Scrollable Left Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {leftTab === 'editor' && (
            <ResumeForm
              resumeId={activeResumeId}
              data={resumeData}
              onChange={(next) => {
                setResumeData(next)
                setDirty(true)
              }}
              language={language}
              jobDescription={workspaceDetail?.job_description || ''}
            />
          )}
          {leftTab === 'editor' && <Extras data={resumeData} language={language} change={change} />}
          {leftTab === 'design' && <Design data={resumeData} language={language} change={change} />}
          {leftTab === 'ats' && (
            <ATSPanel
              report={atsReport}
              loading={atsLoading}
              hasJD={Boolean(workspaceDetail?.job_description?.trim())}
              onAnalyze={handleAnalyzeATS}
              onApplySuggestion={handleApplySuggestion}
              onStartTailor={handleTailor}
            />
          )}
          {leftTab === 'tailor' && (
            <DiffViewer
              originalResume={resumeData}
              tailorResult={tailorResult}
              loading={tailorLoading}
              applying={applyingTailor}
              onGenerateTailor={handleTailor}
              onApplyMerged={handleApplyTailor}
            />
          )}
        </div>
      </div>

      {/* Right Pane: Live A4 Preview */}
      <div className="lg:flex-1 shrink-0 h-full min-w-0 overflow-hidden">
        <LivePreview
          data={resumeData}
          bm={bm}
          templateId={templateId}
          targetRole={workspaceDetail?.role_title || ''}
        />
      </div>
    </div>
  )
}
