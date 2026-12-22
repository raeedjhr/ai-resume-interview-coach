import { Clock, Flag, Lightbulb, Loader2, Send, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { useApp } from '../../context/AppContext'
import type { InterviewHintResponse, InterviewSession } from '../../types'
import { VoiceControls, speakText } from './VoiceControls'

export function ChatInterface({
  session,
  voiceRate = 1.0,
  initialAutoSpeak = true,
  onSessionUpdate,
  onBackToSetup,
}: {
  session: InterviewSession
  voiceRate?: number
  initialAutoSpeak?: boolean
  onSessionUpdate: (s: InterviewSession) => void
  onBackToSetup: () => void
}) {
  const { toast } = useApp()
  const [answer, setAnswer] = useState('')
  const [sending, setSending] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [hint, setHint] = useState<InterviewHintResponse | null>(null)
  const [hintLoading, setHintLoading] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(session.mode === 'voice' || initialAutoSpeak)
  const [elapsed, setElapsed] = useState(0)
  const lastSpokenIdRef = useRef<string | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const lastInterviewerMsg = [...session.messages].reverse().find((m) => m.role === 'interviewer')

  useEffect(() => {
    setElapsed(0)
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(timer)
  }, [lastInterviewerMsg?.id])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [session.messages.length, hint])

  useEffect(() => {
    if (
      autoSpeak &&
      session.mode === 'voice' &&
      lastInterviewerMsg &&
      lastInterviewerMsg.id !== lastSpokenIdRef.current
    ) {
      lastSpokenIdRef.current = lastInterviewerMsg.id
      speakText(lastInterviewerMsg.content, session.language, voiceRate)
    }
  }, [autoSpeak, lastInterviewerMsg, session.language, session.mode, voiceRate])

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }

  const handleSend = async () => {
    const trimmed = answer.trim()
    if (!trimmed || sending) return
    setSending(true)
    setHint(null)
    try {
      const res = await api.submitAnswer(session.id, trimmed, elapsed)
      setAnswer('')
      onSessionUpdate(res.session)
      if (res.completed) {
        toast('Interview complete! Your scorecard is ready.', 'success')
      } else if (res.followup_asked) {
        toast('Interviewer asked a follow-up question.', 'info')
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed to submit answer.', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleHint = async () => {
    setHintLoading(true)
    try {
      const h = await api.getHint(session.id)
      setHint(h)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not fetch hint.', 'error')
    } finally {
      setHintLoading(false)
    }
  }

  const handleFinishEarly = async () => {
    setFinishing(true)
    try {
      const updated = await api.finishInterview(session.id)
      onSessionUpdate(updated)
      toast('Scorecard generated!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Answer at least one question first.', 'error')
    } finally {
      setFinishing(false)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[540px] rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackToSetup}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            ← Back
          </button>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{session.title}</div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
              <span>
                Question {session.current_question_index} of {session.target_question_count}
              </span>
              {session.followup_used_for_current && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium">
                  Follow-up
                </span>
              )}
              <span className="uppercase font-medium text-teal-600 dark:text-teal-400">{session.language}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-700 dark:text-zinc-200">
            <Clock className="w-3.5 h-3.5 text-teal-600" />
            {formatTime(elapsed)}
          </div>
          <button
            onClick={handleFinishEarly}
            disabled={finishing || sending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-teal-400 disabled:opacity-50"
          >
            {finishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
            Finish & Grade
          </button>
        </div>
      </div>

      {/* Chat Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {session.messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'candidate' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                m.role === 'candidate'
                  ? 'bg-teal-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 rounded-bl-sm border border-slate-200/70 dark:border-zinc-700/70'
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-1">
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    m.role === 'candidate' ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                  }`}
                >
                  {m.role === 'candidate'
                    ? 'Your Answer'
                    : m.is_followup
                    ? `Interviewer · Follow-up`
                    : `Interviewer · Q${m.question_number ?? ''}`}
                </span>
                {m.role === 'interviewer' && (
                  <button
                    onClick={() => speakText(m.content, session.language, voiceRate)}
                    className="text-slate-400 hover:text-teal-600 dark:hover:text-teal-300"
                    title="Read question aloud"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="bg-slate-100 dark:bg-zinc-800 rounded-2xl px-4 py-3 text-xs text-slate-500 dark:text-zinc-400 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" /> Evaluating your response...
            </div>
          </div>
        )}

        {hint && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
              <Lightbulb className="w-4 h-4" /> Coaching Hint
            </div>
            <p className="text-amber-900 dark:text-amber-100">{hint.hint}</p>
            {hint.star_prompts.length > 0 && (
              <ul className="list-disc pl-5 text-amber-900/90 dark:text-amber-200 space-y-0.5">
                {hint.star_prompts.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            )}
            {hint.resume_references.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {hint.resume_references.map((r, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-amber-200 dark:border-amber-700 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                  >
                    Mention: {r}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/90 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <VoiceControls
            language={session.language}
            autoSpeak={autoSpeak}
            onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
            onTranscript={(chunk) => setAnswer((prev) => (prev ? `${prev} ${chunk}` : chunk))}
            disabled={sending}
          />
          <button
            type="button"
            onClick={handleHint}
            disabled={hintLoading || sending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 disabled:opacity-60"
          >
            {hintLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lightbulb className="w-3.5 h-3.5" />}
            Get a Hint
          </button>
        </div>

        <div className="flex gap-2 items-end">
          <textarea
            rows={3}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                void handleSend()
              }
            }}
            placeholder={
              session.language === 'ms'
                ? 'Taip atau rakam jawapan anda (Ctrl+Enter untuk hantar)...'
                : 'Type or speak your answer using the STAR method (Ctrl+Enter to send)...'
            }
            className="flex-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 resize-none"
          />
          <button
            onClick={handleSend}
            disabled={!answer.trim() || sending}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </div>
      </div>
    </div>
  )
}
