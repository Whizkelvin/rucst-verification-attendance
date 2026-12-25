import { useCallback, useEffect, useState } from 'react'
import { FiCheck, FiChevronDown, FiRefreshCw, FiShield } from 'react-icons/fi'
import { useAuth } from '../../auth/useAuth'
import { displayName } from '../../lib/roles'
import { cleanCell } from '../../services/imports'
import { requireSupabase } from '../../lib/supabase'
import { getInvigilatorAttendance, recordExamAttendance, verifyExamCandidate } from '../../services/attendance'
import { EmptyState, Field, Notice, PageHeading, StatusBadge } from '../../components/workspace/WorkspaceUI'
import { localTimestamp } from '../../services/workspaceFormat'

const supabase = () => requireSupabase()

// ── Check-in window rules (invigilators only) ────────────────────────────
const PRE_WINDOW_MINUTES = 30
const GRACE_MINUTES = 15

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

function examWindow(exam, now) {
  if (!exam) return null
  const starts = new Date(exam.exam_date).getTime()
  const opens = starts - PRE_WINDOW_MINUTES * 60 * 1000
  const ends = starts + (Number(exam.duration_minutes) || 0) * 60 * 1000 + GRACE_MINUTES * 60 * 1000
  return {
    starts,
    opens,
    ends,
    beforeWindow: now < opens,
    inWindow: now >= opens && now <= ends,
    afterWindow: now > ends,
    untilOpen: opens - now,
    untilClose: ends - now,
  }
}

