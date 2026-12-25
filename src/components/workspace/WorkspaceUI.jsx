import { FiAlertCircle, FiCheck, FiFileText, FiX } from 'react-icons/fi'

export function PageHeading({ eyebrow, title, description, actions }) {
  return <div className="mb-1 flex items-end justify-between gap-5 [&_h1]:mb-1.5 [&_h1]:mt-1.5 [&_h1]:font-serif [&_h1]:text-[clamp(26px,3vw,34px)] [&_h1]:font-medium [&_h1]:tracking-[-.03em] [&_h1]:text-primary [&_p]:max-w-[760px] [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-slate-500 max-[760px]:items-start max-[760px]:flex-col max-[760px]:gap-[13px] max-[760px]:[&_h1]:text-[28px]"><div><span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-secondary">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{actions && <div className="flex items-center gap-2 max-[760px]:flex-wrap">{actions}</div>}</div>
}

export function Notice({ tone = 'info', children, onDismiss }) {
  const toneStyles = tone === 'error'
    ? 'border-red-200 bg-red-50 text-secondary'
    : tone === 'info'
      ? 'border-slate-200 bg-surface text-primary-light'
      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
  return <div className={`relative mb-3.5 flex items-start gap-2.5 rounded-lg border p-3 text-[11px] leading-relaxed [&>span]:flex [&>span]:flex-none [&>span]:pt-px [&_svg]:h-[15px] [&_svg]:w-[15px] ${toneStyles}`} role={tone === 'error' ? 'alert' : 'status'}><span>{tone === 'error' ? <FiAlertCircle /> : <FiCheck />}</span><div>{children}</div>{onDismiss && <button type="button" className="-my-1 -mr-1 ml-auto inline-grid h-[25px] w-[25px] flex-none place-items-center rounded-lg border-0 bg-transparent text-slate-500 hover:bg-emerald-50 hover:text-primary-light [&_svg]:h-4 [&_svg]:w-4" aria-label="Dismiss message" onClick={onDismiss}><FiX /></button>}</div>
}

export function EmptyState({ icon: Icon = FiFileText, title, children }) {
  return <div className="flex flex-col items-center gap-2 px-4 py-8 text-center [&>span]:grid [&>span]:h-10 [&>span]:w-10 [&>span]:place-items-center [&>span]:rounded-full [&>span]:bg-primary/5 [&>span]:text-primary-light [&>span_svg]:h-[18px] [&>span_svg]:w-[18px] [&_strong]:text-xs [&_strong]:text-primary-light [&_p]:max-w-[360px] [&_p]:text-[10px] [&_p]:leading-relaxed [&_p]:text-slate-500"><span><Icon /></span><strong>{title}</strong><p>{children}</p></div>
}

export function StatCard({ label, value, icon: Icon, detail }) {
  return <article className="flex min-h-[91px] items-start gap-3 rounded-xl border border-slate-200 bg-white p-[17px] [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div>span]:text-[10px] [&>div>span]:text-slate-500 [&_strong]:text-[21px] [&_strong]:leading-tight [&_strong]:text-primary [&_small]:text-[9px] [&_small]:text-slate-500"><span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-lg bg-primary/5 text-primary-light [&_svg]:h-[17px] [&_svg]:w-[17px]"><Icon /></span><div><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div></article>
}

export function StatusBadge({ tone = 'muted', children }) {
  const toneStyles = {
    success: 'bg-emerald-100 text-emerald-800',
    danger: 'bg-red-50 text-secondary',
    warning: 'bg-amber-100 text-amber-900',
    muted: 'bg-slate-100 text-slate-600',
  }
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-bold ${toneStyles[tone]}`}>{children}</span>
}

export function Field({ label, children, hint }) {
  return <label className="flex flex-col gap-[7px] text-[11px] font-bold text-slate-700 [&_input]:min-h-10 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-200 [&_input]:bg-white [&_input]:px-3 [&_input]:py-2 [&_input]:text-xs [&_input]:text-slate-800 [&_input]:outline-none [&_input]:focus:border-primary-light [&_input]:focus:ring-2 [&_input]:focus:ring-primary-light/10 [&_select]:min-h-10 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-200 [&_select]:bg-white [&_select]:px-3 [&_select]:py-2 [&_select]:text-xs [&_select]:text-slate-800 [&_select]:outline-none [&_select]:focus:border-primary-light [&_select]:focus:ring-2 [&_select]:focus:ring-primary-light/10"><span>{label}</span>{children}{hint && <small className="text-[10px] font-normal leading-relaxed text-slate-500">{hint}</small>}</label>
}
