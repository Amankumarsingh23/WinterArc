import { isHindi } from '../keepsakes/compose'
import { amount } from '../evidence/export'
import { withDrawer } from './walls'
import type { Choices, Content } from './content'
import { amountWords, inDrawer } from './figures'
import type { ChapterId, Wing } from './line'
import type { Retrospective } from './model'
import { amountOf, dayText, fit } from './words'
import { atMost, chapterNames, most, panels, titleOf, walk } from './walls'
import { editions } from './style'

/**
 * The pages of a printed book, decided before anything is drawn. Page 1 is the front cover, so every even page is a
 * left one. A picture that crosses two pages always begins on a left page: where it would not, a chapter opening
 * stands in front of it.
 */
export const sheet = { w: 794, h: 1123 } as const
export type Note = { head: string } | { text: string; lead?: string; hindi?: boolean }
export type Leaf = { key: string; folio: number } & (
  | { kind: 'cover' | 'inside' | 'contents' | 'back' }
  | { kind: 'title' | 'words'; text: string }
  | { kind: 'chapter' | 'numeral'; id: Wing; at: number; of: number; place: number }
  | { kind: 'letter'; text: string; at: number; of: number; place: number }
  | { kind: 'notes'; columns: [Note[], Note[]]; first: boolean }
)
export type Plan = { leaves: Leaf[]; order: Wing[]; folios: Partial<Record<Wing, number>>; notes?: number }

const graphemes = new Intl.Segmenter('hi', { granularity: 'grapheme' })
const long = (text: string) => [...graphemes.segment(text)].length
/**
 * Cuts the owner's words over several pages, between words and never inside one. It counts lines a little
 * generously, so that a page is rather too short than cut off. Nothing is left out.
 */
export function splitWords(text: string, perLine: number, first: number, rest: number): string[] {
  const pages: string[] = []
  let own: string[] = [], used = 0
  const turn = () => { pages.push(own.join('\n\n')); own = []; used = 0 }
  for (const paragraph of text.trim().split(/\n{2,}/)) {
    let here = '', done = 0
    for (const row of paragraph.split('\n')) {
      const tall = isHindi(row) ? 1.14 : 1
      let letters = 0
      if (here) here += '\n'
      for (const word of row.split(/(?<=\s)/)) {
        const next = letters + long(word)
        if (used + done + Math.max(1, Math.ceil(next / perLine)) * tall > (pages.length ? rest : first) && (used || here.trim())) {
          if (here.trim()) own.push(here.trimEnd())
          turn()
          here = ''; done = 0; letters = 0
        }
        here += word
        letters += long(word)
      }
      done += Math.max(1, Math.ceil(letters / perLine)) * tall
    }
    if (here.trim()) { own.push(here.trimEnd()); used += done + 0.6 }
  }
  if (own.length || !pages.length) turn()
  return pages
}

