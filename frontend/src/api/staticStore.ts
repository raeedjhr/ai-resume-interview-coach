import { styleFor } from '../components/resume/design'
import type {
  ATSReport,
  CoverLetterRecord,
  InterviewSession,
  LanguageCode,
  ProviderName,
  ResumeData,
  ResumeRecord,
  SettingsData,
  WorkspaceDetail,
  WorkspaceSummary,
} from '../types'

const STORAGE_KEY = 'careercraft_static_v1'

export interface InternalSettings {
  provider: ProviderName
  gemini_api_key: string
  gemini_model: string
  openai_api_key: string
  openai_model: string
  ollama_base_url: string
  ollama_model: string
  default_language: 'auto' | 'en' | 'ms'
  voice_enabled: boolean
  voice_auto_speak: boolean
  voice_rate: number
}

export interface StoredWorkspace {
  id: number
  title: string
  company: string
  role_title: string
  job_description: string
  detected_language: LanguageCode
  base_resume_id: number | null
  tailored_resume_id: number | null
  ats_report: ATSReport | null
  ats_score: number | null
  status: string
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface StaticDB {
  nextId: number
  settings: InternalSettings
  resumes: ResumeRecord[]
  workspaces: StoredWorkspace[]
  coverLetters: CoverLetterRecord[]
  interviews: InterviewSession[]
}

const MALAY_KEYWORDS = new Set([
  'pengalaman',
  'kemahiran',
  'pendidikan',
  'tanggungjawab',
  'kelayakan',
  'syarikat',
  'jawatan',
  'kerja',
  'bidang',
  'mahir',
  'berpengalaman',
  'mempunyai',
  'dengan',
  'untuk',
  'yang',
  'serta',
  'keperluan',
  'calon',
  'projek',
  'pasukan',
  'skop',
  'tugas',
  'memerlukan',
  'pengurusan',
  'analisis',
  'pembangunan',
  'bahasa',
  'melayu',
  'gaji',
  'lokasi',
])

export function detectLanguage(text: string): LanguageCode {
  if (!text || !text.trim()) return 'en'
  const tokens = text.toLowerCase().match(/[a-z]+/g) || []
  if (!tokens.length) return 'en'
  let hits = 0
  const distinct = new Set<string>()
  for (const tok of tokens) {
    if (MALAY_KEYWORDS.has(tok)) {
      hits += 1
      distinct.add(tok)
    }
  }
  const ratio = hits / Math.max(tokens.length, 1)
  if (distinct.size >= 3 && ratio >= 0.04) return 'ms'
  if (hits >= 8) return 'ms'
  return 'en'
}

export function resolveLanguage(pref: string, refText = ''): LanguageCode {
  if (pref === 'en' || pref === 'ms') return pref
  return detectLanguage(refText)
}

export function maskSecret(value: string): string {
  if (!value) return ''
  if (value.length <= 8) return '•'.repeat(value.length)
  return `${value.slice(0, 4)}${'•'.repeat(8)}${value.slice(-4)}`
}

export function toSettingsOut(s: InternalSettings): SettingsData {
  const configured =
    (s.provider === 'gemini' && Boolean(s.gemini_api_key.trim())) ||
    (s.provider === 'openai' && Boolean(s.openai_api_key.trim())) ||
    (s.provider === 'ollama' && Boolean(s.ollama_base_url.trim() && s.ollama_model.trim()))
  return {
    provider: s.provider,
    gemini_api_key_masked: maskSecret(s.gemini_api_key),
    has_gemini_key: Boolean(s.gemini_api_key.trim()),
    gemini_model: s.gemini_model,
    openai_api_key_masked: maskSecret(s.openai_api_key),
    has_openai_key: Boolean(s.openai_api_key.trim()),
    openai_model: s.openai_model,
    ollama_base_url: s.ollama_base_url,
    ollama_model: s.ollama_model,
    default_language: s.default_language,
    voice_enabled: s.voice_enabled,
    voice_auto_speak: s.voice_auto_speak,
    voice_rate: s.voice_rate,
    is_configured: configured,
  }
}

export function defaultSettings(): InternalSettings {
  return {
    provider: 'gemini',
    gemini_api_key: '',
    gemini_model: 'gemini-2.5-flash',
    openai_api_key: '',
    openai_model: 'gpt-4o-mini',
    ollama_base_url: 'http://localhost:11434',
    ollama_model: 'llama3.2',
    default_language: 'auto',
    voice_enabled: true,
    voice_auto_speak: true,
    voice_rate: 1.0,
  }
}

let tabKeys: Pick<StaticDB['settings'], 'gemini_api_key' | 'openai_api_key'> | undefined

export function loadDB(): StaticDB {
  let db: StaticDB | null = null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      db = JSON.parse(raw) as StaticDB
    }
  } catch {
    db = null
  }
  if (!db) {
    db = {
      nextId: 1,
      settings: defaultSettings(),
      resumes: [],
      workspaces: [],
      coverLetters: [],
      interviews: [],
    }
  }
  for (const r of db.resumes) r.content.style_config = styleFor(r.content, r.template_id)
  if (!tabKeys) {
    const { gemini_api_key, openai_api_key } = db.settings
    tabKeys = { gemini_api_key, openai_api_key }
    // Migrate previously stored keys into this tab only.
    if (gemini_api_key || openai_api_key) saveDB(db)
  }
  Object.assign(db.settings, tabKeys)
  return db
}

