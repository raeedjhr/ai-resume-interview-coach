import type {
  ATSReport,
  AssistAction,
  ConnectionTestResponse,
  CoverLetterTone,
  InterviewDifficulty,
  InterviewHintResponse,
  InterviewMessage,
  InterviewScorecard,
  InterviewType,
  LanguageCode,
  ResumeData,
  ResumeGenerateRequest,
  SectionAssistResponse,
  TailorResult,
} from '../types'
import type { InternalSettings } from './staticStore'

function langName(code: LanguageCode): string {
  return code === 'ms' ? 'Bahasa Melayu (Malay)' : 'English'
}

export function extractJsonPayload(raw: string): string {
  let text = (raw || '').trim()
  if (!text) return ''
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) text = fence[1].trim()
  if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
    return text
  }
  const oStart = text.indexOf('{')
  const oEnd = text.lastIndexOf('}')
  if (oStart !== -1 && oEnd > oStart) return text.slice(oStart, oEnd + 1)
  return text
}

function ensureConfigured(s: InternalSettings): void {
  if (s.provider === 'gemini' && !s.gemini_api_key.trim()) {
    throw new Error(
      'Gemini API key is not set yet. Open Settings and add your free Google Gemini API key (stored only in this browser).',
    )
  }
  if (s.provider === 'openai' && !s.openai_api_key.trim()) {
    throw new Error(
      'OpenAI API key is not set yet. Open Settings and add your OpenAI API key, or switch to free Google Gemini.',
    )
  }
  if (s.provider === 'ollama' && !s.ollama_base_url.trim()) {
    throw new Error('Ollama URL is not configured. Open Settings to enter your Ollama URL.')
  }
}

