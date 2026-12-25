import { useCallback, useEffect, useState } from 'react'
import { FiCheck, FiRefreshCw, FiShield } from 'react-icons/fi'
import { useAuth } from '../../auth/useAuth'
import { displayName } from '../../lib/roles'
import { cleanCell } from '../../services/imports'
import { requireSupabase } from '../../lib/supabase'
import {
  getApprovedCandidates,
  getInvigilatorAttendance,
  recordExamAttendance,
  verifyExamCandidate,
} from '../../services/attendance'
import { EmptyState, Field, Notice, PageHeading, StatusBadge } from '../../components/workspace/WorkspaceUI'
import { localTimestamp } from '../../services/workspaceFormat'

const supabase = () => requireSupabase()

const PRE_WINDOW_MINUTES = 30
const GRACE_MINUTES = 15

function examWindow(exam) {
  if (!exam) return null
  const now = Date.now()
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
  }
}

function SectionCard({ title, note, action, children }) {
  return (
    <section className="min-w-0 border border-[#0A2B1A]/12 bg-white">
      <div className="flex items-start justify-between gap-4 border-b border-[#0A2B1A]/10 px-6 py-4 max-[760px]:px-4">
        <div>
          <h2 className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">{title}</h2>
          {note && (
            <p className="mt-1 max-w-[60ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">{note}</p>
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
      <div className="mb-5 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-3">
        <Label>Check-in not yet open</Label>
        <p className="mt-1 text-[12px] text-[#0A2B1A]">
          Check-in opens at{' '}
          <strong className="font-semibold">
            {new Date(window.opens).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </strong>{' '}
          — 30 minutes before the exam starts at{' '}
          {new Date(window.starts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
        </p>
      </div>
    )
  }
  return (
    <div className="mb-5 border-l-2 border-[#154432] bg-[#154432]/5 px-4 py-3">
      <Label>Check-in open</Label>
      <p className="mt-1 text-[12px] text-[#0A2B1A]">
        Session closes at{' '}
        <strong className="font-semibold">
          {new Date(window.ends).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </strong>
        .
      </p>
    </div>
  )
}

function SessionSummary({ exam }) {
  if (!exam) {
    return (
      <div className="flex h-full flex-col justify-center border-l-2 border-[#0A2B1A]/10 px-4 py-3">
        <Label>Selected session</Label>
        <p className="mt-1 text-[11px] text-[#0A2B1A]/50">Select a session to see its details.</p>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col justify-center gap-1 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-3">
      <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#650C12]">Selected session</span>
      <strong className="text-[12px] text-[#0A2B1A]">{exam.course_code} · {exam.course_name}</strong>
      <span className="text-[10px] text-[#0A2B1A]/60">Level {exam.level} · {exam.semester}</span>
      <span className="text-[10px] text-[#0A2B1A]/60">{localTimestamp(exam.exam_date)} · {exam.duration_minutes} min</span>
      <span className="text-[10px] text-[#0A2B1A]/60">Lecturer: {exam.lecturer_name}</span>
    </div>
  )
}

function VerifiedCard({ verified }) {
  if (!verified) return null
  const initials = `${verified.other_names?.[0] ?? ''}${verified.surname?.[0] ?? ''}`.toUpperCase() || 'ID'

  return (
    <div className="mt-4 flex justify-center sm:justify-start">
      <div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#0A2B1A]/15 bg-white shadow-[0_8px_24px_-12px_rgba(10,43,26,0.35)]">
        <div className="flex items-center justify-between bg-[#0A2B1A] px-4 py-2.5">
          <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#F8F9FB]/90">
            Approved Student
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#154432] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#F8F9FB]">
            <FiCheck className="h-2.5 w-2.5" /> Verified
          </span>
        </div>

        <div className="flex gap-4 px-4 py-4">
          <div className="grid h-[84px] w-[68px] flex-none place-items-center overflow-hidden rounded-lg border border-[#0A2B1A]/15 bg-[#F8F9FB] text-[18px] font-bold text-[#0A2B1A]/45">
            {verified.photo_url ? (
              <img
                src={verified.photo_url}
                alt={`${verified.other_names} ${verified.surname}`}
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold leading-tight text-[#0A2B1A]">
              {verified.other_names} {verified.surname}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#0A2B1A]/60">{verified.programme}</p>

            <dl className="mt-3 space-y-1 text-[11px]">
              <div className="flex items-baseline gap-2">
                <dt className="w-[64px] flex-none text-[9px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]/45">
                  Student ID
                </dt>
                <dd className="truncate font-mono text-[12px] text-[#154432]">{verified.student_id}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="border-t border-dashed border-[#0A2B1A]/15 bg-[#F8F9FB] px-4 py-2">
          <p className="text-[9px] leading-relaxed text-[#0A2B1A]/50">
            Identity confirmed against the approved student record. Compare the person with this card before recording attendance.
          </p>
        </div>
      </div>
    </div>
  )
}

function AttendancePanel({ examId, setExamId, exams }) {
  const { profile } = useAuth()

  const [studentId, setStudentId] = useState('')
  const [verified, setVerified] = useState(null)
  const [attendanceStatus, setAttendanceStatus] = useState('present')
  const [bookletSerial, setBookletSerial] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [recent, setRecent] = useState([])
  const [recentError, setRecentError] = useState('')

  const [approved, setApproved] = useState([])
  const [programme, setProgramme] = useState('')
  const [approvedError, setApprovedError] = useState('')
  const [showApproved, setShowApproved] = useState(true)

  const activeExam = exams.find((exam) => exam.id === examId)
  const window = examWindow(activeExam)
  const canRecord = Boolean(window?.inWindow)

  const programmes = [...new Set(approved.map((c) => c.programme).filter(Boolean))].sort()
  const filteredApproved = approved.filter((c) => !programme || c.programme === programme)

  const loadApproved = useCallback(async () => {
    const { data, error: loadError } = await getApprovedCandidates()
    if (loadError) setApprovedError(loadError.message)
    else { setApproved(Array.isArray(data) ? data : []); setApprovedError('') }
  }, [])
  useEffect(() => { loadApproved() }, [loadApproved])

  const refreshRecent = useCallback(async () => {
    if (!examId) { setRecent([]); setRecentError(''); return }
    const { data, error: loadError } = await getInvigilatorAttendance(examId)
    if (loadError) setRecentError(loadError.message)
    else { setRecent(Array.isArray(data) ? data : []); setRecentError('') }
  }, [examId])
  useEffect(() => { refreshRecent() }, [refreshRecent])

  const clearIdentity = () => {
    setVerified(null)
    setStudentId('')
    setBookletSerial('')
  }

  const runVerify = async (id) => {
    setBusy(true); setError(''); setMessage(''); setVerified(null)
    const { data, error: verifyError } = await verifyExamCandidate({ studentId: cleanCell(id) })
    if (verifyError) setError(verifyError.message)
    else if (!data?.valid) setError(data?.message || 'No approved student with that ID was found.')
    else { setVerified(data); setMessage('Approved student ID confirmed.') }
    setBusy(false)
  }

  const verify = async (event) => {
    event.preventDefault()
    await runVerify(studentId)
  }

  const verifyFromList = async (candidate) => {
    setStudentId(candidate.student_id)
    await runVerify(candidate.student_id)
  }

  const record = async (event) => {
    event.preventDefault()
    if (!canRecord || !verified || !examId) return
    setBusy(true); setError(''); setMessage('')
    const { data, error: recordError } = await recordExamAttendance({
      examId,
      studentId: verified.student_id,
      status: attendanceStatus,
      bookletSerial: cleanCell(bookletSerial) || null,
    })
    if (recordError) setError(recordError.message)
    else if (data?.error) setError(data.error)
    else {
      setMessage(`Attendance recorded as ${attendanceStatus} for ${data?.student_id || verified?.student_id}.`)
      clearIdentity()
      await refreshRecent()
    }
    setBusy(false)
  }

  const inputClass =
    'w-full border border-[#0A2B1A]/15 bg-white px-3 py-2 text-[12px] text-[#0A2B1A] outline-none transition-colors placeholder:text-[#0A2B1A]/30 focus:border-[#154432] disabled:cursor-not-allowed disabled:bg-[#F8F9FB] disabled:text-[#0A2B1A]/40'
  const selectClass = `${inputClass} appearance-none`

  return (
    <div className="flex flex-col gap-6 bg-[#F8F9FB]">
      <PageHeading
        eyebrow="INVIGILATOR"
        title={`Welcome, ${displayName(profile)}`}
        description="Verify a student's official ID, then record attendance for the selected exam session and programme."
      />

      {recentError && <Notice tone="error">{recentError}</Notice>}
      {approvedError && <Notice tone="error">{approvedError}</Notice>}

      <SectionCard
        title="Verify student identity"
        note="Identity verification is global — enter the official student ID or pick a student from the approved list below."
      >
        {(error || message) && (
          <div className="mb-4">
            <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>
              {error || message}
            </Notice>
          </div>
        )}

        <form onSubmit={verify}>
          <div className="grid grid-cols-[1fr_auto] items-end gap-3 max-[760px]:grid-cols-1">
            <Field label="Official student ID">
              <input
                className={inputClass}
                required
                value={studentId}
                onChange={(event) => { setStudentId(event.target.value); setVerified(null) }}
                placeholder="Enter official student ID"
              />
            </Field>
            <button
              className="inline-flex min-h-10 items-center justify-center gap-2 bg-[#0A2B1A] px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Verifying…' : 'Verify ID'}
              <FiShield className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        <VerifiedCard verified={verified} />
      </SectionCard>

      <SectionCard
        title="Approved students"
        note="Approved IDs from the Exam Officer, filtered by programme. Pick a student to verify, then record attendance for the chosen session."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowApproved((v) => !v)}
              className="inline-flex min-h-8 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432]"
              aria-expanded={showApproved}
            >
              {showApproved ? 'Hide list' : 'Show list'}
            </button>
            <button
              type="button"
              onClick={loadApproved}
              className="grid h-8 w-8 flex-none place-items-center border border-[#0A2B1A]/15 text-[#0A2B1A]/60 transition-colors hover:border-[#154432] hover:text-[#154432]"
              aria-label="Refresh approved students"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      >
        {showApproved && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <select
                className={`${selectClass} w-auto min-w-[200px]`}
                value={programme}
                onChange={(event) => setProgramme(event.target.value)}
                aria-label="Filter approved students by programme"
              >
                <option value="">All programmes</option>
                {programmes.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#0A2B1A]/50">
                {filteredApproved.length} approved
              </span>
            </div>

            {filteredApproved.length ? (
              <div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#0A2B1A]/10">
                      {['Student ID', 'Student', 'Programme', ''].map((h) => (
                        <th key={h} className="whitespace-nowrap py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApproved.map((candidate) => (
                      <tr key={candidate.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                        <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">{candidate.student_id}</td>
                        <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{candidate.other_names} {candidate.surname}</td>
                        <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/70">{candidate.programme}</td>
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            className="inline-flex min-h-8 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432] disabled:opacity-40"
                            disabled={busy}
                            onClick={() => verifyFromList(candidate)}
                          >
                            Use student
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No approved students">
                Approve student IDs from the Exam Officer page first.
              </EmptyState>
            )}
          </>
        )}
      </SectionCard>

      <SectionCard
        title="Exam check-in"
        note="Select the exam session (course) and record attendance for the verified student."
      >
        <WindowBanner activeExam={activeExam} window={window} />

        <div className="grid grid-cols-[1fr_1.1fr] gap-4 max-[1050px]:grid-cols-1">
          <div>
            <Field label="Exam session (course)">
              <select
                className={selectClass}
                required
                value={examId}
                onChange={(event) => { setExamId(event.target.value); setError(''); setMessage('') }}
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
          <form className="mt-6 border-t border-[#0A2B1A]/10 pt-6" onSubmit={record}>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">
              Record attendance for verified student
            </h3>
            <p className="mt-1 max-w-[62ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">
              {verified
                ? `Verified: ${verified.other_names} ${verified.surname} · ${verified.programme} · ID ${verified.student_id}`
                : 'Verify the student ID above or pick a student from the approved list.'}
            </p>

            {verified && (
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
                    disabled={attendanceStatus === 'absent' || !canRecord}
                  />
                </Field>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#0A2B1A] px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40"
                type="submit"
                disabled={busy || !verified || !canRecord}
              >
                {busy ? 'Recording…' : canRecord ? `Record ${attendanceStatus}` : 'Check-in closed'}
                <FiCheck className="h-3.5 w-3.5" />
              </button>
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
                    <th key={h} className="whitespace-nowrap py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{row.course_code} · {row.course_name}</td>
                    <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">{row.student_id}</td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{row.other_names} {row.surname}</td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/70">{row.programme}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge tone={row.status === 'present' ? 'success' : 'muted'}>{row.status}</StatusBadge>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-[#0A2B1A]/70">{row.booklet_serial || '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-[10px] text-[#0A2B1A]/50">{localTimestamp(row.marked_at)}</td>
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