export function saveDB(db: StaticDB, updateKeys = false): void {
  const settings = { ...db.settings, gemini_api_key: '', openai_api_key: '' }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...db, settings }))
  if (updateKeys) {
    const { gemini_api_key, openai_api_key } = db.settings
    tabKeys = { gemini_api_key, openai_api_key }
  }
}

export function allocId(db: StaticDB): number {
  const id = db.nextId
  db.nextId += 1
  return id
}

export function buildWorkspaceSummary(db: StaticDB, ws: StoredWorkspace): WorkspaceSummary {
  const hasCL = db.coverLetters.some((c) => c.workspace_id === ws.id)
  const sessions = db.interviews
    .filter((i) => i.workspace_id === ws.id)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const scored = sessions.filter((s) => s.overall_score !== null)
  return {
    id: ws.id,
    title: ws.title,
    company: ws.company,
    role_title: ws.role_title,
    detected_language: ws.detected_language,
    ats_score: ws.ats_score,
    status: ws.status,
    is_demo: ws.is_demo,
    base_resume_id: ws.base_resume_id,
    tailored_resume_id: ws.tailored_resume_id,
    has_tailored_resume:
      ws.tailored_resume_id !== null && db.resumes.some((r) => r.id === ws.tailored_resume_id),
    has_cover_letter: hasCL,
    interview_count: sessions.length,
    latest_interview_score: scored.length > 0 ? scored[0].overall_score : null,
    created_at: ws.created_at,
    updated_at: ws.updated_at,
  }
}

export function buildWorkspaceDetail(db: StaticDB, ws: StoredWorkspace): WorkspaceDetail {
  return {
    ...buildWorkspaceSummary(db, ws),
    job_description: ws.job_description,
    ats_report: ws.ats_report,
  }
}

