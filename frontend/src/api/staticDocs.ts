import {contrast} from '../components/resume/design'
import {
  join,
  plain,
  sections,
  styleFor,
  paperSize,
  margins,
  sizes,
  photoSize,
  two,
  leading,
  type Section,
} from '../components/resume/design'
import { portrait } from '../components/resume/photo'
import { contactParts } from '../components/resume/PlaceholderText'
import { ImageRun, Table, TableRow, TableCell, WidthType, TableBorders, VerticalAlign } from 'docx'
import { AlignmentType, Document, Packer, Paragraph, TextRun } from 'docx'
import JSZip from 'jszip'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { ResumeData, TemplateId } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

export function sanitizeFilename(fullName: string, role: string, docType: string, ext: string): string {
  const clean = (raw: string) => (raw.match(/[A-Za-z0-9]+/g) || []).slice(0, 4).join('_')
  const parts = [clean(fullName), clean(role), clean(docType)].filter(Boolean)
  return `${parts.length ? parts.join('_') : 'Document'}.${ext.replace(/^\./, '')}`
}

export async function extractTextFromBrowserFile(file: File): Promise<string> {
  const name = (file.name || '').toLowerCase()
  const buffer = await file.arrayBuffer()

  if (name.endsWith('.docx')) {
    const zip = await JSZip.loadAsync(buffer)
    const xmlEntry = zip.file('word/document.xml')
    if (!xmlEntry) {
      throw new Error(
        'Could not read DOCX contents. Please ensure it is a valid Microsoft Word (.docx) file.',
      )
    }
    const xmlStr = await xmlEntry.async('string')
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml')
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'))
    const lines = paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagName('w:t'))
          .map((t) => t.textContent || '')
          .join('')
          .trim(),
      )
      .filter(Boolean)
    const text = lines.join('\n')
    if ((text.match(/[A-Za-z0-9]/g) || []).length < 20) {
      throw new Error('The uploaded DOCX did not contain enough readable text.')
    }
    return text
  }

  if (name.endsWith('.pdf')) {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      const line = content.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (line) pages.push(line)
    }
    const combined = pages.join('\n\n')
    const alnumCount = (combined.match(/[A-Za-z0-9]/g) || []).length
    if (doc.numPages > 0 && alnumCount < 40) {
      throw new Error(
        'This PDF appears to be scanned or image-only (no selectable text found). Please upload a text-based PDF/DOCX or paste your details in "Build From Scratch".',
      )
    }
    return combined
  }

  throw new Error('Unsupported file type. Please upload a .pdf or .docx resume.')
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function exportResumeDocxBrowser(
  data: ResumeData,
  templateId: TemplateId,
  targetRole = '',
  language: 'ms' | 'en' = 'en',
  ats = false,
) {
  const visual = styleFor(data, templateId),
    s = ats ? plain(visual) : visual
  const [w, h] = paperSize(s).map((n) => Math.round((n * 1440) / 25.4)),
    margin = Math.round((margins[s.margin] * 1440) / 25.4),
    width = w - 2 * margin
  const accent = s.accent.slice(1),
    size = sizes[s.size] * 2
  type Content = (Paragraph | Table)[]
  function line(text: string, bold = false, head = 0, center = false, color?: string) {
    return new Paragraph({
      alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT,
      keepNext: !!head,
      spacing: { before: head ? s.gap * 12 : 0, after: 36, line: Math.round(240 * leading[s.line]) },
      children: [
        new TextRun({
          text,
          bold,
          color: color || (head ? accent : '192536'),
          font: s.font,
          size: head || size,
        }),
      ],
    })
  }
  function table(cells: Content[], widths: number[], border = false, fill: string[] = []) {
    return new Table({
      width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
      columnWidths: widths,
      borders: border ? undefined : TableBorders.NONE,
      rows: [
        new TableRow({
          children: cells.map(
            (children, i) =>
              new TableCell({
                children,
                verticalAlign: VerticalAlign.TOP,
                width: { size: widths[i], type: WidthType.DXA },
                shading: fill[i] ? { fill: fill[i] } : undefined,
                margins: { left: 90, right: 90, top: 60, bottom: 60 },
              }),
          ),
        }),
      ],
    })
  }
  const c = data.contact,
    center = s.align === 'center',
    banner = s.layout === 'top-banner',
    inverse = banner ? contrast(s.accent) : undefined
  const name = [
    line(c.full_name, true, size * 2, center, inverse),
    line(c.headline, false, 0, center, inverse),
  ]
  const contact = contactParts(c)
  const headerWidth =
    width -
    (s.photo &&
    data.photo_data_url &&
    s.position !== 'top-center' &&
    !(s.position === 'sidebar-top' && two(s))
      ? photoSize(s)[0] * 15 + 390
      : 0)
  const header: Content =
    s.align === 'split'
      ? [
          table(
            [name, contact.map((a) => line(a, false, 0, false, inverse))],
            [Math.floor(headerWidth * 0.53), Math.ceil(headerWidth * 0.47)],
            false,
            banner ? [accent, accent] : [],
          ),
        ]
      : [...name, line(contact.join(' | '), false, 0, center, inverse)]
  const side: Content = [],
    body: Content = []
  let first: Content = header
  if (s.photo && data.photo_data_url) {
    const url = await portrait(data.photo_data_url, s),
      [pw, ph] = photoSize(s)
    const image = new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new ImageRun({
          type: 'png',
          data: Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0)),
          transformation: { width: pw, height: Math.round(ph) },
        }),
      ],
    })
    if (s.position === 'sidebar-top' && two(s)) side.push(image)
    else if (s.position === 'top-center') first = [image, ...header]
    else {
      const l = s.position === 'top-left',
        p = pw * 15 + 210
      first = [
        table(
          l ? [[image], [...header, new Paragraph('')]] : [[...header, new Paragraph('')], [image]],
          l ? [p, width - p] : [width - p, p],
          false,
          banner ? [accent, accent] : [],
        ),
      ]
    }
  }
  const children: Content =
    banner && !(first[0] instanceof Table)
      ? [table([[...first, new Paragraph('')]], [width], false, [accent])]
      : first
  function add(r: Section) {
    const sidebar = two(s) && s.side.includes(r.key),
      dest = sidebar ? side : body
    const color = sidebar && s.surface === 'dark' ? contrast(s.accent) : undefined
    const label = line(
      s.heading === 'uppercase-minimal' ? r.name.toUpperCase() : r.name,
      true,
      size + 2,
      false,
      color,
    )
    const lines: Paragraph[] = []
    for (const e of r.entries) {
      if (e.heading || e.date) lines.push(line(join(e.heading, e.date), true, 0, false, color))
      if (e.detail) lines.push(line(e.detail, false, 0, false, color))
      if (e.items)
        lines.push(
          line(
            join(e.items.join(', '), s.skills === 'proficiency-bars' && e.level != null ? e.level + '%' : ''),
            false,
            0,
            false,
            color,
          ),
        )
      for (const b of e.bullets || []) lines.push(line('• ' + b, false, 0, false, color))
    }
    if (s.layout === 'split-grid')
      dest.push(table([[label], lines], [Math.round(width * 0.25), width - Math.round(width * 0.25)]))
    else if (s.layout === 'formal-table') dest.push(table([[label, ...lines]], [width], true))
    else dest.push(label, ...lines)
  }
  sections(data, s, language === 'ms').forEach(add)
  if (side.length) {
    const l = s.layout !== 'sidebar-right',
      sw = Math.round((width * s.sidebarWidth) / 100),
      fill = s.surface === 'dark' ? accent : s.surface === 'tinted' ? 'EDF3F6' : 'FFFFFF'
    children.push(
      table(
        l ? [side, body] : [body, side],
        l ? [sw, width - sw] : [width - sw, sw],
        false,
        l ? [fill, ''] : ['', fill],
      ),
    )
  } else children.push(...body)
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: w, height: h },
            margin: { top: margin, bottom: margin, left: margin, right: margin },
          },
        },
        children,
      },
    ],
  })
  triggerBlobDownload(
    await Packer.toBlob(doc),
    sanitizeFilename(c.full_name || 'Resume', targetRole, ats ? 'ATS Resume' : 'Resume', 'docx'),
  )
}