async function callLLMText(
  s: InternalSettings,
  systemPrompt: string,
  userPrompt: string,
  jsonMode = false,
  temperature = 0.35,
): Promise<string> {
  ensureConfigured(s)

  if (s.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${s.gemini_model || 'gemini-2.5-flash'}:generateContent?key=${encodeURIComponent(s.gemini_api_key.trim())}`
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    })
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      throw new Error(`Gemini API error (${resp.status}): ${errText.slice(0, 260)}`)
    }
    const data = await resp.json()
    const parts = data?.candidates?.[0]?.content?.parts || []
    const text = parts
      .map((p: { text?: string }) => p.text || '')
      .join('')
      .trim()
    if (!text) throw new Error('Gemini returned an empty response.')
    return text
  }

  if (s.provider === 'openai') {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${s.openai_api_key.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: s.openai_model || 'gpt-4o-mini',
        temperature,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      throw new Error(`OpenAI API error (${resp.status}): ${errText.slice(0, 260)}`)
    }
    const data = await resp.json()
    const content = (data?.choices?.[0]?.message?.content || '').trim()
    if (!content) throw new Error('OpenAI returned an empty response.')
    return content
  }

  // Ollama
  const base = (s.ollama_base_url || 'http://localhost:11434').replace(/\/$/, '')
  let resp: Response
  try {
    resp = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: s.ollama_model || 'llama3.2',
        stream: false,
        options: { temperature },
        ...(jsonMode ? { format: 'json' } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })
  } catch {
    throw new Error(
      `Could not reach local Ollama at ${base} from the browser. Make sure Ollama is running with OLLAMA_ORIGINS="*" (or use a Gemini API key in Settings).`,
    )
  }
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '')
    throw new Error(`Ollama error (${resp.status}): ${errText.slice(0, 240)}`)
  }
  const data = await resp.json()
  return (data?.message?.content || '').trim()
}

async function generateStructured<T>(
  s: InternalSettings,
  systemPrompt: string,
  userPrompt: string,
  schemaHint: string,
  temperature = 0.3,
): Promise<T> {
  const strictSys = `${systemPrompt}\n\nCRITICAL OUTPUT RULES:\n- Return ONLY valid JSON matching this shape (no markdown fences, no prose):\n${schemaHint}`
  let currentPrompt = userPrompt
  let lastErr = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callLLMText(s, strictSys, currentPrompt, true, attempt === 0 ? temperature : 0.1)
    const extracted = extractJsonPayload(raw)
    try {
      return JSON.parse(extracted) as T
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e)
      currentPrompt = `Your previous output was invalid JSON (${lastErr}).\nPrevious output:\n${raw.slice(0, 3500)}\nOriginal request:\n${userPrompt.slice(0, 3500)}\nReturn ONLY valid JSON.`
    }
  }
  throw new Error(`AI returned invalid JSON after retry: ${lastErr}`)
}

const RESUME_SCHEMA_HINT = `{
  "contact": {"full_name":"","headline":"","email":"","phone":"","location":"","linkedin":"","github":"","portfolio":""},
  "summary": "",
  "experience": [{"id":"exp_1","company":"","role":"","location":"","start_date":"","end_date":"","is_current":false,"bullets":[""]}],
  "projects": [{"id":"proj_1","name":"","role":"","tech_stack":[""],"url":"","date":"","bullets":[""]}],
  "skills": [{"id":"skill_1","category":"","items":[""]}],
  "education": [{"id":"edu_1","institution":"","degree":"","field_of_study":"","location":"","start_date":"","end_date":"","gpa":"","highlights":[""]}],
  "certifications": [{"id":"cert_1","name":"","issuer":"","date":"","credential_url":""}]
}`

export async function testBrowserConnection(s: InternalSettings): Promise<ConnectionTestResponse> {
  const start = performance.now()
  const model =
    s.provider === 'gemini' ? s.gemini_model : s.provider === 'openai' ? s.openai_model : s.ollama_model
  try {
    ensureConfigured(s)
    if (s.provider === 'ollama') {
      const base = s.ollama_base_url.replace(/\/$/, '')
      const resp = await fetch(`${base}/api/tags`)
      const latency = Math.round(performance.now() - start)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = await resp.json()
      const models = (data?.models || []).map((m: { name?: string }) => m.name).filter(Boolean) as string[]
      const found = models.some((m) => m === s.ollama_model || m.startsWith(`${s.ollama_model}:`))
      return {
        ok: found,
        provider: s.provider,
        model: s.ollama_model,
        latency_ms: latency,
        message: found
          ? `Connected to Ollama! Model '${s.ollama_model}' is ready.`
          : `Connected to Ollama, but '${s.ollama_model}' was not found locally.`,
        available_models: models,
      }
    }
    const reply = await callLLMText(s, 'Reply with the single word OK.', 'Ping', false, 0)
    const latency = Math.round(performance.now() - start)
    return {
      ok: true,
      provider: s.provider,
      model,
      latency_ms: latency,
      message: `Connected to ${s.provider} (${model}) in ${latency}ms. Reply: ${reply.slice(0, 30)}`,
      available_models: [],
    }
  } catch (e) {
    return {
      ok: false,
      provider: s.provider,
      model,
      latency_ms: Math.round(performance.now() - start),
      message: e instanceof Error ? e.message : 'Connection failed.',
      available_models: [],
    }
  }
}

export async function aiGenerateResume(
  s: InternalSettings,
  req: ResumeGenerateRequest,
  language: LanguageCode,
): Promise<ResumeData> {
  const sys = `You are an expert ATS resume writer. Write the entire resume in ${langName(language)}.
NEVER fabricate fake companies, degrees, dates, or certifications. Where metrics are missing, insert editable bracket placeholders like [X%] or [N users].`
  const payload =
    req.mode === 'guided' && req.guided
      ? JSON.stringify(
          { target_role: req.target_role, job_description: req.job_description, ...req.guided },
          null,
          2,
        )
      : `Target Role: ${req.target_role}\nJob Description: ${req.job_description || 'N/A'}\nNotes:\n${req.quick_notes}`
  return generateStructured<ResumeData>(s, sys, payload, RESUME_SCHEMA_HINT, 0.35)
}

export async function aiParseResume(
  s: InternalSettings,
  rawText: string,
  language: LanguageCode,
): Promise<ResumeData> {
  const sys = `You are a precision resume parser. Extract factual details faithfully in ${langName(language)}. Never invent missing dates, companies, degrees, or metrics.`
  return generateStructured<ResumeData>(s, sys, rawText.slice(0, 16000), RESUME_SCHEMA_HINT, 0.1)
}

export async function aiAnalyzeATS(
  s: InternalSettings,
  resume: ResumeData,
  jd: string,
  language: LanguageCode,
): Promise<ATSReport> {
  const sys = `You are an ATS scoring engine. Respond in ${langName(language)}. Score 0-100 across keyword_match, experience_alignment, impact_metrics, formatting_clarity, and overall_score.`
  const hint = `{"overall_score":0,"breakdown":{"keyword_match":0,"experience_alignment":0,"impact_metrics":0,"formatting_clarity":0},"matched_keywords":[""],"missing_keywords":[""],"bullet_suggestions":[{"section":"experience","item_label":"","original":"","suggested":"","reason":""}],"summary_feedback":"","detected_language":"${language}"}`
  const report = await generateStructured<ATSReport>(
    s,
    sys,
    `JOB DESCRIPTION:\n${jd.slice(0, 10000)}\n\nRESUME:\n${promptResume(resume).slice(0, 14000)}`,
    hint,
    0.2,
  )
  report.detected_language = language
  return report
}

export async function aiTailorResume(
  s: InternalSettings,
  resume: ResumeData,
  jd: string,
  language: LanguageCode,
): Promise<TailorResult> {
  const sys = `You are an ethical ATS Resume Tailor. Write in ${langName(language)}.
STRICT ANTI-HALLUCINATION: NEVER invent fake companies, titles, dates, degrees, certifications, or numbers. Insert editable placeholders like [X%] or [N users] where metrics are absent. Preserve exact item IDs from the original resume in section_diffs.`
  const hint = `{"tailored_resume":${RESUME_SCHEMA_HINT},"section_diffs":[{"id":"diff_1","section":"summary","item_id":"summary","label":"Professional Summary","before":"","after":"","reason":"","placeholders_added":["[X%]"]}],"anti_hallucination_notes":[""],"new_ats_report":{"overall_score":0,"breakdown":{"keyword_match":0,"experience_alignment":0,"impact_metrics":0,"formatting_clarity":0},"matched_keywords":[""],"missing_keywords":[""],"bullet_suggestions":[],"summary_feedback":"","detected_language":"${language}"}}`
  const res = await generateStructured<TailorResult>(
    s,
    sys,
    `JOB DESCRIPTION:\n${jd.slice(0, 10000)}\n\nCURRENT RESUME:\n${promptResume(resume).slice(0, 14000)}`,
    hint,
    0.25,
  )
  res.tailored_resume = {
    ...res.tailored_resume,
    photo_data_url: resume.photo_data_url,
    style_config: resume.style_config,
    personal_details: resume.personal_details,
    languages: resume.languages,
    awards: resume.awards,
    references: resume.references,
    references_on_request: resume.references_on_request,
    custom_sections: resume.custom_sections,
  }
  res.new_ats_report.detected_language = language
  return res
}

export async function aiAssistSection(
  s: InternalSettings,
  action: AssistAction,
  sectionType: string,
  content: string | string[],
  jobDescription: string,
  language: LanguageCode,
): Promise<SectionAssistResponse> {
  const taskMap: Record<AssistAction, string> = {
    strengthen: 'Rewrite with stronger action verbs and impact without inventing facts.',
    shorten: 'Tighten concisely while keeping key achievements and ATS keywords.',
    quantify:
      'Highlight measurable impact; insert editable placeholders like [X%] or [N users] where numbers are missing.',
    translate_en_ms: 'Translate naturally into professional Bahasa Melayu for resumes.',
    translate_ms_en: 'Translate naturally into crisp professional English for ATS resumes.',
  }
  const sys = `You are a resume editor. Preferred language: ${langName(language)}. Task: ${taskMap[action]}. Return improved_content as ${Array.isArray(content) ? 'an array of strings with the same count' : 'a single string'}.`
  const hint = `{"improved_content":${Array.isArray(content) ? '[""]' : '""'},"explanation":"","placeholders_added":[""]}`
  return generateStructured<SectionAssistResponse>(
    s,
    sys,
    `Section: ${sectionType}\nJD: ${jobDescription.slice(0, 3000) || 'N/A'}\nContent:\n${JSON.stringify(content)}`,
    hint,
    0.3,
  )
}

export async function aiGenerateCoverLetter(
  s: InternalSettings,
  resume: ResumeData,
  jd: string,
  company: string,
  roleTitle: string,
  tone: CoverLetterTone,
  language: LanguageCode,
  extraNotes = '',
): Promise<{ subject: string; body: string }> {
  const sys = `Write a concise (250-380 word), natural cover letter in ${langName(language)} with a ${tone.replace('_', ' ')} tone. Ground everything strictly in the candidate's real resume.`
  const hint = `{"subject":"","body":""}`
  return generateStructured<{ subject: string; body: string }>(
    s,
    sys,
    `Company: ${company}\nRole: ${roleTitle}\nNotes: ${extraNotes}\nJD:\n${jd.slice(0, 8000)}\nRESUME:\n${promptResume(resume).slice(0, 12000)}`,
    hint,
    0.45,
  )
}

export async function aiOpeningQuestion(
  s: InternalSettings,
  resume: ResumeData,
  jd: string,
  interviewType: InterviewType,
  difficulty: InterviewDifficulty,
  language: LanguageCode,
  retryQuestions?: string[],
): Promise<string> {
  if (retryQuestions && retryQuestions.length > 0) {
    return language === 'ms'
      ? `Mari kita cuba semula soalan ini: ${retryQuestions[0]}`
      : `Let's retry the questions you want to sharpen. ${retryQuestions[0]}`
  }
  const sys = `You are conducting a ${difficulty} ${interviewType} job interview in ${langName(language)}. Ask ONE crisp opening question tailored to the resume and JD (under 3 sentences).`
  const out = await generateStructured<{ question: string }>(
    s,
    sys,
    `JD:\n${jd.slice(0, 6000) || 'General'}\nRESUME:\n${promptResume(resume).slice(0, 9000)}`,
    `{"question":""}`,
    0.55,
  )
  return out.question
}

export async function aiEvaluateTurn(
  s: InternalSettings,
  resume: ResumeData,
  jd: string,
  interviewType: InterviewType,
  difficulty: InterviewDifficulty,
  language: LanguageCode,
  messages: InterviewMessage[],
  currentIdx: number,
  targetCount: number,
  followupUsed: boolean,
  retryQuestions?: string[],
): Promise<{ should_followup: boolean; brief_acknowledgment: string; next_question: string }> {
  if (retryQuestions && retryQuestions.length > 0) {
    if (currentIdx < retryQuestions.length) {
      return {
        should_followup: false,
        brief_acknowledgment: language === 'ms' ? 'Terima kasih!' : 'Thanks for another pass at that one.',
        next_question: retryQuestions[currentIdx],
      }
    }
    return { should_followup: false, brief_acknowledgment: '', next_question: '' }
  }
  const transcript = messages
    .slice(-10)
    .map((m) => `${m.role === 'interviewer' ? 'Interviewer' : 'Candidate'}: ${m.content}`)
    .join('\n')
  const sys = `You are running a ${difficulty} ${interviewType} interview in ${langName(language)}. Progress: answered Q${currentIdx} of ${targetCount}. Can ask follow-up: ${!followupUsed ? 'YES' : 'NO'}. If brief/vague and follow-up allowed, ask one follow-up; otherwise ask the next distinct question.`
  const out = await generateStructured<{
    should_followup: boolean
    brief_acknowledgment: string
    next_question: string
  }>(
    s,
    sys,
    `TRANSCRIPT:\n${transcript}\n\nJD:\n${jd.slice(0, 5000)}\nRESUME:\n${promptResume(resume).slice(0, 7000)}`,
    `{"should_followup":false,"brief_acknowledgment":"","next_question":""}`,
    0.5,
  )
  if (followupUsed) out.should_followup = false
  return out
}

export async function aiHint(
  s: InternalSettings,
  question: string,
  resume: ResumeData,
  jd: string,
  language: LanguageCode,
): Promise<InterviewHintResponse> {
  const sys = `You are a friendly interview coach whispering a concise hint in ${langName(language)}. Cite real roles/projects from the candidate's resume.`
  return generateStructured<InterviewHintResponse>(
    s,
    sys,
    `QUESTION: ${question}\nJD:\n${jd.slice(0, 3000)}\nRESUME:\n${promptResume(resume).slice(0, 7000)}`,
    `{"hint":"","star_prompts":[""],"resume_references":[""]}`,
    0.4,
  )
}

export async function aiScorecard(
  s: InternalSettings,
  messages: InterviewMessage[],
  resume: ResumeData,
  jd: string,
  interviewType: InterviewType,
  difficulty: InterviewDifficulty,
  language: LanguageCode,
): Promise<InterviewScorecard> {
  const sys = `You are an expert interview evaluator creating a Post-Interview Scorecard in ${langName(language)} for a ${difficulty} ${interviewType} interview. Provide honest 0-100 scores, strengths, improvements, and personalized model answers grounded strictly in the candidate's resume. Put any question scoring < 75 into weak_question_prompts.`
  const hint = `{"overall_score":0,"readiness_label":"Developing","categories":{"relevance":0,"star_structure":0,"clarity":0,"role_depth":0,"communication":0},"executive_summary":"","top_strengths":[""],"priority_improvements":[""],"question_evaluations":[{"question_number":1,"question":"","user_answer":"","score":0,"strengths":[""],"improvements":[""],"model_answer":""}],"weak_question_prompts":[""]}`
  const transcript = JSON.stringify(messages).slice(0, 12000)
  const sc = await generateStructured<InterviewScorecard>(
    s,
    sys,
    `MESSAGES:\n${transcript}\nJD:\n${jd.slice(0, 4000)}\nRESUME:\n${promptResume(resume).slice(0, 8000)}`,
    hint,
    0.25,
  )
  if (!sc.weak_question_prompts || sc.weak_question_prompts.length === 0) {
    sc.weak_question_prompts = (sc.question_evaluations || [])
      .filter((e) => e.score < 75 && e.question)
      .map((e) => e.question)
  }
  return sc
}

function promptResume(resume: ResumeData) {
  return JSON.stringify({
    ...resume,
    photo_data_url: undefined,
    style_config: undefined,
    personal_details: undefined,
    references: undefined,
  })
}
