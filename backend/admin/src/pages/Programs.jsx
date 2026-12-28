import { useEffect, useState } from 'react'
import { Ban, Bot, CalendarCheck, CircleCheck, CirclePlay, Clock, Copy, CreditCard, Download, ExternalLink, Eye, EyeOff, FileText, Gem, GripVertical, Image, Layers, LayoutTemplate, MonitorPlay, Palette, Pencil, Play, Plus, Tag, Trash2, Upload, Video } from 'lucide-react'
import { api, fmtDateTime, money } from '../api.js'
import { confirmAction, Drawer, ErrorNote, Field, toast } from '../ui.jsx'
import FormBuilder from './FormBuilder.jsx'
import HeroDates from './HeroDates.jsx'

// The Pricing section's tabs, in order (PRICE_LADDER in frontend/src/data/content.js).
// name/blurb are the site's own wording, used until a tab is renamed here.
export const TABS = [
  { id: 'once', name: 'One-time access', blurb: 'A single session. Pay once, no commitment.' },
  { id: 'single', name: 'Individual programs', blurb: 'Go deep on one app. 30 days of access each.' },
  { id: 'bundle', name: 'Skill bundles', blurb: 'Several related skills, taught together.' },
  { id: 'master', name: 'Complete packages', blurb: 'Microsoft 365 apps, end to end.' },
]

// Same choices the API accepts (Cards in Program.cs) and the site can draw (PriceLadder.jsx).
const ICONS = [
  ['monitor-play', MonitorPlay, 'Live session'], ['circle-play', CirclePlay, 'Video'], ['image', Image, 'Image'],
  ['calendar-check', CalendarCheck, 'Schedule'], ['bot', Bot, 'Agent'], ['layers', Layers, 'Package'], ['gem', Gem, 'Premium'],
  ['stack', StackIcon, 'Stacked app logos (shown under the card text)'],
]
const APPS = ['excel', 'word', 'powerpoint', 'outlook', 'teams', 'sharepoint', 'onenote', 'onedrive', 'forms', 'planner']
const COPILOT_LOGO = 'https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/copilot/copilot-365.svg'
const appLogo = (a) => `https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/microsoft-365/${a}.svg`

// Preview of the site's stacked app logos: three overlapping tiles.
function StackIcon() {
  return (
    <span className="stack-icon">
      {['excel', 'word', 'powerpoint'].map((a) => <img key={a} src={appLogo(a)} alt="" width="14" height="14" />)}
    </span>
  )
}

// Each tab's accent on the site (.pl-panel--* in frontend/src/styles.css).
const ACCENTS = { once: ['#4A979F', '#66A95A'], single: ['#2563EB', '#38BDF8'], bundle: ['#7C3AED', '#C084FC'], master: ['#D97706', '#FBBF24'] }

/* The card as the site draws it (Offer in frontend/src/components/PriceLadder.jsx, mapped in
   data/content.js), redrawn from the unsaved form so every change shows as it is typed. */
function CardPreview({ form }) {
  const [a, b] = ACCENTS[form.category] ?? ACCENTS.once
  const icon = form.icon || 'bot'
  const stacked = icon === 'stack'
  const logos = icon.startsWith('app:') ? icon.slice(4).split(',').filter(Boolean).map(appLogo) : icon.startsWith('data:image/') ? [icon] : null
  const Icon = ICONS.find(([id]) => id === icon)?.[1]
  const after = form.iconAfter === 'none' ? null
    : form.iconAfter?.startsWith('app:') ? appLogo(form.iconAfter.slice(4))
    : form.iconAfter?.startsWith('data:image/') ? form.iconAfter : COPILOT_LOGO
  const second = after && <img src={after} alt="" width="38" height="38" />
  const points = form.description.split('\n').map((p) => p.trim()).filter(Boolean)
  const was = form.showListPrice && form.listPrice !== '' && +form.listPrice > +form.price ? +form.listPrice : null
  return (
    <div className={`cp${form.isFeatured ? ' is-featured' : ''}${form.isVisible ? '' : ' is-off'}`} style={{ '--cp-a': a, '--cp-b': b }} aria-hidden="true">
      <div className="cp__top">
        <span className="cp__icon">
          {stacked ? second : (
            <>
              {logos ? logos.map((src) => <img key={src} src={src} alt="" width="38" height="38" />) : Icon && <Icon size={34} strokeWidth={1.7} />}
              {second && <><span className="cp__plus">+</span>{second}</>}
            </>
          )}
        </span>
        <span className="cp__corner">
          {form.isFeatured && <span className="cp__tag">Most popular</span>}
          {form.previewUrl.trim() && <span className="cp__preview"><span><Play size={10} fill="currentColor" /></span>Preview</span>}
        </span>
      </div>
      <h4 className="cp__name">{(form.cardTitle || form.name).trim() || 'Card name'}</h4>
      <ul className="cp__includes">
        {points.length ? points.map((p, i) => <li key={i}><CircleCheck size={17} />{p}</li>) : <li className="cp__empty">Add points under “What’s included”.</li>}
      </ul>
      {stacked && <span className="cp__stack"><StackIcon /></span>}
      <div className="cp__price">
        <span className="cp__amount">{was != null && <s>{money(was)}</s>}{money(+form.price || 0)}</span>
        {form.duration.trim() && <span className="cp__duration"><Clock size={14} />{form.duration}</span>}
      </div>
      <span className="cp__cta">{form.cta.trim() || 'Enrol'}</span>
    </div>
  )
}

