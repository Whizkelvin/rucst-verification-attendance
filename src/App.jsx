import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { AuthContext } from './auth/authContext'
import { useAuth } from './auth/useAuth'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './layouts/AppShell'
import { displayName, ROLE_LABELS, rolePath } from './lib/roles'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import PasswordChangePage from './pages/PasswordChangePage'
import UnauthorizedPage from './pages/UnauthorizedPage'
import AccountsPage from './pages/accounts/AccountsPage'
import AdminPage from './pages/admin/AdminPage'
import ExamOfficerPage from './pages/officer/ExamOfficerPage'
import InvigilatorPage from './pages/invigilator/InvigilatorPage'

function WorkspaceRoute({ roles, children }) {
  const { profile } = useAuth()
  if (!roles.includes(profile.role)) return <Navigate to={rolePath(profile.role) || '/unauthorized'} replace />
  return <AppShell>{children}</AppShell>
}

function PublicRouteGroup() {
  return <Outlet />
}

const previewPages = {
  accounts_office: AccountsPage,
  exam_officer: ExamOfficerPage,
  invigilator: InvigilatorPage,
  system_admin: AdminPage,
}

function PreviewWorkspace() {
  const { role } = useParams()
  const Page = previewPages[role]
  if (!Page) return <Navigate to="/" replace />

  const profile = {
    id: `preview-${role}`,
    surname: 'Demo',
    other_names: ROLE_LABELS[role].replace('System Admin', 'Alex').replace('Exam Officer', 'Morgan').replace('Accounts Officer', 'Riley').replace('Invigilator', 'Jordan'),
    email: `${role}@preview.local`,
    role,
    is_active: true,
    must_change_password: false,
    is_preview: true,
  }
  const authValue = {
    session: { user: { id: profile.id } },
    profile,
    loading: false,
    profileError: '',
    refreshProfile: async () => profile,
  }

  return (
    <AuthContext.Provider value={authValue}>
      <AppShell>
        <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="mb-1 text-xs font-extrabold uppercase tracking-wide">Development preview · sample data only</p>
          <p className="mb-3 text-xs">Changes are disabled and nothing is saved. Choose a workspace to preview:</p>
          <nav className="flex flex-wrap gap-2" aria-label="Preview workspaces">
            {Object.entries(ROLE_LABELS).map(([key, label]) => (
              <Link key={key} to={`/preview/${key}`} className={`rounded-lg border px-3 py-2 text-xs font-bold no-underline ${key === role ? 'border-primary bg-primary text-white' : 'border-amber-300 bg-white text-primary-light hover:bg-amber-100'}`}>
                {label}
              </Link>
            ))}
          </nav>
          <p className="mb-0 mt-2 text-[10px] text-amber-900">Previewing as {displayName(profile)}. Use “Exit preview” in the sidebar to return home.</p>
        </div>
        <Page />
      </AppShell>
    </AuthContext.Provider>
  )
}

function NotFound() {
  return <main className="grid min-h-screen place-items-center bg-surface p-6"><section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl [&_h1]:mb-3 [&_h1]:font-serif [&_h1]:text-3xl [&_h1]:text-primary [&_p]:mb-6 [&_p]:text-sm [&_p]:text-slate-600"><h1>Page not found</h1><p>This page may have moved or is unavailable.</p><a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border  px-4 py-2.5 text-[13px] font-bold no-underline transition duration-150 ease-out [&_svg]:h-4 [&_svg]:w-4 [&:hover:not(:disabled)]:-translate-y-px border-primary-light bg-primary-light text-white hover:bg-primary" href="/">Return home</a></section></main>
}

function RouteTable() {
  const { loading } = useAuth()
  if (loading) return <main className="flex items-center justify-center gap-2.5 p-9 text-xs text-slate-500 min-h-screen" aria-live="polite"><span className="h-[17px] w-[17px] animate-spin rounded-full border-2 border-slate-200 border-t-primary-light" />Loading Regent Exam Verify…</main>
  return (
    <Routes>
      <Route element={<PublicRouteGroup />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="change-password" element={<PasswordChangePage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />
      </Route>
      {import.meta.env.DEV && <Route path="preview/:role" element={<PreviewWorkspace />} />}
      <Route element={<ProtectedRoute />}>
        <Route path="accounts" element={<WorkspaceRoute roles={['accounts_office']}><AccountsPage /></WorkspaceRoute>} />
        <Route path="exam-officer" element={<WorkspaceRoute roles={['exam_officer']}><ExamOfficerPage /></WorkspaceRoute>} />
        <Route path="invigilator" element={<WorkspaceRoute roles={['invigilator']}><InvigilatorPage /></WorkspaceRoute>} />
        <Route path="admin" element={<WorkspaceRoute roles={['system_admin']}><AdminPage /></WorkspaceRoute>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AuthProvider><RouteTable /></AuthProvider></BrowserRouter>
}

export function RoleRedirect() {
  const { profile } = useAuth()
  return <Navigate to={profile?.must_change_password ? '/change-password' : ({
    system_admin: '/admin',
    exam_officer: '/exam-officer',
    accounts_office: '/accounts',
    invigilator: '/invigilator',
  }[profile?.role] || '/unauthorized')} replace />
}
