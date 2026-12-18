import Dexie from 'dexie'
import type { Row, WinterDB } from '../../core/database'
import {
  bondPair, circleKeys, circleSchemas, directedBonds, makesCycle, monthDay, nameKey, personTerms, sharedKey, words,
  type CircleKey, type CircleRefTable,
} from '../../core/circle-schema'
import { historicalBounds } from '../../core/life-schema'
import { stampRow } from '../../core/identity'
import { addMonths } from '../calendar/dates'

export const root = '/atlas/circle'
export type Circle<K extends CircleKey = CircleKey> = Row<K>
export type Person = Row<'circlePeople'>
export type Bond = Row<'circleBonds'>
export type Shared = Row<'circleShared'>
export type Occasion = Row<'circleOccasions'>

/** URL slug ↔ store. Routes are stable: /atlas/circle/<slug>/<id>. */
export const collections = {
  people: { key: 'circlePeople', label: 'People', one: 'person' },
  groups: { key: 'circleGroups', label: 'Relationship groups', one: 'group' },
  moments: { key: 'circleMoments', label: 'Relationship history', one: 'moment' },
  occasions: { key: 'circleOccasions', label: 'Important occasions', one: 'occasion' },
  gifts: { key: 'circleGifts', label: 'The Gift Cabinet', one: 'gift idea' },
  intentions: { key: 'circleIntentions', label: 'For the People I Love', one: 'intention' },
  gratitude: { key: 'circleGratitude', label: 'The Gratitude Archive', one: 'gratitude entry' },
  heritage: { key: 'circleHeritage', label: 'The Heritage Archive', one: 'heritage record' },
} as const satisfies Record<string, { key: CircleKey; label: string; one: string }>
export type Slug = keyof typeof collections

export const personName = (p: Pick<Person, 'displayName' | 'preferredName'>) => p.preferredName || p.displayName
export function label(key: CircleKey, row: Circle): string {
  const r = row as unknown as Record<string, unknown>
  if (key === 'circlePeople') return (row as Person).displayName
  if (key === 'circleBonds') return (row as Bond).kind
  return String(r.title ?? r.name ?? row.id)
}
export function dateOf(key: CircleKey, row: Circle): string {
  const r = row as unknown as Record<string, unknown>
  if (key === 'circleOccasions') { const o = row as Occasion; return o.year && o.day ? String(o.year) + '-' + o.md : '' }
  if (key === 'circlePeople') return (row as Person).metWhen
  return String(r.date ?? r.start ?? r.when ?? r.target ?? '')
}

export class Conflict extends Error {}

/** Fields derived on every save so indexes never drift from the record. */
function derive(key: CircleKey, d: Record<string, unknown>) {
  if (key === 'circlePeople') {
    d.birthMD = monthDay(d.birthMonth as number | undefined, d.birthDay as number | undefined)
    d.terms = personTerms(d as never)
  }
  if (key === 'circleOccasions') d.md = monthDay(d.month as number, d.day as number | undefined)
  if (key === 'circleMoments') d.terms = words(String(d.title ?? ''), String(d.kind ?? ''))
  if (key === 'circleHeritage') d.terms = words(String(d.title ?? ''), String(d.kind ?? ''), String(d.language ?? ''), String(d.place ?? ''), String(d.era ?? ''))
  if (key === 'circleBonds') d.pair = bondPair(String(d.kind), String(d.from), String(d.to))
}

/** Validates, keeps a bounded revision trail and refuses to overwrite a record changed elsewhere. */
export async function save<K extends CircleKey>(db: WinterDB, key: K, input: Record<string, unknown>, previous?: Circle<K>, note = 'Edited') {
  if (key === 'circleShared') throw Error('Use link() for shared experiences.')
  const stamp = stampRow(previous?.id ?? (input.id as string | undefined), previous?.created)
  const draft: Record<string, unknown> = { ...previous, ...input, ...stamp }
  if (previous && 'history' in previous) {
    const { history, ...rest } = previous as Circle & { history: { at: string; note: string; data: string }[] }
    draft.history = [...history, { at: previous.updated, note, data: JSON.stringify(rest) }].slice(-30)
    draft.updated = new Date(Math.max(Date.now(), Date.parse(previous.updated) + 1)).toISOString()
  }
  for (const k of Object.keys(draft)) if (draft[k] === null) delete draft[k]
  derive(key, draft)
  const row = circleSchemas[key].parse(draft) as Circle<K>
  const tables = key === 'circleBonds' ? [db.rows('circleBonds'), db.rows('circlePeople')] : key === 'circlePeople' ? [db.rows('circlePeople')] : [db.rows(key)]
  await db.transaction('rw', tables, async () => {
    const stored = await db.rows(key).get(row.id)
    if ((stored?.updated ?? undefined) !== (previous?.updated ?? undefined)) throw new Conflict('This record changed in another tab. Reopen it before saving.')
    if (key === 'circlePeople' && (row as Person).self) {
      const others = await db.rows('circlePeople').filter((p) => p.self && p.id !== row.id).count()
      if (others) throw Error('Another person is already marked as you.')
    }
    if (key === 'circleBonds') await checkBond(db, row as Bond)
    await db.rows(key).put(row as never)
  })
  return row
}

