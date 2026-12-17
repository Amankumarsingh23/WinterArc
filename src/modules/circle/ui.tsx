import { createContext, useContext, useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import type { World } from '../../core/practice-ui'
import { circleRefTables, words, type CircleRefTable } from '../../core/circle-schema'
import { pictureKey } from '../../core/attachment-record'
import { usePicture } from '../../core/attachments'
import { link, personName, refLabel, refTargets, resolve, root, type Person } from './repository'

export const layouts = ['Living Room', 'Constellation', 'Compact'] as const
export type Layout = (typeof layouts)[number]
export type CircleWorld = World & { layout: Layout }
export const CircleContext = createContext<CircleWorld | null>(null)
export const useCircle = () => useContext(CircleContext)!
export const href = (path = '') => root + (path ? '/' + path : '')

export function message(e: unknown) {
  return e instanceof ZodError ? e.issues.map((i) => (i.path.length ? i.path.join('.') + ': ' : '') + i.message).join(' · ') : e instanceof Error ? e.message : String(e)
}
export function useStored<T extends string>(key: string, initial: T) {
  const [value, set] = useState<T>(() => { try { return (localStorage.getItem(key) as T) || initial } catch { return initial } })
  return [value, (next: T) => { set(next); try { localStorage.setItem(key, next) } catch { /* optional */ } }] as const
}
export const Problem = ({ error }: { error: string }) => (error ? <p role="alert" className="ic-alert">{error}</p> : null)
export const Empty = ({ children }: { children: ReactNode }) => <p className="ic-empty">{children}</p>
export function Section({ title, children, more, className = '' }: { title: string; children: ReactNode; more?: ReactNode; className?: string }) {
  return <section className={'ic-card ' + className}><header><h2>{title}</h2>{more}</header>{children}</section>
}

type Set<T> = (v: T) => void
function Field({ label: l, hint, privacy, children }: { label: string; hint?: string; privacy?: boolean; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId()
  return <div className={'ic-field' + (privacy ? ' ic-private' : '')}><label htmlFor={id}>{l}{privacy && <span className="ic-lock" aria-hidden="true"> · private</span>}</label>{children(id, hint ? id + '-hint' : undefined)}{hint && <small id={id + '-hint'}>{hint}</small>}</div>
}
export function Text({ label: l, value, onChange, required, hint, type = 'text', placeholder, lang }: { label: string; value: string; onChange: Set<string>; required?: boolean; hint?: string; type?: string; placeholder?: string; lang?: string }) {
  return <Field label={l} hint={hint}>{(id, d) => <input id={id} aria-describedby={d} type={type} required={required} value={value} placeholder={placeholder} lang={lang} onChange={(e) => onChange(e.target.value)} />}</Field>
}
export function Num({ label: l, value, onChange, min, max, hint }: { label: string; value: number | undefined; onChange: Set<number | undefined>; min?: number; max?: number; hint?: string }) {
  return <Field label={l} hint={hint}>{(id, d) => <input id={id} aria-describedby={d} type="number" inputMode="numeric" min={min} max={max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Math.round(Number(e.target.value)))} />}</Field>
}
export function Area({ label: l, value, onChange, hint, rows = 3, privacy, lang }: { label: string; value: string; onChange: Set<string>; hint?: string; rows?: number; privacy?: boolean; lang?: string }) {
  return <Field label={l} hint={privacy ? [hint, 'Private: left out of books, cards and shared outputs unless you include it.'].filter(Boolean).join(' ') : hint} privacy={privacy}>{(id, d) => <textarea id={id} aria-describedby={d} rows={rows} value={value} lang={lang} onChange={(e) => onChange(e.target.value)} />}</Field>
}
export function When({ label: l, value, onChange, exact }: { label: string; value: string; onChange: Set<string>; exact?: boolean }) {
  return exact ? <Text label={l} type="date" value={value} onChange={onChange} /> : <Text label={l} value={value} onChange={onChange} placeholder="YYYY, YYYY-MM or YYYY-MM-DD" hint="Approximate dates are kept exactly as written." />
}
export function Pick<T extends string>({ label: l, value, options, onChange, hint }: { label: string; value: T; options: readonly T[]; onChange: Set<T>; hint?: string }) {
  return <Field label={l} hint={hint}>{(id, d) => <select id={id} aria-describedby={d} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>}</Field>
}
export function Flag({ label: l, value, onChange }: { label: string; value: boolean; onChange: Set<boolean> }) {
  return <label className="ic-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {l}</label>
}
export function List({ label: l, value, onChange, hint }: { label: string; value: string[]; onChange: Set<string[]>; hint?: string }) {
  const [text, setText] = useState(value.join(', '))
  return <Field label={l} hint={hint ?? 'Separate with commas.'}>{(id, d) => <input id={id} aria-describedby={d} value={text} onChange={(e) => { setText(e.target.value); onChange([...new Set(e.target.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))]) }} />}</Field>
}

