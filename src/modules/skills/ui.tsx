import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import type { Row, WinterDB } from '../../core/database'
import { stampRow } from '../../core/identity'
import { referenceKinds } from '../../core/skill-schema'
import { findConcepts, stage } from './repository'

export const root = '/atlas/skills'
export const conceptUrl = (id: string) =>
  root + '/concepts/' + encodeURIComponent(id)
export type Context = { db: WinterDB; today: string; prefs?: Row<'settings'> }
export const val = (f: FormData, name: string) =>
  String(f.get(name) ?? '').trim()
export const optional = (f: FormData, name: string) => val(f, name) || undefined
export const lines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
export const unique = (value: string) => [...new Set(lines(value))]
export const stamp = (row?: { id: string; created: string }) =>
  stampRow(row?.id, row?.created)
export type Reference = NonNullable<Row<'skills'>['resources']>[number]

export function Form({
  children,
  save,
  label = 'Save',
}: {
  children: ReactNode
  save: (data: FormData) => Promise<void>
  label?: string
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <form
      className="sku-form"
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setError('')
        setMessage('')
        setBusy(true)
        try {
          await save(data)
          setMessage('Saved')
        } catch (problem) {
          setError(
            problem instanceof Error ? problem.message : 'Could not save.',
          )
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      <div className="sku-actions">
        <button disabled={busy}>{busy ? 'Saving…' : label}</button>
        <span role="status">{message}</span>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

export function Input({
  name,
  label,
  value,
  type = 'text',
  required = false,
}: {
  name: string
  label: string
  value?: string | number
  type?: string
  required?: boolean
}) {
  return (
    <label>
      {label}
      <input name={name} type={type} defaultValue={value} required={required} />
    </label>
  )
}

export function Area({
  name,
  label,
  value,
}: {
  name: string
  label: string
  value?: string
}) {
  return (
    <label>
      {label}
      <textarea name={name} defaultValue={value} rows={3} />
    </label>
  )
}

export function Choice({
  name,
  label,
  value,
  options,
  empty,
}: {
  name: string
  label: string
  value?: string
  options: readonly (string | { id: string; label: string })[]
  empty?: string
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {empty && <option value="">{empty}</option>}
        {options.map((item) =>
          typeof item === 'string' ? (
            <option key={item}>{item}</option>
          ) : (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ),
        )}
      </select>
    </label>
  )
}

export function Pager({
  page,
  more,
  set,
}: {
  page: number
  more: boolean
  set: (page: number) => void
}) {
  return (
    <div className="sku-actions">
      <button type="button" disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      <span>Page {page + 1}</span>
      <button type="button" disabled={!more} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  )
}

export function ConceptPicker({
  db,
  name,
  label,
  initial = [],
  single,
  exclude,
}: {
  db: WinterDB
  name: string
  label: string
  initial?: string[]
  single?: boolean
  exclude?: string
}) {
  const [selected, set] = useState(initial)
  const [query, search] = useState('')
  const results = useLiveQuery(
    async () => (query.trim() ? findConcepts(db, query) : Promise.resolve([])),
    [db, query],
    [],
  )
  const attached = useLiveQuery(
    () => db.rows('skills').bulkGet(selected),
    [db, selected],
    [],
  )
  return (
    <fieldset>
      <legend>{label}</legend>
      {selected.map((id, index) => (
        <div className="sku-actions" key={id}>
          <input type="hidden" name={name} value={id} />
          <span>{attached[index]?.name ?? 'Selected concept'}</span>
          <button
            type="button"
            onClick={() => set(selected.filter((item) => item !== id))}
          >
            Remove
          </button>
        </div>
      ))}
      <label>
        Search {label.toLowerCase()}
        <input value={query} onChange={(e) => search(e.target.value)} />
      </label>
      {query && (
        <ul className="sku-list">
          {results
            .slice(0, 12)
            .filter((row) => row.id !== exclude && !selected.includes(row.id))
            .map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => {
                    set(single ? [row.id] : [...selected, row.id])
                    search('')
                  }}
                >
                  {row.name} · {stage(row)}
                </button>
              </li>
            ))}
        </ul>
      )}
    </fieldset>
  )
}