/** Structural rules for a family relationship. Called inside the writing transaction. */
async function checkBond(db: WinterDB, b: Bond) {
  const [from, to] = await db.rows('circlePeople').bulkGet([b.from, b.to])
  if (!from || !to) throw Error('Both people must exist in the catalogue.')
  const clash = await db.rows('circleBonds').where('pair').equals(b.pair).first()
  if (clash && clash.id !== b.id) throw Error('This relationship is already recorded.')
  if (b.kind === 'Parent') {
    const inverse = await db.rows('circleBonds').where('pair').equals(bondPair('Parent', b.to, b.from)).first()
    if (inverse && inverse.id !== b.id) throw Error('These two people are already recorded the other way round.')
    const edges = await db.rows('circleBonds').where('kind').equals('Parent').toArray()
    if (makesCycle(edges, b.from, b.to, b.id)) throw Error('This would make someone their own ancestor.')
  }
  if (!directedBonds.has(b.kind) && b.from === b.to) throw Error('A person cannot be related to themselves.')
}

const peopleStores = ['circleMoments', 'circleOccasions', 'circleGifts', 'circleIntentions', 'circleGratitude', 'circleHeritage'] as const

/**
 * Deletes one Inner Circle record inside a transaction scoped to Inner Circle stores. Links to
 * photographs, journeys, letters, transactions or Career records are references only, so no other
 * world's record can be removed from here.
 */
export async function remove(db: WinterDB, key: CircleKey, id: string) {
  await db.transaction('rw', circleKeys.map((k) => db.rows(k)), async () => {
    await db.rows(key).delete(id)
    if (key === 'circlePeople') {
      await db.rows('circleBonds').where('from').equals(id).or('to').equals(id).delete()
      await db.rows('circleShared').where('[person+date]').between([id, Dexie.minKey], [id, Dexie.maxKey]).delete()
      for (const k of peopleStores) {
        const rows = await db.rows(k).where('people').equals(id).toArray()
        await db.rows(k).bulkPut(rows.map((r) => ({ ...r, people: r.people.filter((x) => x !== id) })) as never)
      }
      const told = await db.rows('circleHeritage').filter((h) => h.storyteller === id).toArray()
      await db.rows('circleHeritage').bulkPut(told.map((h) => ({ ...h, storyteller: undefined })))
      const quoted = await db.rows('circleMoments').filter((m) => m.quotes.some((q) => q.speaker === id)).toArray()
      await db.rows('circleMoments').bulkPut(quoted.map((m) => ({ ...m, quotes: m.quotes.map((q) => (q.speaker === id ? { ...q, speaker: undefined } : q)) })))
    }
    if (key === 'circleGroups') {
      const members = await db.rows('circlePeople').where('groups').equals(id).toArray()
      await db.rows('circlePeople').bulkPut(members.map((p) => ({ ...p, groups: p.groups.filter((g) => g !== id) })))
    }
    if (key === 'circleOccasions') {
      const gifts = await db.rows('circleGifts').filter((g) => g.occasionId === id).toArray()
      await db.rows('circleGifts').bulkPut(gifts.map((g) => ({ ...g, occasionId: undefined })))
    }
  })
}

/** The date a linked record sits at, read from the source. Unknown dates sort last. */
export function sourceDate(table: CircleRefTable, row: Record<string, unknown>) {
  if (table === 'envelopes') return String(row.opened ?? row.opening ?? '').slice(0, 10)
  if (table === 'pressEditions') return String(row.published ?? '').slice(0, 10)
  return String(row.date ?? row.start ?? row.discovered ?? row.completed ?? row.target ?? '').slice(0, 10)
}

/**
 * Shared experiences store a sort date read from the source when linked, for indexed paging. When the
 * original record's date is later corrected, this re-reads it and updates the stored sort date (and
 * nothing else), so Our Story and period views place it where the source now says. Displays already
 * read the source live; the Day Machine never relies on the stored date. Returns how many moved.
 */
export async function reconcileShared(db: WinterDB, rows?: Shared[]) {
  const list = rows ?? (await db.rows('circleShared').toArray())
  const byTable = new Map<string, Shared[]>()
  for (const s of list) byTable.set(s.table, [...(byTable.get(s.table) ?? []), s])
  const moved: Shared[] = []
  for (const [table, links] of byTable) {
    const sources = (await db.table(table).bulkGet(links.map((l) => l.target))) as (Record<string, unknown> | undefined)[]
    links.forEach((l, i) => {
      const source = sources[i]
      if (!source) return
      const date = sourceDate(l.table, source)
      if (date !== l.date) moved.push({ ...l, date })
    })
  }
  if (moved.length)
    await db.transaction('rw', db.rows('circleShared'), async () => {
      for (const m of moved) await db.rows('circleShared').update(m.id, { date: m.date })
    })
  return moved.length
}

