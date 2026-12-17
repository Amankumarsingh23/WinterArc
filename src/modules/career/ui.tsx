import { createContext, useContext, useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import type { World } from '../../core/practice-ui'
import { careerRefTables, type CareerKey } from '../../core/career-schema'
import { newId } from '../../core/identity'
import { label, refLabel, refHref, refTargets, root } from './repository'

export type CareerWorld = World & { layout: Layout }
export const layouts = ['Study', 'Archive', 'Compact'] as const
export type Layout = (typeof layouts)[number]
export const CareerContext = createContext<CareerWorld | null>(null)
export const useCareer = () => useContext(CareerContext)!
export const href = (path = '') => root + (path ? '/' + path : '')

export function message(e: unknown) {
  return e instanceof ZodError ? e.issues.map((i) => (i.path.length ? i.path.join('.') + ': ' : '') + i.message).join(' · ') : e instanceof Error ? e.message : String(e)
}
export function useStored<T extends string>(key: string, initial: T) {
  const [value, set] = useState<T>(() => { try { return (localStorage.getItem(key) as T) || initial } catch { return initial } })
  return [value, (next: T) => { set(next); try { localStorage.setItem(key, next) } catch { /* optional */ } }] as const
}
export const Problem = ({ error }: { error: string }) => (error ? <p role="alert" className="cc-alert">{error}</p> : null)
export const Empty = ({ children }: { children: ReactNode }) => <p className="cc-empty">{children}</p>

type Set<T> = (v: T) => void
/** A labelled control. Hints are described-by, so the accessible name is the label alone. */
function Field({ label: l, hint, privacy, children }: { label: string; hint?: string; privacy?: boolean; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId()
  return <div className={'cc-field' + (privacy ? ' cc-private' : '')}><label htmlFor={id}>{l}{privacy && <span className="cc-lock" aria-hidden="true"> · private</span>}</label>{children(id, hint ? id + '-hint' : undefined)}{hint && <small id={id + '-hint'}>{hint}</small>}</div>
}
export function Text({ label: l, value, onChange, required, hint, type = 'text', placeholder }: { label: string; value: string; onChange: Set<string>; required?: boolean; hint?: string; type?: string; placeholder?: string }) {
  return <Field label={l} hint={hint}>{(id, d) => <input id={id} aria-describedby={d} type={type} required={required} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</Field>
}
export function Area({ label: l, value, onChange, hint, rows = 3, privacy }: { label: string; value: string; onChange: Set<string>; hint?: string; rows?: number; privacy?: boolean }) {
  return <Field label={l} hint={privacy ? [hint, 'Private: excluded from résumés and shared documents.'].filter(Boolean).join(' ') : hint} privacy={privacy}>{(id, d) => <textarea id={id} aria-describedby={d} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />}</Field>
}
export function When({ label: l, value, onChange, exact }: { label: string; value: string; onChange: Set<string>; exact?: boolean }) {
  return exact ? <Text label={l} type="date" value={value} onChange={onChange} /> : <Text label={l} value={value} onChange={onChange} placeholder="YYYY, YYYY-MM or YYYY-MM-DD" hint="Approximate dates are kept as written." />
}
export function Pick<T extends string>({ label: l, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: Set<T> }) {
  return <Field label={l}>{(id) => <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>}</Field>
}
export function Flag({ label: l, value, onChange }: { label: string; value: boolean; onChange: Set<boolean> }) {
  return <label className="cc-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {l}</label>
}
/** Comma or line separated short values (skills, tags, tools, links). */
export function List({ label: l, value, onChange, hint }: { label: string; value: string[]; onChange: Set<string[]>; hint?: string }) {
  const [text, setText] = useState(value.join(', '))
  return <Field label={l} hint={hint ?? 'Separate with commas.'}>{(id, d) => <input id={id} aria-describedby={d} value={text} onChange={(e) => { setText(e.target.value); onChange([...new Set(e.target.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))]) }} />}</Field>
}
/** Choose one or more Career records by canonical ID. Labels are resolved live. */
export function CareerPick({ table, label: l, value, onChange, multi }: { table: CareerKey; label: string; value: string[]; onChange: Set<string[]>; multi?: boolean }) {
  const { db } = useCareer()
  const [q, setQ] = useState('')
  const chosen = useLiveQuery(() => db.rows(table).bulkGet(value), [db, table, value.join()])
  const options = useLiveQuery(async (): Promise<{ id: string }[]> => (q.trim() ? db.rows(table).filter((r) => !value.includes(r.id) && label(table, r as never).toLowerCase().includes(q.trim().toLowerCase())).limit(8).toArray() : []), [db, table, q, value.join()])
  return (
    <fieldset className="cc-pick">
      <legend>{l}</legend>
      {value.map((id, i) => <span key={id} className="cc-chip">{chosen?.[i] ? label(table, chosen[i] as never) : 'Unavailable record'}<button type="button" aria-label={'Remove ' + (chosen?.[i] ? label(table, chosen[i] as never) : id)} onClick={() => onChange(value.filter((x) => x !== id))}>×</button></span>)}
      {(multi || !value.length) && <input aria-label={'Find ' + l.toLowerCase()} placeholder="Type to find…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {options?.map((r) => <button type="button" className="cc-option" key={r.id} onClick={() => { onChange(multi ? [...value, r.id] : [r.id]); setQ('') }}>＋ {label(table, r as never)}</button>)}
    </fieldset>
  )
}

type Ref = { table: (typeof careerRefTables)[number]; id: string }
/** Links to other Atlas worlds by canonical ID. Nothing is copied. */
export function Refs({ value, onChange, tables = careerRefTables }: { value: Ref[]; onChange: Set<Ref[]>; tables?: readonly Ref['table'][] }) {
  const { db } = useCareer()
  const [table, setTable] = useState<Ref['table']>(tables[0])
  const [q, setQ] = useState('')
  const resolved = useLiveQuery(() => Promise.all(value.map(async (r) => ({ ref: r, row: (await db.table(r.table).get(r.id)) as Record<string, unknown> | undefined }))), [db, JSON.stringify(value)])
  const options = useLiveQuery(async (): Promise<Record<string, unknown>[]> => (q.trim() ? db.table(table).filter((r: Record<string, unknown>) => !value.some((v) => v.table === table && v.id === r.id) && refLabel(table, r).toLowerCase().includes(q.trim().toLowerCase())).limit(8).toArray() : []), [db, table, q, JSON.stringify(value)])
  return (
    <fieldset className="cc-pick">
      <legend>Connected across Atlas</legend>
      {resolved?.map(({ ref, row }) => (
        <span key={ref.table + ref.id} className="cc-chip">
          {row ? <Link to={refHref(ref.table, row)}>{refTargets[ref.table].label}: {refLabel(ref.table, row)}</Link> : refTargets[ref.table].label + ': unavailable'}
          <button type="button" aria-label="Remove link" onClick={() => onChange(value.filter((v) => !(v.table === ref.table && v.id === ref.id)))}>×</button>
        </span>
      ))}
      <div className="cc-row">
        <select aria-label="World" value={table} onChange={(e) => { setTable(e.target.value as Ref['table']); setQ('') }}>{tables.map((t) => <option key={t} value={t}>{refTargets[t].label}</option>)}</select>
        <input aria-label="Find a record to link" placeholder="Find a record to link" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {options?.map((r) => <button type="button" className="cc-option" key={String(r.id)} onClick={() => { onChange([...value, { table, id: String(r.id) }]); setQ('') }}>＋ {refLabel(table, r)}</button>)}
    </fieldset>
  )
}

type Metric = { id: string; label: string; value: string; unit: string; context: string; measured: string; evidence: string }
export function Metrics({ value, onChange }: { value: Metric[]; onChange: Set<Metric[]> }) {
  const set = (i: number, patch: Partial<Metric>) => onChange(value.map((m, j) => (i === j ? { ...m, ...patch } : m)))
  return (
    <fieldset className="cc-rows">
      <legend>Measured impact <small>optional · only real measurements</small></legend>
      {value.map((m, i) => (
        <div key={m.id} className="cc-grid">
          <Text label="What was measured" value={m.label} onChange={(v) => set(i, { label: v })} />
          <Text label="Value" value={m.value} onChange={(v) => set(i, { value: v })} />
          <Text label="Unit" value={m.unit} onChange={(v) => set(i, { unit: v })} />
          <Text label="Measured on" value={m.measured} onChange={(v) => set(i, { measured: v })} placeholder="YYYY-MM-DD" />
          <Text label="Context" value={m.context} onChange={(v) => set(i, { context: v })} />
          <Text label="Evidence" value={m.evidence} onChange={(v) => set(i, { evidence: v })} />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove metric</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { id: newId(), label: '', value: '', unit: '', context: '', measured: '', evidence: '' }])}>＋ Add a metric</button>
    </fieldset>
  )
}

export function Section({ title, children, more }: { title: string; children: ReactNode; more?: ReactNode }) {
  return <section className="cc-card"><header><h2>{title}</h2>{more}</header>{children}</section>
}
