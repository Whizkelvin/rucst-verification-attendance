import { useCallback, useEffect, useState } from 'react'
import { FiCheck, FiDownload, FiRefreshCw, FiSearch, FiShield, FiUsers } from 'react-icons/fi'
import { useAuth } from '../../auth/useAuth'
import { displayName, ROLE_LABELS } from '../../lib/roles'
import { downloadCsv, matchKey } from '../../services/imports'
import { requireSupabase } from '../../lib/supabase'
import { EmptyState, Notice, PageHeading, StatCard, StatusBadge } from '../../components/workspace/WorkspaceUI'
import { StaffCreationForm } from '../../components/StaffCreationForm'
import { edgeErrorMessage, fullName, localTimestamp } from '../../services/workspaceFormat'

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
const smallInput = 'min-h-8 min-w-[125px] px-2 py-1.5 text-[11px]'
const smallSelect = 'min-h-8 min-w-[125px] px-2 py-1.5 text-[11px] appearance-none'

const buttonPrimary =
  'inline-flex min-h-10 items-center justify-center gap-2 bg-[#0A2B1A] px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8F9FB] transition-colors hover:bg-[#154432] disabled:cursor-not-allowed disabled:bg-[#0A2B1A]/40'
const buttonGhost =
  'inline-flex min-h-10 items-center justify-center gap-2 border border-[#0A2B1A]/20 bg-white px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A2B1A] transition-colors hover:border-[#154432] hover:text-[#154432] disabled:cursor-not-allowed disabled:opacity-40'
const buttonLink =
  'text-[10px] font-bold uppercase tracking-[0.14em] text-[#0A2B1A] underline decoration-[#0A2B1A]/25 underline-offset-4 transition-colors hover:text-[#154432] hover:decoration-[#154432] disabled:cursor-not-allowed disabled:opacity-40'
const buttonDangerLink =
  'text-[10px] font-bold uppercase tracking-[0.14em] text-[#650C12] underline decoration-[#650C12]/25 underline-offset-4 transition-colors hover:text-[#0A2B1A] hover:decoration-[#0A2B1A] disabled:cursor-not-allowed disabled:opacity-40'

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

