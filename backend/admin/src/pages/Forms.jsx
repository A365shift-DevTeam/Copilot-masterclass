import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, Columns2, Copy, Download, ExternalLink, FileText, Link2, Plus, Rows3, Settings2, Star, Upload } from 'lucide-react'
import { api, fmtDateTime } from '../api.js'
import { confirmAction, Drawer, ErrorNote, Field, Pagination, toast } from '../ui.jsx'
import { ListTable, ListToolbar, RowActions, StatusBadge } from '../list.jsx'
import { FieldsEditor, toBody, toEditable } from './FormBuilder.jsx'
import { SAMPLES, TestimonialForm } from './Testimonials.jsx'

// Same names as SiteForm.Backgrounds; the colours match the website's .pf--{name}.
const BACKGROUNDS = [
  ['mint', 'Mint', '#e8f7f0'], ['sky', 'Sky', '#e6f3fd'], ['lavender', 'Lavender', '#efebfb'], ['peach', 'Peach', '#fdefe4'],
  ['rose', 'Rose', '#fceef2'], ['sand', 'Sand', '#f6f1e6'], ['slate', 'Slate', '#eef1f5'],
]
const newKey =() => `f_${Math.random().toString(36).slice(2, 8)}`
const blank = () => ({
  title: '', description: '', submitLabel: '', thankYou: '', isOpen: true, columns: 1, navLabel: null,
  fields: [{ key: newKey(), label: 'Your feedback', type: 'textarea', required: true }],
})

/* Feedback forms, surveys and enquiries, each on the website at a random link, /{slug}.
   #forms lists them; #forms/{id} shows one form's responses. */
export default function Forms({ arg, me }) {
  const site = (me?.siteUrl ?? '').replace(/\/+$/, '')
  const urlOf = (slug) => `${site}/${slug}`
  return arg ? <Responses id={+arg} urlOf={urlOf} /> : <FormList urlOf={urlOf} site={site} />
}

async function copy(url) {
  try { await navigator.clipboard.writeText(url); toast('Link copied') } catch { toast('Copy failed: select the link and copy it.', 'bad') }
}

function FormList({ urlOf, site }) {
  const [forms, setForms] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // { id: null for new, form }
  const [reload, setReload] = useState(0)

  useEffect(() => { api('/forms').then(setForms, (e) => setError(e.message)) }, [reload])

  async function edit(id) {
    try { setEditing({ id, form: await api(`/forms/${id}`) }) } catch (e) { toast(e.message, 'bad') }
  }

  async function remove(f) {
    const n = f.responses
    if (!await confirmAction({ title: `Delete “${f.title}”?`, text: `Its link stops working${n ? ` and its ${n} response${n === 1 ? '' : 's'} are deleted too` : ''}. Export them first if you need them.`, confirmText: 'Delete' })) return
    try { await api(`/forms/${f.id}`, { method: 'DELETE' }); toast('Form deleted'); setReload((x) => x + 1) } catch (e) { toast(e.message, 'bad') }
  }

  async function toggleOpen(f) {
    try {
      const full = await api(`/forms/${f.id}`)
      await api(`/forms/${f.id}`, { method: 'PUT', body: { ...full, isOpen: !f.isOpen } })
      toast(f.isOpen ? `“${f.title}” closed: the link shows it’s no longer taking responses` : `“${f.title}” is open again`)
      setReload((x) => x + 1)
    } catch (e) { toast(e.message, 'bad') }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Forms</h1>
          <p>Feedback forms, surveys and enquiries. Each has its own link on the website; responses download as CSV.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setEditing({ id: null, form: blank() })}>
          <Plus size={16} aria-hidden="true" /> New form
        </button>
      </header>
      <ErrorNote>{error}</ErrorNote>
      {!site && <p className="notice">The website address isn’t set (PublicSite:Origins in appsettings.json), so the links below are missing the site’s domain.</p>}

      <div className="slv-container">
        <ListTable
          rows={forms ?? []}
          rowKey={(f) => f.id}
          onRowClick={(f) => { window.location.hash = `#forms/${f.id}` }}
          state={!forms ? 'Loading forms…' : forms.length === 0 ? 'No forms yet. Click “New form” to make one.' : null}
          columns={[
            { key: 'title', label: 'Form', render: (f) => <strong>{f.title}</strong> },
            {
              key: 'link', label: 'Public link', render: (f) => (
                <span className="slv-actions" onClick={(e) => e.stopPropagation()}>
                  <a className="slv-cell" href={urlOf(f.slug)} target="_blank" rel="noopener noreferrer" title={urlOf(f.slug)}>{urlOf(f.slug)}</a>
                  <button type="button" className="slv-action-icon tone-info" onClick={() => copy(urlOf(f.slug))} title="Copy link" aria-label={`Copy link to ${f.title}`}><Copy size={15} /></button>
                </span>
              ),
            },
            {
              key: 'open', label: 'Status', render: (f) => (
                <button type="button" className="link-btn" onClick={(e) => { e.stopPropagation(); toggleOpen(f) }} title={f.isOpen ? 'Click to close the form' : 'Click to open the form'}>
                  <StatusBadge status={f.isOpen ? 'Open' : 'Closed'} />
                </button>
              ),
            },
            { key: 'responses', label: 'Responses', className: 'num', render: (f) => f.responses.toLocaleString('en-IN') },
            { key: 'last', label: 'Last response', render: (f) => (f.lastResponse ? fmtDateTime(f.lastResponse) : <span className="muted">None yet</span>) },
          ]}
          actions={(f) => (
            <span className="slv-actions" onClick={(e) => e.stopPropagation()}>
              <a className="slv-action-icon tone-info" href={`/api/forms/${f.id}/export`} download title="Export CSV" aria-label={`Export ${f.title} responses as CSV`}><Download size={15} /></a>
              <RowActions name={f.title} onView={() => { window.location.hash = `#forms/${f.id}` }} onEdit={() => edit(f.id)} onDelete={() => remove(f)} />
            </span>
          )}
        />
      </div>

      <FormEditor editing={editing} urlOf={urlOf} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setReload((x) => x + 1) }} />
    </>
  )
}

