import { Download, Eye, EyeOff, FileDown, Printer, ZoomIn, ZoomOut } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/client'
import { useApp } from '../../context/AppContext'
import type { ResumeData, TemplateId } from '../../types'
import { TemplateClassic } from './TemplateClassic'
import { TemplateModern } from './TemplateModern'
import { TemplateTech } from './TemplateTech'

const TEMPLATES: { id: TemplateId; label: string }[] = [
  { id: 'classic', label: 'Classic Executive' },
  { id: 'modern', label: 'Modern Clean' },
  { id: 'tech', label: 'Tech / Fresh Grad' },
]

export function LivePreview({
  resumeId,
  data,
  templateId,
  onTemplateChange,
  targetRole = '',
}: {
  resumeId: number | null
  data: ResumeData
  templateId: TemplateId
  onTemplateChange: (t: TemplateId) => void
  targetRole?: string
}) {
  const { toast } = useApp()
  const [zoom, setZoom] = useState(0.76)
  const [highlightPlaceholders, setHighlightPlaceholders] = useState(true)
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null)

  const hasPlaceholders = JSON.stringify(data).match(/\[[^\]\n]{1,40}\]/) !== null

  const handleExport = async (kind: 'pdf' | 'docx') => {
    if (!resumeId) {
      toast('Save the resume first before exporting.', 'info')
      return
    }
    setExporting(kind)
    try {
      if (kind === 'pdf') {
        await api.downloadResumePdf(resumeId, templateId, targetRole)
      } else {
        await api.downloadResumeDocx(resumeId, templateId, targetRole)
      }
      toast(`Downloaded clean ${kind.toUpperCase()} resume!`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed.', 'error')
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-100/90 dark:bg-zinc-950/90 border-l border-slate-200 dark:border-zinc-800">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => onTemplateChange(t.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                templateId === t.id
                  ? 'bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {hasPlaceholders && (
            <button
              onClick={() => setHighlightPlaceholders((h) => !h)}
              title="Toggle highlight on editable [placeholders]"
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                highlightPlaceholders
                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                  : 'bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
              }`}
            >
              {highlightPlaceholders ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">[X%]</span>
            </button>
          )}
          <div className="flex items-center border border-slate-200 dark:border-zinc-700 rounded-lg overflow-hidden bg-white dark:bg-zinc-800">
            <button
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.08).toFixed(2))))}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono text-slate-600 dark:text-zinc-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.08).toFixed(2))))}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={() => window.print()}
            title="Print A4"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleExport('docx')}
            disabled={exporting !== null}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 disabled:opacity-60"
          >
            <FileDown className="w-3.5 h-3.5" />
            {exporting === 'docx' ? '...' : 'DOCX'}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
          </button>
        </div>
      </div>

      {/* Live A4 Sheet */}
      <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
        <div
          style={{
            width: `${210 * zoom}mm`,
            minHeight: `${297 * zoom}mm`,
          }}
          className="relative transition-all"
        >
          <div
            id="a4-print-root"
            style={{
              width: '210mm',
              minHeight: '297mm',
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className="bg-white shadow-xl border border-slate-200 rounded-sm overflow-hidden"
          >
            {templateId === 'classic' && (
              <TemplateClassic data={data} highlightPlaceholders={highlightPlaceholders} />
            )}
            {templateId === 'modern' && (
              <TemplateModern data={data} highlightPlaceholders={highlightPlaceholders} />
            )}
            {templateId === 'tech' && (
              <TemplateTech data={data} highlightPlaceholders={highlightPlaceholders} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
