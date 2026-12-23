import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { NavPage, ResumeRecord, SettingsData, WorkspaceSummary } from '../types'

interface ToastItem {
  id: number
  kind: 'success' | 'error' | 'info'
  message: string
}

interface AppContextValue {
  page: NavPage
  setPage: (p: NavPage) => void
  theme: 'light' | 'dark'
  toggleTheme: () => void
  settings: SettingsData | null
  refreshSettings: () => Promise<void>
  workspaces: WorkspaceSummary[]
  refreshWorkspaces: () => Promise<WorkspaceSummary[]>
  resumes: ResumeRecord[]
  refreshResumes: () => Promise<ResumeRecord[]>
  activeWorkspaceId: number | null
  setActiveWorkspaceId: (id: number | null) => void
  activeResumeId: number | null
  setActiveResumeId: (id: number | null) => void
  openWorkspaceInStudio: (workspaceId: number, resumeId?: number | null) => void
  openWorkspaceInCoverLetter: (workspaceId: number) => void
  openWorkspaceInInterview: (workspaceId: number) => void
  toast: (message: string, kind?: ToastItem['kind']) => void
  backendOffline: boolean
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<NavPage>('dashboard')
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('careercraft_theme')
    if (saved === 'dark' || saved === 'light') return saved
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([])
  const [resumes, setResumes] = useState<ResumeRecord[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<number | null>(null)
  const [activeResumeId, setActiveResumeId] = useState<number | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [backendOffline, setBackendOffline] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('careercraft_theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const toast = useCallback((message: string, kind: ToastItem['kind'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev, { id, kind, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  const refreshSettings = useCallback(async () => {
    try {
      const s = await api.getSettings()
      setSettings(s)
      setBackendOffline(false)
    } catch {
      setBackendOffline(true)
    }
  }, [])

  const refreshWorkspaces = useCallback(async () => {
    try {
      const list = await api.listWorkspaces()
      setWorkspaces(list)
      setBackendOffline(false)
      return list
    } catch {
      setBackendOffline(true)
      return []
    }
  }, [])

  const refreshResumes = useCallback(async () => {
    try {
      const list = await api.listResumes()
      setResumes(list)
      setBackendOffline(false)
      return list
    } catch {
      setBackendOffline(true)
      return []
    }
  }, [])

  useEffect(() => {
    void refreshSettings()
    void refreshWorkspaces()
    void refreshResumes()
  }, [refreshSettings, refreshWorkspaces, refreshResumes])

  const openWorkspaceInStudio = useCallback((workspaceId: number, resumeId?: number | null) => {
    setActiveWorkspaceId(workspaceId)
    if (resumeId !== undefined) setActiveResumeId(resumeId)
    setPage('studio')
  }, [])

  const openWorkspaceInCoverLetter = useCallback((workspaceId: number) => {
    setActiveWorkspaceId(workspaceId)
    setPage('cover-letter')
  }, [])

  const openWorkspaceInInterview = useCallback((workspaceId: number) => {
    setActiveWorkspaceId(workspaceId)
    setPage('interview')
  }, [])

  return (
    <AppContext.Provider
      value={{
        page,
        setPage,
        theme,
        toggleTheme,
        settings,
        refreshSettings,
        workspaces,
        refreshWorkspaces,
        resumes,
        refreshResumes,
        activeWorkspaceId,
        setActiveWorkspaceId,
        activeResumeId,
        setActiveResumeId,
        openWorkspaceInStudio,
        openWorkspaceInCoverLetter,
        openWorkspaceInInterview,
        toast,
        backendOffline,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div role="status" className="fixed top-4 md:top-auto md:bottom-5 right-5 left-5 md:left-auto z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              t.kind === 'error'
                ? 'bg-red-50/95 text-red-800 border-red-200 dark:bg-red-950/90 dark:text-red-200 dark:border-red-800'
                : t.kind === 'success'
                ? 'bg-emerald-50/95 text-emerald-800 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-200 dark:border-emerald-800'
                : 'bg-white/95 text-slate-800 border-slate-200 dark:bg-zinc-900/95 dark:text-zinc-100 dark:border-zinc-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
