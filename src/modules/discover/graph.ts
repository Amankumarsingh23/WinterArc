import type { WinterDB } from '../../core/database'
import { historicalBounds } from '../../core/life-schema'
import { TableCache, perDatabase } from './derived'
import { context, refKey, resolveRefs, specOf, type Ref, type Resolved, type Table, type World } from './records'
import { sharingTags, tagsOf, type Scope } from './search'

/**
 * Documented relationships between Atlas records (Phase 6B).
 *
 * Two classes are represented, and they are never mixed with contextual discovery:
 * - `explicit`: a link the owner made (a Second Brain reference, a concept assigned to a film, a
 *   person added to a moment, a project placed under a role).
 * - `derived`: deterministic ownership the data model already states (a reading session belongs to
 *   its book, an attempt to its problem). High-volume derived history is summarised through the
 *   source table's own index, never copied.
 *
 * Sharing a tag or a date is not a relationship. Those appear separately as contextual discovery.
 * Edges are read from the canonical rows into a rebuildable in-memory index; no edge is persisted and
 * removing a link never removes the record it pointed to.
 */
export const relationContractVersion = 1
export type Origin = 'explicit' | 'derived'
/** Relationship types: [outgoing label, incoming label]. */
export const relations = {
  cites: ['Cites', 'Cited in Second Brain'],
  story: ['Draws on', 'Part of a life story'],
  during: ['During chapter', 'Entries in this chapter'],
  career: ['Career evidence', 'Career evidence for'],
  involves: ['Involves', 'Appears in'],
  shared: ['Shared with', 'Shared experiences'],
  admin: ['Connected in Life Admin', 'Connected from Life Admin'],
  dream: ['Connected to', 'Connected to a dream'],
  concept: ['Concept', 'Linked from'],
  expedition: ['Learning expedition', 'In expedition'],
  prerequisite: ['Requires', 'Prerequisite of'],
  related: ['Related concept', 'Related concept'],
  source: ['Learned from', 'Concepts learned from it'],
  pattern: ['Pattern', 'Problems using this pattern'],
  part: ['Part of', 'Includes'],
  inspired: ['Connected to', 'Connected from'],
  visited: ['Visits', 'Visited on'],
  mentions: ['Mentions', 'Mentioned in a journal'],
  owned: ['Belongs to', 'Records'],
} as const
export type Relation = keyof typeof relations
export type Edge = { from: Ref; to: Ref; relation: Relation; origin: Origin }

type Rec = Record<string, unknown>
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : typeof v === 'string' && v ? [v] : [])
const refsOf = (v: unknown) => (Array.isArray(v) ? (v as Rec[]).filter((r) => typeof r?.table === 'string' && typeof r?.id === 'string').map((r) => ({ table: r.table as Table, id: r.id as string })) : [])

type Extract = (row: Rec, from: Ref) => Edge[]
const fk = (field: string, table: Table, relation: Relation, origin: Origin = 'explicit'): Extract => (row, from) =>
  ids(row[field]).map((id) => ({ from, to: { table, id }, relation, origin }))
const refsField = (relation: Relation, field = 'refs'): Extract => (row, from) =>
  refsOf(row[field]).map((to) => ({ from, to: to.table === ('letters' as Table) ? { table: 'envelopes', id: to.id } : to, relation, origin: 'explicit' as const }))
const all = (...parts: Extract[]): Extract => (row, from) => parts.flatMap((p) => p(row, from))
const commonLinks = all(
  fk('arcId', 'arcs', 'inspired'), fk('skillId', 'skills', 'inspired'), fk('brainId', 'brainEntries', 'inspired'), fk('lifeId', 'lifeEntries', 'inspired'),
  fk('dreamId', 'dreams', 'inspired'), fk('placeId', 'places', 'inspired'), fk('journeyId', 'journeys', 'inspired'), fk('bookId', 'books', 'inspired'),
  fk('mediaId', 'media', 'inspired'), fk('activityId', 'activities', 'inspired'), fk('photoIds', 'memories', 'inspired'),
)
const people = fk('people', 'circlePeople', 'involves')
/**
 * Explicit relationships, by the table that stores them. Every list here is a field the owner edits.
 * MoneyOS transaction references are not indexed: a financial record is never shown as a connection
 * of another record (MoneyOS shows its own links).
 */
