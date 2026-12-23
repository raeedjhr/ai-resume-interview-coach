import { Sidebar } from './components/layout/Sidebar'
import { AppProvider, useApp } from './context/AppContext'
import { BaseProfilePage } from './pages/BaseProfilePage'
import { CoverLetterPage } from './pages/CoverLetterPage'
import { Dashboard } from './pages/Dashboard'
import { InterviewCoach } from './pages/InterviewCoach'
import { ResumeStudio } from './pages/ResumeStudio'
import { Settings } from './pages/Settings'

function AppShell() {
  const { page } = useApp()

  return (
    <div className="flex flex-col md:flex-row h-dvh w-full overflow-hidden bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      <Sidebar />
      <main key={page} className={`flex-1 min-w-0 ${page === 'studio' ? 'overflow-hidden h-full' : 'overflow-y-auto h-full'}`}>
        {page === 'dashboard' && <Dashboard />}
        {page === 'profile' && <BaseProfilePage />}
        {page === 'studio' && <ResumeStudio />}
        {page === 'cover-letter' && <CoverLetterPage />}
        {page === 'interview' && <InterviewCoach />}
        {page === 'settings' && <Settings />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}
