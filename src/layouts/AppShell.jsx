import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { FiBookOpen, FiCalendar, FiCheckSquare, FiClipboard, FiLogOut, FiUsers } from 'react-icons/fi'
import { useAuth } from '../auth/useAuth'
import { Brand } from '../components/Brand'
import { PageFooter } from '../components/PageFooter'
import { WorkspaceHeader } from '../components/PageHeader'
import { displayName, ROLE_LABELS } from '../lib/roles'
import { requireSupabase } from '../lib/supabase'

const navigation = {
  accounts_office: [{ to: '/accounts', label: 'Student roster', icon: FiUsers }],
  exam_officer: [
    { to: '/exam-officer', label: 'Overview', icon: FiBookOpen },
    { to: '/exam-officer#students', label: 'Student IDs', icon: FiCheckSquare },
    { to: '/exam-officer#sessions', label: 'Exam sessions', icon: FiCalendar },
    { to: '/exam-officer#staff', label: 'Staff accounts', icon: FiUsers },
  ],
  invigilator: [{ to: '/invigilator', label: 'Verify & record', icon: FiClipboard }],
  system_admin: [{ to: '/admin', label: 'Staff & audit', icon: FiUsers }],
}

export function AppShell({ children }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const links = (navigation[profile.role] || []).map((link) => profile.is_preview
    ? { ...link, to: `/preview/${profile.role}${link.to.includes('#') ? link.to.slice(link.to.indexOf('#')) : ''}` }
    : link)

  const signOut = async () => {
    if (profile.is_preview) {
      navigate('/', { replace: true })
      return
    }
    setSigningOut(true)
    const { error } = await requireSupabase().auth.signOut()
    if (error) {
      setSigningOut(false)
      window.alert(`Could not sign out: ${error.message}`)
      return
    }
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className={`fixed inset-y-0 left-0 z-20 flex w-[246px] flex-col border-r border-slate-200 bg-white px-4 pb-3.5 pt-[22px] max-[1050px]:w-[218px] max-[760px]:-translate-x-full max-[760px]:transition-transform max-[760px]:duration-200${menuOpen ? " max-[760px]:translate-x-0 max-[760px]:shadow-2xl" : ''}`}>
        <div className="px-2 pb-7"><Brand sidebar /></div>
        <p className="px-3 text-[9px] font-extrabold tracking-[.15em] text-slate-400">WORKSPACE</p>
        <nav className="mt-2.5 flex flex-col gap-1" aria-label="Workspace navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `flex min-h-[42px] items-center gap-[11px] rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-xs font-semibold text-slate-600 no-underline hover:bg-emerald-50 hover:text-primary [&_svg]:h-[17px] [&_svg]:w-[17px]${isActive ? " bg-primary/5 font-bold text-primary-light" : ''}`}>
              <Icon aria-hidden="true" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="flex items-center gap-2.5 border-t border-slate-100 px-2 py-3.5 [&_div:last-child]:flex [&_div:last-child]:min-w-0 [&_div:last-child]:flex-col [&_div:last-child]:gap-1 [&_strong]:overflow-hidden [&_strong]:text-ellipsis [&_strong]:whitespace-nowrap [&_strong]:text-[11px] [&_strong]:text-primary [&_span]:text-[10px] [&_span]:text-slate-500">
            <div className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full bg-primary/5 text-[13px] font-extrabold text-primary-light" aria-hidden="true">{displayName(profile).slice(0, 1).toUpperCase()}</div>
            <div><strong>{displayName(profile)}</strong><span>{ROLE_LABELS[profile.role]}</span></div>
          </div>
          <button type="button" className="flex min-h-[42px] items-center gap-[11px] rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-xs font-semibold text-slate-600 no-underline hover:bg-emerald-50 hover:text-primary [&_svg]:h-[17px] [&_svg]:w-[17px] w-full" onClick={signOut} disabled={signingOut}>
            <FiLogOut aria-hidden="true" />{profile.is_preview ? 'Exit preview' : signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>
      {menuOpen && <button className="hidden max-[760px]:fixed max-[760px]:inset-0 max-[760px]:z-[19] max-[760px]:block max-[760px]:border-0 max-[760px]:bg-primary/40" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="ml-[246px] flex min-h-screen w-[calc(100%_-_246px)] min-w-0 flex-col max-[1050px]:ml-[218px] max-[1050px]:w-[calc(100%_-_218px)] max-[760px]:ml-0 max-[760px]:w-full">
        <WorkspaceHeader role={ROLE_LABELS[profile.role]} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen(!menuOpen)} />
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-[clamp(20px,4vw,48px)] pb-12 pt-[35px] max-[760px]:px-4 max-[760px]:pb-9 max-[760px]:pt-6">{children}</main>
        <PageFooter variant="workspace" />
      </div>
    </div>
  )
}
