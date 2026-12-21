import { isHindi } from '../keepsakes/compose'
import type { Tones } from './style'

export const dayText = (d: string, month: 'long' | 'short' = 'long', year = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month, ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'))
export const amountOf = (v: number, one: string, many = one + 's') => v.toLocaleString('en-IN') + ' ' + (v === 1 ? one : many)
export const lang = (text: string) => (isHindi(text) ? 'hi' : undefined)
/** Text for a drawn label, cut by whole letters so that a Hindi syllable is never broken. */
const cutter = new Intl.Segmenter('hi', { granularity: 'grapheme' })
export function fit(text: string, letters: number) {
  const all = [...cutter.segment(text)].map((s) => s.segment)
  return all.length <= letters ? text : all.slice(0, Math.max(2, Math.floor(letters) - 1)).join('').trimEnd() + '…'
}
/** Poster capitals need more room than the other letterings. */
export const broad = (t: Pick<Tones, 'letters'>) => (t.letters === 'poster' ? 1.34 : 1)
/** Breaks a title over at most `rows` lines. */
export function lines(text: string, letters: number, rows: number): string[] {
  const out: string[] = []
  for (const word of text.split(/\s+/)) { const last = out.at(-1); if (last !== undefined && last.length + word.length < letters) out[out.length - 1] = last + ' ' + word; else out.push(word) }
  return out.length <= rows ? out.map((l) => fit(l, letters)) : [...out.slice(0, rows - 1).map((l) => fit(l, letters)), fit(out.slice(rows - 1).join(' '), letters)]
}