/** Two columns of notes on each page. `weight` is a careful guess at the lines each note takes. */
const columnLines = 56, noteLetters = 45
const weight = (n: Note) => ('head' in n ? 3 : Math.ceil((long((n.lead ?? '') + ' ' + n.text) * (n.hindi ? 1.15 : 1)) / noteLetters) + 0.35)
export function columnsOf(notes: readonly Note[]): [Note[], Note[]][] {
  const columns: Note[][] = [[]]
  let used = 0
  notes.forEach((note, i) => {
    const next = notes[i + 1], need = weight(note) + ('head' in note && next ? weight(next) : 0)
    if (used && used + need > columnLines) { columns.push([]); used = 0 }
    columns.at(-1)!.push(note)
    used += weight(note)
  })
  return Array.from({ length: Math.ceil(columns.length / 2) }, (_, i) => [columns[i * 2], columns[i * 2 + 1] ?? []])
}
/** Everything the pictures stand for, in words: the records, the figures with their definitions, and what is missing. */
export function notesOf(r: Retrospective, c: Pick<Choices, 'style' | 'titles' | 'order'>, shared = false): Note[] {
  const out: Note[] = [], { books, stars, films, works, cloth, visits, movements } = r.rooms, years = r.span.days > 370
  const day = (d: string) => (d.length === 10 ? dayText(d, 'short', years) : d)
  const list = (id: ChapterId, rows: string[]) => { if (c.order.includes(id) && rows.length) out.push({ head: c.titles[id] || titleOf(id, r) }, ...rows.map((text): Note => ({ text: fit(text, 180), hindi: isHindi(text) }))) }
  list('mind', [
    ...books.map((b) => `${b.title}, ${b.author}. Finished on ${day(b.date)}${b.pages ? ', ' + amountOf(b.pages, 'page') : ', pages not recorded'}.`),
    ...stars.map((s) => `${s.title} (${s.domain}): ${amountOf(s.sessions, 'study session')}.`),
  ])
  list('culture', films.map((f) => `${f.title} (${f.kind}), ${day(f.date)}${f.screenings > 1 ? ', ' + amountOf(f.screenings, 'screening') : ''}${f.completed ? '' : ', not finished here'}.`))
  list('made', [...works.map((w) => `${w.title}${w.category ? ' (' + w.category + ')' : ''}, finished on ${day(w.date)}.`), ...cloth.threads.map((x) => `${x.name}: ${x.counts.reduce((a, b) => a + b, 0).toLocaleString('en-IN')}, in ${amountOf(x.counts.filter(Boolean).length, cloth.unit)}.`)])
  list('world', visits.map((v, i) => `${i + 1}. ${v.title}${v.where ? ', ' + v.where : ''}, ${day(v.date)}.`))
  list('moments', r.panes.flatMap((p) => (p.moment ? [`${p.part.label}: ${p.moment.caption || (p.moment.type === 'photograph' ? 'a photograph' : 'a keepsake you kept')}, ${day(p.moment.date)}.`] : [])))
  list('motion', movements.slice(0, most.movements).map((m) => `${m.title}, ${day(m.date)}.`))
  list('road', [...r.stretches.flatMap((s) => s.landmarks), ...r.undated].map((l) => `${l.title}, ${l.date.length === 10 ? dayText(l.date) : l.date}.`))
  const figures = r.figures.filter((f) => !inDrawer(f.world) && f.value !== null && f.state !== 'none')
  if (figures.length) out.push({ head: 'The figures' }, ...figures.map((f): Note => ({ lead: f.name + ': ' + (f.currency ? amountWords(f) : amount(f.value, f.unit)), text: [r.definitions.find((d) => d.metric === f.metric)?.meaning, f.coverage && f.coverage.measured < f.coverage.of ? `Known for ${f.coverage.measured} of ${f.coverage.of} records.` : ''].filter(Boolean).join(' ') })))
  const silent = r.missing.filter((m) => m.reason === 'none').map((m) => m.world)
  out.push({ head: 'About this book' })
  if (!shared) {
    if (silent.length) out.push({ text: `Nothing was recorded in ${[...new Set(silent)].join(', ')}. That is not evidence that nothing happened.` })
    out.push(...r.missing.filter((m) => m.reason !== 'none').slice(0, 12).map((m): Note => ({ text: m.about + '. ' + m.note })))
  }
  out.push(
    { text: `It covers ${r.span.dates}${r.span.state === 'unfinished' && r.span.through ? ', and was drawn up to ' + dayText(r.span.through) : ''}.` },
    { text: 'One spine, star, stub, stamp, figure, window or landmark stands for one record. The red line, the skies, the weather, the land, the trees and the patterns are drawn, and record nothing.' },
    { text: 'The moon is the real one for its date, calculated and not observed. The seasons follow the calendar and not the weather.' },
    { text: `Made in Atlas, in the ${editions.find((e) => e.id === c.style.edition)!.name} edition.` },
  )
  return out
}

/** Pages that a chapter needs, and how they must lie. */
const crossing = (id: Wing, r: Retrospective, c: Choices) => {
  const all = panels(id, r, sheet.w, sheet.h, true, id === 'drawer' ? undefined : c.style.renditions[id])
  // Every panel is drawn on its own pages. One longer than a page is a single picture.
  return { of: Math.max(1, Math.round(all.reduce((a, b) => a + b, 0) / sheet.w)), spread: all[0] > sheet.w * 1.5 }
}
export function planOf(c: Content, r: Retrospective, { notes = true, shared = false } = {}): Plan {
  const order = withDrawer(walk(c.order, r), !shared && !!c.drawer.length), leaves: Leaf[] = [], folios: Plan['folios'] = {}
  type Loose = Leaf extends infer L ? (L extends Leaf ? Omit<L, 'key' | 'folio'> : never) : never
  const add = (leaf: Loose) => leaves.push({ ...leaf, key: leaves.length + leaf.kind, folio: leaves.length + 1 } as Leaf)
  add({ kind: 'cover' })
  add({ kind: 'inside' })
  const [head, ...more] = splitWords(c.introduction, 58, 13, 27)
  add({ kind: 'title', text: head })
  for (const text of more) add({ kind: 'words', text })
  add({ kind: 'contents' })
  for (const [place, id] of order.entries()) {
    if (id === 'letter') {
      const parts = splitWords(c.letter, 50, 18, 22)
      folios.letter = leaves.length + 1
      parts.forEach((text, at) => add({ kind: 'letter', text, at, of: parts.length, place }))
      continue
    }
    const { of, spread } = crossing(id, r, c)
    if (spread && leaves.length % 2 === 0) add({ kind: 'numeral', id, at: 0, of: 1, place })
    folios[id] = leaves.length + 1
    for (let at = 0; at < of; at++) add({ kind: 'chapter', id, at, of, place })
  }
  let first: number | undefined
  if (notes) for (const [i, columns] of columnsOf(notesOf(r, c, shared)).entries()) { first ??= leaves.length + 1; add({ kind: 'notes', columns, first: !i }) }
  if (leaves.length % 2 === 0) add({ kind: 'inside' })
  add({ kind: 'back' })
  return { leaves, order, folios, notes: first }
}
/** Whether a book leaves some records out of its pictures for want of room. They are all in the notes. */
export const crowded = (r: Retrospective) => (['books', 'stars', 'films', 'works', 'visits', 'movements'] as const).some((k) => r.rooms[k].length > atMost(r, k, true))
export const wingName = (id: Wing, c: Pick<Choices, 'titles'>, r: Retrospective) => (id !== 'drawer' && c.titles[id]) || (id === 'opening' ? chapterNames.opening : titleOf(id, r))
