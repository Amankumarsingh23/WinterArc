import { secretProblem } from '../../core/admin-schema'
import type { WinterDB } from '../../core/database'
import { bookChapters } from '../../core/yearbook-schema'
import { resolveRefs, type Resolved } from '../discover/records'
import { metricById, type World } from '../evidence/catalogue'
import { defaultWorlds, privateTable, standardWorlds, textGuard } from '../evidence/scopes'
import { photoStates } from '../keepsakes/repository'
import { momentKey, type Content } from './content'
import { inDrawer } from './figures'
import type { ChapterId } from './line'
import { readRetrospective, type Retrospective } from './model'
import { rangeWords } from './period'
import { placedPhotos } from './repository'
import { chapterNames } from './walls'
import { dayText } from './words'

/**
 * A copy of a yearbook for somebody else. It is a second composition and not a setting of the first: keeping
 * something in a book never allows it to be shared. Everything is examined again, against the records and the
 * privacy settings of this moment, each time the page is opened. The choices are never stored.
 *
 * - `ready`: an ordinary record from a world that Atlas shares by default. Ticked at first.
 * - `ask`: may go, but only when the owner ticks it for this copy. All writing and every photograph is here.
 * - `withheld`: cannot be ticked. Anything that cannot be checked is withheld.
 */
export type Part = { id: string; group: 'Words' | 'Worlds' | 'Photographs' | ChapterId; label: string; state: 'ready' | 'ask' | 'withheld'; why?: string; world?: World }
/** `days` and `cloth` as they read today: the copy shows no day that has since been emptied or hidden. */
export type Review = { parts: Part[]; now: Pick<Retrospective, 'days' | 'rooms'> }

const refOf = (key: string) => { const at = key.indexOf(':'); return { table: key.slice(0, at), id: key.slice(at + 1) } }
const plain = ['year', 'quarter', 'month', 'custom', 'lifetime']
/** The worlds that are woven, by the name of their thread. */
const threadWorld: Record<string, World> = { 'Hobby sessions': 'Playground', 'Days on projects and experiments': 'Playground', 'Attempts at coding problems': 'Workshop' }
type Shown = { chapter: ChapterId; key: string; ref: { table: string; id: string }; title: string; label: string; world: World }
function shownIn(r: Retrospective): Shown[] {
  const { rooms } = r, of = (chapter: ChapterId, world: World, rows: readonly { key: string; title: string }[], note: (i: number) => string): Shown[] => rows.map((x, i) => ({ chapter, world, key: x.key, title: x.title, label: x.title + note(i), ref: refOf(x.key) }))
  const road = [...r.stretches.flatMap((s) => s.landmarks), ...r.undated]
  return [
    ...of('mind', 'Library', rooms.books, (i) => ', ' + rooms.books[i].author), ...of('mind', 'Skills', rooms.stars, (i) => ', ' + rooms.stars[i].domain), ...of('culture', 'Cinema', rooms.films, () => ''),
    ...of('made', 'Playground', rooms.works, () => ''), ...of('world', 'Explorer', rooms.visits, (i) => (rooms.visits[i].where ? ', ' + rooms.visits[i].where : '')), ...of('motion', 'Vitality', rooms.movements, (i) => ', ' + dayText(rooms.movements[i].date)),
    ...road.map((l): Shown => ({ chapter: 'road', key: l.key, title: l.title, label: l.title, ref: refOf(l.record), world: l.kind.startsWith('arc') ? 'Arcs' : l.kind === 'dream' ? 'Before 30' : 'Life in Chapters' })),
  ]
}