const extractors: Partial<Record<Table, Extract>> = {
  brainEntries: refsField('cites'),
  lifeEntries: all(refsField('story'), fk('chapters', 'lifeEntries', 'during')),
  dreams: refsField('dream'),
  media: all(fk('conceptIds', 'skills', 'concept'), fk('expeditionIds', 'expeditions', 'expedition')),
  problems: all(fk('conceptIds', 'skills', 'concept'), fk('patternIds', 'patterns', 'pattern')),
  patterns: all(fk('conceptIds', 'skills', 'concept'), fk('parent', 'patterns', 'part')),
  skills: all(fk('prerequisites', 'skills', 'prerequisite'), fk('related', 'skills', 'related'), fk('parent', 'skills', 'part'), fk('books', 'books', 'source'), fk('domainId', 'domains', 'part')),
  skillEvidence: fk('conceptIds', 'skills', 'concept'),
  expeditions: all(fk('prerequisites', 'skills', 'prerequisite'), (row, from) => ((row.checkpoints as Rec[] | undefined) ?? []).flatMap((c) => ids(c.conceptId).map((id) => ({ from, to: { table: 'skills' as Table, id }, relation: 'concept' as const, origin: 'explicit' as const })))),
  hobbies: commonLinks,
  creativeProjects: all(commonLinks, fk('hobbyId', 'hobbies', 'part')),
  experiments: all(commonLinks, fk('hobbyId', 'hobbies', 'part')),
  places: all(fk('arcId', 'arcs', 'inspired'), fk('dreamId', 'dreams', 'inspired'), fk('lifeId', 'lifeEntries', 'inspired'), fk('brainId', 'brainEntries', 'inspired'), fk('photoIds', 'memories', 'inspired')),
  journeys: all(fk('arcId', 'arcs', 'inspired'), fk('dreamId', 'dreams', 'inspired'), fk('lifeId', 'lifeEntries', 'inspired'), fk('brainId', 'brainEntries', 'inspired'), fk('photoIds', 'memories', 'inspired'),
    (row, from) => [...new Set(((row.stops as Rec[] | undefined) ?? []).map((s) => String(s.placeId ?? '')).filter(Boolean))].map((id) => ({ from, to: { table: 'places' as Table, id }, relation: 'visited' as const, origin: 'explicit' as const }))),
  journal: (row, from) => ((row.links as Rec[] | undefined) ?? []).map((l) => ({ from, to: { table: l.kind as Table, id: String(l.id) }, relation: 'mentions' as const, origin: 'explicit' as const })),
  activities: (row, from) => ((row.links as Rec[] | undefined) ?? []).map((l) => ({ from, to: { table: l.kind as Table, id: String(l.id) }, relation: 'mentions' as const, origin: 'explicit' as const })),
  careerExperiences: refsField('career'),
  careerProjects: all(refsField('career'), fk('experienceId', 'careerExperiences', 'part')),
  careerAchievements: all(refsField('career'), fk('experienceId', 'careerExperiences', 'part'), fk('projectId', 'careerProjects', 'part')),
  careerCredentials: refsField('career'),
  careerGoals: all(refsField('career'), fk('projectIds', 'careerProjects', 'part')),
  careerStories: all(refsField('career'), fk('achievementId', 'careerAchievements', 'part'), fk('experienceId', 'careerExperiences', 'part')),
  circleMoments: all(refsField('involves'), people),
  circleHeritage: all(refsField('involves'), people, fk('storyteller', 'circlePeople', 'involves')),
  circleOccasions: all(refsField('involves'), people),
  circleGifts: all(refsField('involves'), people),
  circleIntentions: all(refsField('involves'), people, fk('dreamId', 'dreams', 'inspired')),
  circleGratitude: all(refsField('involves'), people),
  // A shared experience: the record (from) is shared with the person (to).
  circleShared: (row) => [{ from: { table: row.table as Table, id: String(row.target) }, to: { table: 'circlePeople', id: String(row.person) }, relation: 'shared', origin: 'explicit' }],
  adminHandbook: all(refsField('admin'), people),
  adminPossessions: all(refsField('admin'), people, fk('photoId', 'memories', 'admin')),
  adminDocuments: all(refsField('admin'), people),
  adminCases: all(refsField('admin'), people),
  adminRuns: all(refsField('admin'), fk('lifeEntryId', 'lifeEntries', 'admin')),
  adminResidences: all(refsField('admin'), fk('lifeEntryId', 'lifeEntries', 'admin'), fk('placeId', 'places', 'admin')),
  adminAppointments: refsField('admin'),
  adminWarranties: refsField('admin'),
  adminMemberships: refsField('admin'),
  adminService: refsField('admin'),
  adminTemplates: refsField('admin'),
  adminEmergency: all(refsField('admin'), people),
}
export const edgeTables = Object.keys(extractors) as Table[]

