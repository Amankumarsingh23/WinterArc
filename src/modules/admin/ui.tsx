import { createContext, useContext, useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import type { World } from '../../core/practice-ui'
import { adminRefTables, words, type AdminKey, type AdminRefTable } from '../../core/admin-schema'
import { pictureKey } from '../../core/attachment-record'
import { usePicture } from '../../core/attachments'
import { label, linkedTransactions, refLabel, refTargets, resolve, root, slugOf, type Admin } from './repository'

export const layouts = ['Steward’s Office', 'Life Almanac', 'Compact'] as const
export type Layout = (typeof layouts)[number]
export type AdminWorld = World & { layout: Layout }
export const AdminContext = createContext<AdminWorld | null>(null)
export const useAdmin = () => useContext(AdminContext)!
export const href = (path = '') => root + (path ? '/' + path : '')

export function message(e: unknown) {
  return e instanceof ZodError ? e.issues.map((i) => (i.path.length ? i.path.join('.') + ': ' : '') + i.message).join(' · ') : e instanceof Error ? e.message : String(e)
}
export function useStored<T extends string>(key: string, initial: T) {
  const [value, set] = useState<T>(() => { try { return (localStorage.getItem(key) as T) || initial } catch { return initial } })
  return [value, (next: T) => { set(next); try { localStorage.setItem(key, next) } catch { /* optional */ } }] as const
}
export const Problem = ({ error }: { error: string }) => (error ? <p role="alert" className="la-alert">{error}</p> : null)
export const Empty = ({ children }: { children: ReactNode }) => <p className="la-empty">{children}</p>
export function Section({ title, children, more, className = '' }: { title: string; children: ReactNode; more?: ReactNode; className?: string }) {
  return <section className={'la-card ' + className}><header><h2>{title}</h2>{more}</header>{children}</section>
}
/** Calm status words. Tone carries no urgency colour beyond a quiet accent. */
const tones: Record<string, string> = {
  Done: 'done', Completed: 'done', Resolved: 'done', Fulfilled: 'done', Active: 'ok', 'In use': 'ok', Valid: 'ok',
  Waiting: 'wait', Submitted: 'wait', 'Application submitted': 'wait', 'Awaiting issuance': 'wait', Planned: 'plan', 'Planned acquisition': 'plan', Open: 'plan',
  Cancelled: 'quiet', Converted: 'quiet', Replaced: 'quiet', Sold: 'quiet', Donated: 'quiet', Retired: 'quiet', Archived: 'quiet', Lapsed: 'quiet', Ended: 'quiet',
  Blocked: 'care', 'Renewal required': 'care', Expired: 'care', Lost: 'care', 'Under repair': 'care',
}
export const Badge = ({ status }: { status: string }) => (status ? <span className={'la-badge la-' + (tones[status] ?? 'plan')}>{status}</span> : null)

type Set<T> = (v: T) => void
function Field({ label: l, hint, privacy, children }: { label: string; hint?: string; privacy?: boolean; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId()
  return <div className={'la-field' + (privacy ? ' la-private' : '')}><label htmlFor={id}>{l}{privacy && <span className="la-lock"> · private</span>}</label>{children(id, hint ? id + '-hint' : undefined)}{hint && <small id={id + '-hint'}>{hint}</small>}</div>
}
export function Text({ label: l, value, onChange, required, hint, type = 'text', placeholder, privacy, maxLength }: { label: string; value: string; onChange: Set<string>; required?: boolean; hint?: string; type?: string; placeholder?: string; privacy?: boolean; maxLength?: number }) {
  return <Field label={l} hint={hint} privacy={privacy}>{(id, d) => <input id={id} aria-describedby={d} type={type} required={required} value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />}</Field>
}
export function Num({ label: l, value, onChange, min, max, hint, step }: { label: string; value: number | undefined; onChange: Set<number | undefined>; min?: number; max?: number; hint?: string; step?: number }) {
  return <Field label={l} hint={hint}>{(id, d) => <input id={id} aria-describedby={d} type="number" inputMode="decimal" min={min} max={max} step={step ?? 1} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />}</Field>
}
export function Area({ label: l, value, onChange, hint, rows = 3, privacy }: { label: string; value: string; onChange: Set<string>; hint?: string; rows?: number; privacy?: boolean }) {
  return <Field label={l} hint={privacy ? [hint, 'Private: left out of prints and exports unless you include it.'].filter(Boolean).join(' ') : hint} privacy={privacy}>{(id, d) => <textarea id={id} aria-describedby={d} rows={rows} value={value} dir="auto" onChange={(e) => onChange(e.target.value)} />}</Field>
}
/** Exact (date picker) or approximate (YYYY, YYYY-MM, YYYY-MM-DD). Empty means unknown. */
export function When({ label: l, value, onChange, exact, hint }: { label: string; value: string; onChange: Set<string>; exact?: boolean; hint?: string }) {
  return exact ? <Text label={l} type="date" value={value} onChange={onChange} hint={hint} /> : <Text label={l} value={value} onChange={onChange} placeholder="YYYY, YYYY-MM or YYYY-MM-DD" hint={hint ?? 'Approximate dates are kept as written. Leave empty if unknown.'} />
}
export function Pick<T extends string>({ label: l, value, options, onChange, hint }: { label: string; value: T; options: readonly T[]; onChange: Set<T>; hint?: string }) {
  return <Field label={l} hint={hint}>{(id, d) => <select id={id} aria-describedby={d} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>}</Field>
}
export function Flag({ label: l, value, onChange }: { label: string; value: boolean; onChange: Set<boolean> }) {
  return <label className="la-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {l}</label>
}
export function List({ label: l, value, onChange, hint }: { label: string; value: string[]; onChange: Set<string[]>; hint?: string }) {
  const [text, setText] = useState(value.join(', '))
  return <Field label={l} hint={hint ?? 'Separate with commas.'}>{(id, d) => <input id={id} aria-describedby={d} value={text} onChange={(e) => { setText(e.target.value); onChange([...new Set(e.target.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))]) }} />}</Field>
}
/** A masked reference: at most the last four characters. */
export const Mask = ({ value, onChange, label: l = 'Last four characters (optional)' }: { value: string; onChange: Set<string>; label?: string }) =>
  <Text label={l} value={value} maxLength={4} onChange={(v) => onChange(v.replace(/[^A-Za-z0-9]/g, '').slice(0, 4))} hint="Never the full number. Enough to tell two documents apart." privacy />

export type Tick = { id: string; text: string; done: boolean }
export function Ticks({ legend, value, onChange, placeholder = 'Add a step' }: { legend: string; value: Tick[]; onChange: Set<Tick[]>; placeholder?: string }) {
  const [text, setText] = useState('')
  const add = () => { if (text.trim()) { onChange([...value, { id: crypto.randomUUID(), text: text.trim(), done: false }]); setText('') } }
  return (
    <fieldset className="la-rows">
      <legend>{legend}</legend>
      {value.length > 0 && <ul className="la-ticks">{value.map((t) => <li key={t.id}><label className="la-check"><input type="checkbox" checked={t.done} onChange={(e) => onChange(value.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)))} /> {t.text}</label><button type="button" aria-label={'Remove ' + t.text} onClick={() => onChange(value.filter((x) => x.id !== t.id))}>×</button></li>)}</ul>}
      <div className="la-row"><input aria-label={legend + ': new step'} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><button type="button" onClick={add}>Add</button></div>
    </fieldset>
  )
}

