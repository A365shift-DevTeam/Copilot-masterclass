import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, Copy, Download, ExternalLink, FileText, Plus } from 'lucide-react'
import { api, fmtDateTime } from '../api.js'
import { confirmAction, Drawer, ErrorNote, Field, Pagination, toast } from '../ui.jsx'
import { ListTable, ListToolbar, RowActions, StatusBadge } from '../list.jsx'
import { FieldsEditor, toBody, toEditable } from './FormBuilder.jsx'

const newKey = () => `f_${Math.random().toString(36).slice(2, 8)}`
const blank = () => ({
  title: '', description: '', submitLabel: '', thankYou: '', isOpen: true,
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
          head={
            <div className="fb__grid">
              <Field label="Title" wide>
                <input value={form.title} maxLength={120} required autoFocus onChange={(e) => set({ title: e.target.value })} />
              </Field>
              <div className="field field--wide">
                <span className="field__label">Link</span>
                {form.slug ? (
                  <span className="slv-actions">
                    <a href={urlOf(form.slug)} target="_blank" rel="noopener noreferrer">{urlOf(form.slug)}</a>
                    <button type="button" className="slv-action-icon tone-info" onClick={() => copy(urlOf(form.slug))} title="Copy link" aria-label="Copy link"><Copy size={15} /></button>
                  </span>
                ) : <span className="field__hint">A random link is made when you create the form. It never changes.</span>}
              </div>
              <Field label="Description (optional)" wide>
                <textarea rows={2} value={form.description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} />
              </Field>
              <Field label="Button text (optional)" hint="Default: Submit">
                <input value={form.submitLabel} maxLength={40} onChange={(e) => set({ submitLabel: e.target.value })} />
              </Field>
              <Field label="Thank-you message (optional)" hint="Shown after submitting">
                <input value={form.thankYou} maxLength={500} onChange={(e) => set({ thankYou: e.target.value })} />
              </Field>
              <label className="toggle field--wide">
                <input type="checkbox" checked={form.isOpen} onChange={(e) => set({ isOpen: e.target.checked })} />
                <span>Accepting responses</span>
              </label>
            </div>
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
  return (
    <>
      <a href="#forms" className="link-back"><ArrowLeft size={15} aria-hidden="true" /> All forms</a>
      <ListToolbar title={data?.title ?? form?.title ?? 'Responses'} count={data?.total} exportHref={`/api/forms/${id}/export`}>
        {form && (
          <>
            <a className="pt-icon-btn" href={urlOf(form.slug)} target="_blank" rel="noopener noreferrer" title="Open the form">
              <ExternalLink size={15} /><span className="pt-btn-label">Open</span>
            </a>
            <button type="button" className="pt-icon-btn" onClick={() => copy(urlOf(form.slug))} title="Copy link">
              <Copy size={15} /><span className="pt-btn-label">Copy link</span>
            </button>
          </>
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
          actions={(r) => <RowActions name="response" onView={() => setOpen(r)} onDelete={() => remove(r)} />}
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
    </>
  )
}
