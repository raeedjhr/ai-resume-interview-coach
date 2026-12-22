import type { ResumeData, ResumeStyleConfig as Style, PersonalField, TemplateId } from '../../types'
export const labels: Record<string, string[]> = {
  summary: ['Professional Summary', 'Ringkasan Profesional'],
  experience: ['Experience', 'Pengalaman Kerja'],
  projects: ['Projects', 'Projek'],
  skills: ['Skills', 'Kemahiran'],
  education: ['Education', 'Pendidikan'],
  certifications: ['Certifications', 'Pensijilan'],
  languages: ['Languages', 'Bahasa'],
  personal_details: ['Personal details', 'Maklumat peribadi'],
  awards: ['Awards & Co-curricular', 'Anugerah & Kokurikulum'],
  references: ['References', 'Rujukan'],
}
export const personal: Record<PersonalField, string[]> = {
  notice_period: ['Notice period', 'Tempoh notis'],
  availability: ['Availability', 'Ketersediaan'],
  transport: ['Transport', 'Pengangkutan'],
  driving_license: ['Driving licence', 'Lesen memandu'],
  nationality: ['Nationality', 'Kewarganegaraan'],
  visa_status: ['Visa status', 'Status visa'],
  date_of_birth: ['Date of birth', 'Tarikh lahir'],
  marital_status: ['Marital status', 'Status perkahwinan'],
  expected_salary: ['Expected salary', 'Gaji diminta'],
}
export const colors = ['#0f766e', '#183153', '#292f37', '#086447', '#881337', '#475569', '#1d4ed8', '#000000']
export const compact = { margin: 'narrow', size: 'compact', line: 'tight', gap: 5 } as const
const basics: Style = {
  preset: 'my',
  layout: 'single-column',
  bannerColumns: 1,
  sidebarWidth: 30,
  surface: 'tinted',
  align: 'left',
  accent: colors[0],
  font: 'Inter',
  size: 'normal',
  line: 'normal',
  paper: 'A4',
  margin: 'standard',
  gap: 9,
  heading: 'underline',
  skills: 'categorized-inline',
  icons: false,
  dates: 'right',
  photo: false,
  position: 'top-right',
  shape: 'passport',
  photoSize: 'md',
  ring: false,
  grayscale: false,
  zoom: 1,
  x: 50,
  y: 50,
  fields: ['notice_period'],
  order: [],
  hidden: [],
  side: ['skills', 'languages', 'certifications', 'personal_details'],
  titles: {},
}
const formal: Partial<Style> = {
  layout: 'formal-table',
  font: 'Georgia',
  accent: '#000000',
  photo: true,
  heading: 'shaded-band',
  ring: true,
}
export const presets: Record<string, [string, string, Partial<Style>]> = {
  my: [
    'Malaysia · Corporate / MNC / GLC',
    'Malaysia · Korporat / MNC / GLC',
    { align: 'center', font: 'Georgia', accent: colors[1], gap: 6 },
  ],
  sme: [
    'Malaysia · SME / Fresh Grad',
    'Malaysia · PKS / Graduan',
    {
      photo: true,
      heading: 'left-bar',
      fields: ['availability', 'transport', 'driving_license'],
      order: ['summary', 'education', 'awards', 'languages', 'projects'],
    },
  ],
  spa: [
    'Malaysia · Government / SPA',
    'Malaysia · Kerajaan / SPA',
    {
      ...formal,
      fields: ['nationality', 'driving_license'],
      order: ['personal_details', 'education', 'experience', 'languages'],
    },
  ],
  us: [
    'US / Canada · Harvard ATS',
    'AS / Kanada · Harvard ATS',
    {
      ...compact,
      paper: 'Letter',
      accent: '#000000',
      align: 'center',
      font: 'Georgia',
      fields: [],
      hidden: ['personal_details', 'references'],
    },
  ],
  uk: [
    'UK / Australia / Singapore',
    'UK / Australia / Singapura',
    { heading: 'left-bar', align: 'split', fields: [], hidden: ['personal_details'], accent: colors[5] },
  ],
  eu: [
    'Europe / DACH',
    'Eropah / DACH',
    {
      align: 'split',
      photo: true,
      shape: 'circle',
      position: 'top-left',
      heading: 'shaded-band',
      order: ['summary', 'experience', 'languages'],
    },
  ],
  grid: [
    'Europass · Structured',
    'Europass · Berstruktur',
    { layout: 'split-grid', accent: colors[6], heading: 'uppercase-minimal' },
  ],
  gcc: [
    'Middle East / GCC',
    'Timur Tengah / GCC',
    {
      photo: true,
      fields: ['nationality', 'visa_status', 'notice_period'],
      accent: colors[3],
      font: 'Merriweather',
      order: ['summary', 'personal_details', 'experience'],
    },
  ],
  jp: [
    'Japan · Rirekisho',
    'Jepun · Rirekisho',
    { ...formal, order: ['education', 'experience', 'certifications', 'skills', 'summary'] },
  ],
  creative: [
    'Creative / Tech Portfolio',
    'Kreatif / Portfolio Teknologi',
    {
      layout: 'sidebar-left',
      heading: 'left-bar',
      surface: 'dark',
      icons: true,
      skills: 'pills',
      font: 'Plus Jakarta Sans',
      position: 'sidebar-top',
      shape: 'rounded',
      order: ['summary', 'projects', 'experience'],
    },
  ],
}
export function preset(id: string): Style {
  return { ...basics, ...presets[id]?.[2], preset: id }
}
export function styleFor(d: ResumeData, t: TemplateId = 'classic'): Style {
  const c = d.style_config
  if (!c)
    return t === 'classic'
      ? preset('my')
      : t === 'tech'
        ? { ...basics, preset: 'tech', accent: colors[6], order: ['summary', 'projects', 'skills'] }
        : { ...basics, preset: 'modern' }
  return { ...basics, ...c, accent: /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : basics.accent }
}
export const two = (s: Style) =>
  s.layout.startsWith('sidebar') || (s.layout === 'top-banner' && s.bannerColumns === 2)
