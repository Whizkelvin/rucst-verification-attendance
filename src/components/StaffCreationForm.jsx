import { useState } from 'react'
import { FiPlus } from 'react-icons/fi'
import { ROLE_LABELS } from '../lib/roles'
import { requireSupabase } from '../lib/supabase'
import { Field, Notice } from './workspace/WorkspaceUI'
import { edgeErrorMessage } from '../services/workspaceFormat'

const supabase = () => requireSupabase()

export function StaffCreationForm({ roles, onCreated, compact = false }) {
  const [form, setForm] = useState({ email: '', surname: '', other_names: '', role: roles[0], temporaryPassword: '', confirmation: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const create = async (event) => {
    event.preventDefault(); setError(''); setMessage('')
    if (form.temporaryPassword.length < 12) { setError('Temporary passwords must contain at least 12 characters.'); return }
    if (form.temporaryPassword !== form.confirmation) { setError('Temporary passwords do not match.'); return }
    setBusy(true)
    const { data, error: createError } = await supabase().functions.invoke('create-user', { body: {
      email: form.email.trim(), surname: form.surname.trim(), otherNames: form.other_names.trim(), role: form.role, temporaryPassword: form.temporaryPassword,
    } })
    if (createError) setError(await edgeErrorMessage(createError))
    else if (data?.error) setError(data.error)
    else {
      setMessage(`Account created for ${form.email.trim()}. Deliver the temporary password to the staff member through a separate secure channel; it is not saved or shown again here.`)
      setForm({ email: '', surname: '', other_names: '', role: roles[0], temporaryPassword: '', confirmation: '' })
      await onCreated?.()
    }
    setBusy(false)
  }

  return <form className={`flex flex-col gap-3 rounded-xl border border-slate-200 bg-surface p-4${compact ? " border-0 bg-transparent p-0" : ''}`} onSubmit={create}>
    {(error || message) && <Notice tone={error ? 'error' : 'success'} onDismiss={() => { setError(''); setMessage('') }}>{error || message}</Notice>}
    <div className="grid grid-cols-3 gap-3 max-[760px]:grid-cols-1 grid-cols-3 max-[1050px]:grid-cols-2 max-[760px]:grid-cols-1">
      <Field label="University email"><input required type="email" autoComplete="off" maxLength={254} value={form.email} onChange={(event) => set('email', event.target.value)} /></Field>
      <Field label="Surname"><input required maxLength={100} value={form.surname} onChange={(event) => set('surname', event.target.value)} /></Field>
      <Field label="Other names"><input required maxLength={150} value={form.other_names} onChange={(event) => set('other_names', event.target.value)} /></Field>
      <Field label="Role"><select value={form.role} onChange={(event) => set('role', event.target.value)}>{roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></Field>
      <Field label="Temporary password" hint="At least 12 characters. Deliver securely outside this app."><input required type="password" autoComplete="new-password" minLength={12} value={form.temporaryPassword} onChange={(event) => set('temporaryPassword', event.target.value)} /></Field>
      <Field label="Confirm temporary password"><input required type="password" autoComplete="new-password" minLength={12} value={form.confirmation} onChange={(event) => set('confirmation', event.target.value)} /></Field>
    </div>
    <div className="mt-1 flex flex-wrap items-center gap-2"><button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border  px-4 py-2.5 text-[13px] font-bold no-underline transition duration-150 ease-out [&_svg]:h-4 [&_svg]:w-4 [&:hover:not(:disabled)]:-translate-y-px border-primary-light bg-primary-light text-white hover:bg-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create staff account'} <FiPlus /></button></div>
    <p className="mb-0 mt-3 text-[9px] leading-relaxed text-slate-500 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[9px] [&_code]:text-primary-light">The new account must set a personal password on first sign-in. Passwords are never stored in the staff directory or audit log.</p>
  </form>
}
