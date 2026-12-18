import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowUpRight, Check, RotateCcw, Save, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { worldNames, type ActionDescriptor, type Field } from './catalogue'
import { commit, newDraft, prepare, undo, type Draft, type Prepared } from './engine'
import { activeArcFor, CaptureError, today, type Receipt, type Values } from './kernel'
import { options as loadOptions, type Option } from './selectors'
import { readDraft, readPreferences, templateValues, used, writeDraft, writePreferences } from './preferences'

const provenanceLabel = { user: '', proposed: 'Suggested', default: 'Default', resolved: 'From your records' } as const

function RefField({ db, field, value, set, invalid }: { db: WinterDB; field: Field; value: unknown; set: (v: unknown) => void; invalid?: string }) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<Option[] | undefined>()
  useEffect(() => {
    let live = true
    void loadOptions(db, field.source!, query, 200).then((rows) => live && setItems(rows))
    return () => { live = false }
  }, [db, field.source, query])
  const id = 'cap-' + field.name
  if (field.kind === 'people') {
    const chosen = new Set((value as string[] | undefined) ?? [])
    return (
      <fieldset className="cap-people" aria-describedby={invalid ? id + '-error' : undefined}>
        <legend>{field.label}</legend>
        <input type="search" aria-label={'Find ' + field.label.toLowerCase()} placeholder="Find a person" value={query} onChange={(e) => setQuery(e.target.value)} />
        {items === undefined ? <p role="status">Loading…</p> : !items.length ? <p className="cap-hint">No one found. People are added in Inner Circle.</p> : (
          <div>{items.slice(0, 30).map((o) => (
            <label key={o.id}><input type="checkbox" checked={chosen.has(o.id)} onChange={() => { const next = new Set(chosen); if (next.has(o.id)) next.delete(o.id); else next.add(o.id); set([...next]) }} /> {o.label}</label>
          ))}</div>
        )}
      </fieldset>
    )
  }
  const many = (items?.length ?? 0) > 12 || query
  return (
    <div className="cap-ref">
      <label htmlFor={id}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
      {many && <input type="search" aria-label={'Filter ' + field.label.toLowerCase()} placeholder="Type to filter" value={query} onChange={(e) => setQuery(e.target.value)} />}
      <select id={id} value={String(value ?? '')} aria-invalid={Boolean(invalid)} aria-describedby={invalid ? id + '-error' : undefined} onChange={(e) => set(e.target.value)}>
        <option value="">{items === undefined ? 'Loading…' : field.source === 'arcs' || field.source === 'activeArcs' ? 'Outside any arc' : items.length ? 'Choose…' : 'Nothing to choose yet'}</option>
        {items?.map((o) => <option key={o.id} value={o.id}>{o.label}{o.detail ? ' · ' + o.detail : ''}</option>)}
      </select>
    </div>
  )
}

function Input({ db, field, value, set, invalid }: { db: WinterDB; field: Field; value: unknown; set: (v: unknown) => void; invalid?: string }) {
  const id = 'cap-' + field.name
  const common = { id, name: field.name, 'aria-invalid': Boolean(invalid), 'aria-describedby': [invalid && id + '-error', field.help && id + '-help'].filter(Boolean).join(' ') || undefined, required: field.required }
  let control
  if (field.kind === 'ref' || field.kind === 'people') return <RefField db={db} field={field} value={value} set={set} invalid={invalid} />
  if (field.kind === 'boolean') return <label className="cap-check"><input type="checkbox" checked={value === true} onChange={(e) => set(e.target.checked)} /> {field.label}</label>
  if (field.kind === 'textarea') control = <textarea {...common} rows={3} maxLength={field.maxLength} value={String(value ?? '')} onChange={(e) => set(e.target.value)} />
  else if (field.kind === 'select') control = (
    <select {...common} value={String(value ?? '')} onChange={(e) => set(e.target.value)}>
      {!field.required || value === undefined ? <option value="">{field.required ? 'Choose…' : 'Not set'}</option> : null}
      {field.options!.map((o) => <option key={o} value={o}>{field.name === 'intended' ? worldNames[o as keyof typeof worldNames] : o}</option>)}
    </select>
  )
  else if (field.kind === 'photo') control = <input {...common} type="file" accept="image/*" onChange={(e) => set(e.target.files?.[0])} />
  else {
    const type = { number: 'number', decimal: 'number', date: 'date', time: 'time', datetime: 'datetime-local', url: 'url', money: 'text', history: 'text', text: 'text', tags: 'text' }[field.kind as string] ?? 'text'
    control = <input {...common} type={type} inputMode={field.kind === 'money' || field.kind === 'decimal' ? 'decimal' : undefined} step={field.step} min={field.min} max={field.max} maxLength={field.maxLength} placeholder={field.kind === 'history' ? 'YYYY, YYYY-MM or YYYY-MM-DD' : field.kind === 'tags' ? 'Comma-separated' : undefined} autoComplete={field.sensitive ? 'off' : undefined} value={Array.isArray(value) ? value.join(', ') : String(value ?? '')} onChange={(e) => set(e.target.value)} />
  }
  return (
    <div className="cap-field">
      <label htmlFor={id}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
      {control}
      {field.help && <small id={id + '-help'}>{field.help}</small>}
    </div>
  )
}

