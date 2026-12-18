import { useSearchParams } from 'react-router-dom'
import { formatDay, shift } from '../../core/dates'
import type { World } from '../../core/practice-ui'
import { calendarRoot as root, project } from './projection'
import { addMonths, fullDate } from './dates'
import { liveParams } from '../../core/live-params'

export const dayLink = (day: string) => root + '/day?date=' + day
export const format = (day: string) =>
  formatDay(day, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  })

export function Illustration() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <rect width="320" height="220" rx="6" fill="#28343d" />
      {[45, 70, 94].map((radius) => (
        <circle
          key={radius}
          cx="160"
          cy="110"
          r={radius}
          fill="none"
          stroke="#b39a70"
        />
      ))}
      <path
        d="M25 110H295M160 14V205M85 179L235 41"
        stroke="#8299aa"
        strokeDasharray="2 5"
      />
      <ellipse
        cx="160"
        cy="110"
        rx="109"
        ry="42"
        transform="rotate(-31 160 110)"
        fill="none"
        stroke="#899b84"
      />
      <circle cx="160" cy="110" r="27" fill="#efe6d4" />
      <circle cx="224" cy="58" r="8" fill="#b39a70" />
      <circle cx="78" cy="146" r="5" fill="#efe6d4" />
      <path
        d="M38 36h14m-7-7v14M265 176h14m-7-7v14M266 29h10m-5-5v10"
        stroke="#efe6d4"
      />
    </svg>
  )
}

export function useDay(today: string) {
  const [params, set] = useSearchParams()
  const candidate = params.get('date') ?? ''
  return [
    fullDate(candidate)
      ? candidate
      : params.get('jump') === 'year'
        ? addMonths(today, -12)
        : today,
    (date: string) =>
      set(() => {
        const next = liveParams()
        if (fullDate(date)) {
          next.set('date', date)
          next.delete('jump')
        }
        return next
      }),
  ] as const
}


export async function findDocumented(
  { db, today, zone }: Pick<World, 'db' | 'today' | 'zone'>,
  day: string,
  side: -1 | 0 | 1,
) {
  const candidates: string[] = []
  // Query one year at a time so a distant jump never hydrates lifetime history.
  const pivot = side ? day : today
  for (let n = 0; n < 12; n++) {
    const direction = side === 1 ? 1 : -1
    const edge = n === 0 ? pivot : addMonths(pivot, n * 12 * direction)
    const other = addMonths(pivot, (n + 1) * 12 * direction)
    const range =
      direction < 0
        ? { from: other, to: shift(edge, -1) }
        : { from: shift(edge, 1), to: other }
    if (range.from > today) break
    range.to = range.to > today ? today : range.to
    const eligible = await project({ db, range, zone, resurfacing: true })
    candidates.push(
      ...new Set(
        eligible.filter((row) => row.date.length === 10).map((row) => row.date),
      ),
    )
    if (candidates.length) break
  }
  return side > 0
    ? candidates[0]
    : side < 0
      ? candidates.at(-1)
      : candidates[Math.floor(Math.random() * candidates.length)]
}

