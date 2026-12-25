import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiShield } from 'react-icons/fi'
import { useAuth } from '../auth/useAuth'
import { PageFooter } from '../components/PageFooter'
import { PageHeader } from '../components/PageHeader'
import { requireSupabase } from '../lib/supabase'
export default function UnauthorizedPage() {
  const { session, profile, profileError } = useAuth()
  const navigate = useNavigate()
  const [signOutError, setSignOutError] = useState('')
  const message = profile?.is_active === false
    ? 'This staff account is suspended. Contact a System Administrator if you believe this is an error.'
    : profileError || 'This account does not have an active staff profile. Contact the university administrator for assistance.'
  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-br from-emerald-50 to-surface">
      <PageHeader variant="auth"><a className="text-xs text-slate-600 no-underline hover:text-primary-light" href="/">Return home</a></PageHeader>
      <section className="mx-auto my-8 w-[min(100%-36px,450px)] rounded-2xl border border-slate-200 bg-white px-[38px] py-[35px] shadow-xl [&_h1]:mb-2 [&_h1]:mt-2 [&_h1]:font-serif [&_h1]:text-[30px] [&_h1]:font-medium [&_h1]:text-primary [&>p]:mb-6 [&>p]:text-[13px] [&>p]:leading-relaxed [&>p]:text-slate-600 max-[760px]:my-[25px] max-[760px]:px-6 max-[760px]:py-7">
        <div className="mb-[21px] grid h-[43px] w-[43px] place-items-center rounded-xl bg-amber-50 text-amber-800 [&_svg]:h-[21px] [&_svg]:w-[21px]"><FiShield /></div>
        <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-secondary">ACCESS RESTRICTED</span>
        <h1>Workspace unavailable</h1>
        <p role="status">{message}</p>
        <div className="mt-[22px]">
          {session
            ? <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border  px-4 py-2.5 text-[13px] font-bold no-underline transition duration-150 ease-out [&_svg]:h-4 [&_svg]:w-4 [&:hover:not(:disabled)]:-translate-y-px border-primary-light bg-primary-light text-white hover:bg-primary w-full" onClick={async () => {
              const { error } = await requireSupabase().auth.signOut()
              if (error) setSignOutError(error.message)
              else navigate('/login', { replace: true })
            }}>Sign out</button>
            : <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border  px-4 py-2.5 text-[13px] font-bold no-underline transition duration-150 ease-out [&_svg]:h-4 [&_svg]:w-4 [&:hover:not(:disabled)]:-translate-y-px border-primary-light bg-primary-light text-white hover:bg-primary w-full" href="/login">Return to staff sign in</a>}
        </div>
        {signOutError && <div className="rounded-lg bg-red-50 p-2.5 text-[11px] leading-relaxed text-secondary" role="alert">{signOutError}</div>}
      </section>
      <PageFooter />
    </main>
  )
}