/** Links one record from another world to several people. The source is never copied. */
export async function link(db: WinterDB, people: string[], table: CircleRefTable, target: string, note = '') {
  return db.transaction('rw', [db.rows('circleShared'), db.rows('circlePeople'), db.table(table)], async () => {
    const source = (await db.table(table).get(target)) as Record<string, unknown> | undefined
    if (!source) throw Error('That record is unavailable.')
    const found = await db.rows('circlePeople').bulkGet(people)
    if (found.some((p) => !p)) throw Error('Choose people from the catalogue.')
    const keys = people.map((p) => sharedKey(p, table, target))
    const existing = new Set((await db.rows('circleShared').where('key').anyOf(keys).toArray()).map((r) => r.key))
    const time = new Date().toISOString()
    const rows = people.filter((p) => !existing.has(sharedKey(p, table, target))).map((person) => circleSchemas.circleShared.parse({ ...stampRow(undefined, time), person, table, target, date: sourceDate(table, source), note, key: sharedKey(person, table, target) }))
    await db.rows('circleShared').bulkAdd(rows)
    return rows.length
  })
}
export async function unlink(db: WinterDB, person: string, table: string, target: string) {
  await db.rows('circleShared').where('key').equals(sharedKey(person, table, target)).delete()
}
/** Everyone a record is shared with: the reverse lookup used by Career and other worlds. */
export async function sharedWith(db: WinterDB, table: string, target: string) {
  const rows = await db.rows('circleShared').where('[table+target]').equals([table, target]).toArray()
  return (await db.rows('circlePeople').bulkGet(rows.map((r) => r.person))).filter((p) => p !== undefined)
}

/**
 * Records shared with someone, dated in [from, to] by the source record as it is now: the sort date
 * stored on the link is only an index and may lag. Each record appears once with everyone it is
 * shared with. Financial records, unopened letters, private records and hidden photographs
 * (including those in hidden albums) are never returned.
 */
export async function sharedRecords(db: WinterDB, from: string, to: string) {
  const targets = new Map<string, { table: CircleRefTable; id: string; people: string[] }>()
  for (const l of await db.rows('circleShared').toArray()) {
    if (l.table === 'moneyTransactions') continue
    const key = l.table + ':' + l.target
    const known = targets.get(key)
    if (known) known.people.push(l.person)
    else targets.set(key, { table: l.table, id: l.target, people: [l.person] })
  }
  const byTable = new Map<CircleRefTable, string[]>()
  for (const t of targets.values()) byTable.set(t.table, [...(byTable.get(t.table) ?? []), t.id])
  const found: { table: CircleRefTable; id: string; date: string; people: string[]; row: Record<string, unknown> }[] = []
  for (const [table, ids] of byTable) {
    const rows = ((await db.table(table).bulkGet(ids)) as (Record<string, unknown> | undefined)[]).filter((row) => row !== undefined)
    const visible = table === 'memories' ? new Set((await (await import('../memories/repository')).resurfacing(db, rows as never)).map((p) => p.id)) : undefined
    for (const row of rows) {
      const id = String(row.id)
      if (row.hidden === true || row.private === true || (visible && !visible.has(id))) continue
      if (table === 'envelopes' && row.state !== 'Opened') continue
      const date = sourceDate(table, row)
      if (date.length !== 10 || date < from || date > to) continue
      found.push({ table, id, date, people: targets.get(table + ':' + id)!.people, row })
    }
  }
  return found
}

/** Resolves a reference to a privacy-safe label and route. Sealed letter contents and titles stay sealed. */
export const refTargets: Record<CircleRefTable, { label: string; path: string }> = {
  memories: { label: 'Photograph', path: '/atlas/memories/photo/' },
  photoCollections: { label: 'Photo collection', path: '/atlas/memories/collection/' },
  journeys: { label: 'Journey', path: '/atlas/explorer/journey/' },
  places: { label: 'Place', path: '/atlas/explorer/place/' },
  lifeEntries: { label: 'Life in Chapters', path: '/atlas/chapters/entry/' },
  calendarEvents: { label: 'Calendar', path: '/atlas/calendar/event/' },
  dreams: { label: 'Before 30', path: '/atlas/before-30/edit/' },
  creativeProjects: { label: 'Playground creation', path: '/atlas/playground/creativeProjects/' },
  hobbies: { label: 'Hobby', path: '/atlas/playground/hobbies/' },
  envelopes: { label: 'Time Capsule letter', path: '/atlas/time-capsule/letter/' },
  brainEntries: { label: 'Second Brain', path: '/atlas/second-brain/note/' },
  arcs: { label: 'Arc', path: '/atlas/arcs/arc/' },
  pressEditions: { label: 'The Aman Times', path: '/atlas/press/issue/' },
  careerJournal: { label: 'Career person or note', path: '/atlas/career/journal/' },
  careerExperiences: { label: 'Career chapter', path: '/atlas/career/experiences/' },
  careerAchievements: { label: 'Career achievement', path: '/atlas/career/achievements/' },
  moneyTransactions: { label: 'MoneyOS transaction', path: '/atlas/money/ledger/' },
}
export function refLabel(table: CircleRefTable, row: Record<string, unknown>) {
  if (table === 'envelopes') return row.state === 'Opened' ? String(row.title) : row.state === 'Drafts' ? 'Letter draft' : 'Sealed letter' + (row.opening ? ' · opens ' + String(row.opening).slice(0, 10) : '')
  if (table === 'moneyTransactions') return 'Transaction ' + String(row.date)
  if (table === 'memories') return String(row.caption || 'Photograph ' + String(row.date))
  if (table === 'careerExperiences') return String(row.organization)
  if (table === 'arcs') return String(row.name)
  if (table === 'pressEditions') return String(row.kind) + ' ' + String(row.number)
  return String(row.title ?? row.name ?? row.kind ?? row.id)
}
export const refHref = (table: CircleRefTable, id: string) => refTargets[table].path + encodeURIComponent(id)
export type Resolved = { table: CircleRefTable; id: string; label: string; href: string; date: string; photo?: string; sealed?: boolean }
export async function resolve(db: WinterDB, refs: { table: CircleRefTable; id: string }[]): Promise<(Resolved | undefined)[]> {
  return Promise.all(refs.map(async ({ table, id }) => {
    const row = (await db.table(table).get(id)) as Record<string, unknown> | undefined
    if (!row) return undefined
    return { table, id, label: refLabel(table, row), href: refHref(table, id), date: sourceDate(table, row), photo: table === 'memories' ? id : undefined, sealed: table === 'envelopes' && row.state !== 'Opened' }
  }))
}