// The row data in the shape CardPreview reads (the drawer's form).
const asForm = (c) => ({ ...c, description: c.description ?? '', duration: c.duration ?? '', cta: c.cta ?? '', cardTitle: c.cardTitle ?? '',
  previewUrl: c.previewUrl ?? '', listPrice: c.listPrice ?? '', icon: c.icon ?? '', iconAfter: c.iconAfter ?? '' })

/* A new card filled in from an existing one, placed right after it. The payment link and Razorpay ID stay
   behind: they charge, and file payments under, the original. The API copies the registration form (copyFormFrom). */
const cloneOf = (c) => ({ ...asForm(c), id: undefined, key: undefined, kind: 'ladder', isNew: true, copyFormFrom: c.id,
  name: `${(c.cardTitle || c.name).slice(0, 113)} (copy)`, cardTitle: '', paymentUrl: '', formFirst: false, razorpayId: '', isFeatured: false, position: c.sortOrder + 0.5 })

// One card in a tab: the card as the site shows it (click to edit), then how it pays and its actions.
function Tile({ c, drag, setDrag, onMove, ...on }) {
  const [over, setOver] = useState(false)
  const canDrop = drag && drag.id !== c.id
  return (
    <li className={`pcard${c.isVisible ? '' : ' is-hidden'}${drag?.id === c.id ? ' is-dragging' : ''}${over ? ' is-over' : ''}`}
      draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); setDrag(c) }} onDragEnd={() => setDrag(null)}
      onDragOver={(e) => { if (canDrop) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); if (canDrop) onMove(drag, c.category, c) }}>
      <div className="pcard__foot">
        {c.paymentUrl ? (
          <a className="programs__link" href={c.paymentUrl} target="_blank" rel="noopener noreferrer" title={c.paymentUrl}>
            {new URL(c.paymentUrl).host} <ExternalLink size={13} aria-hidden="true" />
          </a>
        ) : (
          <span className="pill pill--paid" title="Register opens this card's form, then Razorpay">Form + Razorpay</span>
        )}
        <Actions c={c} {...on} />
      </div>
      <button type="button" className="pcard__card" onClick={() => on.onEdit(c)} aria-label={`Edit ${c.cardTitle || c.name}`}>
        <CardPreview form={asForm(c)} />
      </button>
    </li>
  )
}

