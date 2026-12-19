import type { Art, Composition } from '../../core/keepsake-schema'
import { fullDate } from '../calendar/dates'

/**
 * Which engraving a page begins with. What is on the page suggests the subject, and the date gives the season, the
 * light and the moon. `kept` holds the drawings of the pages already kept for that day, so another one begins differently,
 * and a subject that has not been drawn yet, such as a film added later, still comes first.
 */
export type Scene = Composition['scene']
type Subject = Pick<Composition, 'kind' | 'source' | 'leaves'>
type Choice = { scene: Scene; art: Art }

const landscapes = ['Window', 'Hills', 'Sea', 'Village', 'Summit', 'Night'] as const satisfies readonly Scene[]
const ofWorld: Partial<Record<Composition['leaves'][number]['items'][number]['world'], Scene>> = {
  Library: 'Reading', Cinema: 'Cinema', Skills: 'Study', Workshop: 'Study', Explorer: 'Road', Playground: 'Making', 'Before 30': 'Summit', Arcs: 'Summit',
}
const ofSource: Partial<Record<Composition['source']['type'], Scene>> = { journey: 'Road', book: 'Reading', film: 'Cinema', experience: 'Summit', arc: 'Summit' }
export const subjectsOf = (c: Subject): Scene[] => [...new Set([ofSource[c.source.type], ...c.leaves[0].items.map((i) => ofWorld[i.world])].flatMap((s) => (s ? [s] : [])))]

const day = (date: string) => Math.floor(Date.parse(date) / 864e5)
const scramble = (value: number) => { let h = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0 }
const number = (date: string) => (fullDate(date) ? day(date) : [...date].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) | 0)
/** The real phase of the moon that evening, in eighths: 0 is new and 4 is full. Counted from the new moon of 6 January 2000. */
export function moonOn(date: string): number {
  const age = ((Date.parse(date + 'T14:30:00Z') - Date.parse('2000-01-06T18:14:00Z')) / 864e5 / 29.530588853) % 1
  return Math.round((age < 0 ? age + 1 : age) * 8) % 8
}
/** The seasons of the Indian year, by month. */
const byMonth: Art['season'][] = ['Winter', 'Winter', 'Spring', 'Spring', 'Summer', 'Summer', 'Monsoon', 'Monsoon', 'Monsoon', 'Autumn', 'Autumn', 'Winter']
export const seasonOf = (date: string) => byMonth[Number(date.slice(5, 7)) - 1]
const daylight: Art['light'][] = ['Day', 'Dusk', 'Day', 'Dawn', 'Night']
const round = <T>(list: readonly T[], i: number) => list[((i % list.length) + list.length) % list.length]

export function drawingFor(c: Subject, kept: readonly (Scene | undefined)[] = []): Choice {
  const turn = kept.length, date = c.leaves[0].date, at = number(date) + turn, seed = scramble(at * 31 + turn) % 1_000_000, month = Number(date.slice(5, 7))
  return {
    scene: subjectsOf(c).find((s) => !kept.includes(s)) ?? round(landscapes, at),
    art: { season: month ? byMonth[month - 1] : round(byMonth, seed), light: round(daylight, at), moon: fullDate(date) ? moonOn(date) : seed % 8, seed },
  }
}
/** A different drawing on request. The pattern of the figures comes up seldom, and only when there are figures. */
export function surprise(c: Composition, random = Math.random): Choice {
  const own = subjectsOf(c), pool = [...own, ...own, ...landscapes, ...(c.kind === 'Portrait' && c.leaves[0].figures.length ? (['Pattern'] as const) : [])].filter((s) => s !== c.scene)
  const start = c.art ?? drawingFor(c).art
  return { scene: pool[Math.floor(random() * pool.length)], art: { ...start, light: daylight[Math.floor(random() * daylight.length)], seed: Math.floor(random() * 1_000_000) } }
}

const revealing: readonly Scene[] = ['Reading', 'Cinema', 'Study', 'Road', 'Making']
/** Whether the drawing on a copy says no more than the copy itself does. */
export function tells(row: Composition, copy: Composition, titled: boolean): boolean {
  if (row.scene === 'Pattern') return copy.leaves[0].figures.length > 0
  return !revealing.includes(row.scene) || subjectsOf(copy).includes(row.scene) || (titled && ofSource[row.source.type] === row.scene)
}
