import { useEffect, useState } from 'react'
import { Pencil, Plus, Quote, Trash2, Upload } from 'lucide-react'
import { api } from '../api.js'
import { confirmAction, Drawer, ErrorNote, Field, toast } from '../ui.jsx'

const blank = () => ({ rating: 5, quote: '', name: '', role: '', photo: null, avatar: 'male' })

// The samples the website shows until a list is saved (TESTIMONIALS in frontend/src/data/content.js), so they can be edited here.
export const SAMPLES = [
  { rating: 5, quote: 'I automated my monthly sales report in Excel the same week. What took a full day now takes twenty minutes.', name: 'Priya Raghavan', role: 'Sales Manager', avatar: 'female' },
  { rating: 5, quote: 'Building an agent in Copilot Studio was the part I expected to lose. Ambrose walked it through without jargon.', name: 'Vinod Menon', role: 'Operations Head', avatar: 'male' },
  { rating: 5, quote: 'Our finance team drafts the month-end summary with Copilot now and reviews it, instead of retyping it.', name: 'Fatima Al-Harbi', role: 'Finance Lead', avatar: 'female' },
  { rating: 4, quote: 'Practical from the first minute. Every demonstration used a task I actually do on a Monday morning.', name: 'Sneha Kulkarni', role: 'HR Manager', avatar: 'female' },
  { rating: 5, quote: 'I came for the Excel tips and left with a prompt library I reuse across Word and Outlook every day.', name: 'Arjun Desai', role: 'Business Owner', avatar: 'male' },
  { rating: 5, quote: 'Straight answers in the Q&A, even on the awkward rollout and licensing questions.', name: 'Rahul Iyer', role: 'IT Administrator', avatar: 'male' },
]

const Stars = ({ n }) => (
  <span className="tm-card__stars" aria-label={`Rated ${n} out of 5`}>
    {Array.from({ length: 5 }, (_, i) => <span key={i} className={i < n ? 'is-on' : undefined} aria-hidden="true">★</span>)}
  </span>
)

// The uploaded photo, else the male or female cartoon (male when none was chosen).
const Avatar = ({ t }) => <img className="tm-card__avatar" src={t.photo || `/avatar-${t.avatar === 'female' ? 'female' : 'male'}.svg`} alt="" />

// Center-crops the picked image to a square and shrinks it to 192px JPEG, so a phone photo fits the API's 150 KB limit.
function squarePhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight)
      const c = document.createElement('canvas')
      c.width = c.height = 192
      c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 192, 192)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not an image this browser can read.')) }
    img.src = url
  })
}

/* The website's testimonials: the hero quote and the "What participants say" strip.
   Stored as one list, so every add, edit and delete saves the whole list. */
