import { Link } from 'react-router-dom'
import { FiMenu, FiX } from 'react-icons/fi'
import { Brand } from './Brand'

export function PageHeader({ variant = 'public', children }) {
  const classes = variant === 'public'
    ? 'mx-auto flex h-[86px] max-w-7xl items-center justify-between border-b border-slate-100 px-[34px] max-[760px]:h-[72px] max-[760px]:px-5'
    : 'mx-auto flex h-20 w-[min(100%-48px,1100px)] items-center justify-between max-[760px]:h-[68px] max-[760px]:w-[calc(100%_-_36px)]'
  return <header className={classes}><Brand compact={variant === 'auth'} />{children}</header>
}

export function WorkspaceHeader({ role, menuOpen, onToggleMenu }) {
  return <header className="sticky top-0 z-10 flex h-[59px] items-center justify-between border-b border-slate-200 bg-white/95 px-[clamp(20px,4vw,48px)] backdrop-blur max-[760px]:h-[53px] max-[760px]:justify-start max-[760px]:gap-3 max-[760px]:px-[17px]">
    <button className="hidden h-[34px] w-[34px] items-center justify-center rounded-lg border-0 bg-transparent text-primary-light max-[760px]:flex" type="button" onClick={onToggleMenu} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
      {menuOpen ? <FiX /> : <FiMenu />}
    </button>
    <Link className="text-[11px] font-bold text-slate-600 no-underline" to="/">{role} workspace</Link>
    <span className="ml-auto flex items-center gap-[7px] text-[10px] text-slate-500 max-[760px]:text-[9px]"><span className="h-[7px] w-[7px] rounded-full bg-emerald-600 ring-[3px] ring-emerald-100" />Secure staff access</span>
  </header>
}