function FormEditor({ editing, urlOf, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [fields, setFields] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!editing) { setForm(null); setFields(null); return }
    const { fields: f, ...rest } = editing.form
    setForm({ ...rest, description: rest.description ?? '', submitLabel: rest.submitLabel ?? '', thankYou: rest.thankYou ?? '' })
    setFields(toEditable(f))
    setError('')
  }, [editing])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function save() {
    setBusy(true)
    setError('')
    try {
      const body = { ...form, fields: toBody(fields) }
      if (editing.id) {
        await api(`/forms/${editing.id}`, { method: 'PUT', body })
        toast('Form saved')
      } else {
        const { slug } = await api('/forms', { method: 'POST', body })
        toast(`Form created: ${urlOf(slug)}`)
      }
      onSaved()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const ready = !!editing && !!form && !!fields
  return (
    <Drawer
      open={ready}
      wide
      title={editing?.id ? `Edit form: ${editing.form.title}` : 'New form'}
      subtitle="Visitors open the link, fill it in, and every response lands on this form’s page."
      onClose={onClose}
      footer={ready && (
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : editing.id ? 'Save form' : 'Create form'}</button>
        </>
      )}
    >
      {ready && (
        <FieldsEditor
          key={editing.id ?? 'new'}
          fields={fields}
          setFields={setFields}
          submitLabel={form.submitLabel.trim() || 'Submit'}
          columns={form.columns}
          blocks
          head={
            <>
              <section className="form-section">
                <header className="form-section__head">
                  <span className="form-section__icon"><Settings2 size={16} aria-hidden="true" /></span>
                  <div><h3>Form settings</h3><p>What visitors see above and after the questions.</p></div>
                </header>
                <div className="sf-grid">
                  <Field label="Title" wide>
                    <input value={form.title} maxLength={120} required autoFocus onChange={(e) => set({ title: e.target.value })} />
                  </Field>
                  <div className="field field--wide">
                    <span className="field__label">Public link</span>
                    {form.slug ? (
                      <div className="sf-link">
                        <Link2 size={15} aria-hidden="true" />
                        <a href={urlOf(form.slug)} target="_blank" rel="noopener noreferrer">{urlOf(form.slug)}</a>
                        <button type="button" className="icon-btn" onClick={() => copy(urlOf(form.slug))} title="Copy link" aria-label="Copy link"><Copy size={15} /></button>
                      </div>
                    ) : <div className="sf-link sf-link--empty"><Link2 size={15} aria-hidden="true" /> A random link is made when you create the form. It never changes.</div>}
                  </div>
                  <Field label="Description" hint="Optional. Shown under the title." wide>
                    <textarea rows={2} value={form.description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} />
                  </Field>
                  <Field label="Button text" hint="Optional. Default: Submit">
                    <input value={form.submitLabel} maxLength={40} placeholder="Submit" onChange={(e) => set({ submitLabel: e.target.value })} />
                  </Field>
                  <Field label="Thank-you message" hint="Optional. Shown after submitting">
                    <input value={form.thankYou} maxLength={500} placeholder="Thank you! Your response has been recorded." onChange={(e) => set({ thankYou: e.target.value })} />
                  </Field>
                  <div className="field">
                    <span className="field__label">Layout</span>
                    <div className="segmented" role="group" aria-label="Layout">
                      <button type="button" aria-pressed={form.columns !== 2} onClick={() => set({ columns: 1 })}><Rows3 size={14} aria-hidden="true" /> 1 column</button>
                      <button type="button" aria-pressed={form.columns === 2} onClick={() => set({ columns: 2 })}><Columns2 size={14} aria-hidden="true" /> 2 columns</button>
                    </div>
                    <span className="field__hint">Long answers and choices always use the full width.</span>
                  </div>
                  <div className="field field--wide">
                    <span className="field__label">Banner</span>
                    {form.banner && <img className="sf-banner" src={form.banner} alt="Banner preview" />}
                    <div className="tm-photo">
                      <label className="btn btn--sm">
                        <Upload size={14} aria-hidden="true" /> {form.banner ? 'Replace banner' : 'Upload banner'}
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => {
                          const file = e.target.files[0]
                          e.target.value = ''
                          if (!file) return
                          if (file.size > 1_000_000) { toast('Banner must be 1 MB or smaller', 'bad'); return }
                          const reader = new FileReader()
                          reader.onload = () => set({ banner: reader.result })
                          reader.readAsDataURL(file)
                        }} />
                      </label>
                      {form.banner && <button type="button" className="btn btn--sm" onClick={() => set({ banner: null })}>Remove</button>}
                    </div>
                    <span className="field__hint">Optional. Shown across the top of the form. A wide image works best (about 1600 × 400).</span>
                  </div>
                  <div className="field field--wide">
                    <span className="field__label">Background</span>
                    <div className="sf-swatches" role="group" aria-label="Background">
                      {BACKGROUNDS.map(([key, label, color]) => (
                        <button key={key} type="button" aria-pressed={(form.background ?? 'mint') === key} onClick={() => set({ background: key })} title={label} style={{ background: color }}>
                          <span className="sr-only">{label}</span>
                        </button>
                      ))}
                    </div>
                    <span className="field__hint">The page colour behind the form.</span>
                  </div>
                  <label className="toggle sf-open">
                    <input type="checkbox" checked={form.isOpen} onChange={(e) => set({ isOpen: e.target.checked })} />
                    <span>Accepting responses<small>Off: the link says the form is closed.</small></span>
                  </label>
                  <label className="toggle sf-open">
                    <input type="checkbox" checked={form.navLabel != null} onChange={(e) => set({ navLabel: e.target.checked ? form.title.trim().slice(0, 24) : null })} />
                    <span>Show in the website navbar<small>Adds a button after the Contact button. One form at a time: this replaces any other form’s button.</small></span>
                  </label>
                  {form.navLabel != null && (
                    <Field label="Navbar button text" hint="Up to 24 characters. Hidden while the form is closed." wide>
                      <input value={form.navLabel} maxLength={24} placeholder="Enquire now" onChange={(e) => set({ navLabel: e.target.value })} />
                    </Field>
                  )}
                </div>
              </section>
              <h3 className="sf-questions">Questions</h3>
            </>
          }
        >
          <ErrorNote>{error}</ErrorNote>
        </FieldsEditor>
      )}
    </Drawer>
  )
}