type Part = { out: Edge[] }
const cacheOf = perDatabase((db) => new TableCache<Part>(db, async (table) => {
  const extract = extractors[table as Table]
  if (!extract) return { out: [] }
  const rows = (await db.table(table).toArray()) as Rec[]
  const out: Edge[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    const from = { table: table as Table, id: String(row.id) }
    for (const e of extract(row, from)) {
      if (!specOf(e.to.table) || !specOf(e.from.table)) continue
      // Self-references are invalid and never shown.
      if (e.from.table === e.to.table && e.from.id === e.to.id) continue
      const key = refKey(e.from) + '>' + refKey(e.to) + '>' + e.relation
      if (seen.has(key)) continue
      seen.add(key)
      out.push(e)
    }
  }
  return { out }
}))

type Adjacency = { outgoing: Map<string, Edge[]>; incoming: Map<string, Edge[]> }
const adjacency = new WeakMap<WinterDB, { version: number; value: Adjacency }>()
/** Outgoing and incoming edge lists, rebuilt from the per-table cache when anything changed. */
async function edges(db: WinterDB): Promise<Adjacency> {
  const cache = cacheOf(db)
  const parts = await Promise.all(edgeTables.map((t) => cache.get(t)))
  const current = adjacency.get(db)
  if (current && current.version === cache.version) return current.value
  const value: Adjacency = { outgoing: new Map(), incoming: new Map() }
  for (const part of parts)
    for (const e of part.out) {
      const f = refKey(e.from), t = refKey(e.to)
      if (!value.outgoing.has(f)) value.outgoing.set(f, [])
      value.outgoing.get(f)!.push(e)
      if (!value.incoming.has(t)) value.incoming.set(t, [])
      value.incoming.get(t)!.push(e)
    }
  adjacency.set(db, { version: cache.version, value })
  return value
}

/** Derived ownership summarised through existing indexes: history, never copies. */
const owned: Partial<Record<Table, { table: Table; index: string; label: string; date: string; list?: boolean }[]>> = {
  chapters: [{ table: 'commonplace', index: 'chapterId', label: 'Chapter annotations', date: 'date', list: true }],
  books: [
    { table: 'reading', index: 'bookId', label: 'Reading history', date: 'date' },
    { table: 'commonplace', index: 'bookId', label: 'Commonplace entries', date: 'date', list: true },
  ],
  media: [{ table: 'watch', index: 'mediaId', label: 'Screenings', date: 'date' }],
  problems: [{ table: 'attempts', index: 'problemId', label: 'Practice attempts', date: 'date' }],
  skills: [
    { table: 'learning', index: 'conceptIds', label: 'Learning sessions', date: 'date' },
    { table: 'skillReviews', index: 'conceptId', label: 'Concept reviews', date: 'date' },
  ],
  hobbies: [{ table: 'hobbySessions', index: 'hobbyId', label: 'Hobby sessions', date: 'date' }],
}
export type History = { label: string; table: Table; count: number; first?: string; last?: string; items?: Resolved[] }
async function histories(db: WinterDB, ref: Ref): Promise<History[]> {
  const specs = owned[ref.table] ?? []
  return Promise.all(specs.map(async (h) => {
    const coll = db.table(h.table).where(h.index).equals(ref.id)
    const count = await coll.count()
    if (!count) return { label: h.label, table: h.table, count }
    const dates = (await db.table(h.table).where(h.index).equals(ref.id).toArray() as Rec[]).map((r) => String(r[h.date] ?? '')).filter(Boolean).sort()
    const items = h.list ? await resolveRefs(db, (await db.table(h.table).where(h.index).equals(ref.id).limit(10).primaryKeys()).map((id) => ({ table: h.table, id: String(id) }))) : undefined
    return { label: h.label, table: h.table, count, first: dates[0], last: dates[dates.length - 1], items }
  }))
}