/** Choose Inner Circle people by canonical ID. Their details stay in Inner Circle. */
export function PeoplePick({ label: l, value, onChange }: { label: string; value: string[]; onChange: Set<string[]> }) {
  const { db } = useAdmin()
  const [q, setQ] = useState('')
  const chosen = useLiveQuery(() => db.rows('circlePeople').bulkGet(value), [db, value.join()])
  const options = useLiveQuery(async () => {
    const t = words(q)
    if (!t.length) return []
    return db.rows('circlePeople').where('terms').startsWith(t[0]).distinct().filter((p) => !value.includes(p.id) && !p.archived && t.every((w) => p.terms.some((x) => x.startsWith(w)))).limit(8).toArray()
  }, [db, q, value.join()])
  return (
    <fieldset className="la-pick">
      <legend>{l}</legend>
      {value.map((id, i) => <span key={id} className="la-chip">{chosen?.[i] ? <Link to={'/atlas/circle/people/' + id}>{chosen[i]!.preferredName || chosen[i]!.displayName}</Link> : 'Unavailable person'}<button type="button" aria-label="Remove person" onClick={() => onChange(value.filter((x) => x !== id))}>×</button></span>)}
      <input aria-label={'Find ' + l.toLowerCase() + ' in Inner Circle'} placeholder="Type a name from Inner Circle…" value={q} onChange={(e) => setQ(e.target.value)} />
      {options?.map((p) => <button type="button" className="la-option" key={p.id} onClick={() => { onChange([...value, p.id]); setQ('') }}>＋ {p.displayName}</button>)}
      {q && options && !options.length && <small>No one by that name in Inner Circle.</small>}
    </fieldset>
  )
}