/** Bounded, indexed people search. Hidden and archived people appear only when asked for. */
export async function peoplePage(db: WinterDB, { q = '', group = '', show = '', offset = 0, size = 30 }) {
  const t = db.rows('circlePeople')
  const term = words(q)
  if (term.length > 1) {
    const counts = await Promise.all(term.map((w) => t.where('terms').startsWith(w).count()))
    const count = new Map(term.map((w, i) => [w, counts[i]]))
    term.sort((x, y) => count.get(x)! - count.get(y)!)
  }
  let c = term.length ? t.where('terms').startsWith(term[0]).distinct() : group ? t.where('groups').equals(group) : t.orderBy('displayName')
  c = c.filter((p) => term.every((w) => p.terms.some((x) => x.startsWith(w))) && (!group || p.groups.includes(group)) &&
    (show === 'archived' ? p.archived : show === 'hidden' ? p.visibility === 'Hidden' && !p.archived : show === 'all' ? true : !p.archived && p.visibility !== 'Hidden'))
  const rows = await c.offset(offset).limit(size + 1).toArray()
  if (term.length || group) rows.sort((a, b) => a.displayName.localeCompare(b.displayName))
  return { rows: rows.slice(0, size), more: rows.length > size }
}

/** Possible duplicates share a normalized name. Suggestions only: nothing is merged without review. */
export async function duplicates(db: WinterDB) {
  const all = await db.rows('circlePeople').toArray()
  const groups = new Map<string, Person[]>()
  for (const p of all) for (const n of new Set([nameKey(p.displayName), p.preferredName ? nameKey(p.preferredName) : ''].filter(Boolean))) groups.set(n, [...(groups.get(n) ?? []), p])
  const pairs: [Person, Person][] = []
  const seen = new Set<string>()
  for (const list of groups.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]]
        const k = [a.id, b.id].sort().join('|')
        if (seen.has(k) || a.distinct.includes(b.id) || b.distinct.includes(a.id)) continue
        seen.add(k); pairs.push([a, b])
      }
  return pairs
}
export async function markDistinct(db: WinterDB, a: string, b: string) {
  await db.transaction('rw', db.rows('circlePeople'), async () => {
    const [x, y] = await db.rows('circlePeople').bulkGet([a, b])
    if (!x || !y) return
    await db.rows('circlePeople').bulkPut([{ ...x, distinct: [...new Set([...x.distinct, b])] }, { ...y, distinct: [...new Set([...y.distinct, a])] }])
  })
}

/**
 * Merges `drop` into `keep`. Every Inner Circle reference moves to `keep`; blank fields are filled
 * from `drop`; the dropped ID becomes an alias so references made elsewhere still resolve.
 */
