import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TextRun,
} from 'docx'
import JSZip from 'jszip'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { ResumeData, TemplateId } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

export function sanitizeFilename(fullName: string, role: string, docType: string, ext: string): string {
  const clean = (raw: string) =>
    (raw.match(/[A-Za-z0-9]+/g) || []).slice(0, 4).join('_')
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
      throw new Error('Could not read DOCX contents. Please ensure it is a valid Microsoft Word (.docx) file.')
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
          .trim()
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
        'This PDF appears to be scanned or image-only (no selectable text found). Please upload a text-based PDF/DOCX or paste your details in "Build From Scratch".'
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
  targetRole = ''
): Promise<void> {
  const accentHex = templateId === 'modern' ? '0F766E' : templateId === 'tech' ? '1E3A8A' : '111827'
  const font = templateId === 'classic' ? 'Georgia' : 'Calibri'
  const align = templateId === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT
  const children: Paragraph[] = []

  children.push(
    new Paragraph({
      alignment: align,
      spacing: { after: 60 },
      children: [new TextRun({ text: data.contact.full_name || 'Your Name', bold: true, size: 36, font, color: accentHex })],
    })
  )
  if (data.contact.headline) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 60 },
        children: [new TextRun({ text: data.contact.headline, size: 21, font, color: '4B5563' })],
      })
    )
  }
  const contactLine = [
    data.contact.location,
    data.contact.email,
    data.contact.phone,
    data.contact.linkedin,
    data.contact.github,
    data.contact.portfolio,
  ]
    .filter(Boolean)
    .join('  |  ')
  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { after: 140 },
        children: [new TextRun({ text: contactLine, size: 17, font, color: '6B7280' })],
      })
    )
  }

  const addHeading = (title: string) => {
    children.push(
      new Paragraph({
        spacing: { before: 160, after: 60 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accentHex } },
        children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 20, font, color: accentHex })],
      })
    )
  }

  const addBullet = (text: string) => {
    if (!text.trim()) return
    children.push(
      new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 40 },
        children: [new TextRun({ text: text.trim(), size: 19, font, color: '1F2937' })],
      })
    )
  }

  const addSummary = () => {
    if (!data.summary.trim()) return
    addHeading('Professional Summary')
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: data.summary.trim(), size: 19, font, color: '1F2937' })],
      })
    )
  }

  const addSkills = () => {
    if (!data.skills.length) return
    addHeading(templateId === 'tech' ? 'Technical Skills' : 'Skills')
    for (const cat of data.skills) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            ...(cat.category ? [new TextRun({ text: `${cat.category}: `, bold: true, size: 19, font })] : []),
            new TextRun({ text: cat.items.join(', '), size: 19, font, color: '1F2937' }),
          ],
        })
      )
    }
  }

  const addExperience = () => {
    if (!data.experience.length) return
    addHeading('Experience')
    for (const exp of data.experience) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: exp.role, bold: true, size: 20, font }),
            ...(exp.company ? [new TextRun({ text: ` — ${exp.company}`, size: 19, font, color: '374151' })] : []),
          ],
        })
      )
      const dates = [exp.start_date, exp.is_current ? 'Present' : exp.end_date].filter(Boolean).join(' – ')
      const meta = [exp.location, dates].filter(Boolean).join('  |  ')
      if (meta) {
        children.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: meta, italics: true, size: 17, font, color: '6B7280' })],
          })
        )
      }
      exp.bullets.forEach(addBullet)
    }
  }

  const addProjects = () => {
    if (!data.projects.length) return
    addHeading('Projects')
    for (const proj of data.projects) {
      children.push(
        new Paragraph({
          spacing: { before: 70, after: 20 },
          children: [
            new TextRun({ text: proj.name, bold: true, size: 19, font }),
            ...(proj.date ? [new TextRun({ text: `  •  ${proj.date}`, size: 17, font, color: '6B7280' })] : []),
          ],
        })
      )
      if (proj.tech_stack.length) {
        children.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [new TextRun({ text: `Tech: ${proj.tech_stack.join(', ')}`, size: 17, font, color: accentHex })],
          })
        )
      }
      proj.bullets.forEach(addBullet)
    }
  }

  const addEducation = () => {
    if (!data.education.length) return
    addHeading('Education')
    for (const edu of data.education) {
      const deg = [edu.degree, edu.field_of_study].filter(Boolean).join(' in ')
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 20 },
          children: [
            new TextRun({ text: deg || edu.institution, bold: true, size: 19, font }),
            ...(edu.institution && deg ? [new TextRun({ text: ` — ${edu.institution}`, size: 19, font })] : []),
          ],
        })
      )
      const meta = [edu.location, [edu.start_date, edu.end_date].filter(Boolean).join(' – '), edu.gpa ? `GPA: ${edu.gpa}` : '']
        .filter(Boolean)
        .join('  |  ')
      if (meta) {
        children.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: meta, italics: true, size: 17, font, color: '6B7280' })],
          })
        )
      }
      edu.highlights.forEach(addBullet)
    }
  }

  const addCerts = () => {
    if (!data.certifications.length) return
    addHeading('Certifications')
    for (const c of data.certifications) {
      addBullet([c.name, c.issuer, c.date].filter(Boolean).join(' — '))
    }
  }

  addSummary()
  if (templateId === 'tech') {
    addSkills()
    addProjects()
    addExperience()
  } else {
    addExperience()
    addProjects()
    addSkills()
  }
  addEducation()
  addCerts()

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 780, right: 780 } } },
        children,
      },
    ],
  })
  const blob = await Packer.toBlob(doc)
  const filename = sanitizeFilename(data.contact.full_name || 'Resume', targetRole, 'Resume', 'docx')
  triggerBlobDownload(blob, filename)
}

export async function exportCoverLetterDocxBrowser(
  fullName: string,
  subject: string,
  body: string,
  role = ''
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
      })
    )
  }
  for (const para of body.split(/\n\n+/)) {
    const cleaned = para.trim()
    if (cleaned) {
      children.push(
        new Paragraph({
          spacing: { after: 140, line: 276 },
          children: [new TextRun({ text: cleaned, size: 21, color: '1F2937' })],
        })
      )
    }
  }
  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  triggerBlobDownload(blob, sanitizeFilename(fullName || 'Applicant', role, 'Cover_Letter', 'docx'))
}

export function exportCoverLetterPdfPrint(fullName: string, subject: string, body: string): void {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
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
