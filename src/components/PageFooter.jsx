export function PageFooter({ variant = 'auth' }) {
  if (variant === 'public') {
    return <footer className="mx-auto flex max-w-7xl justify-between gap-5 border-t border-slate-100 px-11 py-[22px] text-[9px] tracking-[.1em] text-slate-500 max-[760px]:flex-col max-[760px]:px-[22px] max-[760px]:py-[18px] max-[760px]:text-[8px]">
      <span>REGENT UNIVERSITY COLLEGE OF SCIENCE AND TECHNOLOGY</span><span>Secure exam verification &amp; attendance</span>
    </footer>
  }
  if (variant === 'workspace') {
    return <footer className="border-t border-slate-200 px-[clamp(20px,4vw,48px)] py-[15px] text-[9px] text-slate-500 max-[760px]:px-4 max-[760px]:py-[13px]">
      Regent University College of Science and Technology <span className="mx-1 text-accent">•</span> Exam Verify
    </footer>
  }
  return <footer className="mt-auto p-5 text-center text-[10px] tracking-[.08em] text-slate-500">Regent University College of Science and Technology</footer>
}
