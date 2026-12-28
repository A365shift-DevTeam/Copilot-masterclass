import { useEffect, useState } from 'react'
import {
  AlignLeft, ArrowDown, ArrowUp, Calendar, CheckSquare, ChevronDown, ChevronDownSquare, CircleDot, Hash, Lock, Mail, MousePointerClick, Phone, Plus, StickyNote, Star, Trash2, Type,
} from 'lucide-react'
import { api } from '../api.js'
import { Drawer, ErrorNote, toast } from '../ui.jsx'

// Same types the API accepts (Checkout.Types).
const TYPES = [
  { id: 'text', label: 'Short text', icon: Type },
  { id: 'textarea', label: 'Long text', icon: AlignLeft },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone', icon: Phone },
  { id: 'number', label: 'Number', icon: Hash },
  { id: 'date', label: 'Date', icon: Calendar },
  { id: 'select', label: 'Dropdown', icon: ChevronDownSquare },
  { id: 'radio', label: 'Single choice', icon: CircleDot },
  { id: 'checkbox', label: 'Multiple choice', icon: CheckSquare },
  { id: 'rating', label: 'Rating (stars)', icon: Star },
]
// Shown between the questions, never answered (Checkout.Blocks). A button's link is kept in `placeholder`.
const BLOCKS = [
  { id: 'note', label: 'Note', icon: StickyNote, start: '' },
  { id: 'button', label: 'Button', icon: MousePointerClick, start: 'Learn more' },
]
const isBlock = (type) => BLOCKS.some((b) => b.id === type)
const typeOf = (id) => [...TYPES, ...BLOCKS].find((t) => t.id === id) ?? TYPES[0]
const titleOf = (f) => f.label.trim() || (isBlock(f.type) ? `Empty ${f.type}` : 'Untitled question')
const hasOptions = (type) => ['select', 'radio', 'checkbox'].includes(type)
// Full width even in a 2-column layout, as on the website (.checkout-form__field--wide).
const WIDE = ['textarea', 'radio', 'checkbox', 'note', 'button']
// Name and email fill the payment's customer; they always stay, and stay required.
const LOCKED = ['name', 'email']
// A field's key is made once and never changes, so its answers stay together if it's renamed.
const newKey = () => `f_${Math.random().toString(36).slice(2, 8)}`

// Choices are edited as one per line.
export const toEditable = (fields) => fields.map((x) => ({ ...x, placeholder: x.placeholder ?? '', optionsText: (x.options ?? []).join('\n') }))
export const toBody = (fields) => fields.map(({ optionsText, ...f }) => ({
  ...f, placeholder: f.placeholder || null,
  options: hasOptions(f.type) ? optionsText.split('\n').map((o) => o.trim()).filter(Boolean) : null,
}))

/* The form as a visitor sees it, from the unsaved fields. Look only: the controls can't be used,
   and clicking a question opens it in the editor (the editor is the keyboard path, so this is aria-hidden). */
function FormPreview({ fields, open, onPick, submitLabel, columns = 1 }) {
  return (
    <div className={`fbp${columns === 2 ? ' fbp--two' : ''}`} aria-hidden="true">
      {fields.map((f) => {
        const options = f.optionsText.split('\n').map((o) => o.trim()).filter(Boolean)
        const label = <span className="fbp__label">{titleOf(f)}{f.required && <b> *</b>}</span>
        return (
          <div key={f.key} className={`fbp__q${open === f.key ? ' is-open' : ''}${WIDE.includes(f.type) ? ' fbp__q--wide' : ''}`} onClick={() => onPick(f.key)}>
            {!isBlock(f.type) && label}
            {f.type === 'note' ? <p className="fbp__note">{f.label.trim() || 'Your note shows here'}</p>
              : f.type === 'button' ? <span className="fbp__link">{f.label.trim() || 'Button'}</span>
              : f.type === 'textarea' ? <textarea rows={3} placeholder={f.placeholder} tabIndex={-1} readOnly />
              : f.type === 'select' ? <select tabIndex={-1}><option>{f.placeholder || 'Choose…'}</option></select>
              : f.type === 'rating' ? <span className="fbp__stars">★★★★★</span>
              : hasOptions(f.type) ? (
                <span className="fbp__options">
                  {options.map((o, i) => <span key={i}><input type={f.type} tabIndex={-1} readOnly />{o}</span>)}
                </span>
              )
              : <input type={{ phone: 'tel' }[f.type] ?? f.type} placeholder={f.placeholder} tabIndex={-1} readOnly />}
          </div>
        )
      })}
      <span className="fbp__submit">{submitLabel}</span>
    </div>
  )
}