export function conceptIds(f: FormData, name = 'conceptIds') {
  return f.getAll(name).map(String)
}

const referenceNames: Record<Reference['kind'], string> = {
  books: 'Book',
  chapters: 'Chapter',
  reading: 'Reading session',
  dsa: 'DSA record',
  link: 'External URL',
  material: 'Practice material',
}

export function Resources({
  db,
  initial = [],
}: {
  db: WinterDB
  initial?: Reference[]
}) {
  const [type, setType] = useState<Reference['kind']>('books')
  const [current, setCurrent] = useState('')
  const [items, set] = useState(initial)
  const [page, setPage] = useState(0)
  const entries = useLiveQuery(
    async () => {
      if (type === 'link' || type === 'material') return []
      return (
        await db
          .rows(type)
          .offset(page * 20)
          .limit(21)
          .toArray()
      ).map((row) => ({
        id: row.id,
        label:
          ('title' in row && row.title) ||
          ('date' in row && row.date) ||
          'Record',
      }))
    },
    [db, type, page],
    [],
  )
  function add() {
    const value = current.trim()
    if (!value || (type === 'link' && !/^https?:\/\/[^\s]+$/i.test(value)))
      return
    if (!items.some((item) => item.kind === type && item.value === value))
      set([...items, { kind: type, value }])
    setCurrent('')
  }
  return (
    <fieldset>
      <legend>Resources and references</legend>
      {items.map((item, index) => (
        <div className="sku-actions" key={JSON.stringify(item)}>
          <input type="hidden" name="references" value={JSON.stringify(item)} />
          <Resource db={db} item={item} />
          <button
            type="button"
            onClick={() => set(items.filter((_, i) => i !== index))}
          >
            Remove
          </button>
        </div>
      ))}
      <label>
        Resource type
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as Reference['kind'])
            setCurrent('')
            setPage(0)
          }}
        >
          {referenceKinds.map((kind) => (
            <option value={kind} key={kind}>
              {referenceNames[kind]}
            </option>
          ))}
        </select>
      </label>
      {type === 'link' || type === 'material' ? (
        <label>
          {referenceNames[type]}
          <input
            type={type === 'link' ? 'url' : 'text'}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
      ) : (
        <label>
          Choose {referenceNames[type].toLowerCase()}
          <select value={current} onChange={(e) => setCurrent(e.target.value)}>
            <option value="">Select a record</option>
            {entries.slice(0, 20).map((row) => (
              <option key={row.id} value={row.id}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {(page > 0 || entries.length > 20) && (
        <Pager
          page={page}
          more={entries.length > 20}
          set={(value) => {
            setPage(value)
            setCurrent('')
          }}
        />
      )}
      <button type="button" onClick={add} disabled={!current}>
        Add resource
      </button>
    </fieldset>
  )
}

export function references(f: FormData): Reference[] {
  return f
    .getAll('references')
    .map((value) => JSON.parse(String(value)) as Reference)
}

export function Resource({ db, item }: { db: WinterDB; item: Reference }) {
  const source = useLiveQuery(
    async () =>
      item.kind === 'material' || item.kind === 'link'
        ? Promise.resolve(null)
        : db.rows(item.kind).get(item.value),
    [db, item.kind, item.value],
    null,
  )
  if (item.kind === 'link' && /^https?:\/\//i.test(item.value))
    return (
      <a href={item.value} target="_blank" rel="noreferrer">
        {item.value}
      </a>
    )
  if (item.kind === 'material') return <span>{item.value}</span>
  if (!source)
    return <span>{referenceNames[item.kind]} · source unavailable</span>
  const label =
    ('title' in source && source.title) ||
    ('date' in source && source.date) ||
    referenceNames[item.kind]
  if (item.kind === 'books')
    return (
      <Link to={'/atlas/library/book/' + encodeURIComponent(source.id)}>
        {label}
      </Link>
    )
  if ('bookId' in source)
    return (
      <Link to={'/atlas/library/book/' + encodeURIComponent(source.bookId)}>
        {label}
      </Link>
    )
  return <span>{label}</span>
}

export function usePage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(0, Number(params.get('page')) || 0)
  return [page, (value: number) => setParams({ page: String(value) })] as const
}