// ── Shared visual primitives (kept local so WorkspaceUI stays generic) ───
function SectionCard({ title, note, action, children }) {
  return (
    <section className="min-w-0 border border-[#0A2B1A]/12 bg-white">
      <div className="flex items-start justify-between gap-4 border-b border-[#0A2B1A]/10 px-6 py-4 max-[760px]:px-4">
        <div>
          <h2 className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">
            {title}
          </h2>
          {note && (
            <p className="mt-1 max-w-[60ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">
              {note}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="px-6 py-5 max-[760px]:px-4">{children}</div>
    </section>
  )
}

function Label({ children }) {
  return (
    <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">
      {children}
    </span>
  )
}

function WindowBanner({ activeExam, window }) {
  if (!activeExam || !window) return null

  if (window.afterWindow) {
    return (
      <div className="mb-5 border-l-2 border-[#650C12] bg-[#650C12]/5 px-4 py-3">
        <Label>Session closed</Label>
        <p className="mt-1 text-[12px] text-[#0A2B1A]">
          Check-in is no longer available for {activeExam.course_code}.
        </p>
      </div>
    )
  }

  if (window.beforeWindow) {
    return (
      <div className="mb-5 flex items-center justify-between gap-4 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-3 max-[760px]:flex-col max-[760px]:items-start">
        <div>
          <Label>Check-in opens in</Label>
          <p className="mt-1 text-[12px] text-[#0A2B1A]">
            Opens at{' '}
            <strong className="font-semibold">
              {new Date(window.opens).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </strong>{' '}
            — 30 minutes before the exam starts at{' '}
            {new Date(window.starts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
          </p>
        </div>
        <span className="font-mono text-[22px] tracking-tight text-[#650C12]">
          {formatCountdown(window.untilOpen)}
        </span>
      </div>
    )
  }

  return (
    <div className="mb-5 flex items-center justify-between gap-4 border-l-2 border-[#154432] bg-[#154432]/5 px-4 py-3 max-[760px]:flex-col max-[760px]:items-start">
      <div>
        <Label>Check-in open</Label>
        <p className="mt-1 text-[12px] text-[#0A2B1A]">
          Session closes in{' '}
          <strong className="font-semibold">
            {new Date(window.ends).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </strong>
          .
        </p>
      </div>
      <span className="font-mono text-[22px] tracking-tight text-[#154432]">
        {formatCountdown(window.untilClose)}
      </span>
    </div>
  )
}

function SessionSummary({ exam }) {
  if (!exam) {
    return (
      <div className="flex h-full flex-col justify-center border-l-2 border-[#0A2B1A]/10 px-4 py-3">
        <Label>Selected session</Label>
        <p className="mt-1 text-[11px] text-[#0A2B1A]/50">
          Select a session to see its details.
        </p>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col justify-center gap-1 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-3">
      <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#650C12]">
        Selected session
      </span>
      <strong className="text-[12px] text-[#0A2B1A]">
        {exam.course_code} · {exam.course_name}
      </strong>
      <span className="text-[10px] text-[#0A2B1A]/60">
        Level {exam.level} · {exam.semester}
      </span>
      <span className="text-[10px] text-[#0A2B1A]/60">
        {localTimestamp(exam.exam_date)} · {exam.duration_minutes} min
      </span>
      <span className="text-[10px] text-[#0A2B1A]/60">Lecturer: {exam.lecturer_name}</span>
    </div>
  )
}

function AttendancePanel({ examId, setExamId, exams }) {
  const { profile } = useAuth()
  const [currentTime, setCurrentTime] = useState(Date.now())
  const [action, setAction] = useState('verify')
  const [studentId, setStudentId] = useState('')
  const [surname, setSurname] = useState('')
  const [otherNames, setOtherNames] = useState('')
  const [verified, setVerified] = useState(null)
  const [attendanceStatus, setAttendanceStatus] = useState('present')
  const [bookletSerial, setBookletSerial] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const activeExam = exams.find((exam) => exam.id === examId)

  const window = examWindow(activeExam, currentTime)
  const canVerify = Boolean(window?.inWindow)

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const verify = async (event) => {
    event.preventDefault()
    if (!canVerify) return
    setBusy(true); setError(''); setMessage(''); setVerified(null)
    const { data, error: verifyError } = await verifyExamCandidate({
      examId, studentId: cleanCell(studentId), surname: cleanCell(surname), otherNames: cleanCell(otherNames),
    })
    if (verifyError) setError(verifyError.message)
    else if (!data?.valid) setError(data?.message || 'No approved student with that identity was found for this session. Attendance was not recorded.')
    else { setVerified(data); setMessage('Identity confirmed against the approved student ID. Review the student details before recording attendance.') }
    setBusy(false)
  }

  const record = async (event) => {
    event.preventDefault()
    if (!canVerify) return
    setBusy(true); setError(''); setMessage('')
    const { data, error: recordError } = await recordExamAttendance({
      examId,
      studentId: cleanCell(studentId),
      surname: cleanCell(surname),
      otherNames: cleanCell(otherNames),
      status: attendanceStatus,
      bookletSerial: cleanCell(bookletSerial) || null,
    })
    if (recordError) setError(recordError.message)
    else if (data?.error) setError(data.error)
    else {
      setMessage(`Attendance recorded as ${attendanceStatus} for ${data?.student_id || verified?.student_id}.`)
      setVerified(null); setStudentId(''); setSurname(''); setOtherNames(''); setBookletSerial('')
      await refreshRecent()
    }
    setBusy(false)
  }

  const [recent, setRecent] = useState([])
  const [recentError, setRecentError] = useState('')
  const refreshRecent = useCallback(async () => {
    const { data, error: loadError } = await getInvigilatorAttendance(examId)
    if (loadError) setRecentError(loadError.message)
    else { setRecent(Array.isArray(data) ? data : []); setRecentError('') }
  }, [examId])
  useEffect(() => { refreshRecent() }, [refreshRecent])

  const inputClass =
    'w-full border border-[#0A2B1A]/15 bg-white px-3 py-2 text-[12px] text-[#0A2B1A] outline-none transition-colors placeholder:text-[#0A2B1A]/30 focus:border-[#154432] disabled:cursor-not-allowed disabled:bg-[#F8F9FB] disabled:text-[#0A2B1A]/40'
  const selectClass = `${inputClass} appearance-none`

  return (
    <div className="flex flex-col gap-6 bg-[#F8F9FB]">
      <PageHeading
        eyebrow="INVIGILATOR"
        title={`Welcome, ${displayName(profile)}`}
        description="Select your task and session. Verify identity against an approved student ID before recording attendance."
      />

      {recentError && <Notice tone="error">{recentError}</Notice>}

      <SectionCard
        title="Exam check-in"
        note="Identity must match the approved student record before attendance can be saved."
      >
        {(error || message) && (
          <div className="mb-4">
            <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>
              {error || message}
            </Notice>
          </div>
        )}

        <WindowBanner activeExam={activeExam} window={window} />

        <div className="grid grid-cols-[1fr_1fr_1.1fr] gap-4 max-[1050px]:grid-cols-2 max-[760px]:grid-cols-1">
          <div>
            <Field label="Action">
              <select
                className={selectClass}
                value={action}
                onChange={(event) => { setAction(event.target.value); setVerified(null); setError(''); setMessage('') }}
              >
                <option value="verify">Verify student identity</option>
                <option value="attendance">Record attendance</option>
              </select>
            </Field>
          </div>
          <div>
            <Field label="Exam session">
              <select
                className={selectClass}
                required
                value={examId}
                onChange={(event) => { setExamId(event.target.value); setVerified(null); setError(''); setMessage('') }}
              >
                <option value="">Select an exam session…</option>
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.course_code} · {exam.course_name} — {new Date(exam.exam_date).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <SessionSummary exam={activeExam} />
        </div>

        {activeExam && (
          <form
            className="mt-6 border-t border-[#0A2B1A]/10 pt-6"
            onSubmit={canVerify ? (verified && action === 'attendance' ? record : verify) : (event) => event.preventDefault()}
          >
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">
              {action === 'attendance' ? 'Verify, then record attendance' : 'Verify student identity'}
            </h3>
            <p className="mt-1 max-w-[62ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">
              Enter the official student ID and compare the person with their approved record.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-4 max-[1050px]:grid-cols-2 max-[760px]:grid-cols-1">
              <Field label="Official student ID">
                <input
                  className={inputClass}
                  required
                  disabled={!canVerify}
                  value={studentId}
                  onChange={(event) => { setStudentId(event.target.value); setVerified(null) }}
                />
              </Field>
              <Field label="Student surname">
                <input
                  className={inputClass}
                  required
                  disabled={!canVerify}
                  value={surname}
                  onChange={(event) => { setSurname(event.target.value); setVerified(null) }}
                />
              </Field>
              <Field label="Student other names">
                <input
                  className={inputClass}
                  required
                  disabled={!canVerify}
                  value={otherNames}
                  onChange={(event) => { setOtherNames(event.target.value); setVerified(null) }}
                />
              </Field>
            </div>

            {verified && (
              <div className="mt-4 flex items-start gap-3 border-l-2 border-[#154432] bg-[#154432]/5 px-4 py-3">
                <span className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full bg-[#154432] text-white">
                  <FiCheck className="h-3 w-3" />
                </span>
                <div>
                  <strong className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#154432]">
                    Approved identity matches
                  </strong>
                  <p className="mt-1 text-[11px] text-[#0A2B1A]/75">
                    {verified.other_names} {verified.surname} · {verified.programme} · ID {verified.student_id}
                  </p>
                </div>
              </div>
            )}

            {verified && action === 'attendance' && (
              <div className="mt-4 grid grid-cols-3 gap-4 max-[1050px]:grid-cols-2 max-[760px]:grid-cols-1">
                <Field label="Attendance status">
                  <select
                    className={selectClass}
                    value={attendanceStatus}
                    onChange={(event) => setAttendanceStatus(event.target.value)}
                  >
                    <option value="present">Present</option>
                    <option value="absent">Absent</option>
                  </select>
                </Field>
                <Field label="Answer-booklet serial" hint="Optional for absent students.">
                  <input
                    className={inputClass}
                    maxLength={80}
                    value={bookletSerial}
                    onChange={(event) => setBookletSerial(event.target.value)}
                    disabled={attendanceStatus === 'absent' || !canVerify}
                  />
                </Field>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {action === 'attendance' && verified && (
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#0A2B1A] px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40"
                  type="submit"
                  disabled={busy || !canVerify}
                >
                  {busy ? 'Recording…' : `Record ${attendanceStatus}`}
                  <FiCheck className="h-3.5 w-3.5" />
                </button>
              )}
              {(!verified || action === 'verify') && (
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#0A2B1A] px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40"
                  type="submit"
                  disabled={busy || !canVerify}
                >
                  {busy ? 'Verifying…' : canVerify ? 'Verify identity' : 'Check-in closed'}
                  <FiShield className="h-3.5 w-3.5" />
                </button>
              )}
              {verified && action === 'verify' && (
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432] disabled:cursor-not-allowed disabled:opacity-40"
                  type="button"
                  disabled={busy || !canVerify}
                  onClick={() => { setAction('attendance'); setMessage('Choose Record attendance to save the verified check-in.') }}
                >
                  Continue to attendance
                  <FiChevronDown className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>
        )}
      </SectionCard>

      <SectionCard
        title="Recent attendance"
        note="Records marked by you, limited to the selected exam when one is selected."
        action={
          <button
            type="button"
            aria-label="Refresh attendance records"
            onClick={refreshRecent}
            className="grid h-8 w-8 flex-none place-items-center border border-[#0A2B1A]/15 text-[#0A2B1A]/60 transition-colors hover:border-[#154432] hover:text-[#154432]"
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
          </button>
        }
      >
        {recent.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#0A2B1A]/10">
                  {['Exam', 'Student ID', 'Student', 'Programme', 'Status', 'Booklet', 'Marked'].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">
                      {row.course_code} · {row.course_name}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">
                      {row.student_id}
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">
                      {row.other_names} {row.surname}
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/70">
                      {row.programme}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge tone={row.status === 'present' ? 'success' : 'muted'}>
                        {row.status}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-[#0A2B1A]/70">
                      {row.booklet_serial || '—'}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-[10px] text-[#0A2B1A]/50">
                      {localTimestamp(row.marked_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No attendance recorded yet">
            Verified check-ins will appear here after they are saved.
          </EmptyState>
        )}
      </SectionCard>
    </div>
  )
}

export default function InvigilatorPage() {
  const [exams, setExams] = useState([])
  const [examId, setExamId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    supabase()
      .from('exams')
      .select('id,course_name,course_code,level,exam_date,lecturer_name,duration_minutes,semester,status')
      .in('status', ['scheduled', 'in_progress'])
      .order('exam_date')
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) setError(loadError.message)
        else setExams(data || [])
        setLoading(false)
      })
    return () => { active = false }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      {error && <Notice tone="error">{error}</Notice>}
      {loading ? (
        <div className="flex items-center justify-center gap-3 border border-[#0A2B1A]/12 bg-white px-6 py-10 text-[11px] uppercase tracking-[0.16em] text-[#0A2B1A]/55">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A2B1A]/15 border-t-[#154432]" />
          Loading available exam sessions…
        </div>
      ) : (
        <AttendancePanel examId={examId} setExamId={setExamId} exams={exams} />
      )}
    </div>
  )
}