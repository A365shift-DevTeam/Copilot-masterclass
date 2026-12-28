import { useEffect, useState } from 'react'
import { Copy, KeyRound, Pencil, ShieldCheck, ShieldOff, Sparkles, Trash2, UserPlus } from 'lucide-react'
import { api, fmtDate, fmtDateTime } from '../api.js'
import { Entity, ListTable, StatusBadge } from '../list.jsx'
import { confirmAction, Drawer, ErrorNote, Field, toast } from '../ui.jsx'

export default function Team({ me, refreshMe }) {
  const [admins, setAdmins] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null) // { form: 'edit' | 'password' | '2fa', admin: null for a new one }
  const load = () => api('/admins').then(setAdmins, (e) => setError(e.message))
  useEffect(() => { load() }, [])
  const close = () => setOpen(null)
  const saved = () => { close(); load(); refreshMe() }

  async function run(confirm, request, done) {
    if (!await confirmAction(confirm)) return
    setError('')
    try { await request(); toast(done); load() } catch (e) { setError(e.message) }
  }
  const remove = (a) => run(
    { title: `Remove ${a.name || a.email}?`, text: 'They lose access to the admin and are signed out straight away.', confirmText: 'Remove admin' },
    () => api(`/admins/${a.id}`, { method: 'DELETE' }), `${a.email} removed`)
  const turnOff2fa = (a) => run(
    { title: `Turn off two-factor sign-in for ${a.name || a.email}?`, text: 'Do this if they can’t get at their email. They sign in with just their password until they set it up again.', confirmText: 'Turn off' },
    () => api(`/admins/${a.id}/2fa`, { method: 'DELETE' }), `Two-factor sign-in is off for ${a.email}`)

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Team</h1>
          <p>Everyone here can manage programs, payments and settings.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setOpen({ form: 'edit', admin: null })}>
          <UserPlus size={16} aria-hidden="true" /> Add admin
        </button>
      </header>
      <ErrorNote>{error}</ErrorNote>

      <div className="slv-container">
        <ListTable
          rows={admins ?? []}
          rowKey={(a) => a.id}
          onRowClick={(admin) => setOpen({ form: 'edit', admin })}
          state={!admins ? 'Loading team…' : null}
          columns={[
            {
              key: 'admin', label: 'Admin', render: (a) => (
                <span className="team-admin"><Entity name={a.name || a.email} meta={a.name && a.email} />{a.id === me.id && <StatusBadge status="You" />}</span>
              ),
            },
            { key: '2fa', label: 'Sign-in code', render: (a) => <StatusBadge status={a.twoFactorOn ? 'On' : 'Off'} /> },
            { key: 'last', label: 'Last sign-in', render: (a) => (a.lastLoginAt ? fmtDateTime(a.lastLoginAt) : <span className="muted">Never</span>) },
            { key: 'added', label: 'Added', render: (a) => fmtDate(a.createdAt) },
          ]}
          actions={(a) => {
            const self = a.id === me.id
            const name = a.name || a.email
            return (
              <span className="slv-actions">
                <Action icon={Pencil} tone="primary" label={`Edit ${name}`} onClick={() => setOpen({ form: 'edit', admin: a })} />
                <Action icon={KeyRound} tone="warning" label={self ? 'Change your password' : `Reset ${name}’s password`}
                  onClick={() => { if (self) window.location.hash = '#account'; else setOpen({ form: 'password', admin: a }) }} />
                <Action icon={a.twoFactorOn ? ShieldOff : ShieldCheck} tone={a.twoFactorOn ? 'info' : 'success'} disabled={!self && !a.twoFactorOn}
                  label={a.twoFactorOn ? `Turn off two-factor sign-in${self ? '' : ` for ${name}`}` : self ? 'Turn on two-factor sign-in' : `${name} turns this on from their own account`}
                  onClick={() => (self ? setOpen({ form: '2fa', admin: a }) : turnOff2fa(a))} />
                <Action icon={Trash2} tone="danger" disabled={self} label={self ? 'You can’t remove yourself. Another admin can.' : `Remove ${name}`} onClick={() => remove(a)} />
              </span>
            )
          }}
        />
      </div>

      <AdminForm open={open?.form === 'edit'} admin={open?.admin} onClose={close} onSaved={saved} />
      <ResetPassword open={open?.form === 'password'} admin={open?.admin} onClose={close} />
      <TwoFactor open={open?.form === '2fa'} email={me.email} on={open?.admin?.twoFactorOn} onClose={() => { close(); load() }} />
    </>
  )
}

// aria-disabled, not disabled: the reason in the tooltip still shows and can be read out.
const Action = ({ icon: Icon, tone, label, disabled, onClick }) => (
  <button type="button" className={`slv-action-icon tone-${tone}`} onClick={disabled ? undefined : onClick} aria-disabled={disabled || undefined} title={label} aria-label={label}><Icon size={15} /></button>
)

/* The submit state every form here shares: send(fn) runs it, showing what went wrong. */
export function useSend(open) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) setError('') }, [open])
  const send = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return { error, busy, send }
}

const Foot = ({ form, label, busy, onClose }) => (
  <>
    <span className="spacer" />
    <button type="button" className="btn" onClick={onClose}>Cancel</button>
    <button type="submit" form={form} className="btn btn--primary" disabled={busy}>{busy ? 'Please wait…' : label}</button>
  </>
)