/** Choose Life Admin records of one kind. */
export function RecordPick({ label: l, store, value, onChange, multi = true, filter }: { label: string; store: Exclude<AdminKey, 'adminReminders'>; value: string[]; onChange: Set<string[]>; multi?: boolean; filter?: (r: Admin) => boolean }) {
  const { db } = useAdmin()
  const [q, setQ] = useState('')
  const chosen = useLiveQuery(() => db.rows(store).bulkGet(value), [db, store, value.join()])
  const options = useLiveQuery(async () => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return db.rows(store).orderBy('updated').reverse().filter((r) => !value.includes(r.id) && !(r as { archived?: boolean }).archived && label(store, r as Admin).toLowerCase().includes(needle) && (!filter || filter(r as Admin))).limit(8).toArray()
  }, [db, store, q, value.join()])
  return (
    <fieldset className="la-pick">
      <legend>{l}</legend>
      {value.map((id, i) => <span key={id} className="la-chip">{chosen?.[i] ? <Link to={href(slugOf(store) + '/' + id)}>{label(store, chosen[i] as Admin)}</Link> : 'Unavailable record'}<button type="button" aria-label={'Unlink from ' + l.toLowerCase()} onClick={() => onChange(value.filter((x) => x !== id))}>×</button></span>)}
      {(multi || !value.length) && <input aria-label={'Find ' + l.toLowerCase()} placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />}
      {options?.map((r) => <button type="button" className="la-option" key={r.id} onClick={() => { onChange(multi ? [...value, r.id] : [r.id]); setQ('') }}>＋ {label(store, r as Admin)}</button>)}
    </fieldset>
  )
}

/** Link MoneyOS transactions by ID. Amounts, accounts and balances stay in MoneyOS. */
export function MoneyLinks({ legend = 'Linked MoneyOS transactions', value, onChange, note }: { legend?: string; value: string[]; onChange: Set<string[]>; note?: string }) {
  const { db } = useAdmin()
  const [q, setQ] = useState('')
  const linked = useLiveQuery(() => linkedTransactions(db, value), [db, value.join()])
  const options = useLiveQuery(async () => (q.trim() ? db.rows('moneyTransactions').orderBy('date').reverse().filter((t) => !value.includes(t.id) && (t.date.includes(q.trim()) || (t.payee ?? '').toLowerCase().includes(q.trim().toLowerCase()))).limit(8).toArray() : []), [db, q, value.join()])
  return (
    <fieldset className="la-pick"><legend>{legend}</legend>
      <p className="la-note">{note ?? 'Link what MoneyOS already records. Nothing financial is copied or created here.'}</p>
      {linked?.map((t) => <span key={t.id} className="la-chip"><Link to={'/atlas/money/ledger/' + t.id}>{t.date}{t.payee ? ' · ' + t.payee : ''} · {t.status}</Link><button type="button" aria-label="Unlink transaction" onClick={() => onChange(value.filter((x) => x !== t.id))}>×</button></span>)}
      {value.length > (linked?.length ?? 0) && <small>Some linked transactions are unavailable.</small>}
      <input aria-label={'Find a MoneyOS transaction for ' + legend.toLowerCase()} placeholder="Search by date (YYYY-MM-DD) or payee" value={q} onChange={(e) => setQ(e.target.value)} />
      {options?.map((t) => <button type="button" className="la-option" key={t.id} onClick={() => { onChange([...value, t.id]); setQ('') }}>＋ {t.date}{t.payee ? ' · ' + t.payee : ''}</button>)}
    </fieldset>
  )
}

