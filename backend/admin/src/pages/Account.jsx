import { useEffect, useState } from 'react'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { api, fmtDate, fmtDateTime } from '../api.js'
import { Entity, StatusBadge } from '../list.jsx'
import { ErrorNote, Field, toast } from '../ui.jsx'
import { TwoFactor, useSend } from './Team.jsx'

export default function Account({ me, refreshMe }) {
  const [mine, setMine] = useState(null) // this admin's row from the team list: dates and two-factor
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const load = () => api('/admins').then((list) => setMine(list.find((a) => a.id === me.id)), (e) => setError(e.message))
  useEffect(() => { load() }, [])
  const on = mine?.twoFactorOn

  return (
    <>
      <header className="page-head">
        <div>
          <h1>My account</h1>
          <p>Your details and how you sign in.</p>
        </div>
      </header>
      <ErrorNote>{error}</ErrorNote>

      <section className="panel account-top">
        <Entity name={me.name || me.email} meta={me.name && me.email} />
        <dl className="account-facts">
          <div><dt>Last sign-in</dt><dd>{mine ? fmtDateTime(mine.lastLoginAt) || 'Never' : '…'}</dd></div>
          <div><dt>Admin since</dt><dd>{mine ? fmtDate(mine.createdAt) : '…'}</dd></div>
        </dl>
      </section>

      <div className="split split--even">
        <div className="set-col">
          <Profile me={me} onSaved={() => { refreshMe(); load() }} />
          <section className="panel">
            <div className="panel__head">
              <h2>Two-factor sign-in</h2>
              {mine && <StatusBadge status={on ? 'On' : 'Off'} />}
            </div>
            <p className="muted">{on
              ? `After your password, you type a code we email to ${me.email}.`
              : 'Ask for a code sent to your email after your password, so a stolen password isn’t enough to get in.'}</p>
            <div>
              <button type="button" className={`btn${on ? '' : ' btn--primary'}`} onClick={() => setOpen(true)} disabled={!mine}>
                {on ? <ShieldOff size={16} aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />} {on ? 'Turn off' : 'Turn on'}
              </button>
            </div>
          </section>
        </div>
        <ChangePassword />
      </div>
      <TwoFactor open={open} email={me.email} on={on} onClose={() => { setOpen(false); load() }} />
    </>
  )
}

function Profile({ me, onSaved }) {
  const { error, busy, send } = useSend()
  function save(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    send(async () => {
      await api(`/admins/${me.id}`, { method: 'PUT', body })
      toast('Your details are saved')
      onSaved()
    })
  }
  return (
    <section className="panel">
      <h2>Your details</h2>
      <form className="form-grid" onSubmit={save}>
        <Field label="Name" wide><input name="name" maxLength={120} defaultValue={me.name ?? ''} autoComplete="name" /></Field>
        <Field label="Email" hint="You sign in with this, and sign-in codes go to it. Changing it signs you out on other devices." wide>
          <input name="email" type="email" required defaultValue={me.email} autoComplete="email" />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="field--wide"><button className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button></div>
      </form>
    </section>
  )
}

function ChangePassword() {
  const { error, busy, send } = useSend()
  function save(e) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    send(async () => {
      if (f.next !== f.confirm) throw new Error('The two new passwords are different.')
      await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } })
      form.reset()
      toast('Password changed. Your other sessions are signed out.')
    })
  }
  return (
    <section className="panel">
      <div>
        <h2>Change password</h2>
        <p className="muted">You stay signed in here and are signed out on your other devices.</p>
      </div>
      <form className="form-grid" onSubmit={save}>
        <Field label="Current password" wide><input name="current" type="password" autoComplete="current-password" required /></Field>
        <Field label="New password" hint="At least 10 characters." wide><input name="next" type="password" autoComplete="new-password" minLength={10} required /></Field>
        <Field label="Repeat new password" wide><input name="confirm" type="password" autoComplete="new-password" minLength={10} required /></Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="field--wide"><button className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></div>
      </form>
    </section>
  )
}