export type FormProps = {
  db: WinterDB
  action: ActionDescriptor
  initial?: Values
  inboxId?: string
  back?: () => void
  /** Called after a successful save; the receipt stays visible. */
  done?: (r: Receipt) => void
  /** When set, the form adds a prepared entry to a batch instead of saving. */
  addToBatch?: (draft: Draft, prepared: Prepared) => void
  saveTemplate?: (values: Values) => void
}

export function CaptureForm({ db, action, initial, inboxId, back, done, addToBatch, saveTemplate }: FormProps) {
  const start = useMemo(() => ({ ...readDraft(action), ...initial }), [action, initial])
  const [values, setValues] = useState<Values>(start)
  const [draft, setDraft] = useState(() => newDraft(action.id, {}, 'user', inboxId))
  const [prepared, setPrepared] = useState<Prepared>()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<Receipt>()
  const [undone, setUndone] = useState('')
  // Fields Atlas filled in (today, the active arc, a select default) and the owner has not changed.
  const [auto, setAuto] = useState<Set<string>>(new Set())
  // Bumped when the form is cleared for another capture, so the defaults are filled in again.
  const [round, setRound] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const status = useRef<HTMLDivElement>(null)
  // Defaults the owner sees before saving (today, the active arc, select defaults).
  useEffect(() => {
    const filled: Values = {}
    for (const f of action.fields) if (start[f.name] === undefined && f.default !== undefined && f.default !== 'activeArc' && f.default !== 'today') filled[f.name] = f.default
    if (Object.keys(filled).length) {
      setValues((v) => ({ ...filled, ...v }))
      setAuto((a) => new Set([...a, ...Object.keys(filled)]))
    }
  }, [action, start, round])
  useEffect(() => {
    let live = true
    void (async () => {
      const day = await today(db)
      const arcFields = action.fields.filter((f) => f.default === 'activeArc' && start[f.name] === undefined)
      const arc = arcFields.length ? await activeArcFor(db, day) : undefined
      if (!live) return
      const filled: Values = {}
      for (const f of action.fields) if (f.default === 'today' && start[f.name] === undefined) filled[f.name] = day
      if (arc) for (const f of arcFields) filled[f.name] = arc.id
      if (!Object.keys(filled).length) return
      setValues((v) => ({ ...filled, ...v }))
      setAuto((a) => new Set([...a, ...Object.keys(filled)]))
    })()
    return () => { live = false }
  }, [db, action, start, round])
  useEffect(() => { if (!receipt) writeDraft(action, Object.keys(values).length ? values : undefined) }, [action, values, receipt])

  const set = (name: string) => (v: unknown) => {
    setValues((old) => ({ ...old, [name]: v }))
    setAuto((a) => { const next = new Set(a); next.delete(name); return next })
    setPrepared(undefined)
    setConfirmed(false)
    setAcknowledged(false)
  }
  const inputs = () => {
    const out: Values = {}
    for (const f of action.fields) if (values[f.name] !== undefined && values[f.name] !== '') out[f.name] = values[f.name]
      else if (f.default === 'activeArc' && values[f.name] === '') out[f.name] = ''
    return out
  }
  async function review(): Promise<Prepared | undefined> {
    setMessage('')
    setErrors({})
    const given = inputs()
    const d = { ...draft, values: given, provenance: Object.fromEntries(Object.keys(given).map((k) => [k, auto.has(k) ? ('default' as const) : ('user' as const)])) }
    try {
      const p = await prepare(db, d)
      setDraft(d)
      setPrepared(p)
      return p
    } catch (e) {
      if (e instanceof CaptureError && Object.keys(e.fields).length) {
        setErrors(e.fields)
        requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      }
      setMessage((e as Error).message)
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const p = prepared ?? (await review())
      if (!p) return
      if (addToBatch) {
        addToBatch(p.draft, p)
        setDraft(newDraft(action.id, {}, 'user'))
        setPrepared(undefined)
        setValues({})
        setAuto(new Set())
        setRound((n) => n + 1)
        setMessage('Added to the batch.')
        return
      }
      // Low-risk captures save in one step unless something needs the owner's attention.
      const attention = p.confirmation !== 'none' || p.acknowledge || p.blocked || p.notices.length
      if (attention && !prepared) return
      if (p.blocked) return
      const r = await commit(db, p, { confirmed: p.confirmation === 'none' || confirmed || p.confirmation === 'review', acknowledged })
      setReceipt(r)
      writeDraft(action, undefined)
      writePreferences(used(readPreferences(), action.id))
      done?.(r)
      requestAnimationFrame(() => status.current?.focus())
    } catch (e) {
      const err = e as CaptureError
      if (err.code === 'stale') setPrepared(undefined)
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (receipt)
    return (
      <div className="cap-receipt" role="status" tabIndex={-1} ref={status} aria-live="polite">
        <p className="cap-eyebrow"><Check size={16} aria-hidden="true" /> {undone ? 'Undone' : receipt.status === 'already-saved' ? 'Already saved' : 'Saved in ' + worldNames[receipt.world]}</p>
        <h3>{undone ? 'This capture was undone.' : receipt.title}</h3>
        {!undone && <p>{action.title}{receipt.date ? ' · ' + receipt.date : ''}. Verified in your workspace.</p>}
        {message && <p role="alert" className="cap-error">{message}</p>}
        <div className="cap-actions">
          {!undone && <Link className="cap-button" to={receipt.href}>Open record <ArrowUpRight size={15} aria-hidden="true" /></Link>}
          {!undone && receipt.undo !== 'none' && (
            <button type="button" className="cap-button cap-quiet" onClick={async () => {
              try { await undo(db, receipt); setUndone('yes'); setMessage('') } catch (e) { setMessage((e as Error).message) }
            }}><RotateCcw size={15} aria-hidden="true" /> {receipt.undo === 'void' ? 'Undo (void)' : 'Undo'}</button>
          )}
          <button type="button" className="cap-button cap-quiet" onClick={() => { setReceipt(undefined); setUndone(''); setValues({}); setAuto(new Set()); setRound((n) => n + 1); setPrepared(undefined); setConfirmed(false); setDraft(newDraft(action.id, {}, 'user')) }}>Capture another</button>
          {back && <button type="button" className="cap-button cap-quiet" onClick={back}>Done</button>}
        </div>
        {!undone && <p className="cap-hint">{action.undoRule}</p>}
      </div>
    )

  return (
    <form ref={form} className="cap-form" onSubmit={submit} noValidate aria-busy={busy}>
      <header className="cap-form-head">
        {back && <button type="button" className="cap-icon" onClick={back} aria-label="Back to all actions"><ArrowLeft size={18} /></button>}
        <div>
          <p className="cap-eyebrow">{worldNames[action.world]}{action.risk === 'high' ? ' · needs confirmation' : ''}</p>
          <h3>{action.title}</h3>
        </div>
      </header>
      {action.defaults && <p className="cap-hint">{action.defaults}</p>}
      <div className="cap-fields">
        {action.fields.map((f) => (
          <div key={f.name} className={f.kind === 'textarea' || f.kind === 'people' ? 'cap-wide' : undefined}>
            <Input db={db} field={f} value={values[f.name]} set={set(f.name)} invalid={errors[f.name]} />
            {errors[f.name] && <p id={'cap-' + f.name + '-error'} className="cap-error">{errors[f.name]}</p>}
          </div>
        ))}
      </div>
      {prepared && (
        <section className="cap-preview" aria-label="Preview">
          <h4>Preview <small>nothing is saved yet</small></h4>
          <dl>{prepared.lines.map((l, i) => (
            <div key={i}><dt>{l.label}</dt><dd>{l.value}{l.provenance && provenanceLabel[l.provenance] && <em> · {provenanceLabel[l.provenance]}</em>}</dd></div>
          ))}</dl>
          {Object.entries(prepared.provenance).filter(([, p]) => p === 'default').length > 0 && <p className="cap-hint">Defaults: {Object.entries(prepared.provenance).filter(([, p]) => p === 'default').map(([k]) => action.fields.find((f) => f.name === k)?.label ?? k).join(', ')}.</p>}
          {prepared.notices.map((n) => <p key={n} className="cap-notice">{n}</p>)}
          {prepared.duplicates.length > 0 && (
            <div className="cap-notice">
              <p>{prepared.blocked ? 'Already recorded:' : 'Possibly already recorded:'}</p>
              <ul>{prepared.duplicates.map((d, i) => <li key={i}>{d.href ? <Link to={d.href}>{d.title}</Link> : d.title}</li>)}</ul>
              {prepared.acknowledge && <label className="cap-check"><input type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} /> Add it anyway</label>}
            </div>
          )}
          {prepared.blocked && <p role="alert" className="cap-error"><ShieldAlert size={15} aria-hidden="true" /> {prepared.blocked}</p>}
          {prepared.confirmation === 'explicit' && !prepared.blocked && (
            <label className="cap-check cap-confirm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have checked this {action.scopes.includes('capture.finance') ? 'transaction' : 'record'} and want to save it</label>
          )}
        </section>
      )}
      {message && <p role="alert" className="cap-error">{message}</p>}
      <div className="cap-actions">
        <button type="submit" className="cap-button" disabled={busy || Boolean(prepared?.blocked) || (prepared?.confirmation === 'explicit' && !confirmed && !addToBatch) || (prepared?.acknowledge && !acknowledged)}>
          <Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : addToBatch ? 'Add to batch' : prepared ? (prepared.confirmation === 'explicit' ? 'Confirm and save' : 'Save') : action.risk === 'low' ? 'Save' : 'Preview'}
        </button>
        {!prepared && action.risk === 'low' && !addToBatch && <button type="button" className="cap-button cap-quiet" onClick={() => void review()}>Preview</button>}
        {saveTemplate && <button type="button" className="cap-button cap-quiet" onClick={() => saveTemplate(templateValues(action, values))}>Save as template</button>}
      </div>
    </form>
  )
}
