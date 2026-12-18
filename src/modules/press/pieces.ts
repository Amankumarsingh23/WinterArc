import { newId } from '../../core/identity'
import type { natures, pieceKinds } from '../../core/press-schema'
import { longFront } from './layouts'
import type { Department } from './purposes'
import type { Edition, Metric, Source } from './reporting'
import { reportFor } from './repository'

/**
 * The typed pieces of an edition. They are the articles Press always had, with a kind: an article with
 * no kind is a personal editorial from before Phase 7A. Every piece is plain text; nothing here is
 * ever read as markup.
 */
export type Piece = Edition['articles'][number]
export type PieceKind = (typeof pieceKinds)[number]
export type Nature = (typeof natures)[number]
type Field = 'deck' | 'body' | 'byline' | 'attribution' | 'photos' | 'arrangement' | 'entries' | 'figures'
type Definition = { label: string; note: string; nature?: Nature; department: Department; fields: readonly Field[]; entry?: [string, string] }
export const pieces: Record<PieceKind, Definition> = {
  article: { label: 'Article', note: 'A full story with a headline.', nature: 'Fact', department: 'editorial', fields: ['deck', 'byline', 'body', 'photos'] },
  brief: { label: 'Short news item', note: 'A headline and a sentence or two.', nature: 'Fact', department: 'editorial', fields: ['body'] },
  reflection: { label: 'Editorial reflection', note: 'What it meant to you.', nature: 'Reflection', department: 'editorial', fields: ['deck', 'body'] },
  photo: { label: 'Photo feature', note: 'One photograph and its story.', nature: 'Fact', department: 'photographs', fields: ['deck', 'body', 'photos'] },
  essay: { label: 'Photo essay', note: 'Several photographs in order, or a contact sheet.', nature: 'Reflection', department: 'photographs', fields: ['deck', 'body', 'photos', 'arrangement'] },
  quote: { label: 'Pull quote', note: 'Words worth setting large.', nature: 'Fact', department: 'editorial', fields: ['body', 'attribution'] },
  timeline: { label: 'Timeline', note: 'Dated lines, in your order.', nature: 'Fact', department: 'editorial', fields: ['entries'], entry: ['Date', 'What happened'] },
  facts: { label: 'Fact box', note: 'Names and details.', nature: 'Fact', department: 'editorial', fields: ['entries'], entry: ['Name', 'Detail'] },
  figures: { label: 'Statistical illustration', note: 'Figures this edition has already counted. You choose which; Atlas fills in the numbers.', department: 'numbers', fields: ['figures'] },
  spotlight: { label: 'Book or film spotlight', note: 'One title, with its artwork.', nature: 'Reflection', department: 'literary', fields: ['deck', 'body'] },
  milestone: { label: 'Milestone announcement', note: 'Something reached.', nature: 'Fact', department: 'arcs', fields: ['deck', 'body'] },
  letter: { label: 'Letter from the editor', note: 'From you, to whoever reads this later.', nature: 'Reflection', department: 'editorial', fields: ['byline', 'body'] },
}
export const natureLabels: Record<Nature, string> = { Fact: 'Recorded fact', Reflection: 'Personal reflection', Interpretation: 'Interpretation', Creative: 'Creative writing' }
/** Printed above a piece when a later reader could mistake it for a record. Plain facts need no label. */
export const printedNature = (piece: { nature?: Nature }) => (piece.nature && piece.nature !== 'Fact' ? natureLabels[piece.nature] : undefined)