function AdminStaffDirectory({ staff, refresh }) {
  const { profile } = useAuth()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const filtered = staff.filter((item) =>
    (!role || item.role === role) &&
    matchKey(item.surname, item.other_names, item.email).includes(query.trim().toLocaleLowerCase()))

  const manage = async (member, changes) => {
    if (member.id === profile.id || member.role === 'system_admin') return
    setBusyId(member.id); setError(''); setMessage('')
    const { data, error: updateError } = await supabase().functions.invoke('staff-manage', {
      body: { userId: member.id, ...changes },
    })
    if (updateError) setError(await edgeErrorMessage(updateError))
    else if (data?.error) setError(data.error)
    else { setMessage(data?.message || 'Staff account updated.'); setEditing(null); await refresh() }
    setBusyId('')
  }

  return (
    <SectionCard
      title="Staff directory"
      note="System Admin accounts cannot be edited or suspended here. Staff records are preserved when suspended."
    >
      {(error || message) && (
        <div className="mb-4">
          <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>
            {error || message}
          </Notice>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex min-h-[38px] w-full max-w-[340px] items-center gap-2 border border-[#0A2B1A]/15 bg-white px-3 text-[#0A2B1A]/50 focus-within:border-[#154432]">
          <FiSearch className="h-3.5 w-3.5 flex-none" />
          <input
            type="search" placeholder="Search by name or email…" aria-label="Search staff directory"
            value={query} onChange={(event) => setQuery(event.target.value)}
            className="w-full min-w-0 border-0 bg-transparent py-2 text-[12px] text-[#0A2B1A] outline-none placeholder:text-[#0A2B1A]/30"
          />
        </label>
        <select
          aria-label="Filter staff by role"
          className={`${selectClass} min-h-[38px] w-auto min-w-[160px] max-[760px]:flex-auto`}
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          <option value="">All roles</option>
          {Object.entries(ROLE_LABELS).map(([key, label]) => (
            <option value={key} key={key}>{label}</option>
          ))}
        </select>
        <span className="ml-auto whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#0A2B1A]/50">
          {filtered.length} staff
        </span>
      </div>

      {filtered.length ? (
        <DataTable head={['Name', 'Email', 'Role', 'Status', 'First login', 'Actions']}>
          {filtered.map((member) => {
            const locked = member.id === profile.id || member.role === 'system_admin'
            const isEditing = editing?.id === member.id
            return (
              <tr key={member.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
                <td className="py-3 pr-4">
                  {isEditing ? (
                    <div className="flex min-w-[130px] flex-col gap-1">
                      <input
                        aria-label="Surname" required maxLength={100}
                        className={`${inputClass} ${smallInput}`}
                        value={editing.surname}
                        onChange={(event) => setEditing({ ...editing, surname: event.target.value })}
                      />
                      <input
                        aria-label="Other names" required maxLength={150}
                        className={`${inputClass} ${smallInput}`}
                        value={editing.other_names}
                        onChange={(event) => setEditing({ ...editing, other_names: event.target.value })}
                      />
                    </div>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#0A2B1A]">{fullName(member)}</span>
                  )}
                </td>
                <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/75">{member.email}</td>
                <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/75">
                  {isEditing ? (
                    <select
                      aria-label="Staff role"
                      className={`${selectClass} ${smallSelect}`}
                      value={editing.role}
                      onChange={(event) => setEditing({ ...editing, role: event.target.value })}
                    >
                      <option value="exam_officer">Exam Officer</option>
                      <option value="accounts_office">Accounts Officer</option>
                      <option value="invigilator">Invigilator</option>
                    </select>
                  ) : ROLE_LABELS[member.role]}
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge tone={member.is_active ? 'success' : 'danger'}>
                    {member.is_active ? 'Active' : 'Suspended'}
                  </StatusBadge>
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge tone={member.must_change_password ? 'warning' : 'success'}>
                    {member.must_change_password ? 'Change required' : 'Complete'}
                  </StatusBadge>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3 whitespace-nowrap">
                    {locked ? (
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#0A2B1A]/45">
                        {member.id === profile.id ? 'You' : 'Protected'}
                      </span>
                    ) : isEditing ? (
                      <>
                        <button
                          type="button" className={buttonLink} disabled={busyId === member.id}
                          onClick={() => manage(member, {
                            surname: editing.surname.trim(),
                            otherNames: editing.other_names.trim(),
                            role: editing.role,
                            isActive: member.is_active,
                          })}
                        >
                          Save
                        </button>
                        <button type="button" className={buttonLink} onClick={() => setEditing(null)}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={buttonLink} onClick={() => setEditing({ ...member })}>Edit</button>
                        <button
                          type="button"
                          className={member.is_active ? buttonDangerLink : buttonLink}
                          disabled={busyId === member.id}
                          onClick={() => {
                            const next = !member.is_active
                            if (next && !window.confirm(`Suspend ${fullName(member)}? They will lose access immediately, but their history will be preserved.`)) return
                            manage(member, {
                              surname: member.surname,
                              otherNames: member.other_names,
                              role: member.role,
                              isActive: next,
                            })
                          }}
                        >
                          {member.is_active ? 'Suspend' : 'Reactivate'}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </DataTable>
      ) : (
        <EmptyState icon={FiUsers} title="No staff found">Try another search or role filter.</EmptyState>
      )}
    </SectionCard>
  )
}

function AuditLog({ logs, loading, error }) {
  const [query, setQuery] = useState('')
  const filtered = logs.filter((log) =>
    matchKey(log.actor_name, log.action, log.entity_type, log.actor_role).includes(query.trim().toLocaleLowerCase()))

  const exportLogs = () => downloadCsv(
    'regent-audit-log.csv',
    filtered.map((log) => ({
      timestamp: log.created_at, actor_name: log.actor_name, actor_role: log.actor_role,
      action: log.action, entity_type: log.entity_type, entity_id: log.entity_id,
      details: JSON.stringify(log.details || {}),
    })),
    ['timestamp', 'actor_name', 'actor_role', 'action', 'entity_type', 'entity_id', 'details'],
  )

  return (
    <SectionCard
      title="Audit log"
      note="Newest 200 successful application changes. Passwords and temporary credentials are never logged."
      action={
        <button type="button" className={buttonGhost + ' min-h-9 px-3 text-[10px]'} disabled={!logs.length} onClick={exportLogs}>
          <FiDownload className="h-3.5 w-3.5" /> Export CSV
        </button>
      }
    >
      {error && (
        <div className="mb-4"><Notice tone="error">{error}</Notice></div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex min-h-[38px] w-full max-w-[340px] items-center gap-2 border border-[#0A2B1A]/15 bg-white px-3 text-[#0A2B1A]/50 focus-within:border-[#154432]">
          <FiSearch className="h-3.5 w-3.5 flex-none" />
          <input
            type="search" placeholder="Filter audit entries…" aria-label="Search audit log"
            value={query} onChange={(event) => setQuery(event.target.value)}
            className="w-full min-w-0 border-0 bg-transparent py-2 text-[12px] text-[#0A2B1A] outline-none placeholder:text-[#0A2B1A]/30"
          />
        </label>
        <span className="ml-auto whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#0A2B1A]/50">
          {filtered.length} entries
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 border border-[#0A2B1A]/10 bg-[#F8F9FB] px-6 py-10 text-[11px] uppercase tracking-[0.16em] text-[#0A2B1A]/55">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A2B1A]/15 border-t-[#154432]" />
          Loading audit history…
        </div>
      ) : filtered.length ? (
        <DataTable head={['Date / time', 'Actor', 'Role', 'Action', 'Record']}>
          {filtered.map((log) => (
            <tr key={log.id} className="border-b border-[#0A2B1A]/6 last:border-b-0">
              <td className="whitespace-nowrap py-3 pr-4 font-mono text-[10px] text-[#0A2B1A]/55">
                {localTimestamp(log.created_at)}
              </td>
              <td className="py-3 pr-4 text-[12px] font-semibold text-[#0A2B1A]">{log.actor_name}</td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]/75">
                {ROLE_LABELS[log.actor_role] || log.actor_role}
              </td>
              <td className="py-3 pr-4">
                <span className="inline-flex bg-[#0A2B1A]/5 px-2 py-1 text-[10px] font-semibold text-[#0A2B1A]/75">
                  {log.action}
                </span>
              </td>
              <td className="py-3 pr-4 text-[12px] text-[#0A2B1A]">
                {log.entity_type}
                <small className="mt-0.5 block font-mono text-[10px] text-[#0A2B1A]/45">{log.entity_id}</small>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <EmptyState title="No audit entries">
          Successful changes will appear here. Failed sign-ins are not recorded in this application log.
        </EmptyState>
      )}
    </SectionCard>
  )
}

export default function AdminPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState('staff')
  const [staff, setStaff] = useState([])
  const [logs, setLogs] = useState([])
  const [staffLoading, setStaffLoading] = useState(true)
  const [logsLoading, setLogsLoading] = useState(false)
  const [staffError, setStaffError] = useState('')
  const [auditError, setAuditError] = useState('')
  const [reload, setReload] = useState(0)

  const refreshStaff = useCallback(async () => {
    setStaffLoading(true)
    const { data, error: loadError } = await supabase()
      .from('users')
      .select('id,surname,other_names,email,role,must_change_password,is_active,created_at')
      .order('surname')
    if (loadError) setStaffError(loadError.message)
    else { setStaff(data || []); setStaffError('') }
    setStaffLoading(false)
  }, [])
  const refreshAudit = useCallback(async () => {
    setLogsLoading(true)
    const { data, error: loadError } = await supabase()
      .from('audit_logs')
      .select('id,actor_name,actor_role,action,entity_type,entity_id,details,created_at')
      .order('created_at', { ascending: false })
      .limit(200)
    if (loadError) setAuditError(loadError.message)
    else { setLogs(data || []); setAuditError('') }
    setLogsLoading(false)
  }, [])
  useEffect(() => { queueMicrotask(() => { void refreshStaff() }) }, [refreshStaff, reload])
  useEffect(() => { if (tab === 'audit') queueMicrotask(() => { void refreshAudit() }) }, [tab, refreshAudit, reload])

  const tabBtn = (key, label) => (
    <button
      role="tab"
      aria-selected={tab === key}
      type="button"
      onClick={() => setTab(key)}
      className={`border-r border-[#0A2B1A]/10 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors last:border-r-0 ${
        tab === key
          ? 'bg-[#0A2B1A] text-[#F8F9FB]'
          : 'bg-white text-[#0A2B1A]/65 hover:bg-[#0A2B1A]/5 hover:text-[#0A2B1A]'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex flex-col gap-6 bg-[#F8F9FB]">
      <PageHeading
        eyebrow="SYSTEM ADMINISTRATION"
        title={`Welcome, ${displayName(profile)}`}
        description="Manage authorized staff accounts and review the audit history."
        actions={
          <button
            type="button" className={buttonGhost}
            onClick={() => setReload((value) => value + 1)}
          >
            <FiRefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-4 gap-3 max-[1050px]:grid-cols-2 max-[600px]:grid-cols-1">
        <StatCard label="Staff accounts" value={staff.length} icon={FiUsers} />
        <StatCard label="Active accounts" value={staff.filter((member) => member.is_active).length} icon={FiCheck} />
        <StatCard label="Password changes due" value={staff.filter((member) => member.must_change_password).length} icon={FiShield} />
      </div>

      <div role="tablist" aria-label="System Admin sections" className="flex w-fit flex-wrap border border-[#0A2B1A]/12 bg-white">
        {tabBtn('staff', 'Staff directory')}
        {tabBtn('audit', 'Audit log')}
      </div>

      {tab === 'staff' ? (
        <>
          {staffError && <Notice tone="error">{staffError}</Notice>}
          <SectionCard
            title="Create a staff account"
            note="Create Exam Officer, Accounts Officer, or Invigilator credentials with mandatory first-login password change."
          >
            <StaffCreationForm
              roles={['exam_officer', 'accounts_office', 'invigilator']}
              onCreated={async () => { setReload((value) => value + 1) }}
            />
          </SectionCard>
          {staffLoading ? (
            <div className="flex items-center justify-center gap-3 border border-[#0A2B1A]/12 bg-white px-6 py-10 text-[11px] uppercase tracking-[0.16em] text-[#0A2B1A]/55">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0A2B1A]/15 border-t-[#154432]" />
              Loading staff directory…
            </div>
          ) : (
            <AdminStaffDirectory staff={staff} refresh={refreshStaff} />
          )}
        </>
      ) : (
        <AuditLog logs={logs} loading={logsLoading} error={auditError} />
      )}
    </div>
  )
}