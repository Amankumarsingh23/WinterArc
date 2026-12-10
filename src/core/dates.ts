import { z } from 'zod'

export const date = z.iso.date()

export function localDay(zone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-')
}
export function shift(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const distance = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / 86400000)
export const formatDay = (
  day: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(
    new Date(day + 'T12:00:00Z'),
  )
