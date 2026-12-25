import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiFileText, FiPlus, FiRefreshCw, FiSearch, FiShield, FiTrash2, FiUpload, FiUsers } from 'react-icons/fi'
import { errorMessage } from '../../lib/roles'
import { cleanCell, matchKey, parseCsvFile } from '../../services/imports'
import { requireSupabase } from '../../lib/supabase'
import { EmptyState, Field, Notice, PageHeading, StatCard } from '../../components/workspace/WorkspaceUI'
import { fullName, localTimestamp } from '../../services/workspaceFormat'

const supabase = () => requireSupabase()

// ── Local visual primitives ──────────────────────────────────────────────
function SectionCard({ title, note, action, children }) {
  return (
    <section className="min-w-0 border border-[#0A2B1A]/12 bg-white">
      <div className="flex items-start justify-between gap-4 border-b border-[#0A2B1A]/10 px-6 py-4 max-[760px]:px-4">
        <div>
          <h2 className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">{title}</h2>
          {note && (
            <p className="mt-1 max-w-[64ch] text-[11px] leading-relaxed text-[#0A2B1A]/55">{note}</p>
          )}
        </div>
        {action}
      </div>
      <div className="px-6 py-5 max-[760px]:px-4">{children}</div>
    </section>
  )
}

const inputClass =
  'w-full border border-[#0A2B1A]/15 bg-white px-3 py-2 text-[12px] text-[#0A2B1A] outline-none transition-colors placeholder:text-[#0A2B1A]/30 focus:border-[#154432] disabled:cursor-not-allowed disabled:bg-[#F8F9FB] disabled:text-[#0A2B1A]/40'
const selectClass = `${inputClass} appearance-none`

const buttonPrimary =
  'inline-flex min-h-10 items-center justify-center gap-2 bg-[#0A2B1A] px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40'
const buttonGhost =
  'inline-flex min-h-10 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432] disabled:cursor-not-allowed disabled:opacity-40'

function StudentFields({ values, setValues, disabled = false }) {
  return (
    <div className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
      <Field label="Surname">
        <input className={inputClass} required maxLength={100} disabled={disabled} value={values.surname} onChange={(event) => setValues({ ...values, surname: event.target.value })} />
      </Field>
      <Field label="Other names">
        <input className={inputClass} required maxLength={150} disabled={disabled} value={values.other_names} onChange={(event) => setValues({ ...values, other_names: event.target.value })} />
      </Field>
      <Field label="Programme">
        <input className={inputClass} required maxLength={150} disabled={disabled} value={values.programme} onChange={(event) => setValues({ ...values, programme: event.target.value })} />
      </Field>
    </div>
  )
}