export type Connection = { relation: Relation; label: string; direction: 'outgoing' | 'incoming'; origin: Origin; record: Resolved }
export type Connections = {
  version: number
  anchor: Resolved
  /** Documented relationships, grouped by relation label. */
  documented: { label: string; relation: Relation; direction: 'outgoing' | 'incoming'; items: Resolved[] }[]
  /** Derived history owned by the anchor, summarised. */
  history: History[]
  /** Contextual discovery, labelled separately: shared tags and the life chapters it falls within. */
  contextual: { tags: Awaited<ReturnType<typeof sharingTags>>; chapters: Resolved[] }
}
const visible = (r: Resolved, scope: Scope) => (r.status === 'available' || r.status === 'archived' || r.status === 'merged') && (r.tier === 'standard' || (scope === 'personal' && r.tier === 'personal'))
const LIMIT = 60

/** Follows Inner Circle merges so connections made before a merge reach the person kept. */
async function canonicalOf(db: WinterDB, ref: Ref) {
  const [r] = await resolveRefs(db, [ref])
  return r
}

/**
 * Everything documented about one record: outgoing and incoming relationships, derived history and,
 * separately, contextual discovery. The anchor itself must be visible in the chosen scope; a record
 * referenced by a private record never reveals it, and a private record is never listed through
 * another record. Bounded: at most 60 related records per direction and label group set.
 */
export async function connections(db: WinterDB, ref: Ref, scope: Scope = 'general'): Promise<Connections | undefined> {
  const anchor = await canonicalOf(db, ref)
  if (!visible(anchor, scope)) return undefined
  const ctx = await context(db)
  const graph = await edges(db)
  // Connections stored against merged IDs are gathered too.
  const keys = [refKey(anchor.canonical)]
  if (anchor.canonical.table === 'circlePeople') {
    const row = await db.rows('circlePeople').get(anchor.canonical.id)
    for (const alias of row?.aliases ?? []) keys.push('circlePeople:' + alias)
  }
  const out = keys.flatMap((k) => graph.outgoing.get(k) ?? [])
  const inc = keys.flatMap((k) => graph.incoming.get(k) ?? [])
  const targets = [...out.map((e) => e.to), ...inc.map((e) => e.from)]
  const resolved = await resolveRefs(db, targets, ctx)
  const groups = new Map<string, Connections['documented'][number]>()
  const seen = new Set<string>()
  const add = (edge: Edge, record: Resolved, direction: 'outgoing' | 'incoming') => {
    // A private record is silently omitted: no placeholder, count or hint reveals it.
    if (!visible(record, scope)) return
    if (refKey(record.canonical) === refKey(anchor.canonical)) return
    const label = relations[edge.relation][direction === 'outgoing' ? 0 : 1]
    const id = label + '|' + direction + '|' + refKey(record.canonical)
    if (seen.has(id)) return
    seen.add(id)
    const key = label + '|' + direction
    if (!groups.has(key)) groups.set(key, { label, relation: edge.relation, direction, items: [] })
    const group = groups.get(key)!
    if (group.items.length < LIMIT) group.items.push(record)
  }
  out.forEach((e, i) => add(e, resolved[i], 'outgoing'))
  inc.forEach((e, i) => add(e, resolved[out.length + i], 'incoming'))
  for (const g of groups.values()) g.items.sort((a, b) => a.title.localeCompare(b.title) || refKey(a.canonical).localeCompare(refKey(b.canonical)))
  const documented = [...groups.values()].sort((a, b) => a.direction.localeCompare(b.direction) * -1 || a.label.localeCompare(b.label))
  const [history, tags, chapters] = await Promise.all([
    histories(db, anchor.canonical),
    tagsOf(db, anchor.canonical).then((t) => sharingTags(db, t, refKey(anchor.canonical), scope)),
    chaptersAround(db, anchor.canonical),
  ])
  return { version: relationContractVersion, anchor, documented, history, contextual: { tags, chapters } }
}

