import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, NavLink } from 'react-router-dom'
import { workspace } from './workspace'
import { isDemoWorkspace } from './workspace-identity'
import { localDay } from './date-label'
import { stampRow } from './identity'
import type { Row, WinterDB } from './database'
import { openCommandPalette } from '../atlas/command-trigger'
import './practice-world.css'

export const arcsRoot = '/atlas/arcs'
export const dsaRoot = '/atlas/dsa'
export type World = ReturnType<typeof useWorld>
export function useWorld() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const data = useLiveQuery(
    async () => ({
      prefs: await db.rows('settings').get('preferences'),
      arcs: await db.rows('arcs').orderBy('start').reverse().toArray(),
    }),
    [db],
  )
  const zone =
    data?.prefs?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  return {
    db,
    demo,
    arcs: data?.arcs ?? [],
    prefs: data?.prefs,
    today: localDay(zone),
    zone,
  }
}
export const val = (f: FormData, name: string) =>
  String(f.get(name) ?? '').trim()
export const opt = (f: FormData, name: string) => val(f, name) || undefined
export const num = (f: FormData, name: string) =>
  opt(f, name) === undefined ? undefined : Number(val(f, name))
export const lines = (value: string) => [
  ...new Set(
    value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
]
export const selected = (f: FormData, name: string) => [
  ...new Set(f.getAll(name).map(String)),
]
export const stamp = (row?: { id: string; created: string }) =>
  stampRow(row?.id, row?.created)
export const arcOptions = (arcs: Row<'arcs'>[]) => [
  { id: '', label: 'Lifetime · no arc' },
  ...arcs.map((row) => ({ id: row.id, label: row.name })),
]

export function Frame({
  children,
  path,
  legacy,
  rooms,
  demo,
}: {
  children: ReactNode
  path: string
  legacy: [string, string]
  rooms: [string, string][]
  demo: boolean
}) {
  return (
    <div className={'pw ' + (path === dsaRoot ? 'pw-dsa' : 'pw-arcs')}>
      <header className="pw-nav">
        <div>
          <Link to="/atlas">Atlas</Link>
          <Link to={legacy[0]}>{legacy[1]}</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label={path === dsaRoot ? 'Algorithm Workshop' : 'Arcs'}>
          {rooms.map(([slug, label]) => (
            <NavLink key={slug} to={path + slug} end={!slug}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main>
        {demo && <p>Demo workspace</p>}
        {children}
      </main>
    </div>
  )
}

export function Form({
  children,
  action,
  label = 'Save',
}: {
  children: ReactNode
  action: (data: FormData, submitter?: HTMLElement | null) => Promise<unknown>
  label?: string
}) {
  const [status, set] = useState('')
  const [busy, pending] = useState(false)
  return (
    <form
      className="pw-form"
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        if (busy) return
        pending(true)
        set('')
        try {
          await action(data, (event.nativeEvent as SubmitEvent).submitter)
          set('Saved')
        } catch (error) {
          set(error instanceof Error ? error.message : 'Could not save.')
        } finally {
          pending(false)
        }
      }}
    >
      {children}
      <div className="pw-actions">
        <button disabled={busy}>{busy ? 'Saving…' : label}</button>
      </div>
      {status && <p role={status === 'Saved' ? 'status' : 'alert'}>{status}</p>}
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
      <textarea name={name} rows={3} maxLength={20000} defaultValue={value} />
    </label>
  )
}
export function Choice({
  name,
  label,
  value,
  options,
}: {
  name: string
  label: string
  value?: string
  options: readonly (string | { id: string; label: string })[]
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {options.map((item) =>
          typeof item === 'string' ? (
            <option key={item}>{item}</option>
          ) : (
            <option value={item.id} key={item.id}>
              {item.label}
            </option>
          ),
        )}
      </select>
    </label>
  )
}
export function Check({
  name,
  label,
  value,
}: {
  name: string
  label: string
  value?: boolean
}) {
  return (
    <label className="pw-check">
      <input type="checkbox" name={name} defaultChecked={value} /> {label}
    </label>
  )
}
export function Pager({
  page,
  set,
  more,
}: {
  page: number
  set: (value: number) => void
  more: boolean
}) {
  return (
    <div className="pw-actions">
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
export function Picker({
  db,
  table,
  name,
  label,
  initial = [],
  single,
}: {
  db: WinterDB
  table:
    | 'problems'
    | 'patterns'
    | 'skills'
    | 'expeditions'
    | 'practiceContests'
    | 'practiceRoadmaps'
    | 'memories'
    | 'books'
    | 'media'
  name: string
  label: string
  initial?: string[]
  single?: boolean
}) {
  const [ids, set] = useState(initial)
  const [query, search] = useState('')
  const nameOf = (row: Row<typeof table>) =>
    'name' in row
      ? row.name
      : 'title' in row
        ? row.title
        : row.caption || row.date
  const rows = useLiveQuery(
    async () =>
      query.trim()
        ? db
            .rows(table)
            .filter(
              (row) =>
                nameOf(row)
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()) &&
                !ids.includes(row.id),
            )
            .limit(12)
            .toArray()
        : [],
    [db, table, query, ids],
    [],
  )
  const stored = useLiveQuery(
    () => db.rows(table).bulkGet(ids),
    [db, table, ids],
    [],
  )
  return (
    <fieldset>
      <legend>{label}</legend>
      {ids.map((id, i) => (
        <div className="pw-actions" key={id}>
          <input type="hidden" name={name} value={id} />
          <span>{stored[i] ? nameOf(stored[i]!) : 'Selected record'}</span>
          <button
            type="button"
            onClick={() => set(ids.filter((item) => item !== id))}
          >
            Remove
          </button>
        </div>
      ))}
      <label>
        Find {label.toLowerCase()}
        <input value={query} onChange={(e) => search(e.target.value)} />
      </label>
      {query && (
        <ul className="pw-list">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => {
                  set(single ? [row.id] : [...ids, row.id])
                  search('')
                }}
              >
                {nameOf(row)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
export function Artwork({
  workshop = false,
  theme,
}: {
  workshop?: boolean
  theme?: string
}) {
  const banner =
    (
      {
        Winter: '#577c99',
        Fitness: '#7b7044',
        Learning: '#6b628e',
        Career: '#407a75',
        Creative: '#976581',
        Graduation: '#a07842',
        Adventure: '#66824a',
      } as Record<string, string>
    )[theme ?? ''] ?? '#9e5e45'
  return (
    <svg className="pw-art" viewBox="0 0 520 250" aria-hidden="true">
      {workshop ? (
        <>
          <defs>
            <pattern
              id="workshop-grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M24 0H0V24"
                fill="none"
                stroke="#527a9b"
                strokeWidth=".8"
              />
            </pattern>
          </defs>
          <rect
            x="18"
            y="10"
            width="484"
            height="230"
            rx="8"
            fill="url(#workshop-grid)"
            stroke="#7194ad"
          />
          <path
            d="m84 176 83-80 90 42 89-78 88 64m-177 14 89 55 88-69M167 96l13 90 77-48"
            fill="none"
            stroke="#c8a66b"
            strokeWidth="2"
          />
          {[
            [84, 176],
            [167, 96],
            [257, 138],
            [346, 60],
            [434, 124],
            [346, 193],
            [180, 186],
          ].map(([x, y], i) => (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r="12"
                fill="#202b36"
                stroke="#c8a66b"
                strokeWidth="2"
              />
              <circle cx={x} cy={y} r="4" fill="#eee8da" />
            </g>
          ))}
        </>
      ) : (
        <>
          <rect x="20" y="20" width="480" height="210" rx="7" fill="#e7d9b8" />
          <path
            d="M20 163q82-60 142 2l83-91 74 97 57-63 124 89v33H20"
            fill="#94a184"
          />
          <path d="M20 183q105-43 213-7t267 15v39H20" fill="#73856f" />
          <path
            d="M258 229q-43-49 8-76t4-51"
            fill="none"
            stroke="#f4e5bf"
            strokeWidth="4"
            strokeDasharray="6 7"
          />
          <path
            d="M350 52v124m0-119h82l-19 20 19 20h-82"
            fill={banner}
            stroke="#664b3c"
            strokeWidth="2"
          />
          <circle cx="102" cy="82" r="29" fill="none" stroke="#926a48" />
          <path
            d="M102 51v63M70 82h63m-47 16 32-32"
            stroke="#926a48"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  )
}