export async function review(db: WinterDB, c: Content, { zone, today }: { zone: string; today: string }): Promise<Review> {
  const r = c.snapshot, shown = shownIn(r), photos = [...new Map(placedPhotos(c).map((p) => [p.id, p])).values()], panes = r.panes.flatMap((p) => (p.moment ? [p.moment] : []))
  const owner = r.span.kind === 'arc' || r.span.kind === 'chapter' ? { table: r.span.kind === 'arc' ? 'arcs' : 'lifeEntries', id: r.span.key } : undefined
  const refs = [...shown.map((s) => s.ref), ...(owner ? [owner] : [])]
  const entries = refs.filter((x) => x.table === 'lifeEntries' || x.table === 'dreams')
  const [guard, resolved, states, links, lives, dreams, places, cards, now] = await Promise.all([
    textGuard(db), resolveRefs(db, refs), photoStates(db, photos),
    db.rows('circleShared').where('[table+target]').anyOf([...refs.map((x) => [x.table, x.id]), ...photos.map((p) => ['memories', p.id])]).toArray(),
    db.rows('lifeEntries').bulkGet(entries.filter((x) => x.table === 'lifeEntries').map((x) => x.id)), db.rows('dreams').bulkGet(entries.filter((x) => x.table === 'dreams').map((x) => x.id)),
    db.rows('places').bulkGet(r.rooms.visits.map((v) => refOf(v.key).id)), db.rows('keepsakes').bulkGet(panes.flatMap((m) => (m.type === 'keepsake' ? [m.id] : []))),
    r.span.through ? readRetrospective(db, r.span, { zone, today, worlds: standardWorlds }) : r,
  ])
  const people = new Map((await db.rows('circlePeople').bulkGet([...new Set(links.map((l) => l.person))])).flatMap((p) => (p ? [[p.id, p] as const] : [])))
  const linked = (table: string, id: string) => links.filter((l) => l.table === table && l.target === id).map((l) => people.get(l.person))
  const closed = (table: string, id: string) => linked(table, id).some((p) => !p || p.visibility !== 'Normal')
  // A life entry or a dream that refers to a private world stays here, whatever its own words say.
  const tied = new Set([...lives, ...dreams].flatMap((row) => (row?.refs.some((x) => privateTable(x.table)) ? [row.id] : []))), homes = new Set(places.flatMap((p) => (p?.home ? [p.id] : [])))
  // Closing an arc archives it, so only there does "archived" not mean "put away".
  const shut = (x: Resolved): string | undefined =>
    x.status === 'unavailable' || x.status === 'invalid' ? 'The record is no longer there to check.'
      : privateTable(x.ref.table) ? 'This kind of record stays on this device.'
      : x.tier !== 'standard' || !x.world || !standardWorlds.includes(x.world) || (x.status !== 'available' && !(x.status === 'archived' && x.ref.table === 'arcs')) || tied.has(x.ref.id) ? 'It is private, or it was put away.'
      : homes.has(x.ref.id) ? 'It is your home.'
      : closed(x.ref.table, x.ref.id) ? 'It is connected to a private person.' : undefined

  const parts: Part[] = []
  const words = (id: string, label: string, text: string | undefined, group: Part['group'] = 'Words', barred?: string) => {
    if (!text?.trim()) return
    const why = barred ?? (secretProblem(text) ? 'It looks like it holds a number, password or code.' : !guard(text) ? 'It may identify a person or organization in Atlas.' : undefined)
    parts.push(why ? { id, group, label, state: 'withheld', why } : { id, group, label, state: 'ask' })
  }
  if (r.span.kind === 'birthday') parts.push({ id: 'birthday', group: 'Words', label: 'The dates of this book, which give away your birthday', state: 'ask', why: 'A copy cannot be made without its dates.' })
  if (!(plain.includes(r.span.kind) && c.title === r.span.title)) words('title', 'Title: ' + c.title, c.title, 'Words', owner ? shut(resolved.at(-1)!) : undefined)
  words('introduction', 'Your introduction', c.introduction)
  words('letter', 'Your letter', c.letter)
  for (const id of bookChapters) {
    if (!c.order.includes(id)) continue
    words('name:' + id, 'Your name for ' + chapterNames[id] + ': ' + (c.titles[id] ?? ''), c.titles[id])
    words('caption:' + id, 'Your line under ' + chapterNames[id] + ': ' + (c.captions[id] ?? ''), c.captions[id])
  }
  // The wheel, the cloth and the totals tell which worlds a day belonged to, so each world is asked for by itself.
  const present = new Set([...r.days.flatMap((d) => d.worlds), ...r.figures.filter((f) => f.value !== null && f.state !== 'none').map((f) => f.world), ...shown.map((s) => s.world)])
  for (const world of standardWorlds) if (present.has(world)) parts.push({ id: 'world:' + world, group: 'Worlds', label: world, state: defaultWorlds.shareable.includes(world) ? 'ready' : 'ask', world })
  shown.forEach((s, i) => {
    const why = shut(resolved[i]) ?? (guard(s.label) ? undefined : 'It may name a person or hold an identifier.')
    parts.push({ id: 'record:' + s.key, group: s.chapter, label: s.label, world: s.world, state: why ? 'withheld' : defaultWorlds.shareable.includes(s.world) ? 'ready' : 'ask', why })
  })
  const gone = (id: string) => (states.get(id) !== 'ready' ? 'It was deleted, hidden or replaced in Memory Lane.' : closed('memories', id) ? 'It is connected to a private person.' : undefined)
  const friend = (id: string) => (linked('memories', id).length ? 'It is connected to someone in Inner Circle.' : undefined)
  if (c.coverPhoto && c.style.cover === 'photo') { const why = gone(c.coverPhoto); parts.push({ id: 'cover', group: 'Photographs', label: 'The photograph on the cover', state: why ? 'withheld' : 'ask', why: why ?? friend(c.coverPhoto) }) }
  const still = new Set(cards.flatMap((k) => (k?.state === 'Kept' ? [k.id] : [])))
  for (const p of r.panes) {
    const m = p.moment
    if (!m) continue
    const key = momentKey(m), photo = m.type === 'photograph', why = photo ? gone(m.id) : still.has(m.id) ? undefined : 'The keepsake is no longer there to check.'
    parts.push({ id: 'pane:' + key, group: 'Photographs', label: p.part.label + ': ' + (photo ? (m.caption || 'a photograph') : 'the drawing of a keepsake'), state: why ? 'withheld' : 'ask', why: why ?? (photo ? friend(m.id) : undefined) })
    if (!why) words('says:' + key, 'Caption: ' + m.caption, m.caption, 'Photographs')
  }
  return { parts, now: { days: now.days, rooms: now.rooms } }
}
/** What is ticked when the page opens. */
export const firstTicks = (parts: readonly Part[]) => new Set(parts.filter((p) => p.state === 'ready').map((p) => p.id))

