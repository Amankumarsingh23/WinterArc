import { z } from 'zod'

export const date = z.iso.date()

export function shift(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const distance = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / 86400000)
export { formatDay, localDay } from './date-label'
