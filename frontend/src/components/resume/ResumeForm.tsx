import { labels } from './design'
import {
  ChevronDown,
  ChevronRight,
  Languages,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/client'
import { useApp } from '../../context/AppContext'
import type { AssistAction, LanguageCode, ResumeData } from '../../types'

function newItemId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500'

function AssistButtons({
  busyKey,
  myKey,
  language,
  onRun,
}: {
  busyKey: string | null
  myKey: string
  language: LanguageCode
  onRun: (action: AssistAction) => void
}) {
  const isBusy = busyKey === myKey
  const translateAction: AssistAction = language === 'ms' ? 'translate_ms_en' : 'translate_en_ms'
  const translateLabel = language === 'ms' ? 'BM → EN' : 'EN → BM'

  const btnCls =
    'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-300 disabled:opacity-50 transition-colors'

  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
      {isBusy ? (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-teal-600 dark:text-teal-400">
          <Loader2 className="w-3 h-3 animate-spin" /> Polishing with AI...
        </span>
      ) : (
        <>
          <button type="button" disabled={!!busyKey} onClick={() => onRun('strengthen')} className={btnCls}>
            <Sparkles className="w-3 h-3" /> {language === 'ms' ? 'Mantapkan' : 'Make Stronger'}
          </button>
          <button type="button" disabled={!!busyKey} onClick={() => onRun('shorten')} className={btnCls}>
            <Wand2 className="w-3 h-3" /> {language === 'ms' ? 'Ringkaskan' : 'Shorten'}
          </button>
          <button type="button" disabled={!!busyKey} onClick={() => onRun('quantify')} className={btnCls}>
            {language === 'ms' ? '% Ukur Impak' : '% Quantify Impact'}
          </button>
          <button
            type="button"
            disabled={!!busyKey}
            onClick={() => onRun(translateAction)}
            className={btnCls}
          >
            <Languages className="w-3 h-3" /> {translateLabel}
          </button>
        </>
      )}
    </div>
  )
}