function Responses({ id, urlOf }) {
  const [data, setData] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [open, setOpen] = useState(null)
  const [reload, setReload] = useState(0)

  useEffect(() => { api(`/forms/${id}`).then(setForm, (e) => setError(e.message)) }, [id])
  useEffect(() => { api(`/forms/${id}/responses?page=${page}&size=${size}`).then(setData, (e) => setError(e.message)) }, [id, page, size, reload])

  async function remove(r) {
    if (!await confirmAction({ title: 'Delete this response?', text: `Submitted ${fmtDateTime(r.createdAt)}. This can’t be undone.`, confirmText: 'Delete' })) return
    try { await api(`/forms/${id}/responses/${r.id}`, { method: 'DELETE' }); toast('Response deleted'); setOpen(null); setReload((x) => x + 1) } catch (e) { toast(e.message, 'bad') }
  }

  const columns = data?.columns ?? []

  // A good response becomes a testimonial: the editor opens filled from it, for the admin to check and save.
  const [testimonial, setTestimonial] = useState(null)
  function toTestimonial(r) {
    const pick = (test) => { const i = columns.findIndex(test); return i < 0 ? '' : (r.values[i] ?? '') }
    const rating = Number(pick((c) => c.type === 'rating'))
    setOpen(null)
    setTestimonial({
      index: -1,
      t: {
        quote: pick((c) => c.type === 'textarea').slice(0, 400),
        name: pick((c) => c.key === 'name' || /name/i.test(c.label)).slice(0, 80),
        role: pick((c) => /role|designation|job|title|company/i.test(c.label)).slice(0, 80),
        rating: rating >= 1 && rating <= 5 ? rating : 5,
        photo: null, avatar: 'male',
      },
    })
  }
  async function saveTestimonial(t) {
    // Never saved before: the website shows the samples, so the new one joins them, as on the Testimonials page.
    const list = (await api('/testimonials')) ?? SAMPLES
    await api('/testimonials', { method: 'PUT', body: [...list, t] })
    toast(`${t.name}’s testimonial added to the website`)
    setTestimonial(null)
  }
  return (
    <>
      <a href="#forms" className="link-back"><ArrowLeft size={15} aria-hidden="true" /> All forms</a>
      <ListToolbar title={data?.title ?? form?.title ?? 'Responses'} count={data?.total} exportHref={`/api/forms/${id}/export`}>
        {form && (
          <div className="page-toolbar-icons">
            <a className="pt-icon-btn" href={urlOf(form.slug)} target="_blank" rel="noopener noreferrer" title="Open the form">
              <ExternalLink size={15} /><span className="pt-btn-label">Open</span>
            </a>
            <button type="button" className="pt-icon-btn" onClick={() => copy(urlOf(form.slug))} title="Copy link">
              <Copy size={15} /><span className="pt-btn-label">Copy link</span>
            </button>
          </div>
        )}
      </ListToolbar>
      <ErrorNote>{error}</ErrorNote>

      <div className="slv-container">
        <ListTable
          rows={data?.rows ?? []}
          rowKey={(r) => r.id}
          offset={(page - 1) * size}
          onRowClick={setOpen}
          state={!data ? 'Loading responses…' : data.rows.length === 0 ? <><FileText size={18} aria-hidden="true" /> No responses yet. Share the link to start collecting them.</> : null}
          columns={[
            { key: 'at', label: 'Submitted (IST)', render: (r) => fmtDateTime(r.createdAt) },
            ...columns.map((c, i) => ({ key: c.key, label: c.label, render: (r) => <span className="slv-cell" title={r.values[i] ?? ''}>{r.values[i]}</span> })),
          ]}
          actions={(r) => (
            <span className="slv-actions">
              <button type="button" className="slv-action-icon tone-warning" onClick={(e) => { e.stopPropagation(); toTestimonial(r) }} title="Add to testimonials" aria-label="Add this response to testimonials"><Star size={15} /></button>
              <RowActions name="response" onView={() => setOpen(r)} onDelete={() => remove(r)} />
            </span>
          )}
        />
        {data && <Pagination page={page} size={size} total={data.total} onPage={setPage} onSize={(n) => { setSize(n); setPage(1) }} noun="responses" />}
      </div>

      <Drawer
        open={!!open}
        title="Response"
        subtitle={open && `Submitted ${fmtDateTime(open.createdAt)}`}
        onClose={() => setOpen(null)}
        footer={open && (
          <>
            <span className="spacer" />
            <button type="button" className="btn btn--danger" onClick={() => remove(open)}>Delete</button>
            <button type="button" className="btn btn--primary" onClick={() => toTestimonial(open)}><Star size={15} aria-hidden="true" /> Add to testimonials</button>
          </>
        )}
      >
        {open && (
          <dl className="kv">
            {columns.map((c, i) => (
              <Fragment key={c.key}><dt>{c.label}</dt><dd>{open.values[i] || <span className="muted">Not answered</span>}</dd></Fragment>
            ))}
          </dl>
        )}
      </Drawer>
      <TestimonialForm editing={testimonial} onClose={() => setTestimonial(null)} onSave={saveTestimonial} />
    </>
  )
}
