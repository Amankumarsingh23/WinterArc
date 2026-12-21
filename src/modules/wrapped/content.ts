import type { WinterDB } from '../../core/database'
import { bookChapters, yearbookContent, type BookStyle, type YearbookContent } from '../../core/yearbook-schema'
import { photoChoices } from '../keepsakes/material'
import type { ChapterId } from './line'
import type { Moment, Retrospective } from './model'
import type { Item } from './rooms'
import { styleOf, type EditionId } from './style'

/**
 * What the owner decided about one retrospective, kept apart from what was recorded. The records are never edited:
 * `arrange` puts the two together each time a chapter is drawn, so a fresh reading can never undo a choice.
 */
export type Content = YearbookContent
export type Choices = Omit<Content, 'snapshot'>
export const blankChoices = (r: Retrospective, style: BookStyle): Choices => ({
  renderer: 1, title: r.span.title, introduction: '', letter: '', captions: {}, titles: {}, order: [...bookChapters], removed: [], front: [], picks: {}, few: [], drawer: [], style,
})
export const contentOf = (r: Retrospective, choices: Choices): Content => { const snapshot = { ...r }; delete snapshot.few; return { ...choices, snapshot } }
export const beginning = (r: Retrospective, edition: EditionId) => contentOf(r, blankChoices(r, styleOf(edition)))
export const choicesOf = (c: Content): Choices => { const rest: Partial<Content> = { ...c }; delete rest.snapshot; return rest as Choices }
/** Only the parts of a stored row that belong to the book itself. */
export const contentFrom = (row: unknown): Content => yearbookContent.strip().parse(row)

/** The records as the owner arranged them. Figures stay as they are: taking a spine off the shelf does not unread a book. */
export function arrange(r: Retrospective, c: Pick<Choices, 'removed' | 'front' | 'picks' | 'few'>): Retrospective {
  if (!c.removed.length && !c.front.length && !c.few.length && !Object.keys(c.picks).length) return r
  const out = new Set(c.removed), rank = new Map(c.front.map((k, i) => [k, i]))
  const keep = <T extends Item>(list: readonly T[]) => list.filter((x) => !out.has(x.key)).map((x, i) => ({ x, i })).sort((a, b) => (rank.get(a.x.key) ?? 1e6) - (rank.get(b.x.key) ?? 1e6) || a.i - b.i).map(({ x }) => x)
  return {
    ...r, few: c.few,
    panes: r.panes.map((p) => {
      const moment = c.picks[p.part.key] ?? p.moment
      return !moment || out.has('window:' + p.part.key) || out.has(momentKey(moment)) ? { ...p, moment: undefined, state: p.state === 'ahead' ? 'ahead' : 'closed' } : { ...p, moment, state: 'open' }
    }),
    stretches: r.stretches.map((s) => ({ ...s, landmarks: s.landmarks.filter((l) => !out.has(l.key)) })), undated: r.undated.filter((l) => !out.has(l.key)),
    rooms: {
      ...r.rooms, books: keep(r.rooms.books), films: keep(r.rooms.films), works: keep(r.rooms.works), visits: keep(r.rooms.visits), movements: keep(r.rooms.movements),
      stars: keep(r.rooms.stars).map((s) => ({ ...s, joined: s.joined.filter((k) => !out.has(k)) })),
    },
  }
}
export const momentKey = (m: Moment) => (m.type === 'photograph' ? 'memories:' : 'keepsakes:') + m.id
/** Everything an owner can take out of a chapter or move to its front. */
export function listOf(id: ChapterId, r: Retrospective): { key: string; title: string; note: string }[] {
  const { books, stars, films, works, visits, movements } = r.rooms
  switch (id) {
    case 'mind': return [...books.map((b) => ({ key: b.key, title: b.title, note: 'Book, ' + b.date })), ...stars.map((s) => ({ key: s.key, title: s.title, note: 'Concept, ' + s.domain }))]
    case 'culture': return films.map((f) => ({ key: f.key, title: f.title, note: f.kind + ', ' + f.date + (f.favourite ? ', favourite' : '') }))
    case 'made': return works.map((w) => ({ key: w.key, title: w.title, note: w.date }))
    case 'world': return visits.map((v) => ({ key: v.key, title: v.title, note: v.date }))
    case 'moments': return r.panes.flatMap((p) => (p.moment ? [{ key: momentKey(p.moment), title: p.moment.caption || (p.moment.type === 'photograph' ? 'A photograph' : 'A keepsake'), note: p.part.label + '. ' + p.moment.reason }] : []))
    case 'motion': return movements.map((m) => ({ key: m.key, title: m.title, note: m.kind + ', ' + m.date }))
    case 'road': return [...r.stretches.flatMap((s) => s.landmarks), ...r.undated].map((l) => ({ key: l.key, title: l.title, note: l.date }))
    default: return []
  }
}
export const reorderable = (id: ChapterId) => ['culture', 'made', 'world', 'mind'].includes(id)
/** The pictures that could hang in one window, with the reasons Atlas can give for each. */
export async function windowChoices(db: WinterDB, r: Retrospective, from: string, to: string): Promise<Moment[]> {
  const end = r.span.through && r.span.through < to ? r.span.through : to
  if (from > end) return []
  const rows = (await db.rows('memories').where('date').between(from, end, true, true).toArray()).filter((m) => !r.span.arcId || m.arcId === r.span.arcId || m.galleryArcId === r.span.arcId)
  const liked = new Set(rows.filter((m) => m.favorite).map((m) => m.id))
  const kept = r.span.arcId ? [] : await db.rows('keepsakes').where('date').between(from, end, true, true).filter((k) => k.state === 'Kept').toArray()
  return [
    ...(await photoChoices(db, rows)).map((p): Moment => ({ type: 'photograph', id: p.id, date: p.date, caption: p.caption, reason: 'You chose it.' + (liked.has(p.id) ? ' It is a favourite.' : '') })),
    ...kept.map((k): Moment => ({ type: 'keepsake', id: k.id, date: k.date, caption: '', reason: 'You chose it.', kind: k.kind, scene: k.scene, art: k.art })),
  ]
}