/** One record in another world, chosen by search. Only its ID is kept. */
export function OnePick({ legend, table, value, onChange, filter }: { legend: string; table: AdminRefTable; value?: string; onChange: (v: string | null) => void; filter?: (r: Record<string, unknown>) => boolean }) {
  const { db } = useAdmin()
  const [q, setQ] = useState('')
  const current = useLiveQuery(async () => (value ? ((await db.table(table).get(value)) as Record<string, unknown> | undefined) ?? null : null), [db, table, value])
  const options = useLiveQuery(async (): Promise<Record<string, unknown>[]> => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return db.table(table).filter((r: Record<string, unknown>) => refLabel(table, r).toLowerCase().includes(needle) && (!filter || filter(r))).limit(8).toArray()
  }, [db, table, q])
  return (
    <fieldset className="la-pick"><legend>{legend}</legend>
      {value && <span className="la-chip">{current ? <Link to={refTargets[table].path + (table === 'moneyPolicies' ? '' : value)}>{refLabel(table, current)}</Link> : 'Unavailable record'}<button type="button" aria-label={'Unlink ' + legend.toLowerCase()} onClick={() => onChange(null)}>×</button></span>}
      {!value && <input aria-label={'Find ' + legend.toLowerCase()} placeholder={'Search ' + refTargets[table].label} value={q} onChange={(e) => setQ(e.target.value)} />}
      {options?.map((r) => <button type="button" className="la-option" key={String(r.id)} onClick={() => { onChange(String(r.id)); setQ('') }}>＋ {refLabel(table, r)}</button>)}
    </fieldset>
  )
}

export type Ref = { table: AdminRefTable; id: string }
export function Refs({ value, onChange, tables = adminRefTables, legend = 'Connected across Atlas' }: { value: Ref[]; onChange: Set<Ref[]>; tables?: readonly AdminRefTable[]; legend?: string }) {
  const { db } = useAdmin()
  const [table, setTable] = useState<AdminRefTable>(tables[0])
  const [q, setQ] = useState('')
  const resolved = useLiveQuery(() => resolve(db, value), [db, JSON.stringify(value)])
  const options = useLiveQuery(async (): Promise<Record<string, unknown>[]> => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return db.table(table).filter((r: Record<string, unknown>) => !value.some((v) => v.table === table && v.id === r.id) && refLabel(table, r).toLowerCase().includes(needle)).limit(8).toArray()
  }, [db, table, q, JSON.stringify(value)])
  return (
    <fieldset className="la-pick">
      <legend>{legend}</legend>
      {value.map((ref, i) => {
        const r = resolved?.[i]
        return <span key={ref.table + ref.id} className="la-chip">{r ? <Link to={r.href}>{refTargets[ref.table].label}: {r.label}</Link> : refTargets[ref.table].label + ': unavailable'}<button type="button" aria-label="Remove link" onClick={() => onChange(value.filter((v) => !(v.table === ref.table && v.id === ref.id)))}>×</button></span>
      })}
      <div className="la-row">
        <select aria-label="World to link from" value={table} onChange={(e) => { setTable(e.target.value as AdminRefTable); setQ('') }}>{tables.map((t) => <option key={t} value={t}>{refTargets[t].label}</option>)}</select>
        <input aria-label="Find a record to link" placeholder="Find a record to link" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {options?.map((r) => <button type="button" className="la-option" key={String(r.id)} onClick={() => { onChange([...value, { table, id: String(r.id) }]); setQ('') }}>＋ {refLabel(table, r)}</button>)}
    </fieldset>
  )
}

/** A photograph from Memory Lane, read from the existing attachment store. */
export function Thumb({ id, alt, full }: { id?: string; alt: string; full?: boolean }) {
  const { db } = useAdmin()
  const url = usePicture(db, id ? pictureKey('memory', id) : undefined, !full)
  return url ? <img className="la-photo" src={url} alt={alt} /> : null
}