export async function merge(db: WinterDB, keepId: string, dropId: string) {
  if (keepId === dropId) throw Error('Choose two different people.')
  await db.transaction('rw', circleKeys.map((k) => db.rows(k)), async () => {
    const [keep, drop] = await db.rows('circlePeople').bulkGet([keepId, dropId])
    if (!keep || !drop) throw Error('Both people must exist.')
    if (keep.self && drop.self) throw Error('Only one person can be you.')
    const filled: Record<string, unknown> = { ...keep }
    for (const [k, v] of Object.entries(drop)) {
      const mine = filled[k]
      if ((mine === undefined || mine === '') && v !== undefined && v !== '') filled[k] = v
    }
    filled.groups = [...new Set([...keep.groups, ...drop.groups])]
    filled.interests = [...new Set([...keep.interests, ...drop.interests])]
    filled.aliases = [...new Set([...keep.aliases, dropId, ...drop.aliases])]
    filled.distinct = [...new Set([...keep.distinct, ...drop.distinct])].filter((x) => x !== keepId && x !== dropId)
    filled.notes = [keep.notes, drop.notes].filter(Boolean).join('\n\n')
    filled.self = keep.self || drop.self
    filled.featured = keep.featured || drop.featured
    filled.id = keepId; filled.created = keep.created
    const { history, ...rest } = keep
    filled.history = [...history, { at: keep.updated, note: 'Merged ' + drop.displayName, data: JSON.stringify(rest) }].slice(-30)
    filled.updated = new Date(Math.max(Date.now(), Date.parse(keep.updated) + 1)).toISOString()
    derive('circlePeople', filled)
    const merged = circleSchemas.circlePeople.parse(filled)
    // Relationship edges: re-point, then drop self-links and edges that now duplicate another.
    const edges = await db.rows('circleBonds').where('from').equals(dropId).or('to').equals(dropId).toArray()
    await db.rows('circleBonds').bulkDelete(edges.map((e) => e.id))
    for (const e of edges) {
      const moved = { ...e, from: e.from === dropId ? keepId : e.from, to: e.to === dropId ? keepId : e.to }
      if (moved.from === moved.to) continue
      moved.pair = bondPair(moved.kind, moved.from, moved.to)
      if (await db.rows('circleBonds').where('pair').equals(moved.pair).count()) continue
      const all = await db.rows('circleBonds').where('kind').equals('Parent').toArray()
      if (moved.kind === 'Parent' && makesCycle(all, moved.from, moved.to)) throw Error('Merging would make someone their own ancestor. Review their family relationships first.')
      await db.rows('circleBonds').add(moved)
    }
    const shared = await db.rows('circleShared').where('[person+date]').between([dropId, Dexie.minKey], [dropId, Dexie.maxKey]).toArray()
    await db.rows('circleShared').bulkDelete(shared.map((s) => s.id))
    for (const s of shared) {
      const key = sharedKey(keepId, s.table, s.target)
      if (!(await db.rows('circleShared').where('key').equals(key).count())) await db.rows('circleShared').add({ ...s, person: keepId, key })
    }
    for (const k of peopleStores) {
      const rows = await db.rows(k).where('people').equals(dropId).toArray()
      await db.rows(k).bulkPut(rows.map((r) => ({ ...r, people: [...new Set(r.people.map((x) => (x === dropId ? keepId : x)))] })) as never)
    }
    const told = await db.rows('circleHeritage').filter((h) => h.storyteller === dropId).toArray()
    await db.rows('circleHeritage').bulkPut(told.map((h) => ({ ...h, storyteller: keepId })))
    const quoted = await db.rows('circleMoments').filter((m) => m.quotes.some((q) => q.speaker === dropId)).toArray()
    await db.rows('circleMoments').bulkPut(quoted.map((m) => ({ ...m, quotes: m.quotes.map((q) => (q.speaker === dropId ? { ...q, speaker: keepId } : q)) })))
    const others = await db.rows('circlePeople').filter((p) => p.distinct.includes(dropId)).toArray()
    await db.rows('circlePeople').bulkPut(others.map((p) => ({ ...p, distinct: p.distinct.filter((x) => x !== dropId) })))
    await db.rows('circlePeople').delete(dropId)
    await db.rows('circlePeople').put(merged)
  })
}
/** Finds a person by current ID or by an ID merged into them. */
export async function findPerson(db: WinterDB, id: string) {
  return (await db.rows('circlePeople').get(id)) ?? (await db.rows('circlePeople').where('aliases').equals(id).first())
}

export type StoryItem = { key: string; date: string; kind: string; title: string; href: string; detail?: string; photo?: string; sealed?: boolean; ref?: { table: CircleRefTable; id: string }; private?: boolean }
const sortDesc = (a: { date: string }, b: { date: string }) => (b.date ? historicalBounds(b.date.slice(0, 10)).from : '').localeCompare(a.date ? historicalBounds(a.date.slice(0, 10)).from : '')
/**
 * Our Story: one person's shared history in date order. Linked records are paged through the
 * [person+date] index and resolved live; Inner Circle's own records come from the people index.
 */