/** A photograph from Memory Lane, read from the existing attachment store. */
export function Thumb({ id, alt, full }: { id?: string; alt: string; full?: boolean }) {
  const { db } = useCircle()
  const url = usePicture(db, id ? pictureKey('memory', id) : undefined, !full)
  return url ? <img className="ic-photo" src={url} alt={alt} /> : <span className="ic-photo ic-photo-empty" aria-hidden="true" />
}
export function Initials({ person }: { person: Pick<Person, 'displayName' | 'preferredName' | 'photoId'> }) {
  const letters = personName(person).split(/\s+/).map((w) => [...w][0] ?? '').join('').slice(0, 2)
  return person.photoId ? <Thumb id={person.photoId} alt={'Photograph of ' + personName(person)} /> : <span className="ic-initials" aria-hidden="true">{letters}</span>
}

/** Choose people by canonical ID. Search uses the indexed name terms. */
export function PeoplePick({ label: l, value, onChange, multi = true }: { label: string; value: string[]; onChange: Set<string[]>; multi?: boolean }) {
  const { db } = useCircle()
  const [q, setQ] = useState('')
  const chosen = useLiveQuery(() => db.rows('circlePeople').bulkGet(value), [db, value.join()])
  const options = useLiveQuery(async () => {
    const t = words(q)
    if (!t.length) return []
    return db.rows('circlePeople').where('terms').startsWith(t[0]).distinct().filter((p) => !value.includes(p.id) && !p.archived && t.every((w) => p.terms.some((x) => x.startsWith(w)))).limit(8).toArray()
  }, [db, q, value.join()])
  return (
    <fieldset className="ic-pick">
      <legend>{l}</legend>
      {value.map((id, i) => <span key={id} className="ic-chip">{chosen?.[i] ? personName(chosen[i]!) : 'Unavailable person'}<button type="button" aria-label={'Remove ' + (chosen?.[i] ? personName(chosen[i]!) : id)} onClick={() => onChange(value.filter((x) => x !== id))}>×</button></span>)}
      {(multi || !value.length) && <input aria-label={'Find ' + l.toLowerCase()} placeholder="Type a name…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {options?.map((p) => <button type="button" className="ic-option" key={p.id} onClick={() => { onChange(multi ? [...value, p.id] : [p.id]); setQ('') }}>＋ {p.displayName}{p.preferredName ? ' (' + p.preferredName + ')' : ''}</button>)}
      {q && options && !options.length && <small>No one by that name. <Link to={href('people/new?name=' + encodeURIComponent(q))}>Add them</Link></small>}
    </fieldset>
  )
}

export type Ref = { table: CircleRefTable; id: string }
/** Search one world for a record to reference. Nothing is copied. */
export function useFind(table: CircleRefTable, q: string, exclude: Ref[]) {
  const { db } = useCircle()
  return useLiveQuery(async (): Promise<Record<string, unknown>[]> => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return db.table(table).filter((r: Record<string, unknown>) => !exclude.some((v) => v.table === table && v.id === r.id) && refLabel(table, r).toLowerCase().includes(needle)).limit(8).toArray()
  }, [db, table, q, JSON.stringify(exclude)])
}
export function Refs({ value, onChange, tables = circleRefTables, legend = 'Connected across Atlas' }: { value: Ref[]; onChange: Set<Ref[]>; tables?: readonly CircleRefTable[]; legend?: string }) {
  const { db } = useCircle()
  const [table, setTable] = useState<CircleRefTable>(tables[0])
  const [q, setQ] = useState('')
  const resolved = useLiveQuery(() => resolve(db, value), [db, JSON.stringify(value)])
  const options = useFind(table, q, value)
  return (
    <fieldset className="ic-pick">
      <legend>{legend}</legend>
      {value.map((ref, i) => {
        const r = resolved?.[i]
        return <span key={ref.table + ref.id} className="ic-chip">{r ? <Link to={r.href}>{refTargets[ref.table].label}: {r.label}</Link> : refTargets[ref.table].label + ': unavailable'}<button type="button" aria-label="Remove link" onClick={() => onChange(value.filter((v) => !(v.table === ref.table && v.id === ref.id)))}>×</button></span>
      })}
      <div className="ic-row">
        <select aria-label="World" value={table} onChange={(e) => { setTable(e.target.value as CircleRefTable); setQ('') }}>{tables.map((t) => <option key={t} value={t}>{refTargets[t].label}</option>)}</select>
        <input aria-label="Find a record to link" placeholder="Find a record to link" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {options?.map((r) => <button type="button" className="ic-option" key={String(r.id)} onClick={() => { onChange([...value, { table, id: String(r.id) }]); setQ('') }}>＋ {refLabel(table, r)}</button>)}
    </fieldset>
  )
}