function StudentForm({ initial, onSave, onCancel, busy, inTable = false }) {
  const [values, setValues] = useState(initial || { surname: '', other_names: '', programme: '' })
  const submit = (event) => {
    event.preventDefault()
    onSave(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, cleanCell(value)])))
  }
  return (
    <form
      className={inTable ? 'flex min-w-[620px] flex-col gap-3 border-0 bg-transparent px-4 py-3' : 'flex flex-col gap-4 border border-[#0A2B1A]/10 bg-[#F8F9FB] px-4 py-4'}
      onSubmit={submit}
    >
      <StudentFields values={values} setValues={setValues} />
      <div className="flex flex-wrap items-center gap-3">
        <button className={buttonPrimary} disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Add student'}
        </button>
        <button type="button" className={buttonGhost} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function AccountsPage() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [programme, setProgramme] = useState('')
  const [editing, setEditing] = useState(null)
  const [adding, setAdding] = useState(false)

  const loadStudents = useCallback(async () => {
    setLoading(true)
    const { data, error: loadError } = await supabase()
      .from('eligible_students')
      .select('id, surname, other_names, programme, created_at')
      .order('surname').order('other_names')
    if (loadError) setError(loadError.message)
    else { setStudents(data || []); setError('') }
    setLoading(false)
  }, [])
  useEffect(() => { queueMicrotask(() => { void loadStudents() }) }, [loadStudents])

  const programmes = useMemo(() => [...new Set(students.map((item) => item.programme))].sort(), [students])
  const filtered = useMemo(
    () => students.filter((item) =>
      (!programme || item.programme === programme) &&
      matchKey(item.surname, item.other_names, item.programme).includes(search.trim().toLocaleLowerCase())),
    [students, programme, search],
  )

  const saveStudent = async (values) => {
    if (busy) return
    const duplicate = students.some((item) =>
      item.id !== editing?.id &&
      matchKey(item.surname, item.other_names, item.programme) ===
      matchKey(values.surname, values.other_names, values.programme))
    if (duplicate) { setError('A roster record with this name and programme already exists.'); return }
    setBusy(true); setError(''); setNotice('')
    const request = editing
      ? supabase().from('eligible_students').update(values).eq('id', editing.id)
      : supabase().from('eligible_students').insert(values)
    const { error: saveError } = await request
    if (saveError) setError(saveError.code === '23505' ? 'This roster record already exists.' : saveError.message)
    else {
      setEditing(null); setAdding(false)
      setNotice(editing ? 'Roster record updated.' : 'Student added to the eligible roster.')
      await loadStudents()
    }
    setBusy(false)
  }

  const deleteStudent = async (student) => {
    if (!window.confirm(`Remove ${fullName(student)} from the eligible roster? Approved student IDs or attendance history may prevent deletion.`)) return
    setError(''); setNotice('')
    const { error: deleteError } = await supabase().from('eligible_students').delete().eq('id', student.id)
    if (deleteError) setError(deleteError.code === '23503' ? 'This student is linked to an approved ID or exam history and cannot be removed.' : deleteError.message)
    else { setNotice('Student removed from the eligible roster.'); await loadStudents() }
  }

  const importRoster = async (file) => {
    setError(''); setNotice('')
    try {
      const { rows, headers } = await parseCsvFile(file)
      const required = ['surname', 'other_names', 'programme']
      const missing = required.filter((item) => !headers.includes(item))
      if (missing.length) throw new Error(`Missing required CSV column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.`)
      const accepted = []
      const seen = new Set()
      const issues = []
      rows.forEach((row, index) => {
        const values = Object.fromEntries(required.map((key) => [key, cleanCell(row[key])]))
        const line = index + 2
        if (required.some((key) => !values[key])) { issues.push(`Row ${line}: surname, other_names and programme are all required.`); return }
        const key = matchKey(values.surname, values.other_names, values.programme)
        if (seen.has(key) || students.some((student) => matchKey(student.surname, student.other_names, student.programme) === key)) {
          issues.push(`Row ${line}: duplicate roster record for ${fullName(values)} (${values.programme}).`); return
        }
        seen.add(key); accepted.push(values)
      })
      if (!rows.length) issues.push('The CSV does not contain any student rows.')
      if (issues.length) throw new Error(`Import not started. Fix these rows and upload again: ${issues.slice(0, 12).join(' ')}`)
      setBusy(true)
      const { error: insertError } = await supabase().from('eligible_students').insert(accepted)
      if (insertError) throw new Error(insertError.code === '23505' ? 'Import not started: at least one of these students already exists in the roster. Refresh the list and check for recent changes.' : insertError.message)
      setNotice(`${accepted.length} student${accepted.length === 1 ? '' : 's'} imported successfully.`)
      await loadStudents()
    } catch (importError) { setError(errorMessage(importError)) }
    finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-6 bg-[#F8F9FB]">
      <PageHeading
        eyebrow="ACCOUNTS OFFICE"
        title="Eligible student roster"
        description="Maintain the programme roster used by the exam verification workflow. Student IDs are managed separately by the Exam Officer."
        actions={
          <>
            <label className={`relative inline-flex cursor-pointer items-center gap-2 overflow-hidden border border-[#0A2B1A]/20 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432]${busy ? ' pointer-events-none opacity-60' : ''}`}>
              <FiUpload className="h-3.5 w-3.5" />
              Import roster CSV
              <input
                type="file" accept=".csv,text/csv" disabled={busy}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                onChange={(event) => { const file = event.target.files?.[0]; if (file) importRoster(file); event.target.value = '' }}
              />
            </label>
            <button type="button" className={buttonPrimary} onClick={() => { setAdding(true); setEditing(null) }}>
              <FiPlus className="h-3.5 w-3.5" /> Add student
            </button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3 max-[1050px]:grid-cols-2 max-[600px]:grid-cols-1">
        <StatCard label="Eligible students" value={students.length} icon={FiUsers} />
        <StatCard label="Programmes" value={programmes.length} icon={FiFileText} />
        <StatCard label="Roster role" value="Accounts Office" icon={FiShield} />
      </div>

      <SectionCard
        title="Student records"
        note="Search or filter the roster. Official IDs are not collected on this page."
        action={
          <button
            type="button" aria-label="Refresh roster" onClick={loadStudents}
            className="grid h-8 w-8 flex-none place-items-center border border-[#0A2B1A]/15 text-[#0A2B1A]/60 transition-colors hover:border-[#154432] hover:text-[#154432]"
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
          </button>
        }
      >
        {(error || notice) && (
          <div className="mb-4">
            <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setNotice('') }}>
              {error || notice}
            </Notice>
          </div>
        )}

        {adding && (
          <div className="mb-5 border-l-2 border-[#C79B3C] bg-[#C79B3C]/8 px-4 py-4">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A]">
              Add eligible student
            </h3>
            <StudentForm onSave={saveStudent} onCancel={() => setAdding(false)} busy={busy} />
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex min-h-[38px] w-full max-w-[340px] items-center gap-2 border border-[#0A2B1A]/15 bg-white px-3 text-[#0A2B1A]/50 focus-within:border-[#154432]">
            <FiSearch className="h-3.5 w-3.5 flex-none" />
            <input
              type="search" placeholder="Search name or programme…" aria-label="Search roster"
              value={search} onChange={(event) => setSearch(event.target.value)}
              className="w-full min-w-0 border-0 bg-transparent py-2 text-[12px] text-[#0A2B1A] outline-none placeholder:text-[#0A2B1A]/30"
            />
          </label>
          <select
            aria-label="Filter by programme"
            className={`${selectClass} min-h-[38px] w-auto min-w-[160px] max-[760px]:flex-auto`}
            value={programme}
            onChange={(event) => setProgramme(event.target.value)}
          >
            <option value="">All programmes</option>
            {programmes.map((item) => <option key={item}>{item}</option>)}
          </select>
          <span className="ml-auto whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#0A2B1A]/50">
            {filtered.length} shown
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 border border-[#0A2B1A]/10 bg-[#F8F9FB] px-6 py-10 text-[11px] uppercase tracking-[0.16em] text-[#0A2B1A]/55">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A2B1A]/15 border-t-[#154432]" />
            Loading roster…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={FiUsers} title={students.length ? 'No matching students' : 'No roster records yet'}>
            {students.length ? 'Try adjusting your search or programme filter.' : 'Add a student manually or import a CSV roster to get started.'}
          </EmptyState>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#0A2B1A]/10">
                  {['Surname', 'Other names', 'Programme', 'Added'].map((label) => (
                    <th key={label} className="whitespace-nowrap py-2 pr-4 text-[9px] font-bold uppercase tracking-[0.18em] text-[#0A2B1A]/45">
                      {label}
                    </th>
                  ))}
                  <th className="py-2 pr-4">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((student) => (
                  <tr key={student.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                    {editing?.id === student.id ? (
                      <td colSpan="5" className="p-0">
                        <StudentForm initial={student} busy={busy} inTable onSave={saveStudent} onCancel={() => setEditing(null)} />
                      </td>
                    ) : (
                      <>
                        <td className="py-3 pr-4 text-[12px] font-semibold text-[#0A2B1A]">{student.surname}</td>
                        <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">{student.other_names}</td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex bg-[#0A2B1A]/5 px-2 py-1 text-[10px] font-semibold text-[#0A2B1A]/75">
                            {student.programme}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-[10px] text-[#0A2B1A]/50">
                          {localTimestamp(student.created_at)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3 whitespace-nowrap">
                            <button
                              className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A] underline decoration-[#0A2B1A]/25 underline-offset-4 transition-colors hover:text-[#154432] hover:decoration-[#154432]"
                              type="button"
                              onClick={() => { setEditing(student); setAdding(false) }}
                            >
                              Edit
                            </button>
                            <button
                              className="grid h-7 w-7 place-items-center border border-transparent text-[#0A2B1A]/45 transition-colors hover:border-[#650C12]/30 hover:bg-[#650C12]/5 hover:text-[#650C12]"
                              type="button"
                              aria-label={`Delete ${fullName(student)}`}
                              onClick={() => deleteStudent(student)}
                            >
                              <FiTrash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-[10px] leading-relaxed text-[#0A2B1A]/50">
          CSV columns:{' '}
          <code className="border border-[#0A2B1A]/10 bg-[#F8F9FB] px-1.5 py-0.5 font-mono text-[10px] text-[#154432]">
            surname, other_names, programme
          </code>
          . Duplicate rows are rejected before import.
        </p>
      </SectionCard>
    </div>
  )
}