export async function exportCoverLetterDocxBrowser(
  fullName: string,
  subject: string,
  body: string,
  role = '',
): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: fullName || 'Applicant', bold: true, size: 32, color: '0F766E' })],
    }),
  ]
  if (subject) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [new TextRun({ text: `Subject: ${subject}`, bold: true, size: 22 })],
      }),
    )
  }
  for (const para of body.split(/\n\n+/)) {
    const cleaned = para.trim()
    if (cleaned) {
      children.push(
        new Paragraph({
          spacing: { after: 140, line: 276 },
          children: [new TextRun({ text: cleaned, size: 21, color: '1F2937' })],
        }),
      )
    }
  }
  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  triggerBlobDownload(blob, sanitizeFilename(fullName || 'Applicant', role, 'Cover_Letter', 'docx'))
}

export function exportCoverLetterPdfPrint(fullName: string, subject: string, body: string): void {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const win = window.open('', '_blank', 'width=850,height=1000')
  if (!win) {
    window.print()
    return
  }
  const paras = body
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br/>')}</p>`)
    .join('')
  win.document.write(`<!doctype html><html><head><title>${esc(fullName || 'Cover Letter')}</title>
    <style>
      @page { size: A4; margin: 20mm; }
      body { font-family: Inter, -apple-system, sans-serif; color: #1f2937; line-height: 1.6; max-width: 720px; margin: 0 auto; padding: 10px; }
      h1 { color: #0f766e; margin: 0 0 8px 0; font-size: 22px; border-bottom: 2px solid #0f766e; padding-bottom: 8px; }
      .subject { font-weight: 600; margin: 16px 0; font-size: 14px; }
      p { margin: 0 0 12px 0; font-size: 13.5px; }
    </style></head><body>
    <h1>${esc(fullName || 'Applicant')}</h1>
    ${subject ? `<div class="subject">Subject: ${esc(subject)}</div>` : ''}
    ${paras}
    </body></html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 250)
}