/** Adds a record from another world to one or more people's shared history. */
export function ShareFinder({ people, tables = circleRefTables, onDone }: { people: string[]; tables?: readonly CircleRefTable[]; onDone?: (n: number) => void }) {
  const { db } = useCircle()
  const [table, setTable] = useState<CircleRefTable>(tables[0])
  const [q, setQ] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const options = useFind(table, q, [])
  return (
    <fieldset className="ic-pick ic-share">
      <legend>Add a shared experience</legend>
      <p className="ic-note">Choose a photograph, journey, chapter, letter or other record you already keep. It stays where it is; this person’s story points to it.</p>
      <div className="ic-row">
        <select aria-label="From world" value={table} onChange={(e) => { setTable(e.target.value as CircleRefTable); setQ('') }}>{tables.map((t) => <option key={t} value={t}>{refTargets[t].label}</option>)}</select>
        <input aria-label="Find a shared experience" placeholder="Search that world" value={q} onChange={(e) => setQ(e.target.value)} />
        <input aria-label="Note for this link (optional)" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {options?.map((r) => <button type="button" className="ic-option" key={String(r.id)} onClick={async () => {
        setError('')
        try { const n = await link(db, people, table, String(r.id), note); setDone(n ? 'Added to the shared story.' : 'Already part of the story.'); setQ(''); setNote(''); onDone?.(n) } catch (e) { setError(message(e)) }
      }}>＋ {refLabel(table, r)}</button>)}
      <Problem error={error} />
      {done && <p role="status" className="ic-saved">{done}</p>}
    </fieldset>
  )
}

export function PeopleNames({ ids, hidePrivate }: { ids: string[]; hidePrivate?: boolean }) {
  const { db } = useCircle()
  const rows = useLiveQuery(() => db.rows('circlePeople').bulkGet(ids), [db, ids.join()])
  if (!rows) return null
  const shown = rows.filter((p) => p && !(hidePrivate && p.visibility !== 'Normal')) as Person[]
  return <>{shown.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<Link to={href('people/' + p.id)}>{personName(p)}</Link></span>)}</>
}
