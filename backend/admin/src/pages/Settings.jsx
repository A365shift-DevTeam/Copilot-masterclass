import { useEffect, useState } from 'react'
import { Copy, ExternalLink, Mail, PlugZap, RefreshCw } from 'lucide-react'
import { api, fmtDateTime } from '../api.js'
import { confirmAction, ErrorNote, Field, toast } from '../ui.jsx'

const SOURCE = { admin: 'saved here', config: 'from appsettings / server environment' }

export default function Settings() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('site')
  const load = () => api('/settings').then(setData, (e) => setError(e.message))
  useEffect(() => { load() }, [])

  if (error && !data) return <ErrorNote>{error}</ErrorNote>
  if (!data) return <div className="loading" aria-busy="true">Loading settings…</div>

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Where the website’s buttons and icons go, how it takes payments, and how sign-in codes are sent.</p>
        </div>
        <div className="segmented" role="group" aria-label="Settings section">
          <button type="button" aria-pressed={tab === 'site'} onClick={() => setTab('site')}>Website links</button>
          <button type="button" aria-pressed={tab === 'razorpay'} onClick={() => setTab('razorpay')}>Razorpay</button>
          <button type="button" aria-pressed={tab === 'email'} onClick={() => setTab('email')}>Email</button>
        </div>
      </header>
      {/* All stay mounted, so switching never loses what was typed. */}
      <div hidden={tab !== 'site'}><SiteLinks data={data} onSaved={load} /></div>
      <div hidden={tab !== 'email'}><EmailAccount email={data.email} onSaved={load} /></div>
      <div hidden={tab !== 'razorpay'}>
        <div className="split split--even">
          <RazorpayKeys rz={data.razorpay} onSaved={load} />
          <div className="set-col">
            <Webhook rz={data.razorpay} />
            <Sync rz={data.razorpay} />
          </div>
        </div>
      </div>
    </>
  )
}