export async function story(db: WinterDB, personId: string, limit = 40) {
  const shared = await db.rows('circleShared').where('[person+date]').between([personId, Dexie.minKey], [personId, Dexie.maxKey]).reverse().limit(limit + 1).toArray()
  const [moments, gratitude, occasions, intentions, heritage, gifts] = await Promise.all([
    db.rows('circleMoments').where('people').equals(personId).toArray(), db.rows('circleGratitude').where('people').equals(personId).toArray(),
    db.rows('circleOccasions').where('people').equals(personId).toArray(), db.rows('circleIntentions').where('people').equals(personId).toArray(),
    db.rows('circleHeritage').where('people').equals(personId).toArray(), db.rows('circleGifts').where('people').equals(personId).toArray(),
  ])
  const resolved = await resolve(db, shared.slice(0, limit).map((s) => ({ table: s.table, id: s.target })))
  const items: StoryItem[] = [
    ...shared.slice(0, limit).flatMap((s, i) => {
      const r = resolved[i]
      return [{ key: s.id, date: r?.date || s.date, kind: refTargets[s.table].label, title: r ? r.label : 'Unavailable record', href: r?.href ?? '', detail: s.note || (s.shared ? 'Shared on ' + s.shared : ''), photo: r?.photo, sealed: r?.sealed, ref: { table: s.table, id: s.target } }]
    }),
    ...moments.filter((m) => !m.archived).map((m) => ({ key: m.id, date: m.start, kind: m.kind, title: m.title, href: root + '/moments/' + m.id, private: m.private })),
    ...gratitude.filter((g) => !g.archived).map((g) => ({ key: g.id, date: g.date, kind: 'Gratitude', title: g.title, href: root + '/gratitude/' + g.id })),
    ...occasions.filter((o) => !o.archived).map((o) => ({ key: o.id, date: o.year ? String(o.year) + (o.day ? '-' + o.md : '') : '', kind: o.kind, title: o.title, href: root + '/occasions/' + o.id })),
    ...intentions.filter((x) => !x.archived).map((x) => ({ key: x.id, date: x.target, kind: x.kind, title: x.title, href: root + '/intentions/' + x.id, detail: x.status })),
    ...heritage.filter((h) => !h.archived).map((h) => ({ key: h.id, date: h.when, kind: h.kind, title: h.title, href: root + '/heritage/' + h.id, private: h.private })),
    ...gifts.filter((g) => !g.archived && g.status === 'Given').map((g) => ({ key: g.id, date: g.target, kind: 'Gift', title: g.title, href: root + '/gifts/' + g.id })),
  ]
  return { items: items.sort(sortDesc), more: shared.length > limit, sharedCount: Math.min(shared.length, limit) }
}

const pad = (n: number) => String(n).padStart(2, '0')
const leapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
/** The day an annual date falls on in a given year. 29 February moves to the 28th in common years, as in Life Calendar. */
export const inYear = (year: number, month: number, dayOf: number) => (month === 2 && dayOf === 29 && !leapYear(year) ? year + '-02-28' : year + '-' + pad(month) + '-' + pad(dayOf))

export type Upcoming = { id: string; key: string; date: string; label: string; title: string; href: string; kind: 'Birthday' | 'Remembrance' | Occasion['kind']; people: string[]; age?: number; private: boolean; reminders: boolean }
/**
 * Occasions falling in [from, to]. Birthdays come from people; others from occasions. Archived,
 * hidden or deceased people raise no celebratory prompts unless a remembrance is chosen. Ages are
 * shown only when the year of birth is recorded.
 */
