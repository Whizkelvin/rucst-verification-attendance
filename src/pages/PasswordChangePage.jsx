import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { FiArrowRight, FiShield } from 'react-icons/fi'
import { useAuth } from '../auth/useAuth'
import { PageFooter } from '../components/PageFooter'
import { PageHeader } from '../components/PageHeader'
import { LoadingScreen } from '../auth/ProtectedRoute'
import { displayName, errorMessage, rolePath } from '../lib/roles'
import { requireSupabase } from '../lib/supabase'
export default function PasswordChangePage() {
  const { session, profile, loading, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [passwordUpdated, setPasswordUpdated] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  if (!profile || !profile.is_active) return <Navigate to="/unauthorized" replace />
  if (!profile.must_change_password) return <Navigate to={rolePath(profile.role) || '/unauthorized'} replace />

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!passwordUpdated && password.length < 12) return setError('Choose a password with at least 12 characters.')
    if (!passwordUpdated && password !== confirmation) return setError('The passwords do not match.')
    setBusy(true)
    let updated = passwordUpdated
    try {
      const client = requireSupabase()
      if (!updated) {
        const { error: updateError } = await client.auth.updateUser({ password })
        if (updateError) throw updateError
        updated = true
        setPasswordUpdated(true)
      }
      const { data, error: completionError } = await client.functions.invoke('password-change-complete')
      if (completionError) {
        let detail = completionError.message
        if (completionError.context && typeof completionError.context.clone === 'function') {
          try {
            const body = await completionError.context.clone().json()
            if (typeof body.error === 'string') detail = body.error
          } catch {
            detail = completionError.message
          }
        }
        throw new Error(`Your password was changed, but first-login setup could not be completed. Retry setup: ${detail}`)
      }
      if (data?.error) throw new Error(data.error)
      const updatedProfile = await refreshProfile()
      navigate(rolePath(updatedProfile?.role) || '/unauthorized', { replace: true })
    } catch (submitError) {
      setError(errorMessage(submitError))
    } finally {
      setBusy(false)
      if (updated) {
        setPassword('')
        setConfirmation('')
      }
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-br from-emerald-50 to-surface">
      <PageHeader variant="auth"><span className="text-[9px] font-extrabold tracking-[.14em] text-slate-600">REQUIRED ACCOUNT SETUP</span></PageHeader>
      <section className="mx-auto my-8 w-[min(100%-36px,450px)] rounded-2xl border border-slate-200 bg-white px-[38px] py-[35px] shadow-xl [&_h1]:mb-2 [&_h1]:mt-2 [&_h1]:font-serif [&_h1]:text-[30px] [&_h1]:font-medium [&_h1]:text-primary [&>p]:mb-6 [&>p]:text-[13px] [&>p]:leading-relaxed [&>p]:text-slate-600 max-[760px]:my-[25px] max-[760px]:px-6 max-[760px]:py-7">
        <div className="mb-[21px] grid h-[43px] w-[43px] place-items-center rounded-xl bg-primary/5 text-primary-light [&_svg]:h-[21px] [&_svg]:w-[21px]"><FiShield /></div>
        <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-secondary">FIRST SIGN-IN</span>
        <h1>Set a new password</h1>
        <p>Welcome, {displayName(profile)}. Create a private password before opening your workspace.</p>
        <form className="flex flex-col gap-[15px] [&>label]:flex [&>label]:flex-col [&>label]:gap-[7px] [&>label]:text-[11px] [&>label]:font-bold [&>label]:text-slate-700 [&_input]:min-h-10 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-200 [&_input]:bg-white [&_input]:px-3 [&_input]:py-2 [&_input]:text-xs [&_input]:text-slate-800 [&_input]:outline-none [&_input]:focus:border-primary-light [&_input]:focus:ring-2 [&_input]:focus:ring-primary-light/10" onSubmit={submit}>
          {!passwordUpdated && <label>New password<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} aria-describedby="password-hint" /></label>}
          {!passwordUpdated && <small id="password-hint" className="text-[10px] font-normal leading-relaxed text-slate-500">Use at least 12 characters.</small>}
          {!passwordUpdated && <label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>}
          {error && <div className="rounded-lg bg-red-50 p-2.5 text-[11px] leading-relaxed text-secondary" role="alert">{error}</div>}
          <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border  px-4 py-2.5 text-[13px] font-bold no-underline transition duration-150 ease-out [&_svg]:h-4 [&_svg]:w-4 [&:hover:not(:disabled)]:-translate-y-px border-primary-light bg-primary-light text-white hover:bg-primary w-full" disabled={busy}>{busy ? 'Updating password…' : passwordUpdated ? 'Complete setup' : 'Update password'} <FiArrowRight /></button>
        </form>
        <button className="rounded px-2 py-1 text-xs font-bold text-primary-light hover:text-primary hover:underline mt-3.5" type="button" onClick={async () => {
          const { error: signOutError } = await requireSupabase().auth.signOut()
          if (signOutError) setError(signOutError.message)
          else navigate('/login', { replace: true })
        }}>Sign out</button>
      </section>
      <PageFooter />
    </main>
  )
}