function AdminForm({ open, admin, onClose, onSaved }) {
  const { error, busy, send } = useSend(open)
  function save(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    send(async () => {
      await api(admin ? `/admins/${admin.id}` : '/admins', { method: admin ? 'PUT' : 'POST', body })
      toast(admin ? `${body.email} saved` : `${body.email} can now sign in`)
      onSaved()
    })
  }
  return (
    <Drawer
      open={open}
      title={admin ? `Edit ${admin.name || admin.email}` : 'Add admin'}
      subtitle={admin ? 'They sign in with this email, and sign-in codes go to it. Changing it signs them out on other devices.' : 'Share the starting password with them privately; they can change it under My account.'}
      onClose={onClose}
      footer={<Foot form="admin-form" label={admin ? 'Save changes' : 'Add admin'} busy={busy} onClose={onClose} />}
    >
      <form id="admin-form" className="form-grid" onSubmit={save} autoComplete="off">
        <Field label="Name" wide><input name="name" maxLength={120} defaultValue={admin?.name ?? ''} /></Field>
        <Field label="Email" wide><input name="email" type="email" required defaultValue={admin?.email ?? ''} /></Field>
        {!admin && <NewPassword label="Starting password" hint="At least 10 characters." />}
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Drawer>
  )
}

function ResetPassword({ open, admin, onClose }) {
  const { error, busy, send } = useSend(open)
  function save(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    send(async () => {
      await api(`/admins/${admin.id}/password`, { method: 'POST', body })
      toast(`Password reset for ${admin.email}`)
      onClose()
    })
  }
  return (
    <Drawer
      open={open}
      title="Reset password"
      subtitle={admin && `${admin.email} is signed out everywhere. Share the new password with them privately.`}
      onClose={onClose}
      footer={<Foot form="reset-form" label="Reset password" busy={busy} onClose={onClose} />}
    >
      <form id="reset-form" className="form-grid" onSubmit={save} autoComplete="off">
        <NewPassword label="New password" hint="At least 10 characters. Their two-factor sign-in stays as it is." autoFocus />
        <ErrorNote>{error}</ErrorNote>
      </form>
    </Drawer>
  )
}

// 16 random characters without look-alikes (0/o, 1/l). 32 of them, so a random byte picks each one evenly.
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789'
const generate = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => LETTERS[n % 32]).join('')

/* A password for someone else: typed (hidden), or generated and shown so it can be copied and shared. */
function NewPassword({ label, hint, autoFocus }) {
  const [value, setValue] = useState('')
  const [shown, setShown] = useState(false)
  const copy = () => navigator.clipboard.writeText(value).then(() => toast('Password copied'), () => toast('Copy failed: select the password and copy it.', 'bad'))
  return (
    <div className="field field--wide">
      <label className="field__label" htmlFor="new-password">{label}</label>
      <div className="copy new-password">
        <input id="new-password" name="password" type={shown ? 'text' : 'password'} value={value} onChange={(e) => setValue(e.target.value)}
          minLength={10} required autoFocus={autoFocus} autoComplete="new-password" spellCheck="false" aria-describedby="new-password-hint" />
        <button type="button" className="btn" onClick={() => { setValue(generate()); setShown(true) }}><Sparkles size={15} aria-hidden="true" /> Generate</button>
        {shown && <button type="button" className="btn" onClick={copy} disabled={!value}><Copy size={15} aria-hidden="true" /> Copy</button>}
      </div>
      <span className="field__hint" id="new-password-hint">{shown ? 'Copy it now: it can’t be shown again after you save.' : hint}</span>
    </div>
  )
}

/* Your own two-factor sign-in. Turning on: password, the code emailed to you, then the recovery codes. Turning off: password. */
export function TwoFactor({ open, email, on, onClose }) {
  const { error, busy, send } = useSend(open)
  const [sent, setSent] = useState(false)
  const [codes, setCodes] = useState(null)
  useEffect(() => { if (!open) { setSent(false); setCodes(null) } }, [open])

  function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    send(async () => {
      if (on) {
        await api('/auth/2fa/disable', { method: 'POST', body })
        toast('Two-factor sign-in is off')
        onClose()
      } else if (!sent) {
        await api('/auth/2fa/setup', { method: 'POST', body })
        setSent(true)
      } else setCodes((await api('/auth/2fa/enable', { method: 'POST', body })).recoveryCodes)
    })
  }
  const copy = () => navigator.clipboard.writeText(codes.join('\n')).then(() => toast('Recovery codes copied'), () => toast('Copy failed: select the codes and copy them.', 'bad'))

  return (
    <Drawer
      open={open}
      title={codes ? 'Save your recovery codes' : on ? 'Turn off two-factor sign-in' : 'Turn on two-factor sign-in'}
      subtitle={codes ? 'Two-factor sign-in is on. These codes are shown only once.' : on ? 'You’ll sign in with just your password.' : `After your password, you’ll type a code we email to ${email}.`}
      onClose={onClose}
      footer={codes
        ? <><button type="button" className="btn" onClick={copy}><Copy size={15} aria-hidden="true" /> Copy codes</button><span className="spacer" /><button type="button" className="btn btn--primary" onClick={onClose}>I’ve saved them</button></>
        : <Foot form="tfa-form" label={on ? 'Turn off' : sent ? 'Turn on' : 'Email me a code'} busy={busy} onClose={onClose} />}
    >
      {codes ? (
        <>
          <p className="muted">If the email doesn’t arrive, sign in with one of these instead. Each works once. Keep them somewhere safe, not only in your inbox.</p>
          <ul className="tfa-codes">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        </>
      ) : (
        <form id="tfa-form" className="form-grid" onSubmit={submit}>
          {sent
            ? <Field key="code" label="6-digit code" hint={`Sent to ${email}. It works for 10 minutes; check your spam folder if you can’t see it.`} wide><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus /></Field>
            : <Field key="password" label="Your current password" wide><input name="password" type="password" autoComplete="current-password" required autoFocus /></Field>}
          <ErrorNote>{error}</ErrorNote>
        </form>
      )}
    </Drawer>
  )
}