// Show/hide, paid list, form, edit, clone, delete: the same buttons on a card tile and on a row.
function Actions({ c, onEdit, onClone, onDelete, onForm, onToggle }) {
  return (
    <div className="programs__actions">
      {onToggle && (
        // The API refuses to hide the main webinar; the hero sells it.
        <button type="button" className="icon-btn" onClick={() => onToggle(c)} disabled={c.key === 'webinar'}
          aria-label={`${c.isVisible ? 'Hide' : 'Show'} ${c.name} on the site`}
          title={c.key === 'webinar' ? 'The main webinar is always shown' : c.isVisible ? 'Shown on site: click to hide' : 'Hidden: click to show on site'}>
          {c.isVisible ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
      )}
      {/* Everyone who paid for this program, e.g. to send the joining link. */}
      <a className="icon-btn" href={`/api/payments/export?courseId=${c.id}&status=Paid`} download aria-label={`Download everyone who paid for ${c.name}`} title="Paid list">
        <Download size={16} />
      </a>
      {onForm && (
        <button type="button" className="icon-btn" onClick={() => onForm(c)} aria-label={`Registration form for ${c.name}`} title="Form"><FileText size={16} /></button>
      )}
      <button type="button" className="icon-btn" onClick={() => onEdit(c)} aria-label={`Edit ${c.name}`} title="Edit"><Pencil size={16} /></button>
      {onClone && (
        <button type="button" className="icon-btn" onClick={() => onClone(c)} aria-label={`Clone ${c.name}`} title="Clone"><Copy size={16} /></button>
      )}
      {onDelete && (
        <button type="button" className="icon-btn" onClick={() => onDelete(c)} aria-label={`Delete ${c.name}`} title="Delete"><Trash2 size={16} /></button>
      )}
    </div>
  )
}

const tabCardsOf = (courses, category) => courses.filter((c) => c.category === category).sort((a, b) => a.sortOrder - b.sortOrder)

export default function Programs() {
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [tabs, setTabs] = useState(TABS)
  const [editingTab, setEditingTab] = useState(null)
  const [formFor, setFormFor] = useState(null)
  const [keysSet, setKeysSet] = useState(true) // Razorpay keys saved: cards without a payment link can take payment
  const load = () => api('/courses').then(setCourses, (e) => setError(e.message))
  useEffect(() => { api('/settings').then((s) => setKeysSet(!!s.razorpay.keyId && s.razorpay.keySecretSet), () => {}) }, [])
  const loadTabs = () => api('/pricing-tabs').then((saved) => setTabs(TABS.map((t) => {
    const s = saved.find((x) => x.id === t.id)
    return { ...t, name: s?.name || t.name, blurb: s?.blurb ?? t.blurb }
  })), (e) => setError(e.message))
  useEffect(() => { loadTabs() }, [])
  useEffect(() => { load() }, [])

  async function remove(c) {
    const builtIn = c.kind !== 'ladder' // the API keeps the program and only takes its card out of Pricing
    const text = builtIn
      ? `The card leaves the Pricing section. The program, its payments and registrations stay${c.key === 'webinar' ? ', and the hero’s Register button keeps working' : ''}.`
      : 'The card is removed from the Pricing section on the website.'
    if (!await confirmAction({ title: `Delete "${c.cardTitle || c.name}"?`, text, confirmText: 'Delete card' })) return
    try { await api(`/courses/${c.id}`, { method: 'DELETE' }); toast(`${c.cardTitle || c.name} deleted`); load() }
    catch (e) { toast(e.message, 'bad') }
  }

  // Card, sessions and text left out: the API keeps them as they are.
  async function toggle(c) {
    const body = { name: c.name, price: c.price, listPrice: c.listPrice, showListPrice: c.showListPrice, paymentUrl: c.paymentUrl,
      formFirst: c.formFirst, razorpayId: c.razorpayId, isVisible: !c.isVisible }
    try { await api(`/courses/${c.id}`, { method: 'PUT', body }); toast(`${c.cardTitle || c.name} ${c.isVisible ? 'hidden from' : 'shown on'} the site`); load() }
    catch (e) { toast(e.message, 'bad') }
  }

  /* Dropped on a card, in any tab: takes that card's place. Dropped elsewhere in a tab (no target): goes to its end.
     The API renumbers the tab. */
  const [drag, setDrag] = useState(null)
  const [overTab, setOverTab] = useState(null)
  const endDrag = (c) => { setDrag(c); if (!c) setOverTab(null) }
  async function move(c, category, target) {
    endDrag(null)
    const last = tabCardsOf(courses, category).at(-1)
    if (!target && last?.id === c.id) return // already at the end
    const position = target ? target.sortOrder + (c.category === category && c.sortOrder < target.sortOrder ? 0.5 : -0.5) : last ? last.sortOrder + 0.5 : null
    const body = { name: c.name, price: c.price, listPrice: c.listPrice, showListPrice: c.showListPrice, paymentUrl: c.paymentUrl,
      formFirst: c.formFirst, razorpayId: c.razorpayId, isVisible: c.isVisible,
      card: { category, cardTitle: c.cardTitle, cta: c.cta, icon: c.icon, iconAfter: c.iconAfter, isFeatured: c.isFeatured,
        previewUrl: c.previewUrl, position } }
    try {
      await api(`/courses/${c.id}`, { method: 'PUT', body })
      if (category !== c.category) toast(`${c.cardTitle || c.name} moved to ${tabs.find((t) => t.id === category).name}`)
      load()
    }
    catch (e) { toast(e.message, 'bad') }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Pricing</h1>
          <p>Every card in the website's Pricing section: names, prices, payment links and the webinar date. The website shows a change on its next load.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setEditing({ kind: 'ladder', isNew: true })}>
          <Plus size={16} aria-hidden="true" /> Add pricing card
        </button>
      </header>
      <ErrorNote>{error}</ErrorNote>
      <HeroDates />
      {!courses ? (
        <div className="loading" aria-busy="true">Loading programs…</div>
      ) : (
        <>
          <section className="panel panel--flush">
            <div className="panel__head panel__head--pad">
              <h2>Pricing section</h2>
              <span className="muted">Grouped by tab, in the order shown on the site. Drag a card to reorder it or move it to another tab.</span>
            </div>
            {tabs.map((t) => {
              const cards = tabCardsOf(courses, t.id)
              return (
                <div key={t.id} className={drag && overTab === t.id ? 'programs__drop' : undefined}
                  onDragOver={(e) => { if (drag) { e.preventDefault(); setOverTab(t.id) } }}
                  onDrop={(e) => { e.preventDefault(); if (drag) move(drag, t.id) }}>
                  <div className="programs__tab" style={{ '--accent-primary': ACCENTS[t.id]?.[0] }}>
                    <span>
                      <strong>{t.name} <span className="programs__tab-count">{cards.length} {cards.length === 1 ? 'card' : 'cards'}</span></strong>
                      <small>{t.blurb}</small>
                    </span>
                    <span className="programs__actions">
                      <button type="button" className="btn btn--sm" onClick={() => setEditingTab(t)}>
                        <Pencil size={14} aria-hidden="true" /> Edit tab
                      </button>
                    </span>
                  </div>
                  <ul className="pcards">
                    {cards.map((c) => <Tile key={c.id} c={c} drag={drag} setDrag={endDrag} onMove={move} onEdit={setEditing} onClone={(x) => setEditing(cloneOf(x))} onDelete={remove} onForm={setFormFor} onToggle={toggle} />)}
                    <li>
                      <button type="button" className="pcards__add" onClick={() => setEditing({ kind: 'ladder', isNew: true, category: t.id })}>
                        <Plus size={22} aria-hidden="true" />
                        <span>Add card to {t.name}</span>
                        {cards.length === 0 && <small>No cards yet, so this tab is hidden on the site.</small>}
                      </button>
                    </li>
                  </ul>
                </div>
              )
            })}
          </section>
        </>
      )}
      <FormBuilder course={formFor} onClose={() => { setFormFor(null); load() }} />
      <TabForm tab={editingTab} onClose={() => setEditingTab(null)} onSaved={() => { setEditingTab(null); loadTabs() }} />
      <CourseForm keysSet={keysSet} tabs={tabs} course={editing} courses={courses ?? []} onStart={setEditing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
    </>
  )
}

function TabForm({ tab, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { if (tab) { setForm({ name: tab.name, blurb: tab.blurb ?? '' }); setError('') } }, [tab])

  async function save(e) {
    e.preventDefault()
    try {
      await api(`/pricing-tabs/${tab.id}`, { method: 'PUT', body: form })
      toast(`Tab renamed to ${form.name}`)
      onSaved()
    } catch (err) { setError(err.message) }
  }

  return (
    <Drawer
      open={!!tab && !!form}
      title="Edit tab"
      subtitle="The tab's name and the line shown under the tabs when it's selected."
      onClose={onClose}
      footer={tab && form && (
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="tab-form" className="btn btn--primary">Save tab</button>
        </>
      )}
    >
      {tab && form && (
        <form id="tab-form" className="form-grid" onSubmit={save}>
          <Field label="Tab name" wide><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={40} /></Field>
          <Field label="Line under the tabs" wide><input value={form.blurb} onChange={(e) => setForm({ ...form, blurb: e.target.value })} maxLength={160} /></Field>
          <ErrorNote>{error}</ErrorNote>
        </form>
      )}
    </Drawer>
  )
}

// One titled group of fields in the program drawer.
function FormSection({ icon: Icon, title, hint, children }) {
  return (
    <section className="form-section">
      <header className="form-section__head">
        <span className="form-section__icon" aria-hidden="true"><Icon size={16} /></span>
        <div><h3>{title}</h3>{hint && <p>{hint}</p>}</div>
      </header>
      <div className="form-grid">{children}</div>
    </section>
  )
}

function CourseForm({ keysSet, tabs, course, courses, onStart, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isNew = !!course?.isNew

  useEffect(() => {
    if (!course) return
    setForm({
      ...course,
      name: course.name ?? '', price: course.price ?? '', paymentUrl: course.paymentUrl ?? '', formFirst: course.formFirst ?? false,
      isVisible: course.isVisible ?? true,
      listPrice: course.listPrice ?? '', showListPrice: course.showListPrice ?? false, language: course.language ?? '', razorpayId: course.razorpayId ?? '',
      description: course.description ?? '', duration: course.duration ?? (isNew ? '30 days access' : ''),
      category: course.category ?? (isNew ? 'single' : ''), cardTitle: course.cardTitle ?? '', cta: course.cta ?? (isNew ? 'Enrol' : ''),
      icon: course.icon ?? (isNew ? 'bot' : ''), iconAfter: course.iconAfter ?? '', isFeatured: course.isFeatured ?? false, position: course.position ?? '',
      previewUrl: course.previewUrl ?? '',
    })
    setError('')
  }, [course]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  // "What's included" is stored as one point per line in description.
  const points = form ? form.description.split('\n') : []
  const setPoints = (list) => setForm((f) => ({ ...f, description: list.join('\n') }))
  const [dragPoint, setDragPoint] = useState(null)
  const [overPoint, setOverPoint] = useState(null)
  const movePoint = (from, to) => setPoints(points.toSpliced(from, 1).toSpliced(to, 0, points[from]))
  // Arrow keys on the handle do the same as dragging it; focus stays with the point.
  const onGripKey = (i) => (e) => {
    const to = i + ({ ArrowUp: -1, ArrowDown: 1 }[e.key] ?? 0)
    if (to === i) return
    e.preventDefault()
    if (to < 0 || to >= points.length) return
    movePoint(i, to)
    e.currentTarget.closest('.points-list').children[to].querySelector('.points-list__grip').focus()
  }
  const isWebinar = course?.key === 'webinar'
  const isLadder = course?.kind === 'ladder'
  const onPricing = form && (isLadder || form.category)
  const hasCard = isLadder || course?.kind === 'course' // coaching programs have no Pricing card
  const apps = form?.icon?.startsWith('app:') ? form.icon.slice(4).split(',').filter(Boolean) : []
  const toggleApp = (a) => {
    const next = apps.includes(a) ? apps.filter((x) => x !== a) : [...apps, a].slice(-2) // up to two logos side by side
    setForm((f) => ({ ...f, icon: next.length ? `app:${next.join(',')}` : 'bot' }))
  }
  const isImage = (v) => (v?.startsWith('data:image/') ? v : null)
  const uploaded = isImage(form?.icon)
  const uploadedAfter = isImage(form?.iconAfter)
  // Kept as a data URL in the card's icon (k: icon or iconAfter); the API refuses anything over 100 KB.
  const uploadTo = (k) => (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 100_000) { toast('Icon must be 100 KB or smaller', 'bad'); return }
    const reader = new FileReader()
    reader.onload = () => setForm((f) => ({ ...f, [k]: reader.result }))
    reader.readAsDataURL(file)
  }
  const setAfter = (v) => setForm((f) => ({ ...f, iconAfter: v }))
  // Put the card right after another one in its tab.
  const tabCards = form ? tabCardsOf(courses, form.category).filter((c) => c.id !== course?.id) : []
  // Only a card on the Pricing section has something to preview; the rest keep the single-column form.
  const showPreview = hasCard && onPricing
  const visibility = form && (
    <label className="toggle field--wide">
      <input type="checkbox" checked={form.isVisible} onChange={set('isVisible')} disabled={isWebinar} />
      <span>
        Show on the site
        <small>{isWebinar ? 'The main webinar is always shown; the hero sells it.' : 'Off keeps the card here but takes it off the website.'}</small>
      </span>
    </label>
  )

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = {
        name: form.name, price: +form.price, listPrice: form.listPrice === '' ? null : +form.listPrice, showListPrice: form.showListPrice,
        paymentUrl: form.paymentUrl, formFirst: form.formFirst, razorpayId: form.razorpayId, isVisible: form.isVisible,
        description: points.map((p) => p.trim()).filter(Boolean).join('\n'), duration: form.duration, copyFormFrom: course.copyFormFrom,
        card: {
          category: form.category || null, cardTitle: form.cardTitle, cta: form.cta, icon: form.icon || null, iconAfter: form.iconAfter || null,
          isFeatured: form.isFeatured, previewUrl: form.previewUrl,
          // Moved to another tab with no position chosen: at that tab's end.
          position: form.position !== '' ? +form.position : !isNew && form.category !== course.category && tabCards.length ? tabCards.at(-1).sortOrder + 0.5 : null,
        },
      }
      await api(isNew ? '/courses' : `/courses/${course.id}`, { method: isNew ? 'POST' : 'PUT', body })
      toast(isNew ? `${form.name} added to the Pricing section` : `${form.name} saved. The website shows it on its next load.`)
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      open={!!course && !!form}
      wide={!!showPreview}
      title={isNew ? 'Add pricing card' : `Edit ${course?.name ?? ''}`}
      subtitle={course && (isNew ? 'It appears in the chosen tab of the Pricing section.' : `Last changed ${fmtDateTime(course.updatedAt)}`)}
      onClose={onClose}
      footer={course && form && (
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="course-form" className="btn btn--primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Add card' : 'Save changes'}</button>
        </>
      )}
    >
      {course && form && (
        <div className={showPreview ? 'course-editor' : undefined}>
        <form id="course-form" className="course-form" onSubmit={save}>
          {isNew && (
            <FormSection icon={Copy} title="Start from" hint="Create a new card, or clone one you already have and change what's different.">
              <Field label="Card to start from" wide>
                <select value={course.copyFormFrom ?? ''} onChange={(e) => {
                  const source = courses.find((c) => c.id === +e.target.value)
                  onStart(source ? cloneOf(source) : { kind: 'ladder', isNew: true, category: form.category })
                }}>
                  <option value="">Create new (blank card)</option>
                  {tabs.map((t) => {
                    const cards = tabCardsOf(courses, t.id)
                    return cards.length > 0 && (
                      <optgroup key={t.id} label={t.name}>
                        {cards.map((c) => <option key={c.id} value={c.id}>Clone: {c.cardTitle || c.name}</option>)}
                      </optgroup>
                    )
                  })}
                </select>
              </Field>
              {course.copyFormFrom && (
                <p className="notice field--wide">Everything on the card and its registration form is copied, except the payment link, the Razorpay ID and “Most popular”. Add this card's own payment link under Payment, or leave it empty to take payment on the website.</p>
              )}
            </FormSection>
          )}
          <FormSection icon={Tag} title="Basics" hint="What the program is called, what it costs, and whether the site shows it.">
            <Field label={isLadder ? 'Name' : 'Name on the site'} wide><input value={form.name} onChange={set('name')} required maxLength={120} /></Field>
            <Field label="Price (₹)"><input type="number" min="0" step="1" value={form.price} onChange={set('price')} required /></Field>
            {course.kind === 'coaching' && (
              <Field label="Package price (₹)" hint="Shown struck through, with the saving worked out.">
                <input type="number" min="0" step="1" value={form.listPrice} onChange={set('listPrice')} />
              </Field>
            )}
            {hasCard && (
              <>
                <Field label="Strike price (₹)" hint="The higher price shown struck through on the Pricing card. A running offer's price takes its place.">
                  <input type="number" min="0" step="1" value={form.listPrice} onChange={set('listPrice')} required={form.showListPrice} />
                </Field>
                <label className="toggle">
                  <input type="checkbox" checked={form.showListPrice} onChange={set('showListPrice')} />
                  <span>Show strike price<small>Off keeps the amount saved but hides it on the site.</small></span>
                </label>
              </>
            )}
            {!showPreview && visibility}
          </FormSection>

          {hasCard && (
            <FormSection icon={LayoutTemplate} title="Pricing card" hint="Which tab the card sits in, and the words on it.">
              <Field label="Tab">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value, position: '' })} required>
                  {tabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
              {onPricing && (
                <>
                  <Field label="Position">
                    <select value={form.position} onChange={set('position')}>
                      <option value="">{isNew || form.category !== course.category ? 'At the end' : 'Keep where it is'}</option>
                      {tabCards.map((c) => <option key={c.id} value={c.sortOrder + 0.5}>After {c.cardTitle || c.name}</option>)}
                      {tabCards[0] && <option value={tabCards[0].sortOrder - 1}>First in the tab</option>}
                    </select>
                  </Field>
                  {!isLadder && <Field label="Title on the card" hint="Leave empty to use the name."><input value={form.cardTitle} onChange={set('cardTitle')} maxLength={120} /></Field>}
                  <Field label="Button label"><input value={form.cta} onChange={set('cta')} maxLength={40} placeholder="Enrol" /></Field>
                  <div className="field field--wide">
                    <span className="field__label">What's included</span>
                    <div className="points-list">
                      {points.map((p, i) => (
                        <div key={i} className={`points-list__row${dragPoint === i ? ' is-dragging' : ''}${dragPoint !== null && dragPoint !== i && overPoint === i ? ' is-over' : ''}`}
                          onDragOver={(e) => { if (dragPoint !== null) { e.preventDefault(); setOverPoint(i) } }}
                          onDrop={(e) => { if (dragPoint !== null) { e.preventDefault(); movePoint(dragPoint, i) } }}>
                          {/* Only the handle drags, so text in the box can still be selected with the mouse. */}
                          <span className="points-list__grip" role="button" tabIndex={0} draggable title="Drag to reorder"
                            aria-label={`Move point ${i + 1}: drag, or use the up and down arrow keys`} onKeyDown={onGripKey(i)}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', '')
                              e.dataTransfer.effectAllowed = 'move'
                              e.dataTransfer.setDragImage(e.currentTarget.parentElement, 12, 20)
                              setDragPoint(i)
                            }}
                            onDragEnd={() => { setDragPoint(null); setOverPoint(null) }}>
                            <GripVertical size={16} aria-hidden="true" />
                          </span>
                          <input value={p} onChange={(e) => setPoints(points.with(i, e.target.value))} maxLength={120}
                            placeholder="e.g. Building Copilot agents" aria-label={`Point ${i + 1}`} />
                          <button type="button" className="icon-btn" onClick={() => setPoints(points.filter((_, j) => j !== i))}
                            aria-label={`Remove point ${i + 1}`} title="Remove"><Trash2 size={15} /></button>
                        </div>
                      ))}
                    </div>
                    <button type="button" className="btn btn--sm" onClick={() => setPoints([...points, ''])}><Plus size={14} aria-hidden="true" /> Add point</button>
                    <span className="field__hint">Each point shows as its own ticked line on the card. Drag the handle to change the order.</span>
                  </div>
                  <Field label="Access line" hint="Under the price, e.g. 30 days access."><input value={form.duration} onChange={set('duration')} maxLength={60} /></Field>
                  <label className="toggle">
                    <input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} />
                    <span>Most popular<small>Highlights this card with a tag.</small></span>
                  </label>
                </>
              )}
            </FormSection>
          )}

          {hasCard && onPricing && (
            <FormSection icon={Video} title="Preview video" hint="Adds a Preview button to the card and lists it under “Watch before you enrol”.">
              <Field label="Video link" hint="YouTube, Vimeo or a direct .mp4 link. Leave empty for no preview." wide>
                <input type="url" value={form.previewUrl} onChange={set('previewUrl')} maxLength={500} placeholder="https://youtu.be/…" />
              </Field>
            </FormSection>
          )}

          {hasCard && onPricing && (
            <FormSection icon={Palette} title="Card icons" hint="The logos at the top left of the card: an icon, a “+”, then a second logo.">
              <div className="field field--wide">
                <span className="field__label">Icon</span>
                <div className="icon-pick">
                  {ICONS.map(([id, Icon, label]) => (
                    <button key={id} type="button" aria-pressed={form.icon === id} onClick={() => setForm((f) => ({ ...f, icon: id }))} title={label}>
                      <Icon size={20} aria-hidden="true" /><span className="sr-only">{label}</span>
                    </button>
                  ))}
                </div>
                <span className="field__hint">Or Microsoft app logos (pick up to two):</span>
                <div className="icon-pick">
                  {APPS.map((a) => (
                    <button key={a} type="button" aria-pressed={apps.includes(a)} onClick={() => toggleApp(a)} title={a}>
                      <img src={appLogo(a)} alt={a} width="22" height="22" />
                    </button>
                  ))}
                </div>
                <span className="field__hint">Or upload your own (PNG, JPG, WebP or SVG, up to 100 KB; a transparent background looks best):</span>
                <div className="icon-pick">
                  {uploaded && (
                    <button type="button" aria-pressed="true" title="Uploaded icon">
                      <img src={uploaded} alt="Uploaded icon" width="22" height="22" />
                    </button>
                  )}
                  <label className="btn btn--sm">
                    <Upload size={14} aria-hidden="true" /> {uploaded ? 'Replace' : 'Upload icon'}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={uploadTo('icon')} hidden />
                  </label>
                </div>
              </div>
              <div className="field field--wide">
                <span className="field__label">After the +</span>
                <div className="icon-pick">
                  <button type="button" aria-pressed={!form.iconAfter} onClick={() => setAfter('')} title="Copilot (default)">
                    <img src={COPILOT_LOGO} alt="Copilot" width="22" height="22" />
                  </button>
                  <button type="button" aria-pressed={form.iconAfter === 'none'} onClick={() => setAfter('none')} title="Nothing after the icon">
                    <Ban size={18} aria-hidden="true" /><span className="sr-only">Nothing</span>
                  </button>
                  {APPS.map((a) => (
                    <button key={a} type="button" aria-pressed={form.iconAfter === `app:${a}`} onClick={() => setAfter(`app:${a}`)} title={a}>
                      <img src={appLogo(a)} alt={a} width="22" height="22" />
                    </button>
                  ))}
                  {uploadedAfter && (
                    <button type="button" aria-pressed="true" title="Uploaded icon">
                      <img src={uploadedAfter} alt="Uploaded icon" width="22" height="22" />
                    </button>
                  )}
                  <label className="btn btn--sm">
                    <Upload size={14} aria-hidden="true" /> {uploadedAfter ? 'Replace' : 'Upload'}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={uploadTo('iconAfter')} hidden />
                  </label>
                </div>
                <span className="field__hint">Shown after a “+” next to the icon. With Stacked app logos it is the only icon at the top.</span>
              </div>
            </FormSection>
          )}
          <FormSection icon={CreditCard} title="Payment" hint="Where the card's button sends people to pay.">
            <Field label="Payment link (optional)" wide
              hint={form.paymentUrl.trim()
                ? (form.formFirst
                  ? 'The card\u2019s button opens its registration form (Form button), then this link.'
                  : 'The card\u2019s button opens this link. Clear it to take registration and payment on the website instead.')
                : 'Empty: the button opens this card\u2019s registration form (Form button), then Razorpay.'}>
              <input type="url" value={form.paymentUrl} onChange={set('paymentUrl')} pattern="https://.*" placeholder="https://… or leave empty" />
            </Field>
            {form.paymentUrl.trim() && (
              <label className="toggle field--wide">
                <input type="checkbox" checked={form.formFirst} onChange={set('formFirst')} />
                <span>Show form, then go to payment link<small>Visitors fill in the form on the website, then go to the payment link. Their details show in Registrations.</small></span>
              </label>
            )}
            {!form.paymentUrl.trim() && !keysSet && (
              <p className="notice field--wide">With no payment link, this card takes payment through Razorpay, but no Razorpay keys are saved yet. Add them in Settings, or the button won’t work.</p>
            )}
            <Field label="Razorpay page or link ID" hint="Optional, e.g. pl_N7xyz. Razorpay webhook payments carrying this ID are filed under this program; without it they match by price." wide>
              <input value={form.razorpayId} onChange={set('razorpayId')} placeholder="pl_…" />
            </Field>
          </FormSection>
          <ErrorNote>{error}</ErrorNote>
        </form>
        {showPreview && (
          <aside className="course-editor__aside" aria-label="Card preview">
            <div className="course-editor__label">
              <span>Live preview</span>
              <small>{tabs.find((t) => t.id === form.category)?.name} tab{form.isVisible ? '' : ', hidden'}</small>
            </div>
            <CardPreview form={form} />
            <div className="course-editor__meta">
              {visibility}
              <p className="muted">
                Button opens {form.paymentUrl.trim() ? (form.formFirst ? 'the form, then the payment link' : 'the payment link') : 'the form, then Razorpay'}.
                A running offer replaces the price on the site.
              </p>
            </div>
          </aside>
        )}
        </div>
      )}
    </Drawer>
  )
}