export function plain(s: Style): Style {
  return {
    ...s,
    photo: false,
    icons: false,
    layout: 'single-column',
    align: 'left',
    skills: 'categorized-inline',
    heading: 'underline',
    accent: '#000000',
    font: 'Arial',
    dates: 'inline',
  }
}
export const paperSize = (s: Style) => (s.paper === 'A4' ? [210, 297] : [215.9, 279.4])
export const margins = { narrow: 9, standard: 14, wide: 20 }
export const sizes = { compact: 9, normal: 9.5, comfortable: 11 }
export const leading = { tight: 1.18, normal: 1.27, relaxed: 1.55 }
export function photoSize(s: Style) {
  const w = { sm: 64, md: 90, lg: 116 }[s.photoSize]
  return [w, s.shape === 'passport' ? (w * 4) / 3 : w]
}
export function order(d: ResumeData, s: Style) {
  const keys = [...Object.keys(labels), ...(d.custom_sections || []).map((c) => c.id)]
  return [...new Set([...s.order, ...keys])].filter((k) => keys.includes(k))
}
export function title(d: ResumeData, s: Style, k: string, bm: boolean) {
  return (
    s.titles[k] ||
    d.custom_sections?.find((c) => c.id === k)?.title ||
    (k === 'summary' && s.preset === 'uk'
      ? bm
        ? 'Profil Peribadi'
        : 'Personal Profile'
      : labels[k]?.[+bm]) ||
    (bm ? 'Bahagian' : 'Section')
  )
}
export interface Entry {
  heading?: string
  detail?: string
  date?: string
  bullets?: string[]
  items?: string[]
  level?: number
}
export interface Section {
  key: string
  name: string
  entries: Entry[]
}
export const join = (...a: (string | undefined)[]) => a.filter(Boolean).join(' · ')
export function sections(d: ResumeData, s: Style, bm: boolean): Section[] {
  const rows: Record<string, Entry[]> = {
    summary: [{ detail: d.summary }],
    experience: d.experience.map((e) => ({
      heading: join(e.role, e.company),
      detail: e.location,
      date: [e.start_date, e.is_current ? (bm ? 'Kini' : 'Present') : e.end_date].filter(Boolean).join(' – '),
      bullets: e.bullets,
    })),
    projects: d.projects.map((e) => ({
      heading: join(e.name, e.role),
      detail: join(e.tech_stack.join(', '), e.url),
      date: e.date,
      bullets: e.bullets,
    })),
    skills: d.skills.map((e) => ({ heading: e.category, items: e.items, level: e.proficiency })),
    education: d.education.map((e) => ({
      heading: join(e.degree, e.field_of_study, e.institution),
      detail: join(e.location, e.gpa && 'CGPA ' + e.gpa),
      date: [e.start_date, e.end_date].filter(Boolean).join(' – '),
      bullets: e.highlights,
    })),
    certifications: d.certifications.map((e) => ({
      heading: join(e.name, e.issuer),
      detail: e.credential_url,
      date: e.date,
    })),
    languages: (d.languages || []).map((e) => ({ detail: join(e.language, e.proficiency) })),
    awards: (d.awards || []).map((e) => ({
      heading: join(e.title, e.issuer),
      detail: e.description,
      date: e.date,
    })),
    personal_details: s.fields.flatMap((k) =>
      d.personal_details?.[k] ? [{ detail: join(personal[k]?.[+bm], d.personal_details[k]) }] : [],
    ),
    references: d.references_on_request
      ? [{ detail: bm ? 'Rujukan disediakan atas permintaan' : 'References available upon request' }]
      : (d.references || []).map((e) => ({
          heading: e.name,
          detail: join(e.title, e.company, e.email, e.phone),
        })),
  }
  for (const c of d.custom_sections || []) rows[c.id] = c.items.map((i) => ({ ...i, detail: i.subheading }))
  return order(d, s)
    .filter((k) => !s.hidden.includes(k))
    .map((key) => ({
      key,
      name: title(d, s, key, bm),
      entries: rows[key].filter(
        (e) => e.heading || e.detail || e.date || e.items?.length || e.bullets?.length,
      ),
    }))
    .filter((r) => r.entries.length)
}

export function contrast(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 155 ? '111827' : 'FFFFFF'
}
