import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { ErrorNote, Field, toast } from '../ui.jsx'

const blank = () => ({ rating: 5, quote: '', name: '', role: '' })

// The samples the website shows until a list is saved (TESTIMONIALS in frontend/src/data/content.js), so they can be edited here.
const SAMPLES = [
  { rating: 5, quote: 'I automated my monthly sales report in Excel the same week. What took a full day now takes twenty minutes.', name: 'Priya Raghavan', role: 'Sales Manager' },
  { rating: 5, quote: 'Building an agent in Copilot Studio was the part I expected to lose. Ambrose walked it through without jargon.', name: 'Vinod Menon', role: 'Operations Head' },
  { rating: 5, quote: 'Our finance team drafts the month-end summary with Copilot now and reviews it, instead of retyping it.', name: 'Fatima Al-Harbi', role: 'Finance Lead' },
  { rating: 4, quote: 'Practical from the first minute. Every demonstration used a task I actually do on a Monday morning.', name: 'Sneha Kulkarni', role: 'HR Manager' },
  { rating: 5, quote: 'I came for the Excel tips and left with a prompt library I reuse across Word and Outlook every day.', name: 'Arjun Desai', role: 'Business Owner' },
  { rating: 5, quote: 'Straight answers in the Q&A, even on the awkward rollout and licensing questions.', name: 'Rahul Iyer', role: 'IT Administrator' },
]

/* The website's "What participants say" strip. Saved as one list: Save replaces it. */
export default function Testimonials() {
  const [items, setItems] = useState(null)
  const [saved, setSaved] = useState(false) // false: never saved, the site shows its built-in samples
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/testimonials').then((list) => { setSaved(list != null); setItems((list ?? SAMPLES).map((t) => ({ ...t, role: t.role ?? '' }))) }, (e) => setError(e.message))
  }, [])

  const change = (i, k) => (e) => setItems((xs) => xs.map((t, j) => (j === i ? { ...t, [k]: k === 'rating' ? +e.target.value : e.target.value } : t)))

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/testimonials', { method: 'PUT', body: items })
      setSaved(true)
      toast(items.length ? 'Testimonials saved. The website shows them on its next load.' : 'Saved with none: the website hides the testimonials strip.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  if (error && !items) return <ErrorNote>{error}</ErrorNote>
  if (!items) return <div className="loading" aria-busy="true">Loading testimonials…</div>

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Testimonials</h1>
          <p>The “What participants say” strip under the speaker on the website.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setItems((xs) => [...xs, blank()])}>
          <Plus size={16} aria-hidden="true" /> Add testimonial
        </button>
      </header>
      {!saved && <p className="notice">These are the sample testimonials the website shows now. They are placeholders, not real participants: replace them with real feedback, then save.</p>}
      <ErrorNote>{error}</ErrorNote>
      <form onSubmit={save} style={{ display: 'grid', gap: 16 }}>
        {items.length === 0 && <p className="muted">No testimonials. Saving with none hides the strip on the website.</p>}
        {items.map((t, i) => (
          <section key={i} className="panel">
            <div className="panel__head">
              <h2>Testimonial {i + 1}</h2>
              <button type="button" className="icon-btn" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} aria-label={`Delete testimonial ${i + 1}`} title="Delete"><Trash2 size={16} /></button>
            </div>
            <div className="form-grid">
              <Field label="Quote" wide><textarea rows={3} value={t.quote} onChange={change(i, 'quote')} required maxLength={400} /></Field>
              <Field label="Name"><input value={t.name} onChange={change(i, 'name')} required maxLength={80} /></Field>
              <Field label="Role" hint="Optional, e.g. Finance Lead."><input value={t.role} onChange={change(i, 'role')} maxLength={80} /></Field>
              <Field label="Rating">
                <select value={t.rating} onChange={change(i, 'rating')}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
                </select>
              </Field>
            </div>
          </section>
        ))}
        <div><button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Save testimonials'}</button></div>
      </form>
    </>
  )
}
