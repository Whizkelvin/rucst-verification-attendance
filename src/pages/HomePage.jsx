import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { FiArrowRight, FiCheckSquare, FiShield, FiUsers } from 'react-icons/fi'
import { useAuth } from '../auth/useAuth'
import { PageFooter } from '../components/PageFooter'
import { PageHeader } from '../components/PageHeader'
import { LoadingScreen } from '../auth/ProtectedRoute'
import { rolePath } from '../lib/roles'
import { isSupabaseConfigured } from '../lib/supabase'

const PROCESS = [
  ['Roster', 'Accounts Office publishes the eligible student list for each programme.'],
  ['Verify', 'Exam Officer approves official student IDs against the exact roster record.'],
  ['Check-in', 'Invigilators confirm identity and record attendance and booklet serials.'],
]

const ROLES = [
  [FiShield, 'Exam Officer', 'Approves IDs, manages sessions, exports records.'],
  [FiCheckSquare, 'Invigilator', 'Verifies identity at the hall and records attendance.'],
  [FiUsers, 'Accounts Office', 'Maintains the eligible student roster.'],
]

// Decorative hall plan: 1 = checked in, 0 = awaiting
const SEATS = '111111011111111110111011000100'.split('').map(Number)

const WRAP = 'mx-auto max-w-[1160px] px-5 md:px-8'
const DISPLAY = "[font-family:'Bricolage_Grotesque',ui-sans-serif,system-ui,sans-serif]"
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C79B3C]'

function SignInButton({ className = '' }) {
  return (
    <Link
      to="/login"
      className={`group inline-flex min-h-12 items-center text-white justify-center gap-3 rounded-xl px-6 text-sm font-semibold no-underline transition-colors ${FOCUS} ${className}`}
    >
      Staff sign in
      <FiArrowRight aria-hidden="true" className="transition-transform text-white group-hover:translate-x-1 motion-reduce:transition-none " />
    </Link>
  )
}

// Hero photo
const HALL_PHOTO = 'https://regent.edu.gh/img/gallery/new-block.jpg'

// Shows the photo; falls back to the drawn hall plan if the file is missing
function HallPhoto() {
  const [failed, setFailed] = useState(false)
  if (failed) return <HallPlan />
  return (
    <img
      src={HALL_PHOTO}
      alt="The new block at Regent"
      onError={() => setFailed(true)}
      className="aspect-[4/3] w-full rounded-3xl object-cover"
    />
  )
}



export default function HomePage() {
  const { session, profile, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (session) {
    if (!profile || !profile.is_active) return <Navigate to="/unauthorized" replace />
    if (profile.must_change_password) return <Navigate to="/change-password" replace />
    return <Navigate to={rolePath(profile.role) || '/unauthorized'} replace />
  }

  return (
    <main className="min-h-screen bg-white text-[#0A2B1A] antialiased">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&display=swap');`}</style>

      <PageHeader variant="public">
        <Link to="/login" className={`rounded-lg border text-white border-[#0A2B1A]/20 px-4 py-2 text-sm font-semibold no-underline transition-colors hover:bg-[#0A2B1A]/5 ${FOCUS}`}>
          Staff sign in
        </Link>
      </PageHeader>

      <section className={`${WRAP} grid items-center gap-12 py-14 md:py-24 lg:grid-cols-[1.15fr_1fr]`}>
        <div>
          <p className="m-0 text-sm font-semibold text-[#650C12]">Regent Examination Office</p>
          <h1 className={`${DISPLAY} mb-6 mt-4 text-[clamp(40px,6vw,72px)] font-bold leading-[1.02] tracking-[-0.03em]`}>
            Every seat. Every student. Accounted for.
          </h1>
          <p className="max-w-[50ch] text-base leading-7 text-[#0A2B1A]/70">
            One continuous record for examination day, from the eligible roster,
            through ID verification, to check-in and answer-booklet serials in the hall.
          </p>
          <SignInButton className="mt-8 bg-[#f0faf5] hover:bg-[#154432]" />
        </div>
        <HallPhoto />
      </section>

      <section className="bg-[#F3F6F4] py-16 md:py-20">
        <div className={WRAP}>
          <h2 className={`${DISPLAY} m-0 text-3xl font-bold tracking-tight`}>How examination day works</h2>
          <ol className="mt-10 grid list-none gap-8 p-0 md:grid-cols-3">
            {PROCESS.map(([title, body], i) => (
              <li key={title} className="border-t-2 border-[#0A2B1A] pt-5">
                <span className={`${DISPLAY} text-4xl font-medium text-[#650C12]`}>{i + 1}</span>
                <h3 className="mb-2 mt-4 text-lg font-semibold">{title}</h3>
                <p className="m-0 text-sm leading-6 text-[#0A2B1A]/70">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${WRAP} py-16 md:py-20`}>
        <h2 className={`${DISPLAY} m-0 text-3xl font-bold tracking-tight`}>Three roles, one record</h2>
        <p className="mt-2 text-sm text-[#0A2B1A]/70">Access is limited to authorised staff.</p>
        <dl className="mt-8 divide-y divide-[#0A2B1A]/10 border-y border-[#0A2B1A]/10">
          {ROLES.map(([Icon, role, note]) => (
            <div key={role} className="grid gap-2 py-6 md:grid-cols-[1fr_1.5fr] md:items-center">
              <dt className="flex items-center gap-4 text-lg font-semibold">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#0A2B1A]/5"><Icon aria-hidden="true" /></span>
                {role}
              </dt>
              <dd className="m-0 text-sm leading-6 text-[#0A2B1A]/70">{note}</dd>
            </div>
          ))}
        </dl>
      </section>

      {!isSupabaseConfigured && (
        <div role="status" className={`${WRAP} pb-8`}>
          <p className="m-0 rounded-xl border border-[#C79B3C]/50 bg-[#C79B3C]/10 px-4 py-3 text-sm">
            Sign-in will be available after the Supabase environment variables are configured.
          </p>
        </div>
      )}

      <section className={`${WRAP} pb-16 md:pb-24`}>
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-[#650C12] p-8 text-white md:flex-row md:items-center md:p-12">
          <p className={`${DISPLAY} m-0 max-w-[22ch] text-2xl font-medium leading-tight md:text-4xl`}>
            A quiet record, so the hall can focus on the exam.
          </p>
          <SignInButton className="bg-green-700 text-amber-950 hover:bg-white/90" />
        </div>
      </section>

      <PageFooter />
    </main>
  )
}