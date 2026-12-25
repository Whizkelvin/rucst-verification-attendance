import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'
import { rolePath } from '../lib/roles'

export function LoadingScreen() {
  return <main className="flex items-center justify-center gap-2.5 p-9 text-xs text-slate-500 min-h-screen" aria-live="polite"><span className="h-[17px] w-[17px] animate-spin rounded-full border-2 border-slate-200 border-t-primary-light" />Loading your secure workspace…</main>
}

export function ProtectedRoute({ roles, children }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  if (!profile || !profile.is_active) return <Navigate to="/unauthorized" replace />
  if (profile.must_change_password) return <Navigate to="/change-password" replace />
  if (roles && !roles.includes(profile.role)) return <Navigate to={rolePath(profile.role) || '/unauthorized'} replace />
  return children ?? <Outlet />
}
