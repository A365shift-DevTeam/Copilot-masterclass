import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Field } from '../components/CheckoutDialog.jsx'

const API = import.meta.env.VITE_API_URL

/* A feedback form, survey or enquiry built on the admin's Forms page, at its random link /{slug}.
   Same fields and look as the registration form; answers are checked again by the API. */
export default function PublicForm({ slug }) {
  const [form, setForm] = useState(null) // null loading, false not found
  const [answers, setAnswers] = useState({})
  const [website, setWebsite] = useState('') // honeypot: hidden from people, filled by bots
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  useEffect(() => {
    fetch(`${API}/api/public/forms/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : r.status === 404 ? false : Promise.reject(new Error())))
      .then(setForm, () => setError('We couldn’t load this form. Check your connection and refresh the page.'))
  }, [slug])

  useEffect(() => { if (form) document.title = `${form.title} - AmBot365` }, [form])
  // Shared by link, not meant for search results.
  useEffect(() => {
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow')
    document.documentElement.setAttribute('data-theme', 'light') // the card is light-only, like the thank-you page
  }, [])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`${API}/api/public/forms/${encodeURIComponent(slug)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers, website }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(res.status === 429 ? 'Too many submissions from your network. Please try again in a few minutes.' : data?.detail || 'Something went wrong. Please try again.')
      setDone(data?.thankYou || 'Thank you! Your response has been recorded.')
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const body = done ? (
    <div className="pf__done" role="status">
      <CheckCircle2 aria-hidden="true" />
      <p>{done}</p>
    </div>
  ) : form === false ? (
    <p className="pf__note">This form doesn’t exist. Check the link you were sent.</p>
  ) : !form ? (
    error ? <p className="checkout-dialog__error" role="alert">{error}</p> : <p className="pf__note" aria-busy="true">Loading…</p>
  ) : !form.isOpen ? (
    <p className="pf__note">This form is no longer accepting responses.</p>
  ) : (
    <form onSubmit={submit}>
      <div className={`checkout-form${form.columns === 2 ? '' : ' pf__one'}`}>
        {form.fields.map((f) => <Field key={f.key} f={f} value={answers[f.key]} onChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))} />)}
      </div>
      <label className="pf__hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      {error && <p className="checkout-dialog__error" role="alert">{error}</p>}
      <button type="submit" className="btn-primary pf__submit" disabled={busy}>{busy ? 'Sending…' : form.submitLabel || 'Submit'}<span className="btn-shine" /></button>
    </form>
  )

  return (
    <main className={`pf${form?.background ? ` pf--${form.background}` : ''}`}>
      <div className="pf__card">
        {form?.banner && <img className="pf__banner" src={`${API}${form.banner}`} alt="" />}
        <a href="/" className="pf__brand"><img src="/assets/icon-48.png" alt="" width="32" height="32" /> AmBot365</a>
        {form && <h1 className="pf__title">{form.title}</h1>}
        {form?.description && !done && <p className="pf__desc">{form.description}</p>}
        {body}
      </div>
    </main>
  )
}
