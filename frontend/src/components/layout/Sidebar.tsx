import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FileText,
  Mail,
  Mic,
  Moon,
  Settings,

  Sun,
  UserCheck,
} from 'lucide-react'
import { useState } from 'react'
import { IS_STATIC_MODE } from '../../api/client'
import { useApp } from '../../context/AppContext'
import type { NavPage } from '../../types'

const NAV_ITEMS: { id: NavPage; label: string; shortLabel: string; icon: typeof Briefcase }[] = [
  { id: 'dashboard', label: 'Job Workspaces', shortLabel: 'Jobs', icon: Briefcase },
  { id: 'profile', label: 'Master resume', shortLabel: 'Profile', icon: UserCheck },
  { id: 'studio', label: 'Resume Studio', shortLabel: 'Studio', icon: FileText },
  { id: 'cover-letter', label: 'Cover Letter', shortLabel: 'Letter', icon: Mail },
  { id: 'interview', label: 'Interview Coach', shortLabel: 'Coach', icon: Mic },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
]

export function Sidebar() {
  const { page, setPage, theme, toggleTheme, settings, backendOffline } = useApp()
  const [collapsed, setCollapsed] = useState(false)

  const providerLabel = settings
    ? settings.provider === 'gemini'
      ? 'Gemini'
      : settings.provider === 'openai'
      ? 'OpenAI'
      : 'Ollama'
    : 'Offline'

  return (
    <aside
      className={`no-print flex flex-col shrink-0 border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 app-nav ${
        collapsed ? 'w-[70px]' : 'w-60'
      }`}
    >
      {/* Brand */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-100 dark:border-zinc-800/80">
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100 truncate">
                CareerCraft AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                {IS_STATIC_MODE ? 'Saved in this browser' : 'Local-First Career Studio'}
              </div>
            </div>
          </div>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
            collapsed ? 'mx-auto' : ''
          }`}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, shortLabel, icon: Icon }) => {
          const active = page === id
          return (
            <button
              key={id} aria-current={active ? 'page' : undefined}
              onClick={() => setPage(id)}
              title={collapsed ? label : undefined}
              className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed ? (
                <><span className="hidden md:inline truncate">{label}</span><span className="md:hidden">{shortLabel}</span></>
              ) : (
                <span className="sr-only">{shortLabel}</span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Footer status & theme toggle */}
      <div className="p-3 border-t border-slate-100 dark:border-zinc-800/80 space-y-2">
        {!collapsed && (
          <button
            onClick={() => setPage('settings')}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/70 dark:border-zinc-700/60 text-xs hover:border-teal-400 transition-colors"
          >
            <span className="flex items-center gap-2 text-slate-600 dark:text-zinc-300 truncate">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  backendOffline
                    ? 'bg-red-500'
                    : settings?.is_configured
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
                }`}
              />
              {backendOffline ? 'API Offline' : `AI: ${providerLabel}`}
            </span>
            <span className="text-[11px] font-medium text-teal-600 dark:text-teal-400 shrink-0">
              {settings?.is_configured ? 'Ready' : 'Setup'}
            </span>
          </button>
        )}

        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
          {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
        </button>
      </div>
    </aside>
  )
}