/** What differs between the records a draft was made from and the records now, in words the owner can judge. */
export function changes(then: Retrospective, now: Retrospective): string[] {
  const out: string[] = [], say = (n: number, one: string, many: string, what: string) => { if (n) out.push(`${n} ${n === 1 ? one : many} ${what}`) }
  // Validating a snapshot can change property insertion order without changing the record.
  const canonical = (item: object) => JSON.stringify(item, Object.keys(item).sort())
  const compare = (a: readonly { key: string; title: string }[], b: readonly { key: string; title: string }[], one: string, many: string) => {
    const before = new Map(a.map((x) => [x.key, x])), after = new Map(b.map((x) => [x.key, x]))
    say(b.filter((x) => !before.has(x.key)).length, one, many, 'added')
    say(a.filter((x) => !after.has(x.key)).length, one, many, 'no longer there')
    say(b.filter((x) => before.has(x.key) && canonical(before.get(x.key)!) !== canonical(x)).length, one, many, 'changed')
  }
  const { rooms: a } = then, { rooms: b } = now
  compare(a.books, b.books, 'book', 'books')
  compare(a.stars, b.stars, 'concept', 'concepts')
  compare(a.films, b.films, 'title', 'titles')
  compare(a.works, b.works, 'project', 'projects')
  compare(a.visits, b.visits, 'visit', 'visits')
  compare(a.movements, b.movements, 'activity', 'activities')
  const road = (r: Retrospective) => [...r.stretches.flatMap((s) => s.landmarks), ...r.undated]
  compare(road(then), road(now), 'landmark', 'landmarks')
  say(now.panes.filter((p, i) => p.moment?.id !== then.panes[i]?.moment?.id || p.moment?.caption !== then.panes[i]?.moment?.caption).length, 'window', 'windows', 'with another suggestion')
  const id = (f: Retrospective['figures'][number]) => f.metric + (f.currency ?? ''), old = new Map(then.figures.map((f) => [id(f), f.value]))
  const moved = now.figures.filter((f) => (old.get(id(f)) ?? null) !== f.value)
  for (const f of moved.slice(0, 6)) out.push(`${f.name}: ${old.get(id(f)) ?? 'not recorded'}, now ${f.value ?? 'not recorded'}`)
  if (moved.length > 6) out.push(`${moved.length - 6} more figures changed`)
  if (then.span.through !== now.span.through) out.push('the last day counted')
  if (!out.length && JSON.stringify([then.days, then.rooms.cloth]) !== JSON.stringify([now.days, now.rooms.cloth])) out.push('the days with something recorded')
  return out
}
