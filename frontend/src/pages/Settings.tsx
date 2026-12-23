import { CheckCircle2, Loader2, PlugZap, Save, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { IS_STATIC_MODE, api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { ConnectionTestResponse, LanguagePreference, ProviderName } from '../types'

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500'

export function Settings() {
  const { theme, toggleTheme, settings, refreshSettings, toast } = useApp()
  const [provider, setProvider] = useState<ProviderName>('gemini')
  const [geminiKey, setGeminiKey] = useState('')
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash')
  const [openaiKey, setOpenaiKey] = useState('')
  const [openaiModel, setOpenaiModel] = useState('gpt-4o-mini')
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
  const [ollamaModel, setOllamaModel] = useState('llama3.2')
  const [defaultLanguage, setDefaultLanguage] = useState<LanguagePreference>('auto')
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [voiceAutoSpeak, setVoiceAutoSpeak] = useState(true)
  const [voiceRate, setVoiceRate] = useState(1.0)

  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ConnectionTestResponse | null>(null)

  useEffect(() => {
    if (!settings) return
    setProvider(settings.provider)
    setGeminiModel(settings.gemini_model)
    setOpenaiModel(settings.openai_model)
    setOllamaUrl(settings.ollama_base_url)
    setOllamaModel(settings.ollama_model)
    setDefaultLanguage(settings.default_language)
    setVoiceEnabled(settings.voice_enabled)
    setVoiceAutoSpeak(settings.voice_auto_speak)
    setVoiceRate(settings.voice_rate)
  }, [settings])

  const buildPayload = () => {
    const payload: Record<string, unknown> = {
      provider,
      gemini_model: geminiModel.trim(),
      openai_model: openaiModel.trim(),
      ollama_base_url: ollamaUrl.trim(),
      ollama_model: ollamaModel.trim(),
      default_language: defaultLanguage,
      voice_enabled: voiceEnabled,
      voice_auto_speak: voiceAutoSpeak,
      voice_rate: voiceRate,
    }
    if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim()
    if (openaiKey.trim()) payload.openai_api_key = openaiKey.trim()
    return payload
  }

  const handleSave = async (e: React.SyntheticEvent, clear = false) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.updateSettings(clear ? { gemini_api_key: '', openai_api_key: '' } : buildPayload())
      setGeminiKey('')
      setOpenaiKey('')
      await refreshSettings()
      toast(clear ? 'Keys cleared.' : IS_STATIC_MODE ? 'Browser settings saved.' : 'Settings saved locally.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save settings.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await api.testConnection(buildPayload())
      setTestResult(res)
      toast(res.ok ? 'Connection successful!' : res.message, res.ok ? 'success' : 'error')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Connection test failed.', 'error')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">Settings</h1>
        <button className="md:hidden text-sm underline" onClick={toggleTheme}>Use {theme === 'dark' ? 'light' : 'dark'} mode</button>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          {IS_STATIC_MODE
            ? 'Documents and history stay in browser storage. Keys clear when you reload or close this tab. AI requests send the key and relevant content to your provider.'
            : 'Configure your AI engine (Gemini, OpenAI, or local offline Ollama), default language, and voice options. All settings stay in your local SQLite database.'}
        </p>
      </div>

      <form onSubmit={e => handleSave(e)} className="space-y-5">
        {/* Provider Selection */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">AI Provider</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'gemini' as const, label: 'Google Gemini', desc: 'Fast & generous free tier' },
              { id: 'openai' as const, label: 'OpenAI API', desc: 'GPT-4o mini / GPT-4o' },
              { id: 'ollama' as const, label: 'Local Ollama', desc: '100% free & offline' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setProvider(p.id)
                  setTestResult(null)
                }}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  provider === p.id
                    ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50'
                    : 'border-slate-200 dark:border-zinc-700 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{p.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>

          {provider === 'gemini' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  Gemini API Key {settings?.has_gemini_key && <span className="text-emerald-600">{IS_STATIC_MODE ? '(In this tab)' : '(Saved)'}</span>}
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder={settings?.gemini_api_key_masked || 'AIza...'}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Model</label>
                <input
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  placeholder="gemini-2.5-flash"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {provider === 'openai' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  OpenAI API Key {settings?.has_openai_key && <span className="text-emerald-600">{IS_STATIC_MODE ? '(In this tab)' : '(Saved)'}</span>}
                </label>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder={settings?.openai_api_key_masked || 'sk-...'}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Model</label>
                <input
                  value={openaiModel}
                  onChange={(e) => setOpenaiModel(e.target.value)}
                  placeholder="gpt-4o-mini"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {provider === 'ollama' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  Ollama Server URL
                </label>
                <input
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">Model</label>
                <input
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="llama3.2 or qwen2.5:7b"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:border-teal-400 disabled:opacity-60"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlugZap className="w-3.5 h-3.5 text-teal-600" />}
              Test Connection
            </button>
            {testResult && (
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  testResult.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {testResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
          {testResult?.available_models && testResult.available_models.length > 0 && (
            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
              Installed Ollama models: {testResult.available_models.join(', ')}
            </div>
          )}
        </div>

        {/* Language & Voice */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Language & Voice Preferences</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Default Output Language
              </label>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value as LanguagePreference)}
                className={inputCls}
              >
                <option value="auto">Auto-detect from Job Description</option>
                <option value="en">English</option>
                <option value="ms">Bahasa Melayu</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Voice Reading Speed ({voiceRate.toFixed(1)}x)
              </label>
              <input
                type="range"
                min="0.7"
                max="1.4"
                step="0.1"
                value={voiceRate}
                onChange={(e) => setVoiceRate(Number(e.target.value))}
                className="w-full accent-teal-600 mt-2"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-slate-700 dark:text-zinc-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
                className="accent-teal-600"
              />
              Enable Web Speech API voice input in Interview Coach
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={voiceAutoSpeak}
                onChange={(e) => setVoiceAutoSpeak(e.target.checked)}
                className="accent-teal-600"
              />
              Auto-read questions aloud in Voice Mode
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Settings
        </button>
        {IS_STATIC_MODE && (
          <button type="button" disabled={saving} onClick={e => handleSave(e, true)}
            className="px-4 py-3 text-sm font-semibold underline">Clear keys</button>
        )}
      </form>
    </div>
  )
}