export default function Testimonials() {
  const [items, setItems] = useState(null)
  const [saved, setSaved] = useState(false) // false: never saved, the site shows its built-in samples
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // { index: -1 for new, t }

  useEffect(() => {
    api('/testimonials').then((list) => { setSaved(list != null); setItems((list ?? SAMPLES).map((t) => ({ ...t, role: t.role ?? '' }))) }, (e) => setError(e.message))
  }, [])

  async function persist(next, message) {
    await api('/testimonials', { method: 'PUT', body: next })
    setItems(next); setSaved(true)
    toast(next.length ? message : 'All deleted: the website hides its testimonials.')
  }

  async function remove(i) {
    if (!await confirmAction({ title: 'Delete this testimonial?', text: `${items[i].name}’s quote is removed from the website.`, confirmText: 'Delete' })) return
    try { await persist(items.filter((_, j) => j !== i), 'Testimonial deleted') } catch (e) { toast(e.message, 'bad') }
  }

  if (error && !items) return <ErrorNote>{error}</ErrorNote>
  if (!items) return <div className="loading" aria-busy="true">Loading testimonials…</div>

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Testimonials</h1>
          <p>Shown in the website’s hero, one at a time, and in the “What participants say” strip under the speaker.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setEditing({ index: -1, t: blank() })}>
          <Plus size={16} aria-hidden="true" /> Add testimonial
        </button>
      </header>
      {!saved && <p className="notice">These are the sample testimonials the website shows now. They are placeholders, not real participants: your first add, edit or delete saves the list.</p>}

      {items.length === 0 ? (
        <section className="panel"><div className="empty"><Quote size={28} aria-hidden="true" /><p>No testimonials. The website hides them until you add one.</p></div></section>
      ) : (
        <ul className="tm-grid">
          {items.map((t, i) => (
            <li key={i} className="tm-card">
              <div className="tm-card__top">
                <Stars n={t.rating} />
                <span className="tm-card__actions">
                  <button type="button" className="icon-btn" onClick={() => setEditing({ index: i, t })} aria-label={`Edit ${t.name}’s testimonial`} title="Edit"><Pencil size={15} /></button>
                  <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Delete ${t.name}’s testimonial`} title="Delete"><Trash2 size={15} /></button>
                </span>
              </div>
              <blockquote className="tm-card__quote">“{t.quote}”</blockquote>
              <div className="tm-card__who">
                <Avatar t={t} />
                <span><strong>{t.name}</strong>{t.role && <small>{t.role}</small>}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <TestimonialForm
        editing={editing}
        onClose={() => setEditing(null)}
        onSave={async (t) => {
          const isNew = editing.index < 0
          await persist(isNew ? [...items, t] : items.map((x, j) => (j === editing.index ? t : x)), isNew ? 'Testimonial added to the website' : 'Testimonial saved')
          setEditing(null)
        }}
      />
    </>
  )
}

export function TestimonialForm({ editing, onClose, onSave }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setForm(editing ? { ...editing.t, avatar: editing.t.avatar ?? 'male' } : null); setError('') }, [editing])
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === 'rating' ? +e.target.value : e.target.value }))
  const isNew = editing?.index < 0

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await onSave({ ...form, quote: form.quote.trim(), name: form.name.trim(), role: form.role.trim(), photo: form.photo || null }) }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Drawer
      open={!!editing && !!form}
      title={isNew ? 'Add testimonial' : 'Edit testimonial'}
      subtitle="Shows on the website on its next load."
      onClose={onClose}
      footer={form && (
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="tm-form" className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Add testimonial' : 'Save testimonial'}</button>
        </>
      )}
    >
      {form && (
        <form id="tm-form" className="form-grid" onSubmit={submit}>
          <Field label="Quote" hint="The hero shows the first two lines, about 120 characters." wide><textarea rows={4} value={form.quote} onChange={set('quote')} required maxLength={400} autoFocus /></Field>
          <Field label="Name"><input value={form.name} onChange={set('name')} required maxLength={80} /></Field>
          <Field label="Role" hint="Optional, e.g. Finance Lead."><input value={form.role} onChange={set('role')} maxLength={80} /></Field>
          <div className="field field--wide">
            <span className="field__label">Photo</span>
            <div className="tm-photo">
              <Avatar t={form} />
              <label className="btn btn--sm">
                <Upload size={14} aria-hidden="true" /> {form.photo ? 'Change photo' : 'Upload photo'}
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => {
                  const file = e.target.files[0]
                  e.target.value = ''
                  if (!file) return
                  try { const photo = await squarePhoto(file); setForm((f) => ({ ...f, photo })) } catch (err) { setError(err.message) }
                }} />
              </label>
              {form.photo && <button type="button" className="btn btn--sm" onClick={() => setForm((f) => ({ ...f, photo: null }))}>Remove</button>}
            </div>
            <span className="field__hint">Optional. A face photo, cropped to a square. Without one, the cartoon chosen below shows.</span>
          </div>
          <Field label="Default avatar" hint="The cartoon shown when there is no photo.">
            <select value={form.avatar} onChange={set('avatar')}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
          <Field label="Rating">
            <select value={form.rating} onChange={set('rating')}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
            </select>
          </Field>
          <ErrorNote>{error}</ErrorNote>
        </form>
      )}
    </Drawer>
  )
}