export async function occasionsBetween(db: WinterDB, from: string, to: string): Promise<Upcoming[]> {
  if (from > to) return []
  const years: number[] = []
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) years.push(y)
  const [a, b] = [from.slice(5), to.slice(5)]
  // Month-day index ranges. A range ending on 28 February also reads 29 February, which falls on the 28th in common years.
  const ranges: [string, string][] = years.length > 2 || (years.length === 2 && b >= a) ? [['01-01', '12-31']] : years.length === 2 ? [[a, '12-31'], ['01-01', b]] : [[a, b]]
  const widened = ranges.map(([x, y]) => [x, y === '02-28' ? '02-29' : y] as const)
  const read = <K extends 'circlePeople' | 'circleOccasions'>(key: K, index: string) =>
    Promise.all(widened.map(([x, y]) => db.rows(key).where(index).between(x, y, true, true).toArray())).then((r) => [...new Map(r.flat().map((row) => [row.id, row])).values()] as Row<K>[])
  const [people, occasions] = await Promise.all([read('circlePeople', 'birthMD'), read('circleOccasions', 'md')])
  const out: Upcoming[] = []
  for (const p of people) {
    if (p.archived || p.visibility === 'Hidden' || !p.birthMonth || !p.birthDay) continue
    for (const y of years) {
      const date = inYear(y, p.birthMonth, p.birthDay)
      if (date < from || date > to || (p.birthYear && y < p.birthYear)) continue
      const passed = p.deceased && (!p.died || historicalBounds(p.died).from <= date)
      if (passed && !p.remember) continue
      out.push({ id: p.id, key: p.id + ':' + y, date, kind: passed ? 'Remembrance' : 'Birthday', label: passed ? 'Remembrance' : 'Birthday', title: (passed ? 'Remembering ' : 'Birthday · ') + personName(p), href: root + '/people/' + p.id, people: [p.id], age: !passed && p.birthYear ? y - p.birthYear : undefined, private: p.visibility === 'Private', reminders: p.reminders })
    }
  }
  const everyone = new Map((await db.rows('circlePeople').bulkGet([...new Set(occasions.flatMap((o) => o.people))])).flatMap((p) => (p ? [[p.id, p] as const] : [])))
  for (const o of occasions) {
    if (o.archived || o.hidden || !o.day) continue
    const involved = o.people.map((id) => everyone.get(id)).filter((p) => p !== undefined)
    // An occasion whose people are all archived raises no prompt.
    if (involved.length && involved.every((p) => p.archived)) continue
    for (const y of o.recurrence === 'Once' ? [o.year!] : years) {
      const date = inYear(y, o.month, o.day)
      if (date < from || date > to || (o.year && y < o.year)) continue
      out.push({ id: o.id, key: o.id + ':' + y, date, kind: o.kind, label: o.kind, title: o.title, href: root + '/occasions/' + o.id, people: o.people, private: involved.some((p) => p.visibility === 'Private'), reminders: o.reminders })
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.title.localeCompare(y.title))
}
export const shiftDays = (day: string, days: number) => new Date(Date.parse(day + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10)
export { addMonths }

/** Calendar projection: generic labels by default; a name only when chosen and the person is not private. */
export async function calendarEvents(db: WinterDB, from: string, to: string) {
  const list = await occasionsBetween(db, from, to)
  const birthday = (u: Upcoming) => u.kind === 'Birthday' || u.kind === 'Remembrance'
  const people = new Map((await db.rows('circlePeople').bulkGet([...new Set(list.filter(birthday).map((u) => u.id))])).flatMap((p) => (p ? [[p.id, p] as const] : [])))
  const occasions = new Map((await db.rows('circleOccasions').bulkGet([...new Set(list.filter((u) => !birthday(u)).map((u) => u.id))])).flatMap((o) => (o ? [[o.id, o] as const] : [])))
  return list.flatMap((u) => {
    const person = birthday(u) ? people.get(u.id) : undefined
    const occasion = birthday(u) ? undefined : occasions.get(u.id)
    const mode = person?.birthdayCalendar ?? occasion?.calendar ?? 'Generic'
    if (mode === 'Off') return []
    const named = mode === 'Named' && !u.private ? (person ? personName(person) : occasion?.title) : undefined
    return [{ id: u.id, date: u.date, label: named ? u.label + ' · ' + named : u.label, table: person ? ('circlePeople' as const) : ('circleOccasions' as const) }]
  })
}

/** A bounded generational view around one person. Nothing is inferred beyond recorded edges. */
export async function family(db: WinterDB, focus: string, depth = 3, cap = 150) {
  const edges = await db.rows('circleBonds').toArray()
  const parents = (id: string) => edges.filter((e) => e.kind === 'Parent' && e.to === id).map((e) => e.from)
  const children = (id: string) => edges.filter((e) => e.kind === 'Parent' && e.from === id).map((e) => e.to)
  const tiers = new Map<number, Set<string>>([[0, new Set([focus])]])
  let count = 1
  const walk = (dir: 1 | -1) => {
    let frontier = [focus]
    for (let g = 1; g <= depth && frontier.length; g++) {
      const next = [...new Set(frontier.flatMap(dir === -1 ? parents : children))].filter((id) => ![...tiers.values()].some((s) => s.has(id)))
      const room = Math.max(0, cap - count)
      const kept = next.slice(0, room)
      count += kept.length
      if (kept.length) tiers.set(dir * g, new Set(kept))
      frontier = kept
    }
  }
  walk(-1); walk(1)
  const side = edges.filter((e) => !directedBonds.has(e.kind) && (e.from === focus || e.to === focus))
  for (const e of side) { const other = e.from === focus ? e.to : e.from; if (![...tiers.values()].some((s) => s.has(other)) && count < cap) { tiers.get(0)!.add(other); count++ } }
  const ids = [...tiers.values()].flatMap((s) => [...s])
  const people = new Map((await db.rows('circlePeople').bulkGet(ids)).flatMap((p) => (p ? [[p.id, p] as const] : [])))
  const members = new Set(ids)
  const truncated = count >= cap
  return {
    tiers: [...tiers.entries()].sort((a, b) => a[0] - b[0]).map(([g, set]) => ({ generation: g, people: [...set].map((id) => people.get(id)).filter((p) => p !== undefined).sort((a, b) => a.displayName.localeCompare(b.displayName)) })),
    edges: edges.filter((e) => members.has(e.from) && members.has(e.to)),
    people, truncated,
  }
}
export const generationName = (g: number) => (g === 0 ? 'Same generation' : g === -1 ? 'Parents' : g === -2 ? 'Grandparents' : g < -2 ? 'Great-' .repeat(-g - 2) + 'grandparents' : g === 1 ? 'Children' : g === 2 ? 'Grandchildren' : 'Great-'.repeat(g - 2) + 'grandchildren')
export function bondText(b: Bond, from: string, to: string) {
  const nature = b.nature && b.nature !== 'Unknown' ? b.nature.toLowerCase() + ' ' : ''
  const kind = b.label || (b.kind === 'Parent' ? nature + 'parent' : b.kind === 'Guardian' ? 'guardian' : nature + b.kind.toLowerCase())
  return directedBonds.has(b.kind) ? from + ' is ' + kind + ' of ' + to : from + ' and ' + to + ' · ' + kind
}

/** Groups with members for the Constellation. Bounded per group; order is alphabetical, never ranked. */
export async function constellation(db: WinterDB, perGroup = 24) {
  // One ordered pass over people, bucketed by group; alphabetical within each group.
  const [groups, people] = await Promise.all([db.rows('circleGroups').orderBy('order').filter((g) => !g.archived).toArray(), db.rows('circlePeople').orderBy('displayName').toArray()])
  const buckets = new Map(groups.map((g) => [g.id, [] as Person[]]))
  const ungrouped: Person[] = []
  for (const p of people) {
    if (p.archived || p.visibility === 'Hidden') continue
    if (!p.groups.some((g) => buckets.has(g))) ungrouped.push(p)
    for (const g of p.groups) buckets.get(g)?.push(p)
  }
  return { groups: groups.map((g) => ({ group: g, people: buckets.get(g.id)!.slice(0, perGroup), total: buckets.get(g.id)!.length })), ungrouped: ungrouped.slice(0, perGroup), more: ungrouped.length > perGroup }
}

const inPeriod = (v: string, from: string, to: string) => !!v && historicalBounds(v.slice(0, 10)).from >= from && historicalBounds(v.slice(0, 10)).to <= to
/**
 * Reunion Time Machine and Inner Circle Wrapped share this: what was recorded with chosen people
 * (or everyone) in a period. Counts describe records, never relationships.
 */
export async function retrospective(db: WinterDB, from: string, to: string, chosen: string[] = [], limit = 200) {
  const only = new Set(chosen)
  const involves = (list: string[]) => !only.size || list.some((x) => only.has(x))
  const lo = from.slice(0, 4), hi = to + '\uffff'
  // With chosen people every read goes through their indexes; otherwise through the date indexes.
  const byPeople = <K extends 'circleMoments' | 'circleGratitude' | 'circleHeritage' | 'circleOccasions'>(key: K) =>
    Promise.all(chosen.map((id) => db.rows(key).where('people').equals(id).toArray())).then((r) => [...new Map(r.flat().map((row) => [row.id, row])).values()] as Row<K>[])
  const shared = only.size
    ? (await Promise.all(chosen.map((id) => db.rows('circleShared').where('[person+date]').between([id, lo], [id, hi], true, true).toArray()))).flat()
    : await db.rows('circleShared').where('date').between(lo, hi, true, true).toArray()
  const sharedFiltered = shared.filter((s) => inPeriod(s.date, from, to))
  const [moments, gratitude, heritage, intentions, gifts, occasions] = await Promise.all([
    only.size ? byPeople('circleMoments') : db.rows('circleMoments').where('start').between(lo, hi, true, true).toArray(),
    only.size ? byPeople('circleGratitude') : db.rows('circleGratitude').where('date').between(lo, hi, true, true).toArray(),
    only.size ? byPeople('circleHeritage') : db.rows('circleHeritage').toArray(), db.rows('circleIntentions').where('status').equals('Fulfilled').toArray(),
    db.rows('circleGifts').where('status').equals('Given').toArray(), only.size ? byPeople('circleOccasions') : db.rows('circleOccasions').toArray(),
  ])
  const targets = new Map<string, Shared>()
  for (const s of sharedFiltered) targets.set(s.table + ':' + s.target, s)
  // Only the most recent targets are resolved; the total is reported separately.
  const newest = [...targets.values()].sort(sortDesc).slice(0, limit)
  const resolvedTargets = await resolve(db, newest.map((s) => ({ table: s.table, id: s.target })))
  const celebrations = occasions.filter((o) => !o.archived && involves(o.people)).flatMap((o) => o.celebrations.filter((c) => c.status === 'Celebrated' && String(c.year) >= from.slice(0, 4) && String(c.year) <= to.slice(0, 4)).map((c) => ({ occasion: o, year: c.year })))
  const peopleIds = new Set([...sharedFiltered.map((s) => s.person), ...moments.flatMap((m) => m.people), ...gratitude.flatMap((g) => g.people)])
  const named = (await db.rows('circlePeople').bulkGet([...peopleIds])).filter((p) => p !== undefined && !p.archived && p.visibility === 'Normal') as Person[]
  return {
    shared: resolvedTargets.filter((r) => r !== undefined).sort(sortDesc),
    sharedTotal: targets.size,
    moments: moments.filter((m) => !m.archived && !m.private && involves(m.people) && inPeriod(m.start, from, to)).sort((a, b) => sortDesc({ date: a.start }, { date: b.start })),
    gratitude: gratitude.filter((g) => !g.archived && involves(g.people) && inPeriod(g.date, from, to)).sort(sortDesc),
    heritage: heritage.filter((h) => !h.archived && !h.private && involves(h.people) && ((h.recorded && h.recorded >= from && h.recorded <= to) || (!h.recorded && h.created.slice(0, 10) >= from && h.created.slice(0, 10) <= to))),
    intentions: intentions.filter((x) => !x.archived && involves(x.people) && x.updated.slice(0, 10) >= from && x.updated.slice(0, 10) <= to),
    gifts: gifts.filter((g) => !g.archived && involves(g.people) && inPeriod(g.target, from, to)),
    celebrations,
    // Alphabetical, without counts: a list of who appears, never a ranking.
    people: named.sort((a, b) => a.displayName.localeCompare(b.displayName)),
  }
}

/** Gift spending is read live from MoneyOS postings; estimates are never treated as spending. */
export async function giftSpending(db: WinterDB, ids: string[]) {
  const rows = (await db.rows('moneyTransactions').bulkGet(ids)).filter((t) => t !== undefined)
  return rows.map((t) => ({ id: t.id, date: t.date, status: t.status, payee: t.payee ?? '' }))
}
