import type { Row, WinterDB } from '../../core/database'
import { localDay } from '../../core/dates'
import { newId } from '../../core/identity'
import { preferences, updatePreferences } from '../../core/settings'

export type Timer = NonNullable<Row<'settings'>['readingTimer']>
type Clock = Pick<Timer, 'intervals' | 'running'>

export function activeMs(clock: Clock, now = Date.now()) {
  return (
    clock.intervals.reduce((sum, [a, b]) => sum + b - a, 0) +
    (clock.running === undefined ? 0 : Math.max(0, now - clock.running))
  )
}

export function elapsed(ms: number) {
  const s = Math.floor(ms / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function timeRange(clock: Pick<Timer, 'start' | 'zone' | 'end'>) {
  const { start, end, zone } = clock
  const format = new Intl.DateTimeFormat('en-IN', {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    ...(end !== undefined &&
    localDay(zone, new Date(start)) !== localDay(zone, new Date(end))
      ? ({ month: 'short', day: 'numeric' } as const)
      : {}),
  })
  return (
    format.format(start) +
    (end === undefined ? '' : ' to ' + format.format(end))
  )
}

export function durationMinutes(row: Row<'reading'>) {
  if (!row.timing) return row.minutes
  const measured = activeMs(row.timing) / 60000
  return row.minutes === Math.round(measured) ? measured : row.minutes
}

export async function startTimer(
  db: WinterDB,
  bookId: string,
  from: number,
  journeyId?: string,
) {
  const start = Date.now()
  const defaults = preferences()
  defaults.zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  await db.transaction(
    'rw',
    [db.rows('books'), db.rows('settings')],
    async () => {
      const book = await db.rows('books').get(bookId)
      if (
        !book ||
        book.journeys?.find((j) => j.status === 'Reading')?.id !== journeyId
      )
        throw Error(
          'The active reading journey changed. Reopen the book to start the timer.',
        )
      await updatePreferences(
        db,
        (stored) => {
          if (stored.readingTimer)
            throw Error('Finish or discard the existing timer first.')
          return {
            readingTimer: {
              id: newId(),
              bookId,
              journeyId,
              from,
              start,
              running: start,
              zone: stored.zone,
              intervals: [],
              revision: 0,
            },
          }
        },
        defaults,
      )
    },
  )
}

export type Transition = 'pause' | 'resume' | 'finish' | 'discard'
export async function changeTimer(
  db: WinterDB,
  timer: Timer,
  action: Transition,
) {
  const result = await updatePreferences(db, (stored) => {
    const t = stored.readingTimer
    if (!t || t.id !== timer.id || t.revision !== timer.revision)
      throw Error('The timer changed in another tab. Check its current state.')
    if (action === 'discard') return { readingTimer: undefined }
    const now = Date.now()
    if (now < (t.running ?? t.intervals.at(-1)?.[1] ?? t.start))
      throw Error(
        'The clock moved backwards. Check the device time before continuing.',
      )
    if (
      t.end !== undefined ||
      (action === 'resume' && t.running !== undefined) ||
      (action === 'pause' && t.running === undefined)
    )
      throw Error('Invalid timer action.')
    const intervals = t.intervals.slice()
    if (t.running !== undefined) intervals.push([t.running, now])
    return {
      readingTimer: {
        ...t,
        intervals,
        revision: t.revision + 1,
        running: action === 'resume' ? now : undefined,
        end: action === 'finish' ? now : undefined,
      },
    }
  })
  if (!result) throw Error('This timer is no longer available.')
  return result.readingTimer
}
