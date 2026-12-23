import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useApp } from '../../context/AppContext'
import type { ResumeData, TemplateId } from '../../types'
import { ResumeRenderer } from './ResumeRenderer'
import { margins, paperSize, plain, styleFor, two } from './design'
import { portrait } from './photo'
export function LivePreview({
  data,
  templateId,
  bm,
  targetRole = '',
}: {
  data: ResumeData
  templateId: TemplateId
  bm: boolean
  targetRole?: string
}) {
  const { toast } = useApp()
  const [zoom, setZoom] = useState(0.76),
    [highlight, setHighlight] = useState(true),
    [ats, setAts] = useState(false)
  const [image, setImage] = useState(''),
    [pages, setPages] = useState(1)
  const ref = useRef<HTMLDivElement>(null)
  const visual = styleFor(data, templateId)
  const s = ats ? plain(visual) : visual
  const [w, h] = paperSize(s),
    m = margins[s.margin]
  const visualOnly =
    two(visual) ||
    visual.photo ||
    visual.skills === 'proficiency-bars' ||
    ['formal-table', 'split-grid'].includes(visual.layout) ||
    visual.icons
  const src = data.photo_data_url
  const cfg = data.style_config
  useEffect(() => {
    let ignore = false
    if (!src || !cfg?.photo) {
      setImage('')
      return
    }
    portrait(src, cfg)
      .then((v) => {
        if (!ignore) setImage(v)
      })
      .catch(() => {
        if (!ignore) setImage('')
      })
    return () => {
      ignore = true
    }
  }, [src, cfg])
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(([r]) =>
      setPages(Math.max(1, Math.ceil((r.contentRect.height - 0.5) / (((h - 2 * m) * 96) / 25.4)))),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [h, m])
  useEffect(() => {
    const restore = () => setAts(false)
    window.addEventListener('afterprint', restore)
    return () => window.removeEventListener('afterprint', restore)
  }, [])
  async function print(clean: boolean) {
    if (!clean && src && visual.photo) {
      const ready = await portrait(src, visual)
      flushSync(() => setImage(ready))
    }
    await document.fonts.ready
    flushSync(() => setAts(clean))
    try {
      await Promise.all(Array.from(ref.current!.querySelectorAll('img')).map((img) => img.decode()))
      window.print()
    } finally {
      setAts(false)
    }
  }
  async function word(clean: boolean) {
    try {
      const { exportResumeDocxBrowser } = await import('../../api/staticDocs')
      await exportResumeDocxBrowser(data, templateId, targetRole, bm ? 'ms' : 'en', clean)
    } catch {
      toast(bm ? 'Eksport gagal' : 'Export failed', 'error')
    }
  }
  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-zinc-950">
      <div className="cc-tools no-print bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-700">
        <span className={visualOnly ? 'text-amber-700 bg-amber-50' : 'text-emerald-800 bg-emerald-50'}>
          {visualOnly
            ? bm
              ? 'Visual / Hantar terus'
              : 'Visual / Direct-Send'
            : bm
              ? 'Mesra ATS'
              : 'ATS-Safe'}
        </span>
        <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.3, zoom - 0.08))}>−</button>
        {Math.round(zoom * 100)}%<button aria-label="Zoom in" onClick={() => setZoom(Math.min(1.5, zoom + 0.08))}>+</button>
        <button aria-label="Highlight placeholders" aria-pressed={highlight} onClick={() => setHighlight(!highlight)}>
          [X%]
        </button>
        <button onClick={() => word(false)}>DOCX</button>
        <button className="cc-primary" onClick={() => print(false)}>
          {bm ? 'Cetak' : 'Print'} / PDF
        </button>
        <button onClick={() => print(true)}>{bm ? 'Salinan ATS' : 'Export ATS-Plain Copy'} · PDF</button>
        <button onClick={() => word(true)}>{bm ? 'Salinan ATS' : 'ATS-Plain'} · DOCX</button>
      </div>
      <style>{'@media print { @page { size: ' + s.paper + '; margin: ' + m + 'mm; } }'}</style>
      <div className="overflow-auto flex-1 p-4">
        <div className="mx-auto relative" style={{ width: w * zoom + 'mm' }}>
          <div
            id="a4-print-root"
            ref={ref}
            className="bg-white shadow-lg relative"
            style={{ zoom, width: w + 'mm', minHeight: h + 'mm', padding: m + 'mm' }}
          >
            <ResumeRenderer data={data} s={s} bm={bm} image={image} highlight={highlight} />
            {Array.from({ length: pages - 1 }, (_, i) => (
              <div
                key={i}
                className="no-print absolute left-0 right-0 border-t border-dashed border-teal-600 text-right text-xs text-teal-700"
                style={{ top: m + (i + 1) * (h - 2 * m) + 'mm' }}
              >
                <span className="bg-teal-50">
                  {bm ? 'Halaman' : 'Page'} {i + 1} / {i + 2}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
