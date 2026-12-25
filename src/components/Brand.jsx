import { Link } from 'react-router-dom'

export function Brand({ compact = false, sidebar = false }) {
  return (
    <Link className="inline-flex flex-none items-center gap-3 text-primary no-underline" to="/" aria-label="Regent University home">
      <img className={`${sidebar ? 'h-10 w-10' : 'h-12 w-12'} block object-contain max-[760px]:h-10 max-[760px]:w-10`} src="/regent-logo.jpg" width="46" height="46" alt="" />
      <span className="flex flex-col leading-none tracking-[.075em]">
        <strong className={`font-serif tracking-[.12em] ${compact ? 'text-[17px]' : sidebar ? 'text-base' : 'text-[19px]'} max-[760px]:text-base`}>REGENT</strong>
        <span className={`mt-1 font-extrabold tracking-[.14em] ${sidebar ? 'text-[7px]' : 'text-[8px]'} max-[760px]:text-[7px]`}>UNIVERSITY COLLEGE</span>
        {!compact && <small className={`mt-1 font-bold tracking-[.18em] text-slate-500 ${sidebar ? 'text-[6px]' : 'text-[7px]'} max-[760px]:text-[6px]`}>OF SCIENCE AND TECHNOLOGY</small>}
      </span>
    </Link>
  )
}
