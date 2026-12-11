import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import type { Row, WinterDB } from '../../core/database'
import { clockLabel, sleepMinutes, workoutTotals } from './metrics'
import type { Category, Entry, Weight } from './repository'
export const root = '/atlas/vitality'
export const categories: {
  id: Category
  title: string
  action: string
  route: string
}[] = [
  {
    id: 'weight',
    title: 'Body Chronicle',
    action: 'Record weight',
    route: 'body',
  },
  {
    id: 'body',
    title: 'Body measurements',
    action: 'Record measurement',
    route: 'measurements',
  },
  {
    id: 'workout',
    title: 'Training Room',
    action: 'Start workout',
    route: 'training',
  },
  {
    id: 'sport',
    title: 'Sports Club',
    action: 'Log sports activity',
    route: 'sports',
  },
  {
    id: 'sleep',
    title: 'Sleep Sanctuary',
    action: 'Log sleep',
    route: 'sleep',
  },
  { id: 'meal', title: 'The Kitchen', action: 'Record meal', route: 'kitchen' },
  {
    id: 'water',
    title: 'Water intake',
    action: 'Record water',
    route: 'water',
  },
  {
    id: 'checkin',
    title: 'Wellbeing Journal',
    action: 'Wellbeing check-in',
    route: 'journal',
  },
]
export type Context = {
  db: WinterDB
  arcs: Row<'arcs'>[]
  prefs?: Row<'settings'>
  today: string
}
export const value = (data: FormData, key: string) =>
  String(data.get(key) ?? '').trim()
export const numeric = (data: FormData, key: string) =>
  value(data, key) ? Number(value(data, key)) : undefined
export const visible = (prefs: Context['prefs'], kind: Category) =>
  !prefs?.vitalityHidden?.includes(kind)

export function Header({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <header className="vit-heading">
      <h1>{title}</h1>
      <div className="vit-actions">{children}</div>
    </header>
  )
}
export function Form({
  children,
  submit,
  label,
}: {
  children: ReactNode
  submit: (data: FormData) => Promise<void>
  label: string
}) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await submit(new FormData(event.currentTarget))
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not save the record.',
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <form className="vit-form" onSubmit={save}>
      <fieldset disabled={busy}>{children}</fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="vit-primary" disabled={busy}>
        {busy ? 'Saving…' : label}
      </button>
    </form>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="vit-modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <header className="vit-heading">
        <h2>{title}</h2>
        <button onClick={close}>Close</button>
      </header>
      {children}
    </dialog>
  )
}
export function Field({
  name,
  label,
  initial,
  type = 'text',
  required = false,
  min,
  max,
}: {
  name: string
  label: string
  initial?: string | number
  type?: string
  required?: boolean
  min?: number
  max?: number
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={initial}
        required={required}
        step={type === 'number' ? 'any' : undefined}
        min={min}
        max={max}
      />
    </label>
  )
}
export function ArcPicker({
  arcs,
  initial,
  name = 'arc',
}: {
  arcs: Row<'arcs'>[]
  initial?: string
  name?: string
}) {
  return (
    <label>
      Arc
      <select name={name} defaultValue={initial ?? ''}>
        <option value="">Outside an arc</option>
        {arcs.map((arc) => (
          <option key={arc.id} value={arc.id}>
            {arc.name}
            {arc.archived ? ' · Archived' : ''}
          </option>
        ))}
      </select>
    </label>
  )
}
export function rowTitle(row: Entry | Weight) {
  if ('kg' in row) return row.kg + ' kg'
  if ('title' in row) return row.title
  if (row.kind === 'body') return row.measurement
  if (row.kind === 'sleep') return row.nap ? 'Nap' : 'Night sleep'
  if (row.kind === 'water') return 'Water'
  return 'Wellbeing check-in'
}
export function summary(row: Entry | Weight) {
  if ('kg' in row) return row.time?.slice(0, 5)
  switch (row.kind) {
    case 'body':
      return row.centimetres + ' cm'
    case 'workout': {
      const totals = workoutTotals(row)
      return [
        row.draft ? 'In progress' : 'Completed',
        totals.sets + ' sets',
        totals.reps + ' reps',
        totals.volume === undefined ? null : totals.volume + ' kg × reps',
        row.minutes === undefined ? null : row.minutes + ' min',
      ]
        .filter(Boolean)
        .join(' · ')
    }
    case 'sport':
      return [
        row.minutes === undefined
          ? 'Duration unrecorded'
          : row.minutes + ' min',
        row.distance === undefined ? null : row.distance + ' km',
        row.location,
        row.result,
      ]
        .filter(Boolean)
        .join(' · ')
    case 'sleep':
      return (
        clockLabel(row.start, row.zone) +
        '–' +
        clockLabel(row.end, row.zone) +
        ' · ' +
        Math.round(sleepMinutes(row)) +
        ' min' +
        (row.quality ? ' · Quality ' + row.quality + '/5' : '')
      )
    case 'meal':
      return [
        row.category,
        row.favorite ? 'Favourite' : null,
        row.calories === undefined ? null : row.calories + ' kcal',
        row.protein === undefined ? null : row.protein + ' g protein',
        row.carbohydrate === undefined
          ? null
          : row.carbohydrate + ' g carbohydrate',
        row.fat === undefined ? null : row.fat + ' g fat',
      ]
        .filter(Boolean)
        .join(' · ')
    case 'water':
      return row.ml + ' mL'
    case 'checkin':
      return [
        ['Energy', row.energy],
        ['Mood', row.mood],
        ['Stress', row.stress],
        ['Recovery', row.recovery],
        ['Wellbeing', row.wellbeing],
      ]
        .filter(([, score]) => score !== undefined)
        .map(([name, score]) => name + ' ' + score + '/5')
        .join(' · ')
  }
}