export function blankPiece(kind: PieceKind, extra: Partial<Piece> = {}): Piece {
  const d = pieces[kind]
  return { id: newId(), title: kind === 'quote' ? 'Pull quote' : '', body: '', sensitive: true, kind, department: d.department, nature: d.nature, ...extra }
}
/** Where a piece is printed. Those without a place, or whose department is not in the edition, go to the editorial page. */
export const homeOf = (piece: Piece, sections: readonly Department[]): Department => (piece.department && sections.includes(piece.department) ? piece.department : 'editorial')
/** Figures of this edition by key. Only these can be illustrated. */
export function figuresOf(row: Edition): Map<string, Metric> {
  return new Map(reportFor(row).filter((r) => r.status === 'recorded' && r.id !== 'historical' && row.sections.includes(r.id)).flatMap((r) => r.metrics.map((m) => [m.key, m] as const)))
}
export const sourcesOf = (row: Edition): Map<string, Source> => new Map([...reportFor(row).flatMap((r) => r.sources), ...row.excerpts].map((s) => [s.key, s]))
/** Every photograph the edition prints, once each, in printing order. */
export function photosUsed(row: Edition): string[] {
  const placed = row.articles.flatMap((a) => a.photos ?? [])
  return [...new Set([...(row.cover ? [row.cover] : []), ...placed, ...row.photoOrder])]
}

export type Finding = { id: string; level: 'stop' | 'check'; text: string; stage: 'writing' | 'photographs' | 'evidence' | 'layout' }
const empty = (p: Piece) => !p.body.trim() && !p.photos?.length && !p.entries?.some((e) => e.label.trim() || e.text.trim()) && !p.figures?.length
/**
 * What the owner should look at before publishing. `stop` prevents publication. These are checks of
 * form and provenance. Whether a sentence is true is for the owner to decide.
 */
export function findings(row: Edition): Finding[] {
  const out: Finding[] = []
  const add = (level: Finding['level'], stage: Finding['stage'], id: string, text: string) => out.push({ id, level, stage, text })
  const reports = reportFor(row), sources = sourcesOf(row), figures = figuresOf(row)
  if (!row.headline.trim()) add('stop', 'writing', 'headline', 'The front page has no headline.')
  if (!reports.length) add('stop', 'evidence', 'evidence', 'No records have been gathered yet.')
  for (const r of reports) if (r.status === 'unavailable' && row.sections.includes(r.id)) add('check', 'evidence', 'down-' + r.id, r.title + ' could not be read. It will be missing from this edition.')
  if (row.headline.length > 110) add('check', 'writing', 'long-headline', 'The main headline is very long. It will fill much of the front page.')
  for (const p of row.articles) {
    const name = p.title.trim() || (p.kind ? pieces[p.kind].label : 'Personal editorial')
    if (!p.title.trim()) add('stop', 'writing', 'title-' + p.id, name + ' has no title.')
    if (p.kind && empty(p)) add('stop', 'writing', 'empty-' + p.id, '“' + name + '” is empty.')
    if (p.kind === 'figures' && p.figures?.some((k) => !figures.has(k))) add('check', 'evidence', 'figure-' + p.id, '“' + name + '” uses a figure this edition no longer has. It will not be printed.')
    if (p.origin && !p.evidence?.length) add('check', 'writing', 'unsupported-' + p.id, '“' + name + '” came from an external draft and cites no evidence.')
    if (p.kind === 'quote' && !p.attribution?.trim()) add('check', 'writing', 'attribution-' + p.id, 'A pull quote does not say whose words it holds.')
  }
  const waiting = row.bridge?.proposals.filter((p) => p.state === 'Waiting').length ?? 0
  if (waiting) add('check', 'writing', 'waiting', (waiting === 1 ? 'One external draft has' : waiting + ' external drafts have') + ' not been reviewed. Publishing leaves ' + (waiting === 1 ? 'it' : 'them') + ' out.')
  const plain = photosUsed(row).filter((id) => !row.captions['photo:' + id]?.trim()).length
  if (plain) add('check', 'photographs', 'captions', (plain === 1 ? 'One photograph has' : plain + ' photographs have') + ' no caption.')
  if (row.cover && !sources.has('photo:' + row.cover)) add('check', 'photographs', 'cover', 'The cover photograph is no longer among the sources of this edition.')
  if (longFront(row.coverStory) && row.layout?.hero === 'Beside') add('check', 'layout', 'beside', 'The front page story is too long to sit beside its photograph, so the photograph will be placed above it.')
  return out
}