function RazorpayKeys({ rz, onSaved }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(fn, done) {
    setBusy(true); setError('')
    try { await fn(); if (done) toast(done) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const save = (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const body = { keyId: f.get('keyId'), keySecret: f.get('keySecret'), webhookSecret: f.get('webhookSecret'), clear: false }
    run(async () => { await api('/settings/razorpay', { method: 'PUT', body }); e.target.reset(); await onSaved() }, 'Razorpay keys saved.')
  }
  const test = () => run(async () => {
    const r = await api('/razorpay/test', { method: 'POST' })
    toast(`Connected to Razorpay in ${r.mode} mode`)
  }, '')
  const clear = async () => {
    if (!await confirmAction({ title: 'Remove the saved Razorpay keys?', text: 'Webhooks and sync stop working unless the keys are also set in appsettings.', confirmText: 'Remove keys' })) return
    run(async () => { await api('/settings/razorpay', { method: 'PUT', body: { clear: true } }); await onSaved() }, 'Saved keys removed.')
  }

  const status = (set, source) => set ? `Set, ${SOURCE[source]}` : 'Not set'

  return (
    <section className="panel">
      <div className="panel__head"><h2>Razorpay API keys</h2></div>
      <p className="muted">From Razorpay Dashboard &gt; Account &amp; Settings &gt; API Keys. Secrets are stored encrypted and are never shown again; leave a field empty to keep what is saved.</p>
      <dl className="kv">
        <dt>Key ID</dt><dd>{rz.keyId ? `${rz.keyId} (${SOURCE[rz.keyIdSource]})` : 'Not set'}</dd>
        <dt>Key Secret</dt><dd>{status(rz.keySecretSet, rz.keySecretSource)}</dd>
        <dt>Webhook Secret</dt><dd>{status(rz.webhookSecretSet, rz.webhookSecretSource)}</dd>
      </dl>
      <form className="form-grid" onSubmit={save} autoComplete="off">
        <Field label="Key ID" hint="Starts with rzp_live_ or rzp_test_." wide>
          <input name="keyId" placeholder={rz.keyId ?? 'rzp_live_…'} pattern="rzp_.*" spellCheck="false" />
        </Field>
        <Field label="Key Secret" wide>
          <input name="keySecret" type="password" placeholder={rz.keySecretSet ? '•••••••• saved' : ''} autoComplete="new-password" />
        </Field>
        <Field label="Webhook Secret" hint="The secret you typed when creating the webhook in Razorpay." wide>
          <input name="webhookSecret" type="password" placeholder={rz.webhookSecretSet ? '•••••••• saved' : ''} autoComplete="new-password" />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="field--wide page-head__actions">
          <button className="btn btn--primary" disabled={busy}>Save keys</button>
          <button type="button" className="btn" onClick={test} disabled={busy || !rz.keyId || !rz.keySecretSet}>
            <PlugZap size={16} aria-hidden="true" /> Test connection
          </button>
          {(rz.keyIdSource === 'admin' || rz.keySecretSource === 'admin' || rz.webhookSecretSource === 'admin') && (
            <button type="button" className="btn btn--danger" onClick={clear} disabled={busy}>Remove saved keys</button>
          )}
        </div>
      </form>
    </section>
  )
}

function EmailAccount({ email, onSaved }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(e) {
    e.preventDefault()
    const form = e.currentTarget
    const body = Object.fromEntries(new FormData(form))
    setBusy(true); setError('')
    try {
      await api('/settings/email', { method: 'PUT', body: { ...body, port: +body.port } })
      form.elements.password.value = ''
      toast('Email account saved. Check your inbox for the test email.')
      onSaved()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <section className="panel set-email">
      <div className="panel__head">
        <h2>Email for sign-in codes</h2>
        <span className={`pill ${email.ready ? 'pill--paid' : 'pill--neutral'}`}>{email.ready ? 'Ready to send' : 'Not set up'}</span>
      </div>
      <p className="muted">Sign-in codes go out from this account. For Gmail, turn on 2-Step Verification in your Google account, create an <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">app password</a> and paste it here. Your normal Gmail password won’t work.</p>
      <form className="form-grid" onSubmit={save} autoComplete="off">
        <Field label="Email server"><input name="host" required defaultValue={email.host ?? 'smtp.gmail.com'} spellCheck="false" /></Field>
        <Field label="Port"><input name="port" type="number" min={1} max={65535} required defaultValue={email.port ?? 587} /></Field>
        <Field label="Username" hint="Usually the full email address." wide><input name="user" required defaultValue={email.user ?? ''} autoComplete="off" spellCheck="false" /></Field>
        <Field label="Password" hint="Stored encrypted and never shown again." wide>
          <input name="password" type="password" placeholder={email.ready ? '•••••••• saved' : ''} required={!email.ready} autoComplete="new-password" />
        </Field>
        <Field label="Send from (optional)" hint="Empty: the username." wide><input name="from" type="email" defaultValue={email.from ?? ''} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="field--wide"><button className="btn btn--primary" disabled={busy}><Mail size={16} aria-hidden="true" /> {busy ? 'Sending a test…' : 'Send a test and save'}</button></div>
      </form>
    </section>
  )
}

function Webhook({ rz }) {
  const url = `${window.location.origin}${rz.webhookPath}`
  const [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
  return (
    <section className="panel">
      <div className="panel__head">
        <h2>Webhook</h2>
        <span className={`pill ${rz.lastWebhookAt ? 'pill--paid' : 'pill--neutral'}`}>
          {rz.lastWebhookAt ? `Last payment ${fmtDateTime(rz.lastWebhookAt)}` : 'No payments received yet'}
        </span>
      </div>
      <ol className="steps">
        <li>In Razorpay, open <strong>Account &amp; Settings &gt; Webhooks</strong> and add a webhook.</li>
        <li>Paste this URL. If this admin is not on the API's public address, use that host instead.</li>
      </ol>
      <div className="copy">
        <input readOnly value={url} aria-label="Webhook URL" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn" onClick={copy}><Copy size={15} aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}</button>
      </div>
      <ol className="steps" start={3}>
        <li>Choose a secret, type it there and save the same value as <strong>Webhook Secret</strong> here.</li>
        <li>Tick <strong>payment.captured</strong>, <strong>payment.failed</strong> and <strong>refund.processed</strong>.</li>
      </ol>
    </section>
  )
}

function Sync({ rz }) {
  const [days, setDays] = useState(7)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError('')
    try {
      const r = await api('/razorpay/sync', { method: 'POST', body: { days: +days } })
      toast(`Synced ${r.seen} payments: ${r.created} new, ${r.updated} updated`)
    }
    catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  return (
    <section className="panel">
      <h2>Sync from Razorpay</h2>
      <p className="muted">Pulls payments the webhook missed, for example from before it was set up. Running it twice never duplicates a payment.</p>
      <div className="toolbar">
        <select value={days} onChange={(e) => setDays(e.target.value)} aria-label="How far back">
          {[1, 7, 30, 90].map((d) => <option key={d} value={d}>Last {d} {d === 1 ? 'day' : 'days'}</option>)}
        </select>
        <button type="button" className="btn btn--primary" onClick={run} disabled={busy || !rz.keyId || !rz.keySecretSet}>
          <RefreshCw size={16} aria-hidden="true" /> {busy ? 'Syncing…' : 'Sync now'}
        </button>
      </div>
      {!rz.keySecretSet && <p className="muted">Save the Key ID and Key Secret to sync.</p>}
      <ErrorNote>{error}</ErrorNote>
    </section>
  )
}

const SOCIAL = [
  ['linkedin', 'LinkedIn', 'https://www.linkedin.com/company/…'],
  ['whatsapp', 'WhatsApp', 'https://wa.me/91…'],
  ['youtube', 'YouTube', 'https://www.youtube.com/@…'],
  ['instagram', 'Instagram', 'https://www.instagram.com/…'],
  ['facebook', 'Facebook', 'https://www.facebook.com/…'],
]

function SiteLinks({ data, onSaved }) {
  const [whatsappUrl, setWhatsappUrl] = useState(data.whatsappUrl ?? '')
  const [contactLabel, setContactLabel] = useState(data.contactLabel ?? '')
  const [contactUrl, setContactUrl] = useState(data.contactUrl ?? '')
  const [socialLinks, setSocialLinks] = useState(() => Object.fromEntries(SOCIAL.map(([key]) => [key, data.socialLinks?.[key] ?? ''])))
  const [coursePixelId, setCoursePixelId] = useState(data.coursePixelId ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const body = { whatsappUrl, contactLabel, contactUrl, socialLinks, coursePixelId }
  const now = JSON.stringify(body)
  const [saved, setSaved] = useState(now)
  const dirty = now !== saved
  const save = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await api('/settings/site', { method: 'PUT', body }); setSaved(now); toast('Website links saved'); onSaved() }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return (
    <form className="set-col" onSubmit={save}>
      <div className="split split--even">
        <section className="panel">
          <div>
            <h2>Footer social icons</h2>
            <p className="muted">Paste each page’s full https:// address. An icon left empty still shows, but goes nowhere.</p>
          </div>
          <div className="social-rows">
            {SOCIAL.map(([key, name, example]) => (
              <div className="social-row" key={key}>
                <label htmlFor={`social-${key}`}><img src={`/social-${key}.svg`} alt="" width="28" height="28" /> {name}</label>
                <input id={`social-${key}`} type="url" value={socialLinks[key]} onChange={(e) => setSocialLinks({ ...socialLinks, [key]: e.target.value })} placeholder={example} pattern="https://.*" maxLength={500} />
                {/^https:\/\/./.test(socialLinks[key])
                  ? <a className="icon-btn" href={socialLinks[key]} target="_blank" rel="noopener noreferrer" title="Open to check it" aria-label={`Open the ${name} link`}><ExternalLink size={16} aria-hidden="true" /></a>
                  : <span className="social-row__none">No link</span>}
              </div>
            ))}
          </div>
        </section>
        <div className="set-col">
          <section className="panel">
            <div className="panel__head">
              <h2>Navbar button</h2>
              <span className="nav-preview" title="How the button looks">{contactLabel.trim() || 'Contact Us'}</span>
            </div>
            <div className="form-grid">
              <Field label="Button text" hint="Empty: Contact Us" wide>
                <input value={contactLabel} onChange={(e) => setContactLabel(e.target.value)} placeholder="Contact Us" maxLength={30} />
              </Field>
              <Field label="Button link" hint="A web address, mailto:, tel:, or a page section like #pricing. Empty: opens a WhatsApp chat with the footer’s phone number." wide>
                <input value={contactUrl} onChange={(e) => setContactUrl(e.target.value)} placeholder="https://…" maxLength={500} />
              </Field>
            </div>
          </section>
          <section className="panel">
            <h2>Thank-you page</h2>
            <Field label="WhatsApp community link" hint="People are invited to join after they pay. Empty: the page shows no invite.">
              <input type="url" value={whatsappUrl} onChange={(e) => setWhatsappUrl(e.target.value)} placeholder="https://chat.whatsapp.com/…" pattern="https://.*" />
            </Field>
          </section>
          <section className="panel">
            <h2>Course site</h2>
            <Field label="Meta Pixel ID" hint="For course.ambot365.com only. Digits, from Meta Events Manager. Empty: no Meta tracking there.">
              <input inputMode="numeric" value={coursePixelId} onChange={(e) => setCoursePixelId(e.target.value.trim())} placeholder="1234567890123456" pattern="[0-9]{10,20}" title="Only digits, usually 15 or 16" maxLength={20} />
            </Field>
          </section>
        </div>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <div className="set-save">
        <span role="status">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span>
        <button className="btn btn--primary" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save links'}</button>
      </div>
    </form>
  )
}
