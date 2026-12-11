import { shift } from '../../core/dates'
import type { Entry, Weight } from './repository'
export type Workout = Extract<Entry, { kind: 'workout' }>
export type Sleep = Extract<Entry, { kind: 'sleep' }>

export function localInput(value: Date) {
  const date = new Date(value.getTime() - value.getTimezoneOffset() * 60000)
  return date.toISOString().slice(0, 16)
}

export function exactLocalTime(
  input: string,
  fold: 'earlier' | 'later' = 'earlier',
) {
  const base = new Date(input)
  if (!input || !Number.isFinite(base.getTime()) || localInput(base) !== input)
    throw Error(
      'Choose a valid local time. Some clock times are skipped during a daylight-saving transition.',
    )
  const hits = [base]
  for (let minutes = 15; minutes <= 180; minutes += 15) {
    const alternative = new Date(base.getTime() + minutes * 60000)
    if (localInput(alternative) === input) hits.push(alternative)
  }
  return (fold === 'later' ? hits.at(-1)! : hits[0]).toISOString()
}
export const sleepMinutes = (row: Sleep) =>
  (Date.parse(row.end) - Date.parse(row.start)) / 60000
export const clockLabel = (instant: string, zone: string) =>
  new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: zone,
  }).format(new Date(instant))

export function clockWindow(rows: Sleep[], key: 'start' | 'end') {
  const formatters = new Map<string, Intl.DateTimeFormat>()
  const values = rows
    .filter((row) => !row.nap)
    .map((row) => {
      const formatter =
        formatters.get(row.zone) ??
        new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
          timeZone: row.zone,
        })
      formatters.set(row.zone, formatter)
      const [hour, minute] = formatter
        .format(new Date(row[key]))
        .split(':')
        .map(Number)
      return hour * 60 + minute
    })
    .sort((a, b) => a - b)
  if (values.length < 2) return undefined
  let largest = values[0] + 1440 - values.at(-1)!
  for (let index = 1; index < values.length; index++)
    largest = Math.max(largest, values[index] - values[index - 1])
  return 1440 - largest
}

export function workoutTotals(row: Workout) {
  const sets = row.exercises.flatMap((exercise) => exercise.sets)
  const loaded = sets.filter((set) => set.kg !== undefined)
  return {
    sets: sets.length,
    reps: sets.reduce((sum, set) => sum + set.reps, 0),
    volume: loaded.length
      ? loaded.reduce((sum, set) => sum + set.reps * set.kg!, 0)
      : undefined,
  }
}
export function rollingWeights(rows: Weight[]) {
  const days = new Map<string, { sum: number; count: number }>()
  for (const row of rows) {
    const day = days.get(row.date) ?? { sum: 0, count: 0 }
    day.sum += row.kg
    day.count++
    days.set(row.date, day)
  }
  const points = [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, point]) => ({
      date,
      kg: point.sum / point.count,
      count: point.count,
      sum: point.sum,
    }))
  let seven = 0
  let thirty = 0
  let sevenKg = 0
  let thirtyKg = 0
  let sevenCount = 0
  let thirtyCount = 0
  return points.map((point) => {
    sevenKg += point.sum
    sevenCount += point.count
    thirtyKg += point.sum
    thirtyCount += point.count
    const week = shift(point.date, -6)
    const month = shift(point.date, -29)
    while (points[seven].date < week) {
      sevenKg -= points[seven].sum
      sevenCount -= points[seven++].count
    }
    while (points[thirty].date < month) {
      thirtyKg -= points[thirty].sum
      thirtyCount -= points[thirty++].count
    }
    return {
      date: point.date,
      kg: point.kg,
      count: point.count,
      seven: sevenKg / sevenCount,
      thirty: thirtyKg / thirtyCount,
    }
  })
}
export function gardenMilestones(
  rows: ReadonlyArray<Pick<Entry, 'date' | 'kind'>>,
) {
  const days = new Set(rows.map((row) => row.date)).size
  return { days, planting: days >= 1, bench: days >= 7, blossoms: days >= 30 }
}
