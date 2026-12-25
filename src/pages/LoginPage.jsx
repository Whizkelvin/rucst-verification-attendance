import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { FiArrowRight, FiShield } from 'react-icons/fi'
import { useAuth } from '../auth/useAuth'
import { PageFooter } from '../components/PageFooter'
import { PageHeader } from '../components/PageHeader'
import { LoadingScreen } from '../auth/ProtectedRoute'
import { errorMessage, rolePath } from '../lib/roles'
import { isSupabaseConfigured, requireSupabase } from '../lib/supabase'

const inputClass =
  'w-full border border-[#0A2B1A]/15 bg-white px-3 py-2.5 text-[12px] text-[#0A2B1A] outline-none transition-colors placeholder:text-[#0A2B1A]/30 focus:border-[#154432] disabled:cursor-not-allowed disabled:bg-[#F8F9FB] disabled:text-[#0A2B1A]/40'

export default function LoginPage() {
  const { session, profile, loading } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <LoadingScreen />
  if (session) {
    if (!profile || !profile.is_active) return <Navigate to="/unauthorized" replace />
    return <Navigate to={profile.must_change_password ? '/change-password' : rolePath(profile.role) || '/unauthorized'} replace />
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data, error: signInError } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password })
      if (signInError) throw signInError
      const { data: userProfile, error: profileFetchError } = await requireSupabase()
        .from('users').select('role, is_active, must_change_password').eq('id', data.user.id).maybeSingle()
      if (profileFetchError) throw profileFetchError
      if (!userProfile || !userProfile.is_active) {
        setError('This staff account is inactive or is not authorized. Contact your System Administrator.')
        return
      }
      navigate(userProfile.must_change_password ? '/change-password' : rolePath(userProfile.role) || '/unauthorized', { replace: true })
    } catch (submitError) {
      setError(errorMessage(submitError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#F8F9FB] text-[#0A2B1A] antialiased">
      <PageHeader variant="auth">
        <a
          className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]/60 no-underline transition-colors hover:text-[#0A2B1A]"
          href="/"
        >
          Back to home
        </a>
      </PageHeader>

      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <section className="grid w-full max-w-[980px] grid-cols-[1fr_1fr] border border-[#0A2B1A]/12 bg-white shadow-[0_1px_0_#0A2B1A/5,0_24px_48px_-24px_#0A2B1A/20] max-[900px]:grid-cols-1">
          {/* Left — form */}
          <div className="px-10 py-10 max-[760px]:px-6 max-[760px]:py-8">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#650C12]">
              <span className="h-px w-6 bg-[#650C12]" />
              Regent Staff Portal
            </div>

            <h1 className="mt-5 font-serif text-[clamp(30px,3.4vw,38px)] font-normal leading-[1.06] tracking-[-0.02em] text-[#0A2B1A]">
              Welcome back.
            </h1>
            <p className="mt-3 max-w-[42ch] text-[13px] leading-[1.8] text-[#0A2B1A]/65">
              Sign in with your university staff account to continue.
            </p>

            <form className="mt-8 flex flex-col gap-5" onSubmit={submit}>
              <label className="flex flex-col gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">
                  Email address
                </span>
                <input
                  className={inputClass}
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@regent.edu.gh"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">
                  Password
                </span>
                <input
                  className={inputClass}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>

              {error && (
                <div
                  role="alert"
                  className="border-l-2 border-[#650C12] bg-[#650C12]/5 px-4 py-3 text-[11px] leading-relaxed text-[#650C12]"
                >
                  {error}
                </div>
              )}

              <button
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 bg-[#0A2B1A] px-5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40"
                disabled={busy || !isSupabaseConfigured}
              >
                {busy ? 'Signing in…' : 'Sign in securely'}
                <FiArrowRight className="h-3.5 w-3.5" />
              </button>

              {!isSupabaseConfigured && (
                <div
                  role="status"
                  className="border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-3 text-[11px] leading-relaxed text-[#0A2B1A]/75"
                >
                  Connect this app to Supabase by setting{' '}
                  <code className="border border-[#0A2B1A]/10 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#154432]">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  and{' '}
                  <code className="border border-[#0A2B1A]/10 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#154432]">
                    VITE_SUPABASE_ANON_KEY
                  </code>
                  .
                </div>
              )}
            </form>

            <div className="mt-8 flex items-start gap-2.5 border-t border-[#0A2B1A]/10 pt-5 text-[11px] leading-relaxed text-[#0A2B1A]/55">
              <FiShield className="mt-0.5 h-3.5 w-3.5 flex-none text-[#154432]" />
              <span>Access is restricted to active, authorized staff.</span>
            </div>
          </div>

          {/* Right — context panel */}
          <aside className="relative flex flex-col justify-between overflow-hidden border-l border-[#0A2B1A]/10 bg-[#0A2B1A] px-10 py-10 text-[#F8F9FB] max-[900px]:hidden">
            {/* hairline grid */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  'linear-gradient(#C79B3C 1px, transparent 1px), linear-gradient(90deg, #C79B3C 1px, transparent 1px)',
                backgroundSize: '44px 44px',
              }}
            />

            <div className="relative">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#C79B3C]">
                <span className="h-1.5 w-1.5 bg-[#C79B3C]" />
                Regent Examination Office
              </div>
              <p className="mt-6 max-w-[34ch] font-serif text-[clamp(24px,2.6vw,30px)] font-normal leading-[1.2] tracking-[-0.01em]">
                Every seat, every student,{' '}
                <span className="italic text-[#C79B3C]">accounted for.</span>
              </p>
            </div>

            <dl className="relative mt-10 flex flex-col gap-5 border-t border-[#F8F9FB]/15 pt-6">
              {[
                ['Exam Officer', 'Approves IDs and manages sessions'],
                ['Invigilator', 'Verifies identity and records attendance'],
                ['Accounts Office', 'Maintains the eligible roster'],
              ].map(([role, note]) => (
                <div key={role} className="flex items-start justify-between gap-4">
                  <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB]/85">
                    {role}
                  </dt>
                  <dd className="max-w-[22ch] text-right text-[11px] leading-relaxed text-[#F8F9FB]/55">
                    {note}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="relative mt-10 flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-[#F8F9FB]/45">
              <FiShield className="h-3.5 w-3.5" />
              Private to authorized university staff
            </div>
          </aside>
        </section>
      </div>

      <PageFooter />
    </main>
  )
}