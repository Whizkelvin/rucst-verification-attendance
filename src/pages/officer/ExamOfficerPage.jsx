import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiCheck, FiCircle, FiDownload, FiEdit2, FiFileText, FiPlus, FiRefreshCw, FiSearch, FiTrash2, FiUpload, FiUsers, FiX } from 'react-icons/fi'
import { useAuth } from '../../auth/useAuth'
import { displayName, errorMessage, ROLE_LABELS } from '../../lib/roles'
import { cleanCell, downloadCsv, matchKey, parseCsvFile } from '../../services/imports'
import { requireSupabase } from '../../lib/supabase'
import { EmptyState, Field, Notice, PageHeading, StatCard, StatusBadge } from '../../components/workspace/WorkspaceUI'
import { fullName, localTimestamp } from '../../services/workspaceFormat'
import { StaffCreationForm } from '../../components/StaffCreationForm'

const supabase = () => requireSupabase()

const ID_CSV_COLUMNS = ['student_id', 'surname', 'other_names', 'programme']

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

function SectionCard({ id, title, note, children }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-[76px] border border-[#0A2B1A]/12 bg-white">
      <div className="border-b border-[#0A2B1A]/10 px-6 py-4 max-[760px]:px-4">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">{title}</h2>
        {note && (
          <p className="mt-1 max-w-[64ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">{note}</p>
        )}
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

const inputClass =
  'w-full border border-[#0A2B1A]/15 bg-white px-3 py-2 text-[12px] text-[#0A2B1A] outline-none transition-colors placeholder:text-[#0A2B1A]/30 focus:border-[#154432] disabled:cursor-not-allowed disabled:bg-[#F8F9FB] disabled:text-[#0A2B1A]/40'
const selectClass = `${inputClass} appearance-none`

const buttonPrimary =
  'inline-flex min-h-10 items-center justify-center gap-2 bg-[#0A2B1A] px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40'
const buttonGhost =
  'inline-flex min-h-10 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432] disabled:cursor-not-allowed disabled:opacity-40'

function DataTable({ head, children }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#0A2B1A]/10">
            {head.map((label) => (
              <th key={label} className="whitespace-nowrap py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function SessionGateBadge({ exam, now }) {
  const window = examWindow(exam, now)
  if (!window) return null
  if (window.inWindow) {
    return (
      <span
        title={`Invigilator check-in closes at ${new Date(window.ends).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
        className="inline-flex items-center gap-1.5 border border-[#154432]/30 bg-[#154432]/5 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#154432]"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#154432]" />
        Open · {formatCountdown(window.untilClose)}
      </span>
    )
  }
  if (window.beforeWindow) {
    return (
      <span
        title={`Invigilator check-in opens at ${new Date(window.opens).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
        className="inline-flex items-center gap-1.5 border border-[#C79B3C]/40 bg-[#C79B3C]/8 px-2 py-1 font-mono text-[10px] font-bold text-[#650C12]"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#C79B3C]" />
        {formatCountdown(window.untilOpen)}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 border border-[#650C12]/30 bg-[#650C12]/5 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#650C12]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#650C12]" />
      Closed
    </span>
  )
}

function IdApprovals({ students, candidates, refresh }) {
  const { profile } = useAuth()
  const [studentId, setStudentId] = useState('')
  const [eligibleStudentId, setEligibleStudentId] = useState('')
  const [pendingRows, setPendingRows] = useState(null)
  const [showApproved, setShowApproved] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const approve = async (id, rosterId) => {
    setBusy(true); setError(''); setMessage('')
    const { error: insertError } = await supabase()
      .from('exam_candidates')
      .insert({ student_id: cleanCell(id), eligible_student_id: rosterId, approved_by: profile.id })
    if (insertError) {
      setError(insertError.code === '23505'
        ? 'This official ID or roster student already has an approval.'
        : insertError.message)
    } else {
      setStudentId(''); setEligibleStudentId('')
      setMessage('Official student ID approved.')
      setPendingRows(null)
      await refresh()
    }
    setBusy(false)
  }

  const previewFile = async (file) => {
    setPendingRows(null); setError(''); setMessage('')
    try {
      const { rows, headers } = await parseCsvFile(file)
      const missing = ID_CSV_COLUMNS.filter((column) => !headers.includes(column))
      if (missing.length) throw new Error(`Missing required CSV column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.`)
      const idsSeen = new Set()
      const rosterSeen = new Set()
      const preview = rows.map((row, index) => {
        const values = Object.fromEntries(ID_CSV_COLUMNS.map((column) => [column, cleanCell(row[column])]))
        const matches = students.filter((student) =>
          matchKey(student.surname, student.other_names, student.programme) ===
          matchKey(values.surname, values.other_names, values.programme))
        const messages = []
        if (ID_CSV_COLUMNS.some((column) => !values[column])) messages.push('Required value missing')
        const normalizedId = values.student_id.toLocaleLowerCase()
        if (idsSeen.has(normalizedId) || candidates.some((candidate) => candidate.student_id.toLocaleLowerCase() === normalizedId)) {
          messages.push('Duplicate or already approved student ID')
        }
        idsSeen.add(normalizedId)
        if (matches.length !== 1) messages.push(matches.length ? 'Roster match is ambiguous' : 'No matching Accounts roster student')
        const rosterId = matches.length === 1 ? matches[0].id : null
        if (rosterId && (rosterSeen.has(rosterId) || candidates.some((candidate) => candidate.eligible_student_id === rosterId))) {
          messages.push('Roster student already has an approved ID')
        }
        if (rosterId) rosterSeen.add(rosterId)
        return { ...values, line: index + 2, rosterId, messages, valid: messages.length === 0 }
      })
      if (!preview.length) throw new Error('The CSV does not contain any student IDs.')
      setPendingRows(preview)
    } catch (parseError) { setError(errorMessage(parseError)) }
  }

  const importApprovals = async () => {
    if (!pendingRows?.length || pendingRows.some((row) => !row.valid)) return
    setBusy(true); setError(''); setMessage('')
    const records = pendingRows.map((row) => ({
      student_id: row.student_id,
      eligible_student_id: row.rosterId,
      approved_by: profile.id,
    }))
    const { error: insertError } = await supabase().from('exam_candidates').insert(records)
    if (insertError) {
      setError(insertError.code === '23505'
        ? 'No IDs were imported because an ID or roster record was approved by another user. Refresh and review the file again.'
        : insertError.message)
    } else {
      setMessage(`${records.length} student ID${records.length === 1 ? '' : 's'} approved.`)
      setPendingRows(null)
      await refresh()
    }
    setBusy(false)
  }

  return (
    <SectionCard
      id="approvals"
      title="Official student IDs"
      note="Approve IDs separately and link each one to an exact eligible roster record."
    >
      {(error || message) && (
        <div className="mb-4">
          <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>
            {error || message}
          </Notice>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-4">
        <form
          className="grid grid-cols-[1fr_2fr_auto] items-end gap-3 max-[760px]:grid-cols-1"
          onSubmit={(event) => {
            event.preventDefault()
            if (!eligibleStudentId) { setError('Select the matching eligible student.'); return }
            approve(studentId, eligibleStudentId)
          }}
        >
          <Field label="Official student ID">
            <input className={inputClass} required value={studentId} onChange={(event) => setStudentId(event.target.value)} placeholder="Enter official ID" />
          </Field>
          <Field label="Match eligible student">
            <select className={selectClass} required value={eligibleStudentId} onChange={(event) => setEligibleStudentId(event.target.value)}>
              <option value="">Choose a roster student…</option>
              {students.map((student) => {
                const approved = candidates.some((candidate) => candidate.eligible_student_id === student.id)
                return (
                  <option key={student.id} value={student.id} disabled={approved}>
                    {fullName(student)} — {student.programme}{approved ? ' (approved)' : ''}
                  </option>
                )
              })}
            </select>
          </Field>
          <button className={buttonPrimary} disabled={busy || !students.length}>
            <FiPlus className="h-3.5 w-3.5" /> Approve ID
          </button>
        </form>

        <div className="flex items-center justify-between gap-4 border border-dashed border-[#0A2B1A]/20 bg-[#F8F9FB] px-4 py-3 max-[760px]:flex-col max-[760px]:items-start">
          <div>
            <strong className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A]">Bulk ID CSV</strong>
            <small className="text-[10px] text-[#0A2B1A]/55">Required columns: student_id, surname, other_names, programme</small>
          </div>
          <label className={`relative inline-flex cursor-pointer items-center gap-2 overflow-hidden border border-[#0A2B1A]/20 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432]${busy ? ' pointer-events-none opacity-60' : ''}`}>
            <FiUpload className="h-3.5 w-3.5" />
            Choose CSV
            <input
              type="file" accept=".csv,text/csv" disabled={busy}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(event) => { const file = event.target.files?.[0]; if (file) previewFile(file); event.target.value = '' }}
            />
          </label>
        </div>
      </div>

      {pendingRows && (
        <div className="my-5 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">Import preview</h3>
              <p className="mt-1 text-[10px] text-[#0A2B1A]/60">
                {pendingRows.filter((row) => row.valid).length} valid · {pendingRows.filter((row) => !row.valid).length} need attention
              </p>
            </div>
            <button
              type="button"
              className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A]/60 underline decoration-[#0A2B1A]/25 underline-offset-4 hover:text-[#650C12]"
              onClick={() => setPendingRows(null)}
            >
              Discard preview
            </button>
          </div>
          <div className="mb-3 max-h-[300px] w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#0A2B1A]/15">
                  {['CSV row', 'Student ID', 'Student', 'Programme', 'Validation'].map((h) => (
                    <th key={h} className="sticky top-0 whitespace-nowrap bg-[#C79B3C]/8 py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/55">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingRows.map((row) => (
                  <tr key={`${row.line}-${row.student_id}`} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-[#0A2B1A]/55">{row.line}</td>
                    <td className="py-2.5 pr-4 font-mono text-[12px] text-[#154432]">{row.student_id || '—'}</td>
                    <td className="py-2.5 pr-4 text-[12px] text-[#0A2B1A]">{row.surname} {row.other_names}</td>
                    <td className="py-2.5 pr-4 text-[12px] text-[#0A2B1A]/70">{row.programme}</td>
                    <td className={`py-2.5 pr-4 text-[11px] ${row.valid ? 'font-semibold text-[#154432]' : 'min-w-[220px] text-[#650C12]'}`}>
                      {row.valid ? 'Ready to import' : row.messages.join('; ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={buttonPrimary} disabled={busy || pendingRows.some((row) => !row.valid)} onClick={importApprovals}>
              {busy ? 'Importing…' : `Import ${pendingRows.length} approved IDs`}
            </button>
            {pendingRows.some((row) => !row.valid) && (
              <span className="text-[10px] leading-relaxed text-[#0A2B1A]/55">
                Fix every invalid row and upload a corrected file. No rows will be imported yet.
              </span>
            )}
          </div>
        </div>
      )}

      <div className="mb-3 mt-5 flex items-center justify-between">
        <strong className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A]">Approved IDs</strong>
        <button
          type="button"
          className={buttonGhost + ' min-h-[34px] px-3 text-[10px]'}
          onClick={() => setShowApproved((value) => !value)}
          aria-expanded={showApproved}
        >
          {showApproved ? 'Hide list' : 'Show list'}
        </button>
      </div>

      {showApproved && (
        candidates.length ? (
          <DataTable head={['Official student ID', 'Student', 'Programme', 'Approved']}>
            {candidates.map((candidate) => (
              <tr key={candidate.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">{candidate.student_id}</td>
                <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{fullName(candidate.student)}</td>
                <td className="py-3 pr-4">
                  <span className="inline-flex bg-[#0A2B1A]/5 px-2 py-1 text-[10px] font-semibold text-[#0A2B1A]/75">{candidate.student?.programme}</span>
                </td>
                <td className="whitespace-nowrap py-3 pr-4 text-[10px] text-[#0A2B1A]/50">{localTimestamp(candidate.approved_at)}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState title="No approved IDs yet">Approve a student ID above or import a validated CSV.</EmptyState>
        )
      )}
    </SectionCard>
  )
}

function ExamSessions({ exams, refresh }) {
  const { profile } = useAuth()
  const [form, setForm] = useState({
    course_name: '', course_code: '', level: '', exam_date: '',
    lecturer_name: '', duration_minutes: '', semester: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(Date.now())
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const createSession = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const payload = {
      ...form,
      level: cleanCell(form.level),
      duration_minutes: Number(form.duration_minutes),
      exam_date: new Date(form.exam_date).toISOString(),
      created_by: profile.id,
    }
    const { error: createError } = await supabase().from('exams').insert(payload)
    if (createError) setError(createError.message)
    else {
      setForm({ course_name: '', course_code: '', level: '', exam_date: '', lecturer_name: '', duration_minutes: '', semester: '' })
      setMessage('Exam session added.')
      await refresh()
    }
    setBusy(false)
  }

  const changeStatus = async (exam, status) => {
    const { error: updateError } = await supabase().from('exams').update({ status }).eq('id', exam.id)
    if (updateError) setError(updateError.message)
    else { setError(''); setMessage('Exam session status updated.'); await refresh() }
  }

  return (
    <SectionCard
      id="sessions"
      title="Exam sessions"
      note="Create and manage sessions visible to Invigilators. The window badge shows when invigilator check-in opens and closes; it never blocks Exam Office actions."
    >
      {(error || message) && (
        <div className="mb-4">
          <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>
            {error || message}
          </Notice>
        </div>
      )}

      <form className="mb-6 flex flex-col gap-4 border border-[#0A2B1A]/10 bg-[#F8F9FB] px-4 py-4" onSubmit={createSession}>
        <div className="grid grid-cols-3 gap-4 max-[1050px]:grid-cols-2 max-[760px]:grid-cols-1">
          <Field label="Course name"><input className={inputClass} required maxLength={150} value={form.course_name} onChange={(event) => set('course_name', event.target.value)} /></Field>
          <Field label="Course code"><input className={inputClass} required maxLength={40} value={form.course_code} onChange={(event) => set('course_code', event.target.value)} /></Field>
          <Field label="Level"><input className={inputClass} required maxLength={30} value={form.level} onChange={(event) => set('level', event.target.value)} placeholder="e.g. 300" /></Field>
          <Field label="Exam date and time"><input className={inputClass} required type="datetime-local" value={form.exam_date} onChange={(event) => set('exam_date', event.target.value)} /></Field>
          <Field label="Lecturer name"><input className={inputClass} required maxLength={150} value={form.lecturer_name} onChange={(event) => set('lecturer_name', event.target.value)} /></Field>
          <Field label="Duration (minutes)"><input className={inputClass} required min="1" max="1440" type="number" value={form.duration_minutes} onChange={(event) => set('duration_minutes', event.target.value)} /></Field>
          <Field label="Semester"><input className={inputClass} required maxLength={60} value={form.semester} onChange={(event) => set('semester', event.target.value)} placeholder="e.g. First Semester 2026/27" /></Field>
        </div>
        <div>
          <button className={buttonPrimary} disabled={busy}>
            <FiPlus className="h-3.5 w-3.5" /> {busy ? 'Saving…' : 'Add exam session'}
          </button>
        </div>
      </form>

      {exams.length ? (
        <DataTable head={['Course', 'Level', 'Date / time', 'Duration', 'Lecturer', 'Check-in window', 'Status']}>
          {exams.map((exam) => (
            <tr key={exam.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
              <td className="py-3 pr-4">
                <span className="font-mono text-[12px] text-[#154432]">{exam.course_code}</span>
                <small className="mt-1 block text-[10px] text-[#0A2B1A]/55">{exam.course_name} · {exam.semester}</small>
              </td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{exam.level}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-[12px] text-[#0A2B1A]/75">{localTimestamp(exam.exam_date)}</td>
              <td className="py-3 pr-4 font-mono text-[11px] text-[#0A2B1A]/70">{exam.duration_minutes} min</td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{exam.lecturer_name}</td>
              <td className="whitespace-nowrap py-3 pr-4">
                <SessionGateBadge exam={exam} now={now} />
              </td>
              <td className="py-3 pr-4">
                <select
                  aria-label={`Status for ${exam.course_code}`}
                  className={`${selectClass} min-w-[130px]`}
                  value={exam.status}
                  onChange={(event) => changeStatus(exam, event.target.value)}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <EmptyState icon={FiFileText} title="No exam sessions yet">
          Add the first exam session using the form above.
        </EmptyState>
      )}
    </SectionCard>
  )
}

function StaffTable({ staff, refresh }) {
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const openEdit = (member) => {
    setError('')
    setEditing({
      id: member.id,
      surname: member.surname,
      other_names: member.other_names,
      email: member.email,
      role: member.role,
      is_active: member.is_active,
    })
  }

  const callManage = async (payload) => {
    setBusy(true); setError('')
    const { data, error: fnError } = await supabase().functions.invoke('staff-manage', { body: payload })
    if (fnError) {
      let detail = fnError.message
      if (fnError.context && typeof fnError.context.clone === 'function') {
        try {
          const body = await fnError.context.clone().json()
          if (typeof body.error === 'string') detail = body.error
        } catch { /* keep original */ }
      }
      setError(detail)
      setBusy(false)
      return false
    }
    if (data?.error) { setError(data.error); setBusy(false); return false }
    setBusy(false)
    await refresh()
    return true
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    const ok = await callManage({ action: 'update', ...editing })
    if (ok) setEditing(null)
  }

  const remove = async (member) => {
    if (!window.confirm(`Delete ${fullName(member)}? This cannot be undone.`)) return
    await callManage({ action: 'delete', id: member.id })
  }

  return (
    <>
      {error && (
        <div className="mb-3">
          <Notice tone="error" onDismiss={() => setError('')}>{error}</Notice>
        </div>
      )}

      {editing && (
        <form className="mb-4 border border-[#0A2B1A]/10 bg-[#F8F9FB] px-4 py-4" onSubmit={saveEdit}>
          <div className="mb-3 flex items-center justify-between">
            <strong className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A]">Edit staff account</strong>
            <button type="button" className="text-[#0A2B1A]/50 hover:text-[#650C12]" onClick={() => setEditing(null)} aria-label="Cancel edit">
              <FiX className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
            <Field label="Surname">
              <input className={inputClass} required value={editing.surname} onChange={(e) => setEditing({ ...editing, surname: e.target.value })} />
            </Field>
            <Field label="Other names">
              <input className={inputClass} required value={editing.other_names} onChange={(e) => setEditing({ ...editing, other_names: e.target.value })} />
            </Field>
            <Field label="Email">
              <input className={inputClass} required type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
            </Field>
            <Field label="Role">
              <select className={selectClass} value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                <option value="accounts_office">Accounts Officer</option>
                <option value="invigilator">Invigilator</option>
              </select>
            </Field>
            <Field label="Account status">
              <select className={selectClass} value={editing.is_active ? 'active' : 'suspended'} onChange={(e) => setEditing({ ...editing, is_active: e.target.value === 'active' })}>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </Field>
          </div>
          <div className="mt-3 flex gap-2">
            <button className={buttonPrimary} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
            <button type="button" className={buttonGhost} onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
          </div>
        </form>
      )}

      {staff.length ? (
        <DataTable head={['Staff member', 'Email', 'Role', 'Account', 'Password setup', 'Actions']}>
          {staff.map((member) => (
            <tr key={member.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
              <td className="py-3 pr-4 text-[12px] font-semibold text-[#0A2B1A]">{fullName(member)}</td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/75">{member.email}</td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/75">{ROLE_LABELS[member.role]}</td>
              <td className="py-3 pr-4">
                <StatusBadge tone={member.is_active ? 'success' : 'danger'}>
                  {member.is_active ? 'Active' : 'Suspended'}
                </StatusBadge>
              </td>
              <td className="py-3 pr-4">
                <StatusBadge tone={member.must_change_password ? 'warning' : 'success'}>
                  {member.must_change_password ? 'Change required' : 'Changed'}
                </StatusBadge>
              </td>
              <td className="py-3 pr-4">
                <div className="flex items-center gap-2">
                  <button type="button" className="text-[#0A2B1A]/60 hover:text-[#154432]" onClick={() => openEdit(member)} aria-label={`Edit ${fullName(member)}`}>
                    <FiEdit2 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="text-[#0A2B1A]/60 hover:text-[#650C12]" onClick={() => remove(member)} aria-label={`Delete ${fullName(member)}`}>
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <EmptyState icon={FiUsers} title="No staff accounts yet">
          Accounts Officers and Invigilators will appear here after creation.
        </EmptyState>
      )}
    </>
  )
}

function ExportActions({ exams, candidates, attendance }) {
  const exportBtn = buttonGhost + ' min-h-9 px-3 text-[10px]'
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      <button
        className={exportBtn} type="button"
        onClick={() => downloadCsv(
          'regent-exam-schedule.csv',
          exams.map((exam) => ({
            course_name: exam.course_name, course_code: exam.course_code, level: exam.level,
            exam_date: exam.exam_date, lecturer_name: exam.lecturer_name,
            duration_minutes: exam.duration_minutes, semester: exam.semester, status: exam.status,
          })),
          ['course_name', 'course_code', 'level', 'exam_date', 'lecturer_name', 'duration_minutes', 'semester', 'status'],
        )}
      >
        <FiDownload className="h-3.5 w-3.5" /> Exam schedule
      </button>
      <button
        className={exportBtn} type="button"
        onClick={() => downloadCsv(
          'regent-approved-student-ids.csv',
          candidates.map((candidate) => ({
            student_id: candidate.student_id,
            surname: candidate.student?.surname,
            other_names: candidate.student?.other_names,
            programme: candidate.student?.programme,
            approved_at: candidate.approved_at,
          })),
          ['student_id', 'surname', 'other_names', 'programme', 'approved_at'],
        )}
      >
        <FiDownload className="h-3.5 w-3.5" /> Approved IDs
      </button>
      <button
        className={exportBtn} type="button"
        onClick={() => downloadCsv(
          'regent-exam-attendance.csv',
          attendance.map((row) => ({
            course_code: row.exam?.course_code, course_name: row.exam?.course_name,
            exam_date: row.exam?.exam_date, student_id: row.candidate?.student_id,
            surname: row.candidate?.student?.surname, other_names: row.candidate?.student?.other_names,
            programme: row.candidate?.student?.programme, status: row.status,
            booklet_serial: row.booklet_serial, marked_at: row.marked_at,
            marker: row.marker?.other_names ? `${row.marker.other_names} ${row.marker.surname}` : '',
          })),
          ['course_code', 'course_name', 'exam_date', 'student_id', 'surname', 'other_names', 'programme', 'status', 'booklet_serial', 'marked_at', 'marker'],
        )}
      >
        <FiDownload className="h-3.5 w-3.5" /> Attendance
      </button>
    </div>
  )
}

export default function ExamOfficerPage() {
  const { profile } = useAuth()
  const [students, setStudents] = useState([])
  const [candidates, setCandidates] = useState([])
  const [exams, setExams] = useState([])
  const [attendance, setAttendance] = useState([])
  const [staff, setStaff] = useState([])
  const [programme, setProgramme] = useState('')
  const [search, setSearch] = useState('')
  const [showRoster, setShowRoster] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    const [studentResult, candidateResult, examResult, attendanceResult, staffResult] = await Promise.all([
      supabase().from('eligible_students').select('id,surname,other_names,programme').order('surname'),
      supabase().from('exam_candidates').select('id,student_id,eligible_student_id,approved_at,student:eligible_students!exam_candidates_eligible_student_id_fkey(id,surname,other_names,programme)').order('approved_at', { ascending: false }),
      supabase().from('exams').select('id,course_name,course_code,level,exam_date,lecturer_name,duration_minutes,semester,status').order('exam_date', { ascending: false }),
      supabase().from('exam_attendance').select('id,exam_id,candidate_id,status,booklet_serial,marked_at,exam:exams!exam_attendance_exam_id_fkey(course_code,course_name,exam_date),candidate:exam_candidates!exam_attendance_candidate_id_fkey(student_id,student:eligible_students!exam_candidates_eligible_student_id_fkey(surname,other_names,programme)),marker:users!exam_attendance_marked_by_fkey(surname,other_names)').order('marked_at', { ascending: false }).limit(200),
      supabase().from('users').select('id,surname,other_names,email,role,must_change_password,is_active').in('role', ['accounts_office', 'invigilator']).order('surname'),
    ])
    const failure = [studentResult, candidateResult, examResult, attendanceResult, staffResult].find((result) => result.error)
    if (failure) setError(failure.error.message)
    else {
      setStudents(studentResult.data || [])
      setCandidates(candidateResult.data || [])
      setExams(examResult.data || [])
      setAttendance(attendanceResult.data || [])
      setStaff(staffResult.data || [])
      setError('')
    }
    setLoading(false)
  }, [])
  useEffect(() => { queueMicrotask(() => { void loadAll() }) }, [loadAll])

  const programmes = useMemo(() => [...new Set(students.map((item) => item.programme))].sort(), [students])
  const filteredStudents = useMemo(
    () => students.filter((student) =>
      (!programme || programme === student.programme) &&
      matchKey(student.surname, student.other_names, student.programme).includes(search.trim().toLocaleLowerCase())),
    [students, programme, search],
  )

  const workspaceReady = !(loading && !students.length)

  return (
    <div className="flex flex-col gap-6 bg-[#F8F9FB]">
      <PageHeading
        eyebrow="EXAM OFFICE"
        title={`Good day, ${displayName(profile)}`}
        description="Manage approved student IDs, exam sessions, and staff access for examination day."
        actions={
          <button className={buttonGhost} type="button" onClick={loadAll}>
            <FiRefreshCw className="h-3.5 w-3.5" /> Refresh data
          </button>
        }
      />

      {error && <Notice tone="error">{error}</Notice>}

      <div className="grid grid-cols-4 gap-3 max-[1050px]:grid-cols-2 max-[600px]:grid-cols-1">
        <StatCard label="Eligible students" value={students.length} icon={FiUsers} detail="Accounts Office roster" />
        <StatCard label="Approved student IDs" value={candidates.length} icon={FiCheck} />
        <StatCard label="Exam sessions" value={exams.length} icon={FiFileText} />
        <StatCard label="Attendance records" value={attendance.length} icon={FiCircle} detail="Most recent 200" />
      </div>

      <nav aria-label="Exam Officer workspace sections" className="flex w-fit flex-wrap gap-0 border border-[#0A2B1A]/12 bg-white">
        {[
          ['students', 'Student IDs'],
          ['sessions', 'Exam sessions'],
          ['staff', 'Staff accounts'],
          ['exports', 'CSV exports'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={!workspaceReady}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="border-r border-[#0A2B1A]/10 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]/65 transition-colors last:border-r-0 hover:bg-[#0A2B1A]/5 hover:text-[#0A2B1A] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {label}
          </button>
        ))}
      </nav>

      {!workspaceReady ? (
        <div className="flex items-center justify-center gap-3 border border-[#0A2B1A]/12 bg-white px-6 py-10 text-[11px] uppercase tracking-[0.16em] text-[#0A2B1A]/55">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A2B1A]/15 border-t-[#154432]" />
          Loading exam workspace…
        </div>
      ) : (
        <>
          <SectionCard
            id="students"
            title="Eligible student roster"
            note="Review students supplied by the Accounts Office before approving an official ID."
          >
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <label className="flex min-h-[38px] w-full max-w-[340px] items-center gap-2 border border-[#0A2B1A]/15 bg-white px-3 text-[#0A2B1A]/50 focus-within:border-[#154432]">
                <FiSearch className="h-3.5 w-3.5 flex-none" />
                <input
                  type="search" placeholder="Search eligible roster…" aria-label="Search eligible roster"
                  value={search} onChange={(event) => setSearch(event.target.value)}
                  className="w-full min-w-0 border-0 bg-transparent py-2 text-[12px] text-[#0A2B1A] outline-none placeholder:text-[#0A2B1A]/30"
                />
              </label>
              <select
                aria-label="Filter eligible roster by programme"
                className={`${selectClass} min-h-[38px] w-auto min-w-[160px] max-[760px]:flex-auto`}
                value={programme}
                onChange={(event) => setProgramme(event.target.value)}
              >
                <option value="">All programmes</option>
                {programmes.map((item) => <option key={item}>{item}</option>)}
              </select>
              <span className="ml-auto whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#0A2B1A]/50">
                {filteredStudents.length} students
              </span>
              <button
                type="button"
                className={buttonGhost + ' min-h-[38px] px-3 text-[10px]'}
                onClick={() => setShowRoster((value) => !value)}
                aria-expanded={showRoster}
              >
                {showRoster ? 'Hide list' : 'Show list'}
              </button>
            </div>

            {showRoster && (
              filteredStudents.length ? (
                <DataTable head={['Student', 'Programme', 'Official ID', 'Approval']}>
                  {filteredStudents.map((student) => {
                    const approval = candidates.find((candidate) => candidate.eligible_student_id === student.id)
                    return (
                      <tr key={student.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                        <td className="py-3 pr-4 text-[12px] font-semibold text-[#0A2B1A]">{fullName(student)}</td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex bg-[#0A2B1A]/5 px-2 py-1 text-[10px] font-semibold text-[#0A2B1A]/75">{student.programme}</span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">
                          {approval?.student_id || <span className="font-sans text-[11px] text-[#0A2B1A]/45">Not approved</span>}
                        </td>
                        <td className="py-3 pr-4">
                          {approval ? <StatusBadge tone="success">Approved</StatusBadge> : <StatusBadge>Pending</StatusBadge>}
                        </td>
                      </tr>
                    )
                  })}
                </DataTable>
              ) : (
                <EmptyState icon={FiUsers} title="No eligible students">
                  The Accounts Office roster is empty or no records match.
                </EmptyState>
              )
            )}
          </SectionCard>

          <IdApprovals students={students} candidates={candidates} refresh={loadAll} />
          <ExamSessions exams={exams} refresh={loadAll} />

          <SectionCard
            id="staff"
            title="Accounts & invigilation staff"
            note="Create, edit, or remove Accounts Officer and Invigilator accounts. Exam Officers cannot create or promote other Exam Officers."
          >
            <StaffCreationForm roles={['accounts_office', 'invigilator']} onCreated={loadAll} />
            <div className="mt-5">
              <StaffTable staff={staff} refresh={loadAll} />
            </div>
          </SectionCard>

          <SectionCard
            id="exports"
            title="Data exports"
            note="Download separate CSV files for scheduling, approved IDs, and recorded attendance."
          >
            <ExportActions exams={exams} candidates={candidates} attendance={attendance} />
            {attendance.length ? (
              <DataTable head={['Course', 'Student ID', 'Student', 'Programme', 'Attendance', 'Booklet serial', 'Marked']}>
                {attendance.map((row) => (
                  <tr key={row.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{row.exam?.course_code} · {row.exam?.course_name}</td>
                    <td className="py-3 pr-4 font-mono text-[12px] text-[#154432]">{row.candidate?.student_id}</td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{fullName(row.candidate?.student)}</td>
                    <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/70">{row.candidate?.student?.programme}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge tone={row.status === 'present' ? 'success' : 'muted'}>{row.status}</StatusBadge>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-[#0A2B1A]/70">{row.booklet_serial || '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-[10px] text-[#0A2B1A]/50">{localTimestamp(row.marked_at)}</td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <EmptyState title="No attendance records">
                Attendance will appear after an Invigilator records a verified student.
              </EmptyState>
            )}
          </SectionCard>
        </>
      )}
    </div>
  )
}