export function ResumeForm({
  resumeId,
  data,
  onChange,
  language,
  jobDescription = '',
}: {
  resumeId: number | null
  data: ResumeData
  onChange: (next: ResumeData) => void
  language: LanguageCode
  jobDescription?: string
}) {
  const { toast } = useApp()
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    contact: true,
    summary: true,
    experience: true,
    projects: false,
    skills: true,
    education: false,
    certifications: false,
  })
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [undoSnapshot, setUndoSnapshot] = useState<ResumeData | null>(null)

  const toggle = (key: string) => setOpenSections((s) => ({ ...s, [key]: !s[key] }))

  const runAssist = async (
    key: string,
    sectionType: string,
    action: AssistAction,
    content: string | string[],
    apply: (result: string | string[]) => void,
  ) => {
    if (!resumeId) {
      toast('Save the resume first to use AI Assist.', 'info')
      return
    }
    setBusyKey(key)
    try {
      const res = await api.assistSection(resumeId, {
        action,
        section_type: sectionType,
        content,
        job_description: jobDescription,
        language,
      })
      setUndoSnapshot(JSON.parse(JSON.stringify(data)) as ResumeData)
      apply(res.improved_content)
      toast(
        res.placeholders_added.length > 0
          ? `Updated! Review placeholders: ${res.placeholders_added.join(', ')}`
          : res.explanation || 'Section polished with AI!',
        'success',
      )
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI assist failed.', 'error')
    } finally {
      setBusyKey(null)
    }
  }

  const sectionHeader = (key: string, title: string, count?: number, onAdd?: () => void) => (
    <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 dark:bg-zinc-800/60 border-b border-slate-200/70 dark:border-zinc-700/70 rounded-t-xl">
      <button
        type="button"
        onClick={() => toggle(key)}
        className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-100"
      >
        {openSections[key] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        {language === 'ms' ? (key === 'contact' ? 'Maklumat Hubungan' : labels[key]?.[1] || title) : title}
        {count !== undefined && (
          <span className="text-[11px] font-normal px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300">
            {count}
          </span>
        )}
      </button>
      {onAdd && (
        <button
          type="button"
          onClick={() => {
            setOpenSections((s) => ({ ...s, [key]: true }))
            onAdd()
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
        >
          <Plus className="w-3.5 h-3.5" /> {language === 'ms' ? 'Tambah' : 'Add'}
        </button>
      )}
    </div>
  )

  return (
    <div className="space-y-3.5 pb-10">
      {undoSnapshot && (
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-xs">
          <span className="text-teal-800 dark:text-teal-200">
            {language === 'ms' ? 'Suntingan AI digunakan.' : 'Last AI rewrite applied.'}
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(undoSnapshot)
              setUndoSnapshot(null)
              toast('Reverted last AI rewrite.', 'info')
            }}
            className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
          >
            <Undo2 className="w-3.5 h-3.5" /> {language === 'ms' ? 'Buat asal' : 'Undo'}
          </button>
        </div>
      )}

      {/* Contact */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('contact', 'Contact Information')}
        {openSections.contact && (
          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {language === 'ms' ? 'Nama Penuh' : 'Full Name'}
              </label>
              <input
                className={inputCls}
                value={data.contact.full_name}
                onChange={(e) =>
                  onChange({ ...data, contact: { ...data.contact, full_name: e.target.value } })
                }
                placeholder="Aisyah Rahman"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {language === 'ms' ? 'Jawatan Sasaran' : 'Target Headline'}
              </label>
              <input
                className={inputCls}
                value={data.contact.headline}
                onChange={(e) =>
                  onChange({ ...data, contact: { ...data.contact, headline: e.target.value } })
                }
                placeholder="Frontend Software Engineer"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {language === 'ms' ? 'E-mel' : 'Email'}
              </label>
              <input
                className={inputCls}
                value={data.contact.email}
                onChange={(e) => onChange({ ...data, contact: { ...data.contact, email: e.target.value } })}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {language === 'ms' ? 'Telefon' : 'Phone'}
              </label>
              <input
                className={inputCls}
                value={data.contact.phone}
                onChange={(e) => onChange({ ...data, contact: { ...data.contact, phone: e.target.value } })}
                placeholder="+60 12-345 6789"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {language === 'ms' ? 'Lokasi' : 'Location'}
              </label>
              <input
                className={inputCls}
                value={data.contact.location}
                onChange={(e) =>
                  onChange({ ...data, contact: { ...data.contact, location: e.target.value } })
                }
                placeholder="Kuala Lumpur, Malaysia"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">LinkedIn</label>
              <input
                className={inputCls}
                value={data.contact.linkedin}
                onChange={(e) =>
                  onChange({ ...data, contact: { ...data.contact, linkedin: e.target.value } })
                }
                placeholder="linkedin.com/in/yourname"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">GitHub</label>
              <input
                className={inputCls}
                value={data.contact.github}
                onChange={(e) => onChange({ ...data, contact: { ...data.contact, github: e.target.value } })}
                placeholder="github.com/yourname"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Portfolio</label>
              <input
                className={inputCls}
                value={data.contact.portfolio}
                onChange={(e) =>
                  onChange({ ...data, contact: { ...data.contact, portfolio: e.target.value } })
                }
                placeholder="yourname.dev"
              />
            </div>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('summary', 'Professional Summary')}
        {openSections.summary && (
          <div className="p-3.5">
            <textarea
              rows={4}
              className={inputCls}
              value={data.summary}
              onChange={(e) => onChange({ ...data, summary: e.target.value })}
              placeholder={
                language === 'ms'
                  ? 'Ringkaskan profil anda dalam 2–3 ayat...'
                  : 'Write a concise 2–3 sentence pitch tailored to your target role...'
              }
            />
            <AssistButtons
              busyKey={busyKey}
              myKey="summary"
              language={language}
              onRun={(action) =>
                runAssist('summary', 'summary', action, data.summary, (res) => {
                  onChange({ ...data, summary: Array.isArray(res) ? res.join(' ') : res })
                })
              }
            />
          </div>
        )}
      </div>

      {/* Experience */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('experience', 'Experience', data.experience.length, () =>
          onChange({
            ...data,
            experience: [
              ...data.experience,
              {
                id: newItemId('exp'),
                company: '',
                role: '',
                location: '',
                start_date: '',
                end_date: '',
                is_current: false,
                bullets: [''],
              },
            ],
          }),
        )}
        {openSections.experience && (
          <div className="p-3.5 space-y-4">
            {data.experience.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {language === 'ms'
                  ? 'Klik + Tambah untuk memasukkan pengalaman.'
                  : 'No experience added yet. Click + Add above.'}
              </p>
            )}
            {data.experience.map((exp, idx) => {
              const updateExp = (patch: Partial<typeof exp>) => {
                const next = [...data.experience]
                next[idx] = { ...exp, ...patch }
                onChange({ ...data, experience: next })
              }
              return (
                <div
                  key={exp.id}
                  className="p-3 rounded-lg border border-slate-200/80 dark:border-zinc-700/70 bg-slate-50/40 dark:bg-zinc-800/30 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200 truncate">
                      {exp.role || exp.company || `Role #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...data, experience: data.experience.filter((_, i) => i !== idx) })
                      }
                      className="text-slate-400 hover:text-red-500 p-1"
                      title="Remove role"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Jawatan' : 'Role / Job Title'}
                      value={exp.role}
                      onChange={(e) => updateExp({ role: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Syarikat' : 'Company'}
                      value={exp.company}
                      onChange={(e) => updateExp({ company: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Mula (cth. Jan 2023)' : 'Start (e.g. Jan 2023)'}
                      value={exp.start_date}
                      onChange={(e) => updateExp({ start_date: e.target.value })}
                    />
                    <div className="flex items-center gap-2">
                      <input
                        className={inputCls}
                        placeholder={language === 'ms' ? 'Tamat (cth. Kini)' : 'End (e.g. Present)'}
                        disabled={exp.is_current}
                        value={exp.is_current ? 'Present' : exp.end_date}
                        onChange={(e) => updateExp({ end_date: e.target.value })}
                      />
                      <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={exp.is_current}
                          onChange={(e) => updateExp({ is_current: e.target.checked })}
                        />
                        {language === 'ms' ? 'Semasa' : 'Current'}
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                      {language === 'ms' ? 'Pencapaian (satu setiap baris)' : 'Impact Bullets (one per line)'}
                    </label>
                    <textarea
                      rows={4}
                      className={inputCls}
                      value={exp.bullets.join('\n')}
                      onChange={(e) => updateExp({ bullets: e.target.value.split('\n') })}
                      placeholder="Built responsive checkout flow in React & TypeScript..."
                    />
                    <AssistButtons
                      busyKey={busyKey}
                      myKey={`exp_${exp.id}`}
                      language={language}
                      onRun={(action) =>
                        runAssist(
                          `exp_${exp.id}`,
                          'experience_bullets',
                          action,
                          exp.bullets.filter((b) => b.trim()),
                          (res) => updateExp({ bullets: Array.isArray(res) ? res : res.split('\n') }),
                        )
                      }
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Projects */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('projects', 'Projects', data.projects.length, () =>
          onChange({
            ...data,
            projects: [
              ...data.projects,
              { id: newItemId('proj'), name: '', role: '', tech_stack: [], url: '', date: '', bullets: [''] },
            ],
          }),
        )}
        {openSections.projects && (
          <div className="p-3.5 space-y-4">
            {data.projects.map((proj, idx) => {
              const updateProj = (patch: Partial<typeof proj>) => {
                const next = [...data.projects]
                next[idx] = { ...proj, ...patch }
                onChange({ ...data, projects: next })
              }
              return (
                <div
                  key={proj.id}
                  className="p-3 rounded-lg border border-slate-200/80 dark:border-zinc-700/70 bg-slate-50/40 dark:bg-zinc-800/30 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {proj.name || `Project #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...data, projects: data.projects.filter((_, i) => i !== idx) })
                      }
                      className="text-slate-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Nama projek' : 'Project Name'}
                      value={proj.name}
                      onChange={(e) => updateProj({ name: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Tahun / Tarikh' : 'Year / Date'}
                      value={proj.date}
                      onChange={(e) => updateProj({ date: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="URL"
                      value={proj.url}
                      onChange={(e) => updateProj({ url: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Peranan' : 'Role'}
                      value={proj.role}
                      onChange={(e) => updateProj({ role: e.target.value })}
                    />
                    <input
                      className={`${inputCls} sm:col-span-2`}
                      placeholder="Tech stack (comma-separated: React, TypeScript, FastAPI)"
                      value={proj.tech_stack.join(', ')}
                      onChange={(e) =>
                        updateProj({
                          tech_stack: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder={
                      language === 'ms'
                        ? 'Hasil utama (satu setiap baris)'
                        : 'Key outcomes (one bullet per line)'
                    }
                    value={proj.bullets.join('\n')}
                    onChange={(e) => updateProj({ bullets: e.target.value.split('\n') })}
                  />
                  <AssistButtons
                    busyKey={busyKey}
                    myKey={`proj_${proj.id}`}
                    language={language}
                    onRun={(action) =>
                      runAssist(
                        `proj_${proj.id}`,
                        'project_bullets',
                        action,
                        proj.bullets.filter((b) => b.trim()),
                        (res) => updateProj({ bullets: Array.isArray(res) ? res : res.split('\n') }),
                      )
                    }
                  />
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Skills */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('skills', 'Skills', data.skills.length, () =>
          onChange({
            ...data,
            skills: [...data.skills, { id: newItemId('skill'), category: '', items: [] }],
          }),
        )}
        {openSections.skills && (
          <div className="p-3.5 space-y-2.5">
            {data.skills.map((cat, idx) => {
              const updateCat = (patch: Partial<typeof cat>) => {
                const next = [...data.skills]
                next[idx] = { ...cat, ...patch }
                onChange({ ...data, skills: next })
              }
              return (
                <div key={cat.id} className="grid grid-cols-[130px_1fr_auto] gap-2 items-center">
                  <input
                    className={inputCls}
                    placeholder={language === 'ms' ? 'Kategori' : 'Category'}
                    value={cat.category}
                    onChange={(e) => updateCat({ category: e.target.value })}
                  />
                  <input
                    className={inputCls}
                    placeholder="React, TypeScript, Tailwind..."
                    value={cat.items.join(', ')}
                    onChange={(e) =>
                      updateCat({
                        items: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ ...data, skills: data.skills.filter((_, i) => i !== idx) })}
                    className="p-1.5 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Education */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('education', 'Education', data.education.length, () =>
          onChange({
            ...data,
            education: [
              ...data.education,
              {
                id: newItemId('edu'),
                institution: '',
                degree: '',
                field_of_study: '',
                location: '',
                start_date: '',
                end_date: '',
                gpa: '',
                highlights: [],
              },
            ],
          }),
        )}
        {openSections.education && (
          <div className="p-3.5 space-y-3">
            {data.education.map((edu, idx) => {
              const updateEdu = (patch: Partial<typeof edu>) => {
                const next = [...data.education]
                next[idx] = { ...edu, ...patch }
                onChange({ ...data, education: next })
              }
              return (
                <div
                  key={edu.id}
                  className="p-3 rounded-lg border border-slate-200/80 dark:border-zinc-700 space-y-2"
                >
                  <div className="flex justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {edu.institution || `Education #${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...data, education: data.education.filter((_, i) => i !== idx) })
                      }
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Institusi' : 'Institution'}
                      value={edu.institution}
                      onChange={(e) => updateEdu({ institution: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={
                        language === 'ms'
                          ? 'Kelayakan (cth. SPM, STPM, Ijazah)'
                          : 'Degree (e.g. BSc Computer Science)'
                      }
                      value={edu.degree}
                      onChange={(e) => updateEdu({ degree: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Tarikh mula' : 'Start date'}
                      value={edu.start_date}
                      onChange={(e) => updateEdu({ start_date: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="CGPA"
                      value={edu.gpa}
                      onChange={(e) => updateEdu({ gpa: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Tarikh tamat' : 'End date'}
                      value={edu.end_date}
                      onChange={(e) => updateEdu({ end_date: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder={language === 'ms' ? 'Bidang pengajian' : 'Field of study'}
                      value={edu.field_of_study}
                      onChange={(e) => updateEdu({ field_of_study: e.target.value })}
                    />
                    <textarea
                      className={inputCls}
                      placeholder={
                        language === 'ms' ? 'MUET, SPM / STPM, pencapaian' : 'MUET, SPM / STPM, highlights'
                      }
                      value={edu.highlights.join('\n')}
                      onChange={(e) => updateEdu({ highlights: e.target.value.split('\n') })}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Certifications */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 overflow-hidden">
        {sectionHeader('certifications', 'Certifications', data.certifications.length, () =>
          onChange({
            ...data,
            certifications: [
              ...data.certifications,
              { id: newItemId('cert'), name: '', issuer: '', date: '', credential_url: '' },
            ],
          }),
        )}
        {openSections.certifications && (
          <div className="p-3.5 space-y-2">
            {data.certifications.map((cert, idx) => {
              const updateCert = (patch: Partial<typeof cert>) => {
                const next = [...data.certifications]
                next[idx] = { ...cert, ...patch }
                onChange({ ...data, certifications: next })
              }
              return (
                <div key={cert.id} className="grid grid-cols-[1fr_110px_70px_auto] gap-2 items-center">
                  <input
                    className={inputCls}
                    placeholder={language === 'ms' ? 'Nama sijil' : 'Certification Name'}
                    value={cert.name}
                    onChange={(e) => updateCert({ name: e.target.value })}
                  />
                  <input
                    className={inputCls}
                    placeholder={language === 'ms' ? 'Penganjur' : 'Issuer'}
                    value={cert.issuer}
                    onChange={(e) => updateCert({ issuer: e.target.value })}
                  />
                  <input
                    className={inputCls}
                    placeholder={language === 'ms' ? 'Tahun' : 'Year'}
                    value={cert.date}
                    onChange={(e) => updateCert({ date: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ ...data, certifications: data.certifications.filter((_, i) => i !== idx) })
                    }
                    className="p-1 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
