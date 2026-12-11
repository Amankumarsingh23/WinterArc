import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { delivery, type Envelope } from '../../core/envelope'

export const root = '/atlas/time-capsule'
export const letterUrl = (id: string) =>
  root + '/letter/' + encodeURIComponent(id)
export type Context = { db: WinterDB; today: string; timeZone?: string }
export const val = (data: FormData, name: string) =>
  String(data.get(name) ?? '')
export const optional = (data: FormData, name: string) =>
  val(data, name).trim() || undefined
export const lines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

export function Form({
  children,
  action,
  label = 'Save',
}: {
  children: ReactNode
  action: (data: FormData) => Promise<unknown>
  label?: string
}) {
  const [state, set] = useState('')
  const [busy, pending] = useState(false)
  return (
    <form
      className="tc-form"
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        set('')
        pending(true)
        try {
          await action(data)
          set('Saved')
        } catch (error) {
          set(error instanceof Error ? error.message : 'Could not save.')
        } finally {
          pending(false)
        }
      }}
    >
      {children}
      <button disabled={busy}>{busy ? 'Saving…' : label}</button>
      {state && <p role={state === 'Saved' ? 'status' : 'alert'}>{state}</p>}
    </form>
  )
}

export function Input({
  name,
  label,
  type = 'text',
  value,
  required = false,
}: {
  name: string
  label: string
  type?: string
  value?: string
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
  rows = 4,
  required = false,
}: {
  name: string
  label: string
  value?: string
  rows?: number
  required?: boolean
}) {
  return (
    <label>
      {label}
      <textarea
        name={name}
        rows={rows}
        defaultValue={value}
        maxLength={20000}
        required={required}
      />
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
  options: readonly (string | { id: string; title: string })[]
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
              {item.title}
            </option>
          ),
        )}
      </select>
    </label>
  )
}

export function Envelopes({
  rows,
  today,
  compact = false,
}: {
  rows: Envelope[]
  today: string
  compact?: boolean
}) {
  return (
    <ul className={compact ? 'tc-list' : 'tc-shelves'}>
      {rows.map((row) => (
        <li key={row.id}>
          <Link to={letterUrl(row.id)}>{row.title || 'Untitled draft'}</Link>
          <small>
            {row.archived ? 'Archived' : delivery(row, today)} ·{' '}
            {row.opening ?? row.type}
          </small>
        </li>
      ))}
    </ul>
  )
}

export function LinkedPhoto({ db, id }: { db: WinterDB; id: string }) {
  const row = useLiveQuery(() => db.rows('memories').get(id), [db, id])
  return row ? (
    <Link to={'/atlas/memories/photo/' + encodeURIComponent(id)}>
      {row.caption || row.date}
    </Link>
  ) : (
    <span>Photograph unavailable</span>
  )
}