export function seedDemoIntoDB(db: StaticDB): {
  already_seeded: boolean
  workspace_ids: number[]
  message: string
} {
  const existing = db.workspaces.filter((w) => w.is_demo)
  if (existing.length > 0) {
    return {
      already_seeded: true,
      workspace_ids: existing.map((w) => w.id),
      message: 'Sample demo data is already loaded.',
    }
  }

  const now = new Date().toISOString()

  const baseData: ResumeData = {
    languages: [
      { id: 'bm', language: 'Bahasa Melayu', proficiency: 'Native' },
      { id: 'en', language: 'English', proficiency: 'MUET Band 5' },
    ],
    personal_details: { notice_period: '1 month', availability: 'By agreement', transport: 'Own car' },
    references_on_request: true,
    references: [
      {
        id: 'ref1',
        name: 'Nur Hana',
        title: 'Engineering Manager',
        company: 'Kinetix Digital',
        email: 'hana@example.com',
        phone: '',
      },
    ],
    awards: [
      {
        id: 'award1',
        title: 'Innovation Challenge',
        issuer: 'Universiti Malaya',
        date: '2021',
        description: 'Finalist',
      },
    ],
    contact: {
      full_name: 'Aisyah Rahman',
      headline: 'Frontend & Full-Stack Software Engineer',
      email: 'aisyah.rahman.dev@example.com',
      phone: '+60 12-345 6789',
      location: 'Kuala Lumpur, Malaysia',
      linkedin: 'linkedin.com/in/aisyah-rahman-dev',
      github: 'github.com/aisyahrahman',
      portfolio: 'aisyahrahman.dev',
    },
    summary:
      'Product-minded Software Engineer with 3+ years of experience building responsive React and TypeScript web applications, designing reusable component libraries, and improving web performance for regional SaaS users.',
    experience: [
      {
        id: 'exp_1',
        company: 'Kinetix Digital',
        role: 'Frontend Software Engineer',
        location: 'Kuala Lumpur, Malaysia',
        start_date: 'Jan 2024',
        end_date: 'Present',
        is_current: true,
        bullets: [
          'Built and maintained customer-facing checkout and merchant onboarding flows in React, TypeScript, and Tailwind CSS.',
          'Improved Core Web Vitals (LCP) by 38% across high-traffic mobile dashboards through route-based code splitting and lazy loading.',
          'Collaborated with backend engineers and product designers to ship an internal design system adopted by 4 product squads.',
        ],
      },
      {
        id: 'exp_2',
        company: 'ByteCraft Labs',
        role: 'Junior Web Developer',
        location: 'Petaling Jaya, Malaysia',
        start_date: 'Jun 2022',
        end_date: 'Dec 2023',
        is_current: false,
        bullets: [
          'Developed analytics dashboards using React, REST APIs, and PostgreSQL-backed FastAPI endpoints for SME retail clients.',
          'Automated end-to-end regression checks with Playwright, reducing pre-release QA time from 2 days to 4 hours.',
          'Authored SQL queries and weekly KPI spreadsheets supporting executive pricing reviews.',
        ],
      },
    ],
    projects: [
      {
        id: 'proj_1',
        name: 'TransitPulse KL',
        role: 'Creator & Frontend Lead',
        tech_stack: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'FastAPI'],
        url: 'github.com/aisyahrahman/transitpulse-kl',
        date: '2025',
        bullets: [
          'Created a mobile-first Klang Valley rail disruption tracker with live map status cards and bilingual EN/BM UI.',
          'Reached [N monthly active users] organically after launching in local developer communities.',
        ],
      },
      {
        id: 'proj_2',
        name: 'RetailInsight BI',
        role: 'Full-Stack Developer',
        tech_stack: ['Python', 'Pandas', 'SQL', 'React', 'Chart.js'],
        url: 'github.com/aisyahrahman/retailinsight-bi',
        date: '2024',
        bullets: [
          'Built a CSV-to-dashboard analytics tool allowing café owners to visualize sales seasonality, basket size, and repeat customers.',
        ],
      },
    ],
    skills: [
      {
        id: 'skill_1',
        category: 'Frontend',
        items: ['React', 'TypeScript', 'JavaScript (ES6+)', 'HTML5', 'CSS3', 'Tailwind CSS', 'Vite'],
      },
      {
        id: 'skill_2',
        category: 'Backend & Data',
        items: ['Python', 'FastAPI', 'SQL', 'PostgreSQL', 'Pandas', 'REST APIs'],
      },
      {
        id: 'skill_3',
        category: 'Testing & Tooling',
        items: ['Playwright', 'Jest', 'Git', 'GitHub Actions', 'Figma', 'Web Performance'],
      },
    ],
    education: [
      {
        id: 'edu_1',
        institution: 'Universiti Malaya',
        degree: 'Bachelor of Computer Science',
        field_of_study: 'Software Engineering',
        location: 'Kuala Lumpur, Malaysia',
        start_date: '2019',
        end_date: '2022',
        gpa: '3.81 / 4.00',
        highlights: [
          "Dean's List (5 semesters)",
          'Final Year Project: Real-time Queue Analytics for Campus Clinics',
        ],
      },
    ],
    certifications: [
      {
        id: 'cert_1',
        name: 'Meta Front-End Developer Professional Certificate',
        issuer: 'Coursera',
        date: '2023',
        credential_url: '',
      },
    ],
  }

  const baseId = allocId(db)
  db.resumes.push({
    id: baseId,
    title: 'Aisyah Rahman — Master Resume',
    is_base: true,
    workspace_id: null,
    template_id: 'modern',
    language: 'en',
    content: baseData,
    source_filename: null,
    created_at: now,
    updated_at: now,
  })

  // Grab EN Workspace
  const grabWsId = allocId(db)
  const grabTailoredId = allocId(db)
  const grabTailored: ResumeData = JSON.parse(JSON.stringify(baseData)) as ResumeData
  grabTailored.contact.headline = 'Frontend Developer | React, TypeScript & Design Systems'
  grabTailored.summary =
    'Frontend Software Engineer with 3+ years delivering mobile-first React & TypeScript applications, reusable design systems, and measurable Core Web Vitals gains. Proven track record shipping bilingual EN/BM experiences and automated Playwright regression suites across cross-functional product squads.'
  grabTailored.experience[0].bullets = [
    'Engineered high-traffic merchant onboarding and checkout web flows in React, TypeScript, and Tailwind CSS serving [N daily users].',
    'Slashed mobile dashboard LCP by 38% via route-level code splitting, asset optimization, and Core Web Vitals monitoring.',
    'Co-architected a reusable UI component library adopted by 4 product squads, cutting duplicate UI code by [X%].',
  ]

  db.resumes.push({
    id: grabTailoredId,
    title: 'Aisyah Rahman — Grab Frontend Developer',
    is_base: false,
    workspace_id: grabWsId,
    template_id: 'modern',
    language: 'en',
    content: grabTailored,
    source_filename: null,
    created_at: now,
    updated_at: now,
  })

  const grabAts: ATSReport = {
    overall_score: 86,
    breakdown: {
      keyword_match: 84,
      experience_alignment: 90,
      impact_metrics: 81,
      formatting_clarity: 92,
    },
    matched_keywords: [
      'React',
      'TypeScript',
      'Core Web Vitals',
      'LCP',
      'Design Systems',
      'Playwright',
      'Jest',
      'REST APIs',
      'Tailwind CSS',
      'Mobile-First',
      'Bilingual EN/BM',
    ],
    missing_keywords: [
      'GraphQL',
      'A/B Experimentation',
      'CLS Optimization',
      'State Management (Redux/Zustand)',
    ],
    bullet_suggestions: [
      {
        section: 'experience',
        item_label: 'Kinetix Digital — Merchant Flows',
        original:
          'Built and maintained customer-facing checkout and merchant onboarding flows in React, TypeScript, and Tailwind CSS.',
        suggested:
          'Engineered mobile-first merchant onboarding and checkout flows in React & TypeScript serving [N daily users], improving completion rate by [X%].',
        reason:
          "Adds scale and conversion outcome placeholders aligned with Grab's high-traffic merchant platform.",
      },
      {
        section: 'experience',
        item_label: 'Kinetix Digital — Design System',
        original:
          'Collaborated with backend engineers and product designers to ship an internal design system adopted by 4 product squads.',
        suggested:
          'Co-architected an accessible React/TypeScript component library adopted by 4 squads, accelerating feature delivery by [X%].',
        reason: 'Highlights accessibility and delivery velocity explicitly requested in the JD.',
      },
    ],
    summary_feedback:
      "Strong match for Grab's Frontend Developer role. Your Core Web Vitals optimization, Playwright testing, and bilingual EN/BM experience align closely; consider highlighting state management and adding scale metrics.",
    detected_language: 'en',
  }

  db.workspaces.push({
    id: grabWsId,
    title: 'Frontend Developer @ Grab',
    company: 'Grab',
    role_title: 'Frontend Developer',
    job_description:
      'Role: Frontend Developer @ Grab (Kuala Lumpur)\n\nWe are looking for a Frontend Developer to build resilient, accessible, high-performance web applications serving millions of consumers and merchant partners across Southeast Asia.\n\nRequirements:\n- 2+ years of experience with React, TypeScript, and modern state management\n- Strong understanding of Web Performance, Core Web Vitals (LCP, CLS), and responsive mobile-first design\n- Experience building reusable UI component libraries / design systems\n- Familiarity with automated testing (Jest, Playwright, Cypress) and CI/CD pipelines\n- Experience integrating REST/GraphQL APIs and telemetry/analytics\n- Bonus: Bilingual UX (English & Bahasa Melayu) and A/B experimentation',
    detected_language: 'en',
    base_resume_id: baseId,
    tailored_resume_id: grabTailoredId,
    ats_report: grabAts,
    ats_score: 86,
    status: 'interview_ready',
    is_demo: true,
    created_at: now,
    updated_at: now,
  })

  db.coverLetters.push({
    id: allocId(db),
    workspace_id: grabWsId,
    resume_id: grabTailoredId,
    tone: 'confident',
    language: 'en',
    subject: 'Application: Frontend Developer — Aisyah Rahman',
    body: "Dear Grab Hiring Team,\n\nI am excited to apply for the Frontend Developer role in Kuala Lumpur. Over the past three years building merchant-facing web applications at Kinetix Digital and analytics dashboards at ByteCraft Labs, I have focused on turning complex product workflows into fast, reliable React and TypeScript experiences.\n\nAt Kinetix Digital, I reduced mobile dashboard Largest Contentful Paint (LCP) by 38% through route-based code splitting and performance auditing, while partnering with designers and backend engineers to launch an internal design system adopted across four product squads. Previously at ByteCraft Labs, I introduced automated Playwright regression testing that cut pre-release QA time from two days to four hours.\n\nOutside of work, I built TransitPulse KL—a bilingual English and Bahasa Melayu rail disruption tracker tailored for Klang Valley commuters. Building for everyday Southeast Asian users resonates deeply with Grab's mission, and I would love to bring that same craft, performance mindset, and user empathy to your team.\n\nThank you for your time and consideration. I look forward to discussing how I can contribute to Grab's web platform.\n\nWarm regards,\nAisyah Rahman",
    created_at: now,
    updated_at: now,
  })

  db.interviews.push({
    id: allocId(db),
    workspace_id: grabWsId,
    resume_id: grabTailoredId,
    title: 'Grab Frontend — Behavioral & Tech (Demo)',
    interview_type: 'mixed',
    difficulty: 'standard',
    target_question_count: 3,
    mode: 'text',
    language: 'en',
    status: 'completed',
    current_question_index: 3,
    followup_used_for_current: false,
    is_retry_session: false,
    overall_score: 79,
    messages: [
      {
        id: 'm1',
        role: 'interviewer',
        content:
          'Welcome Aisyah! To kick off, tell me about the 38% LCP improvement you delivered at Kinetix Digital—how did you diagnose the bottleneck and decide what to optimize first?',
        timestamp: now,
        question_number: 1,
        is_followup: false,
        duration_seconds: null,
      },
      {
        id: 'm2',
        role: 'candidate',
        content:
          'Our mobile merchant dashboard felt slow on 4G. I used Lighthouse and Chrome DevTools Performance tab, noticed huge JS bundles loading upfront, added route-based React lazy loading and compressed hero assets, and LCP dropped by 38%.',
        timestamp: now,
        question_number: 1,
        is_followup: false,
        duration_seconds: 54,
      },
      {
        id: 'm3',
        role: 'interviewer',
        content:
          'Nice technical diagnosis. How did you handle building the shared design system across 4 product squads when teams had conflicting UI requirements?',
        timestamp: now,
        question_number: 2,
        is_followup: false,
        duration_seconds: null,
      },
      {
        id: 'm4',
        role: 'candidate',
        content:
          'We held a weekly sync to align on tokens and props, documented components in Storybook, and prioritized the top 10 shared primitives first so squads could migrate gradually.',
        timestamp: now,
        question_number: 2,
        is_followup: false,
        duration_seconds: 48,
      },
      {
        id: 'm5',
        role: 'interviewer',
        content:
          'How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?',
        timestamp: now,
        question_number: 3,
        is_followup: false,
        duration_seconds: null,
      },
      {
        id: 'm6',
        role: 'candidate',
        content:
          "I would detect offline state, keep form drafts in localStorage so merchants don't lose input, show clear inline messages in both English and BM, and let them retry submitting when online.",
        timestamp: now,
        question_number: 3,
        is_followup: false,
        duration_seconds: 41,
      },
    ],
    scorecard: {
      overall_score: 79,
      readiness_label: 'Strong Foundation',
      categories: {
        relevance: 86,
        star_structure: 72,
        clarity: 82,
        role_depth: 78,
        communication: 80,
      },
      executive_summary:
        "You demonstrated solid hands-on frontend instincts and real ownership of performance and design systems. To reach an 'Interview Ready' score above 85, structure behavioral stories with explicit Results and expand on accessibility details (ARIA live regions, keyboard focus) during system-design questions.",
      top_strengths: [
        'Clear diagnostic workflow using Lighthouse and Chrome DevTools for the 38% LCP win.',
        'Pragmatic rollout strategy for cross-squad design system adoption.',
        'User-centric resilience thinking with localStorage draft persistence.',
      ],
      priority_improvements: [
        'Quantify business impact (e.g., merchant activation or reduced bugs) after shipping your design system.',
        'Include explicit WCAG/ARIA accessibility practices when asked about accessible form error handling.',
      ],
      question_evaluations: [
        {
          question_number: 1,
          question:
            'Tell me about the 38% LCP improvement you delivered at Kinetix Digital—how did you diagnose the bottleneck and decide what to optimize first?',
          user_answer:
            'Our mobile merchant dashboard felt slow on 4G. I used Lighthouse and Chrome DevTools Performance tab, noticed huge JS bundles loading upfront, added route-based React lazy loading and compressed hero assets, and LCP dropped by 38%.',
          score: 84,
          strengths: ['Concrete tools named', 'Logical cause-to-fix progression'],
          improvements: ['Mention baseline & final seconds (e.g., 4.2s to 2.6s) and ongoing monitoring'],
          model_answer:
            'At Kinetix Digital, merchant dashboards were lagging on mid-tier 4G devices. I profiled the page with Lighthouse and DevTools Coverage, identifying a large monolithic bundle and unoptimized above-the-fold images. I implemented route-based code splitting with React.lazy, preloaded critical fonts, and converted hero assets to WebP. That brought LCP down by 38% (from [X.Xs] to [Y.Ys]) and reduced bounce rate by [Z%].',
        },
        {
          question_number: 2,
          question:
            'How did you handle building the shared design system across 4 product squads when teams had conflicting UI requirements?',
          user_answer:
            'We held a weekly sync to align on tokens and props, documented components in Storybook, and prioritized the top 10 shared primitives first so squads could migrate gradually.',
          score: 78,
          strengths: ['Good phased rollout approach', 'Clear cross-team governance'],
          improvements: ['Share a concrete conflict example and measurable adoption result'],
          model_answer:
            'When four squads needed different table and modal behaviors, I facilitated a weekly design-eng review to separate core design tokens from squad-specific extensions. We shipped the top 10 accessible primitives first with Storybook docs and a deprecation guide, reaching adoption across all 4 squads in [N weeks] and cutting UI QA bugs by [X%].',
        },
        {
          question_number: 3,
          question:
            'How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?',
          user_answer:
            "I would detect offline state, keep form drafts in localStorage so merchants don't lose input, show clear inline messages in both English and BM, and let them retry submitting when online.",
          score: 71,
          strengths: ['Strong offline draft resilience', 'Bilingual consideration'],
          improvements: ['Address ARIA live regions, focus management, and idempotent retry handling'],
          model_answer:
            "I would combine offline resilience with strict accessibility: persist drafts safely in localStorage/IndexedDB, listen to online/offline events to surface a polite aria-live banner in the user's active locale (EN or BM), avoid color-only error indicators by pairing icons with plain text, move focus to the first invalid field on submit, and attach an idempotency key to retries so merchants are never double-submitted.",
        },
      ],
      weak_question_prompts: [
        'How would you design an accessible, bilingual (EN/BM) error-handling experience for a Grab merchant onboarding form that occasionally loses network connectivity?',
      ],
    },
    created_at: now,
    updated_at: now,
  })

  // Petronas BM Workspace
  const petronasWsId = allocId(db)
  const petronasTailoredId = allocId(db)
  const petronasTailored: ResumeData = JSON.parse(JSON.stringify(baseData)) as ResumeData
  petronasTailored.personal_details = {
    notice_period: '1 bulan',
    availability: 'Boleh dirunding',
    transport: 'Kereta sendiri',
  }
  petronasTailored.languages![0].proficiency = 'Bahasa Ibunda'
  petronasTailored.references_on_request = false
  petronasTailored.contact.headline = 'Penganalisis Data & Jurutera Web | SQL, Python & Visualisasi Data'
  petronasTailored.summary =
    'Graduan Sains Komputer (PNGK 3.81) dengan pengalaman lebih 3 tahun membangunkan papan pemuka analitik, menulis pertanyaan SQL dan skrip Python (Pandas), serta membentangkan laporan KPI mingguan kepada pihak pengurusan. Fasih berkomunikasi dalam Bahasa Melayu dan Bahasa Inggeris.'

  db.resumes.push({
    id: petronasTailoredId,
    title: 'Aisyah Rahman — Petronas Penganalisis Data (BM)',
    is_base: false,
    workspace_id: petronasWsId,
    template_id: 'classic',
    language: 'ms',
    content: petronasTailored,
    source_filename: null,
    created_at: now,
    updated_at: now,
  })

  db.workspaces.push({
    id: petronasWsId,
    title: 'Data Analyst @ Petronas',
    company: 'Petronas',
    role_title: 'Data Analyst',
    job_description:
      'Jawatan: Penganalisis Data (Data Analyst) @ Petronas (Kuala Lumpur)\n\nTanggungjawab:\n- Menjalankan analisis data perniagaan menggunakan SQL, Python (Pandas) dan papan pemuka interaktif.\n- Bekerjasama dengan pasukan produk dan pengurusan untuk mengenal pasti trend KPI serta peluang penjimatan kos.\n- Menyediakan laporan mingguan yang jelas dan mudah difahami oleh pihak berkepentingan.\n\nKelayakan:\n- Ijazah dalam Sains Komputer, Statistik, Kejuruteraan atau bidang berkaitan.\n- Mahir dalam SQL, Excel, Python, serta visualisasi data (Power BI / Tableau / Chart.js).\n- Mempunyai kemahiran komunikasi yang kuat dalam Bahasa Melayu dan Bahasa Inggeris.',
    detected_language: 'ms',
    base_resume_id: baseId,
    tailored_resume_id: petronasTailoredId,
    ats_score: 78,
    ats_report: {
      overall_score: 78,
      breakdown: {
        keyword_match: 75,
        experience_alignment: 76,
        impact_metrics: 79,
        formatting_clarity: 86,
      },
      matched_keywords: [
        'SQL',
        'Python',
        'Pandas',
        'Analisis Data',
        'KPI',
        'Bahasa Melayu',
        'Sains Komputer',
        'Chart.js',
      ],
      missing_keywords: ['Power BI', 'Tableau', 'Pemodelan Statistik', 'ETL Pipeline'],
      bullet_suggestions: [
        {
          section: 'experience',
          item_label: 'ByteCraft Labs — Laporan KPI',
          original: 'Authored SQL queries and weekly KPI spreadsheets supporting executive pricing reviews.',
          suggested:
            'Menulis pertanyaan SQL dan laporan KPI mingguan untuk semakan harga eksekutif bagi [N cawangan], mempercepatkan keputusan perniagaan sebanyak [X%].',
          reason: 'Menyelaraskan bahasa dengan iklan jawatan BM dan menekankan impak keputusan perniagaan.',
        },
      ],
      summary_feedback:
        'Profil anda mempunyai asas teknikal SQL, Python dan visualisasi data yang baik untuk jawatan di Petronas. Pertimbangkan untuk menonjolkan pengalaman dengan alat BI seperti Power BI atau Tableau jika pernah digunakan.',
      detected_language: 'ms',
    },
    status: 'tailored',
    is_demo: true,
    created_at: now,
    updated_at: now,
  })

  db.coverLetters.push({
    id: allocId(db),
    workspace_id: petronasWsId,
    resume_id: petronasTailoredId,
    tone: 'professional',
    language: 'ms',
    subject: 'Permohonan Jawatan: Penganalisis Data — Aisyah Rahman',
    body: 'Tuan/Puan Pengurus Pengambilan Petronas,\n\nDengan sukacitanya saya mengemukakan permohonan bagi jawatan Penganalisis Data di Kuala Lumpur. Sebagai graduan Ijazah Sarjana Muda Sains Komputer daripada Universiti Malaya (PNGK 3.81) dengan pengalaman dalam SQL, Python (Pandas) dan pembangunan papan pemuka analitik, saya berhasrat menyumbang kepakaran data kepada pasukan Petronas.\n\nDi ByteCraft Labs, saya membangunkan papan pemuka prestasi untuk pelanggan SME serta menyediakan pertanyaan SQL dan laporan KPI mingguan bagi menyokong semakan harga pihak pengurusan. Selain itu, projek RetailInsight BI yang saya bangunkan membolehkan pemilik perniagaan memantau trend jualan bermusim dan tingkah laku pelanggan dengan lebih jelas.\n\nSaya teruja untuk membawa ketelitian analisis serta kemahiran komunikasi dwibahasa saya bagi menyokong inisiatif penjimatan kos dan pembuatan keputusan berasaskan data di Petronas. Terima kasih atas masa dan pertimbangan pihak tuan/puan.\n\nYang benar,\nAisyah Rahman',
    created_at: now,
    updated_at: now,
  })

  return {
    already_seeded: false,
    workspace_ids: [grabWsId, petronasWsId],
    message: 'Sample demo data loaded (Aisyah Rahman + Grab EN & Petronas BM workspaces).',
  }
}