/** The life chapters a dated record falls within: context, not a documented relationship. */
async function chaptersAround(db: WinterDB, ref: Ref): Promise<Resolved[]> {
  const row = (await db.table(ref.table).get(ref.id)) as Rec | undefined
  const raw = String(row?.date ?? row?.start ?? row?.completed ?? '').slice(0, 10)
  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(raw) || ref.table === 'lifeEntries') return []
  const { from, to } = historicalBounds(raw)
  const chapters = await db.rows('lifeEntries').where('[kind+order]').between(['Chapter', -Infinity], ['Chapter', Infinity]).toArray()
  const around = chapters.filter((c) => c.beginDay && c.beginDay <= to && (c.endDay ?? (c.ongoing ? '9999-12-31' : c.beginDay)) >= from)
  return resolveRefs(db, around.slice(0, 6).map((c) => ({ table: 'lifeEntries', id: c.id })))
}

export type MapNode = { key: string; record: Resolved; depth: number }
export type MapEdge = { from: string; to: string; relation: Relation; label: string; origin: Origin }
/** `truncated` is true only when the node or edge cap was reached, never because of privacy. */
export type ConnectionMap = { version: number; centre: string; nodes: MapNode[]; edges: MapEdge[]; truncated: boolean }

/**
 * A bounded neighbourhood for the Connection Map and future retrieval: breadth-first over documented
 * relationships only, at most `depth` steps (≤ 2) and `limit` nodes (≤ 40). No importance or
 * strength is assigned; order is deterministic (relation, world, title).
 */
export async function neighbourhood(db: WinterDB, ref: Ref, options: { depth?: number; limit?: number; scope?: Scope; worlds?: readonly World[] } = {}): Promise<ConnectionMap | undefined> {
  const depth = Math.max(1, Math.min(2, options.depth ?? 1))
  const limit = Math.max(2, Math.min(40, options.limit ?? 24))
  const scope = options.scope ?? 'general'
  const centre = await canonicalOf(db, ref)
  if (!visible(centre, scope)) return undefined
  const ctx = await context(db)
  const graph = await edges(db)
  const nodes = new Map<string, MapNode>([[refKey(centre.canonical), { key: refKey(centre.canonical), record: centre, depth: 0 }]])
  const links = new Map<string, MapEdge>()
  let truncated = false
  let frontier = [centre.canonical]
  for (let level = 1; level <= depth && frontier.length; level++) {
    const next: Ref[] = []
    for (const at of frontier) {
      const key = refKey(at)
      const touching = [...(graph.outgoing.get(key) ?? []).map((e) => ({ e, other: e.to, out: true })), ...(graph.incoming.get(key) ?? []).map((e) => ({ e, other: e.from, out: false }))]
      const resolved = await resolveRefs(db, touching.map((t) => t.other), ctx)
      const ordered = touching.map((t, i) => ({ ...t, r: resolved[i] })).filter((t) => visible(t.r, scope) && (!options.worlds?.length || options.worlds.includes(t.r.world!)))
        .sort((a, b) => a.e.relation.localeCompare(b.e.relation) || String(a.r.world).localeCompare(String(b.r.world)) || a.r.title.localeCompare(b.r.title))
      for (const { e, r, out } of ordered) {
        const otherKey = refKey(r.canonical)
        if (!nodes.has(otherKey)) {
          if (nodes.size >= limit) {
            truncated = true
            continue
          }
          nodes.set(otherKey, { key: otherKey, record: r, depth: level })
          next.push(r.canonical)
        }
        const from = out ? key : otherKey, to = out ? otherKey : key
        const id = from + '>' + to + '>' + e.relation
        if (!links.has(id) && links.size >= 80) truncated = true
        else if (!links.has(id)) links.set(id, { from, to, relation: e.relation, label: relations[e.relation][0], origin: e.origin })
      }
    }
    frontier = next
  }
  return { version: relationContractVersion, centre: refKey(centre.canonical), nodes: [...nodes.values()], edges: [...links.values()], truncated }
}

/** Raw documented edges touching a record (used by tests and the retrieval contract). */
export async function edgesOf(db: WinterDB, ref: Ref) {
  const graph = await edges(db)
  return { outgoing: graph.outgoing.get(refKey(ref)) ?? [], incoming: graph.incoming.get(refKey(ref)) ?? [] }
}