/**
 * The copy itself. What is left out is absent from it, never hidden in it: no identifiers, no links, no drawer,
 * no list of what is missing. When one record of a world stays behind, the totals of that world stay behind too,
 * because the difference would tell that something is not shown.
 */
export function shareable(c: Content, { parts, now }: Review, ticks: ReadonlySet<string>): { content: Content; allowed: ReadonlySet<string>; blocked?: string } {
  const may = new Set(parts.filter((p) => p.state !== 'withheld' && ticks.has(p.id)).map((p) => p.id)), r = c.snapshot
  const text = (id: string, value: string) => (may.has(id) ? value : ''), open = (world: World) => may.has('world:' + world)
  const short = new Set(parts.filter((p) => p.id.startsWith('record:') && !may.has(p.id)).map((p) => p.world))
  let count = 0
  const names = new Map<string, string>(), alias = (key: string) => { if (!names.has(key)) names.set(key, 'n' + ++count); return names.get(key)! }
  const take = <T extends { key: string; href?: string }>(rows: readonly T[]) => rows.filter((x) => may.has('record:' + x.key)).map((x) => ({ ...x, key: alias(x.key), href: undefined }))
  const road = <T extends { key: string }>(rows: readonly T[]) => rows.filter((x) => may.has('record:' + x.key)).map((x) => ({ ...x, key: alias(x.key), record: alias(x.key), href: '/atlas/wrapped' }))
  const today = new Map(now.days.map((d) => [d.date, new Set(d.worlds)])), woven = new Map(now.rooms.cloth.threads.map((x) => [x.name, x.counts]))
  const allowed = new Set<string>()
  if (may.has('cover') && c.coverPhoto) allowed.add(c.coverPhoto)
  const panes = r.panes.map((p) => {
    const m = p.moment, key = m && momentKey(m)
    if (!m || !may.has('pane:' + key)) return { ...p, others: 0, moment: undefined, state: p.state === 'ahead' ? p.state : ('closed' as const) }
    if (m.type === 'photograph') allowed.add(m.id)
    return { ...p, others: 0, moment: { ...m, caption: text('says:' + key, m.caption), reason: '' } }
  })
  const figures = r.figures.filter((f) => !inDrawer(f.world) && open(f.world) && !short.has(f.world) && metricById(f.metric.split('@')[0])?.privacy === 'standard')
  const custom = !plain.includes(r.span.kind), exact = rangeWords(r.span)
  const title = may.has('title') ? c.title : !custom ? r.span.title : exact
  const chosen = (kind: 'name' | 'caption', from: Content['titles']) => Object.fromEntries(bookChapters.flatMap((id) => (may.has(kind + ':' + id) ? [[id, from[id]!]] : []))) as Content['titles']
  const snapshot: Content['snapshot'] = {
    ...r, span: { ...r.span, ...(custom && { kind: 'custom' as const, key: 'shared', title, arcId: undefined }) }, worlds: r.worlds.filter(open), figures, definitions: r.definitions.filter((d) => figures.some((f) => f.metric === d.metric)), missing: [], limitations: [],
    days: r.days.flatMap((d) => { const worlds = d.worlds.filter((w) => open(w) && !short.has(w) && today.get(d.date)?.has(w)); return worlds.length ? [{ date: d.date, worlds }] : [] }),
    panes, stretches: r.stretches.map((s) => ({ ...s, landmarks: road(s.landmarks) })), undated: road(r.undated),
    rooms: {
      books: take(r.rooms.books), films: take(r.rooms.films), works: take(r.rooms.works), visits: take(r.rooms.visits), movements: take(r.rooms.movements),
      stars: take(r.rooms.stars).map((s) => ({ ...s, joined: s.joined.filter((k) => may.has('record:' + k)).map(alias) })),
      cloth: { ...r.rooms.cloth, threads: r.rooms.cloth.threads.flatMap((x) => {
        const live = woven.get(x.name), counts = x.counts.map((n, i) => Math.min(n, live?.[i] ?? 0))
        return open(threadWorld[x.name]) && !short.has(threadWorld[x.name]) && counts.some(Boolean) ? [{ name: x.name, counts }] : []
      }) },
    },
  }
  const content: Content = {
    ...c, title, introduction: text('introduction', c.introduction), letter: text('letter', c.letter), titles: chosen('name', c.titles), captions: chosen('caption', c.captions), drawer: [], removed: [], front: [], picks: {},
    coverPhoto: may.has('cover') ? c.coverPhoto : undefined, coverPrint: undefined, snapshot,
  }
  return { content, allowed, ...(r.span.kind === 'birthday' && !may.has('birthday') && { blocked: 'This book runs from birthday to birthday. Tick its dates first, or make another book for the calendar year.' }) }
}
