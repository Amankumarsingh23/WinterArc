import { keepsakeLimits, type Composition, type Keepsake, type Leaf } from '../../core/keepsake-schema'
import { formatDay } from '../../core/date-label'
import type { Material } from './material'

/** Pure rules for composing a keepsake. Nothing here reads or writes the database. */
export const keepsakeRoot = '/atlas/keepsakes'
export const keepsakePath = (id: string) => keepsakeRoot + '/item/' + encodeURIComponent(id)
export const draftPath = (id: string) => keepsakeRoot + '/draft/' + encodeURIComponent(id)
export const portraitPath = (date: string) => keepsakeRoot + '/portrait?date=' + date

/** A date as it was recorded: a day, a month or a year, never more exact than that. */
export function dateText(value: string, weekday = false) {
  if (!value) return ''
  if (value.length === 4) return value
  if (value.length === 7) return formatDay(value + '-01', { month: 'long', year: 'numeric' })
  const day = formatDay(value, { day: 'numeric', month: 'long', year: 'numeric' })
  return weekday ? formatDay(value, { weekday: 'long' }) + ', ' + day : day
}
export const periodText = (leaf: Pick<Leaf, 'date' | 'through'>) =>
  leaf.through && leaf.through !== leaf.date ? [dateText(leaf.date), dateText(leaf.through)].filter(Boolean).join(' to ') : dateText(leaf.date)
/** The studio, ready for another page of the same day or another card from the same thing. */
export function anotherPath({ kind, source, leaves }: Composition) {
  if (kind === 'Portrait') return portraitPath(leaves[0].date)
  if (kind === 'Then & Now') return keepsakeRoot + `/comparison?then=${leaves[0].date}&now=${leaves[1].date}`
  return keepsakeRoot + '/postcard?' + (source.type === 'day' ? 'date=' + leaves[0].date : 'from=' + source.type + (source.id ? '&id=' + encodeURIComponent(source.id) : ''))
}
/** "A Saturday in December". It states the calendar and nothing about the day. */
export function plainTitle(value: string) {
  if (value.length !== 10) return value ? dateText(value) : 'A postcard'
  return 'A ' + formatDay(value, { weekday: 'long' }) + ' in ' + formatDay(value, { month: 'long' })
}
/** What a copy is called when its own title may not be shown. */
export const neutralTitle = (row: Composition) =>
  row.kind === 'Then & Now' ? row.leaves.map((l) => l.date.slice(0, 4)).join(' and ') : plainTitle(row.leaves[0].date)
export const isHindi = (text: string) => /[\u0900-\u097f]/.test(text)

export const blank = (kind: Composition['kind'], source: Composition['source'], dates: string[]): Composition => ({
  kind, renderer: 1,
  design: kind === 'Postcard' ? 'Photograph' : 'Editorial',
  size: kind === 'Postcard' ? 'Card' : 'Page',
  long: false, title: '', subtitle: '', reflection: '', message: '', place: '', scene: 'Hills', source,
  leaves: dates.map((date) => ({ date, items: [], figures: [], photos: [] })),
})

/** The first composition of a day: a few recorded things, at most three figures and one photograph. */
export const suggested = (leaf: Leaf, m: Material): Leaf => ({
  ...leaf,
  items: m.items.filter((i) => i.suggested).map(({ key, table, id, world, kind, text }) => ({ key, table, id, world, kind, text })),
  figures: m.figures.filter((f) => f.suggested).map(({ metric, label, value }) => ({ metric, label, value })),
  photos: m.photos.filter((p) => p.suggested).map(({ id, date, caption, print, bytes }) => ({ id, date, caption, print, bytes })),
})

export type Change = { leaf: Leaf; gone: string[]; changed: string[] }
/**
 * A draft follows its records. Anything chosen is read again: a corrected record shows its correction, and one
 * that has gone, or may no longer be shown, is taken out and named so that the owner knows.
 */
export function follow(leaf: Leaf, m: Material): Change {
  const gone: string[] = [], changed: string[] = []
  const items = leaf.items.flatMap((old) => {
    const now = m.items.find((i) => i.key === old.key)
    if (!now) { gone.push(old.text ?? old.kind); return [] }
    if (now.text !== old.text || now.kind !== old.kind) changed.push(now.text ?? now.kind)
    return [{ key: now.key, table: now.table, id: now.id, world: now.world, kind: now.kind, text: now.text }]
  })
  const figures = leaf.figures.flatMap((old) => {
    const now = m.figures.find((f) => f.metric === old.metric)
    if (!now) { gone.push(old.label); return [] }
    if (now.value !== old.value) changed.push(now.label)
    return [{ metric: now.metric, label: now.label, value: now.value }]
  })
  return { leaf: { ...leaf, items, figures }, gone, changed }
}

export function toggle<T>(list: T[], entry: T, same: (a: T, b: T) => boolean, limit: number): T[] {
  if (list.some((x) => same(x, entry))) return list.filter((x) => !same(x, entry))
  return list.length < limit ? [...list, entry] : list
}
export function move<T>(list: T[], from: number, by: -1 | 1): T[] {
  const to = from + by
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}
export const full = (leaf: Leaf) => ({ items: leaf.items.length >= keepsakeLimits.items, figures: leaf.figures.length >= keepsakeLimits.figures, photos: leaf.photos.length >= keepsakeLimits.photos })

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()
/** A quotation may be shortened to one continuous part. It may not be reworded. */
export const verbatim = (part: string, whole: string) => !!flat(part) && flat(whole).includes(flat(part))

export const compositionOf = (row: Keepsake): Composition => ({
  kind: row.kind, renderer: row.renderer, design: row.design, size: row.size, long: row.long, title: row.title, subtitle: row.subtitle, reflection: row.reflection,
  message: row.message, place: row.place, scene: row.scene, quote: row.quote, source: row.source, leaves: row.leaves, art: row.art, inked: row.inked,
})
/** Paper sizes in millimetres. */
export const papers: Record<Composition['size'], { width: number; height: number; label: string; page: string }> = {
  Page: { width: 210, height: 297, label: 'Full page (A4)', page: '210mm 297mm' },
  Compact: { width: 148, height: 210, label: 'Compact (A5)', page: '148mm 210mm' },
  Card: { width: 148, height: 105, label: 'Postcard (A6)', page: '148mm 105mm' },
  'Large card': { width: 210, height: 148, label: 'Large postcard (A5)', page: '210mm 148mm' },
}
