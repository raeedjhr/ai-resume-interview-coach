import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { LanguageCode } from '../../types'

// Minimal local Web Speech API typings so TypeScript compiles cleanly everywhere.
interface BrowserSpeechRecognitionAlternative {
  transcript: string
}
interface BrowserSpeechRecognitionResult {
  isFinal: boolean
  0: BrowserSpeechRecognitionAlternative
}
interface BrowserSpeechRecognitionEvent {
  resultIndex: number
  results: ArrayLike<BrowserSpeechRecognitionResult>
}
interface BrowserSpeechRecognition {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null
  onerror: ((ev: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionCtor = new () => BrowserSpeechRecognition

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function speakText(text: string, language: LanguageCode, rate = 1.0): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = language === 'ms' ? 'ms-MY' : 'en-US'
    utter.rate = rate
    window.speechSynthesis.speak(utter)
  } catch {
    /* ignore speech errors */
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function VoiceControls({
  language,
  autoSpeak,
  onToggleAutoSpeak,
  onTranscript,
  disabled = false,
}: {
  language: LanguageCode
  autoSpeak: boolean
  onToggleAutoSpeak: () => void
  onTranscript: (text: string) => void
  disabled?: boolean
}) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const recRef = useRef<BrowserSpeechRecognition | null>(null)

  const sttSupported = typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
      stopSpeaking()
    }
  }, [])

  const toggleMic = () => {
    setVoiceError(null)
    if (listening) {
      recRef.current?.stop()
      setListening(false)
      setInterim('')
      return
    }
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setVoiceError('Voice input is not supported in this browser. Use text mode or Chrome/Edge.')
      return
    }
    try {
      const rec = new Ctor()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = language === 'ms' ? 'ms-MY' : 'en-US'
      rec.onresult = (event) => {
        let finalChunk = ''
        let interimChunk = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const txt = event.results[i][0].transcript
          if (event.results[i].isFinal) {
            finalChunk += txt + ' '
          } else {
            interimChunk += txt
          }
        }
        setInterim(interimChunk)
        if (finalChunk.trim()) {
          onTranscript(finalChunk.trim())
        }
      }
      rec.onerror = (ev) => {
        setVoiceError(`Mic notice: ${ev.error}. You can continue typing in text mode.`)
        setListening(false)
      }
      rec.onend = () => {
        setListening(false)
        setInterim('')
      }
      recRef.current = rec
      rec.start()
      setListening(true)
    } catch {
      setVoiceError('Could not start microphone. Please allow mic permission or use text mode.')
      setListening(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleMic}
        disabled={disabled}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
          listening
            ? 'bg-red-500 text-white border-red-600 animate-pulse'
            : sttSupported
            ? 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700 hover:border-teal-400'
            : 'bg-slate-100 dark:bg-zinc-800/50 text-slate-400 border-slate-200 dark:border-zinc-700 cursor-not-allowed'
        }`}
        title={sttSupported ? 'Click to speak answer' : 'Browser does not support SpeechRecognition'}
      >
        {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        {listening ? 'Stop Mic' : sttSupported ? 'Speak Answer' : 'Voice Unavailable'}
      </button>

      {ttsSupported && (
        <button
          type="button"
          onClick={onToggleAutoSpeak}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            autoSpeak
              ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
              : 'bg-white dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
          }`}
        >
          {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          {autoSpeak ? 'AI Voice On' : 'AI Voice Off'}
        </button>
      )}

      {interim && (
        <span className="text-[11px] italic text-teal-600 dark:text-teal-400 truncate max-w-xs">
          “{interim}…”
        </span>
      )}
      {voiceError && <span className="text-[11px] text-amber-600 dark:text-amber-400">{voiceError}</span>}
    </div>
  )
}