/* The question list, the add-a-question chips and the live preview. Shared by the registration
   form builder and the Forms page. `locked` keys can't be removed or made optional; `builtIn` keys keep their type.
   `blocks` also offers notes and buttons (Forms page only). */
export function FieldsEditor({ fields, setFields, locked = [], builtIn = [], submitLabel, columns, blocks = false, head, children }) {
  const update = (i, patch) => setFields((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  const move = (i, d) => setFields((fs) => { const n = [...fs]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const remove = (i) => setFields((fs) => fs.filter((_, j) => j !== i))
  // One question open for editing at a time; the rest stay one line each.
  const [open, setOpen] = useState(null)
  const add = (type) => {
    const key = newKey()
    setFields((fs) => [...fs, { key, label: typeOf(type).start ?? typeOf(type).label, type, required: false, placeholder: '', optionsText: hasOptions(type) ? 'Option 1\nOption 2' : '' }])
    setOpen(key)
  }

  return (
    <div className="course-editor">
      <div className="fb">
        {head}
        <ol className="fb__list">
          {fields.map((f, i) => {
            const T = typeOf(f.type)
            const isLocked = locked.includes(f.key)
            const isBuiltIn = isLocked || builtIn.includes(f.key)
            const isOpen = open === f.key
            return (
              <li key={f.key} className={`fb__field${isOpen ? ' is-open' : ''}`}>
                <div className="fb__head">
                  <button type="button" className="fb__summary" onClick={() => setOpen(isOpen ? null : f.key)} aria-expanded={isOpen}>
                    <span className="fb__num">{i + 1}</span>
                    <span className="fb__icon" title={T.label}><T.icon size={16} aria-hidden="true" /></span>
                    <span className="fb__title">
                      <strong>{titleOf(f)}</strong>
                      <small>{T.label}{f.required ? ', required' : ''}{isBuiltIn ? ', built in' : ''}</small>
                    </span>
                    {isBuiltIn && <Lock size={13} className="fb__lock" aria-label="Built-in field" />}
                    <ChevronDown size={16} className="fb__chev" aria-hidden="true" />
                  </button>
                  <span className="programs__actions">
                    <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${f.label} up`}><ArrowUp size={16} /></button>
                    <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label={`Move ${f.label} down`}><ArrowDown size={16} /></button>
                    <button type="button" className="icon-btn" onClick={() => remove(i)} disabled={isLocked} aria-label={`Remove ${f.label}`} title={isLocked ? 'Name and email are always asked' : 'Remove'}><Trash2 size={16} /></button>
                  </span>
                </div>
                {isOpen && f.type === 'note' && <div className="fb__grid">
                  <label className="field field--wide">
                    <span className="field__label">Note text</span>
                    <textarea rows={4} value={f.label} onChange={(e) => update(i, { label: e.target.value })} maxLength={1000} placeholder="Anything visitors should know before they answer" />
                  </label>
                </div>}
                {isOpen && f.type === 'button' && <div className="fb__grid">
                  <label className="field field--wide">
                    <span className="field__label">Button text</span>
                    <input value={f.label} onChange={(e) => update(i, { label: e.target.value })} maxLength={40} />
                  </label>
                  <label className="field field--wide">
                    <span className="field__label">Button link</span>
                    <input value={f.placeholder} onChange={(e) => update(i, { placeholder: e.target.value })} maxLength={500} placeholder="https://…" />
                    <span className="field__hint">A web address, mailto:, tel:, or a home page section like #pricing. Pages open in a new tab, so answers aren’t lost.</span>
                  </label>
                </div>}
                {isOpen && !isBlock(f.type) && <div className="fb__grid">
                  <label className="field">
                    <span className="field__label">Question</span>
                    <input value={f.label} onChange={(e) => update(i, { label: e.target.value })} maxLength={120} required />
                  </label>
                  <label className="field">
                    <span className="field__label">Type</span>
                    <select value={f.type} onChange={(e) => update(i, { type: e.target.value, optionsText: hasOptions(e.target.value) && !f.optionsText ? 'Option 1\nOption 2' : f.optionsText })} disabled={isBuiltIn}>
                      {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </label>
                  {f.type === 'rating' ? null : hasOptions(f.type) ? (
                    <label className="field field--wide">
                      <span className="field__label">Choices, one per line</span>
                      <textarea rows={Math.min(8, Math.max(3, f.optionsText.split('\n').length))} value={f.optionsText} onChange={(e) => update(i, { optionsText: e.target.value })} />
                    </label>
                  ) : (
                    <label className="field field--wide">
                      <span className="field__label">Hint inside the box (optional)</span>
                      <input value={f.placeholder} onChange={(e) => update(i, { placeholder: e.target.value })} maxLength={120} />
                    </label>
                  )}
                  <label className="toggle field--wide">
                    <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} disabled={isLocked} />
                    <span>Required</span>
                  </label>
                </div>}
              </li>
            )
          })}
        </ol>

        <div className="fb__add">
          <span className="field__label">Add a question</span>
          <div className="chips">
            {TYPES.map((t) => (
              <button key={t.id} type="button" className="chip" onClick={() => add(t.id)}><Plus size={13} aria-hidden="true" /> {t.label}</button>
            ))}
          </div>
          {blocks && <>
            <span className="field__label">Add a note or button</span>
            <div className="chips">
              {BLOCKS.map((t) => (
                <button key={t.id} type="button" className="chip" onClick={() => add(t.id)}><Plus size={13} aria-hidden="true" /> {t.label}</button>
              ))}
            </div>
          </>}
        </div>
        {children}
      </div>
      <aside className="course-editor__aside" aria-label="Form preview">
        <div className="course-editor__label"><span>What visitors see</span><small>Click a question to edit it</small></div>
        <FormPreview fields={fields} open={open} onPick={setOpen} submitLabel={submitLabel} columns={columns} />
      </aside>
    </div>
  )
}

export default function FormBuilder({ course, onClose }) {
  const [fields, setFields] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!course) return setFields(null)
    setError('')
    api(`/courses/${course.id}/form`).then((f) => setFields(toEditable(f.fields)), (e) => setError(e.message))
  }, [course])

  async function save() {
    setBusy(true)
    setError('')
    try {
      await api(`/courses/${course.id}/form`, { method: 'PUT', body: { fields: toBody(fields) } })
      toast(`Registration form saved for ${course.cardTitle || course.name}`)
      onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      open={!!course && !!fields}
      wide
      title={`Registration form: ${course?.cardTitle || course?.name || ''}`}
      subtitle="What visitors fill in before paying. Every answer is saved with their payment."
      onClose={onClose}
      footer={fields && (
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save form'}</button>
        </>
      )}
    >
      {fields && (
        <FieldsEditor
          key={course.id}
          fields={fields}
          setFields={setFields}
          locked={LOCKED}
          builtIn={['phone']}
          submitLabel="Continue to payment"
          head={
            <p className={course?.paymentUrl && !course.formFirst ? 'notice' : 'muted'}>
              {!course?.paymentUrl
                ? 'Register opens this form, then Razorpay. Every answer is saved with the payment.'
                : course.formFirst
                  ? 'Register opens this form, then the card’s payment link. Answers show in Registrations.'
                  : 'This card has a payment link, so its button opens that link and this form isn’t shown. Turn on “Show form, then go to payment link” (Edit) to use it.'}
            </p>
          }
        >
          <ErrorNote>{error}</ErrorNote>
        </FieldsEditor>
      )}
    </Drawer>
  )
}
