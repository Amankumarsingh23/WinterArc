import type { WinterDB } from '../../core/database'
import { historicalBounds } from '../../core/life-schema'
import { excerpt, highlights, normalize, parseQuery, tokens, type Query } from '../../core/text-search'
import { TableCache, perDatabase } from './derived'
import { context, refKey, searchableTables, specOf, type Context, type Ref, type Table, type World } from './records'

/**
 * Atlas Discovery search (contract version 1).
 *
 * A compact, rebuildable in-memory index over the canonical stores. It is never persisted and never
 * authoritative: entries hold only what general search may read (title, tags, short metadata and,
 * for standard records, body text), and every page of results is checked against the live records
 * before it is shown. Restricted records are never read into it; personal-world records contribute
 * titles and metadata only, never body text.
 */
export const searchContractVersion = 1
export type Scope = 'general' | 'personal'
export type Sort = 'relevance' | 'newest' | 'oldest' | 'title'
export type SearchRequest = {
  query: string
  worlds?: readonly World[]
  types?: readonly string[]
  tags?: readonly string[]
  /** Civil-date bounds (inclusive). Records without a relevant date are excluded when either is set. */
  from?: string
  to?: string
  /** `personal` must be chosen deliberately; it adds titles from personal worlds. */
  scope?: Scope
  archived?: boolean
  sort?: Sort
  offset?: number
  limit?: number
}
export type Hit = {
  key: string
  ref: Ref
  world: World
  type: string
  title: string
  href: string
  date?: string
  dated?: string
  tags: string[]
  archived: boolean
  personal: boolean
  excerpt?: string
  /** Why the record matched, in plain words. */
  why: string[]
  score: number
  marks: { title: [number, number][]; excerpt: [number, number][] }
}
export type SearchResult = {
  version: number
  total: number
  hits: Hit[]
  worlds: { world: World; count: number }[]
  types: { type: string; count: number }[]
  offset: number
  limit: number
}

type Doc = {
  key: string
  ref: Ref
  world: World
  type: string
  title: string
  href: string
  personal: boolean
  archived: boolean
  date?: string
  dated?: string
  tags: string[]
  text: string
  nTitle: string
  tTitle: string[]
  nTags: string[]
  nMeta: string
  tMeta: string[]
  nText: string
  all: string
}
const TEXT_LIMIT = 8000
const MAX_LIMIT = 50

function document(table: Table, row: Record<string, unknown>, ctx: Context): Doc | undefined {
  const spec = specOf(table)!
  const tier = spec.tier(row, ctx)
  if (tier === 'restricted') return undefined
  const fields = spec.search!(row)
  if (!fields) return undefined
  const title = spec.title(row) || spec.type(row)
  const tags = (fields.tags ?? []).filter(Boolean)
  const meta = (fields.meta ?? []).filter(Boolean).join(' ')
  // Personal worlds never contribute body text, excerpts or highlights from it.
  const text = tier === 'standard' ? (fields.text ?? '').slice(0, TEXT_LIMIT) : ''
  const nTitle = normalize(title)
  const nTags = tags.map(normalize)
  const nMeta = normalize(meta)
  const nText = normalize(text)
  const date = fields.date && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(fields.date) ? fields.date : undefined
  return {
    key: refKey({ table, id: String(row.id) }),
    ref: { table, id: String(row.id) },
    world: spec.world,
    type: spec.type(row),
    title,
    href: spec.path(row),
    personal: tier === 'personal',
    archived: spec.archived?.(row) ?? false,
    date,
    dated: date ? fields.dated : undefined,
    tags,
    text,
    nTitle,
    tTitle: tokens(title),
    nTags,
    nMeta,
    tMeta: tokens(meta),
    nText,
    all: [nTitle, nTags.join(' '), nMeta, nText].join('\n'),
  }
}

async function buildTable(db: WinterDB, table: string): Promise<Doc[]> {
  const spec = specOf(table)
  if (!spec?.search) return []
  const ctx = await contexts(db)
  const rows = (await db.table(table).toArray()) as Record<string, unknown>[]
  const seen = new Set<string>()
  const docs: Doc[] = []
  if (spec.dedupe) rows.sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')) || String(a.id).localeCompare(String(b.id)))
  for (const row of rows) {
    if (spec.dedupe) {
      const key = spec.dedupe(row)
      if (seen.has(key)) continue
      seen.add(key)
    }
    const doc = document(table as Table, row, ctx)
    if (doc) docs.push(doc)
  }
  return docs
}

// Privacy context: which photographs are private and which Vitality kinds are hidden.
const contextCache = new WeakMap<WinterDB, Promise<Context>>()
function contexts(db: WinterDB) {
  if (!contextCache.has(db)) contextCache.set(db, context(db))
  return contextCache.get(db)!
}
const privacyTables = ['memories', 'photoCollections', 'settings']
const cacheOf = perDatabase((db) => {
  const cache = new TableCache<Doc[]>(db, (table) => buildTable(db, table), {
    memories: ['photoCollections'],
    photoCollections: ['memories'],
    settings: ['vitalityLibrary'],
  })
  const reset = cache.invalidate.bind(cache)
  cache.invalidate = (tables) => {
    const list = [...tables]
    if (list.some((t) => privacyTables.includes(t))) contextCache.delete(db)
    reset(list)
  }
  return cache
})

/** Every searchable document, building any stale table first. */
async function documents(db: WinterDB, worlds?: readonly World[]) {
  const tables = searchableTables.filter((t) => !worlds?.length || worlds.includes(specOf(t)!.world))
  return (await Promise.all(tables.map((t) => cacheOf(db).get(t)))).flat()
}

/** Prepares the index ahead of the first keystroke (called when Discovery opens). */
export async function warm(db: WinterDB) {
  const started = performance.now()
  const docs = await documents(db)
  return { documents: docs.length, ms: Math.round(performance.now() - started) }
}

/** Approximate in-memory size of the derived index (UTF-16 code units × 2), for documentation. */
export async function indexStats(db: WinterDB) {
  const docs = await documents(db)
  let units = 0
  for (const d of docs) units += d.key.length + d.title.length + d.text.length + d.nTitle.length + d.nMeta.length + d.nText.length + d.all.length + d.href.length + d.tags.join('').length * 2
  return { documents: docs.length, bytes: units * 2 }
}

const within = (date: string | undefined, from?: string, to?: string) => {
  if (!from && !to) return true
  if (!date) return false
  const b = historicalBounds(date)
  return (!from || b.to >= from) && (!to || b.from <= to)
}

type Scored = { doc: Doc; score: number; why: string[]; inText: boolean }
function score(doc: Doc, q: Query): Scored | undefined {
  for (const t of q.terms) if (!doc.all.includes(t)) return undefined
  for (const p of q.phrases) if (!doc.all.includes(p)) return undefined
  let total = 0
  let inText = false
  const why = new Set<string>()
  for (const t of q.terms) {
    let best = 0
    let reason = ''
    const offer = (value: number, label: string) => {
      if (value > best) {
        best = value
        reason = label
      }
    }
    if (doc.tTitle.includes(t)) offer(100, 'title')
    else if (doc.tTitle.some((w) => w.startsWith(t))) offer(60, 'title')
    else if (t.length >= 3 && doc.nTitle.includes(t)) offer(30, 'title')
    if (doc.nTags.includes(t)) offer(70, 'tag')
    else if (doc.nTags.some((g) => g.startsWith(t) || g.split(' ').some((w) => w.startsWith(t)))) offer(40, 'tag')
    if (doc.tMeta.includes(t)) offer(40, 'details')
    else if (doc.tMeta.some((w) => w.startsWith(t))) offer(20, 'details')
    else if (t.length >= 3 && doc.nMeta.includes(t)) offer(10, 'details')
    if (doc.nText.includes(t)) {
      const exact = new RegExp('(^|[^\\p{L}\\p{M}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{M}\\p{N}])', 'u').test(doc.nText)
      offer(exact ? 15 : 6, 'text')
      inText = true
    }
    // A term may only occur across a boundary (for example inside a longer tag): still a match.
    if (!best) offer(2, 'text')
    total += best
    why.add(reason)
  }
  for (const p of q.phrases) {
    if (doc.nTitle.includes(p)) total += 80
    else if (doc.nText.includes(p)) {
      total += 20
      inText = true
    }
    why.add('phrase')
  }
  if (q.whole && doc.nTitle === q.whole) {
    total += 300
    why.add('exact')
  } else if (q.whole && q.terms.length > 1 && doc.nTitle.includes(q.whole)) total += 120
  else if (q.whole && doc.nTitle.startsWith(q.whole)) total += 60
  if (doc.archived) total -= 5
  const labels: Record<string, string> = {
    exact: 'Exact title',
    title: 'Title',
    tag: 'Tag',
    details: 'Details',
    text: 'Text',
    phrase: 'Exact phrase',
  }
  return { doc, score: total, why: [...why].filter(Boolean).map((w) => labels[w] ?? w), inText }
}

const byTitle = (a: Doc, b: Doc) => (a.nTitle < b.nTitle ? -1 : a.nTitle > b.nTitle ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
const sortKey = (d: Doc) => (d.date ? historicalBounds(d.date).from : '')

/**
 * Deterministic search. All terms must match; titles and tags outrank metadata, which outranks body
 * text; exact and prefix matches outrank substrings. Ties break by date (newest first), then title,
 * then canonical key, so the same archive always returns the same order.
 */
export async function search(db: WinterDB, request: SearchRequest): Promise<SearchResult> {
  const limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(request.limit ?? 20)))
  const offset = Math.max(0, Math.floor(request.offset ?? 0))
  const q = parseQuery(request.query.slice(0, 500))
  const browsing = !q.terms.length
  const empty: SearchResult = { version: searchContractVersion, total: 0, hits: [], worlds: [], types: [], offset, limit }
  // An empty query only browses when a filter narrows it: it never lists the whole archive.
  if (browsing && !request.worlds?.length && !request.types?.length && !request.tags?.length && !request.from && !request.to) return empty
  const docs = await documents(db, request.worlds)
  const tags = (request.tags ?? []).map(normalize)
  const types = new Set(request.types ?? [])
  const scoped = docs.filter((d) =>
    (request.scope === 'personal' || !d.personal) &&
    (request.archived || !d.archived) &&
    within(d.date, request.from, request.to) &&
    tags.every((t) => d.nTags.includes(t)))
  const matched: Scored[] = []
  for (const doc of scoped) {
    const s = browsing ? { doc, score: 0, why: [], inText: false } : score(doc, q)
    if (s) matched.push(s)
  }
  const worldCounts = new Map<World, number>()
  const typeCounts = new Map<string, number>()
  for (const m of matched) worldCounts.set(m.doc.world, (worldCounts.get(m.doc.world) ?? 0) + 1)
  const filtered = types.size ? matched.filter((m) => types.has(m.doc.type)) : matched
  for (const m of matched) typeCounts.set(m.doc.type, (typeCounts.get(m.doc.type) ?? 0) + 1)
  const sort = request.sort ?? (browsing ? 'newest' : 'relevance')
  filtered.sort((a, b) => {
    if (sort === 'title') return byTitle(a.doc, b.doc)
    if (sort === 'relevance' && b.score !== a.score) return b.score - a.score
    const da = sortKey(a.doc), dbb = sortKey(b.doc)
    if (da !== dbb) {
      // Undated records sort after dated ones in both chronological orders.
      if (!da) return 1
      if (!dbb) return -1
      return sort === 'oldest' ? (da < dbb ? -1 : 1) : da < dbb ? 1 : -1
    }
    return byTitle(a.doc, b.doc)
  })
  const page = filtered.slice(offset, offset + limit)
  const terms = [...q.terms]
  return {
    version: searchContractVersion,
    total: filtered.length,
    offset,
    limit,
    worlds: [...worldCounts].map(([world, count]) => ({ world, count })).sort((a, b) => b.count - a.count || a.world.localeCompare(b.world)),
    types: [...typeCounts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
    hits: page.map(({ doc, score: value, why, inText }) => {
      const snippet = doc.text && (inText || browsing) ? excerpt(doc.text, terms) : undefined
      return {
        key: doc.key,
        ref: doc.ref,
        world: doc.world,
        type: doc.type,
        title: doc.title,
        href: doc.href,
        date: doc.date,
        dated: doc.dated,
        tags: doc.tags,
        archived: doc.archived,
        personal: doc.personal,
        excerpt: snippet,
        why,
        score: value,
        marks: { title: highlights(doc.title, terms), excerpt: snippet ? highlights(snippet, terms) : [] },
      }
    }),
  }
}

/** Documents sharing an explicitly assigned tag with the given tags (contextual discovery only). */
export async function sharingTags(db: WinterDB, tags: readonly string[], exclude: string, scope: Scope = 'general', limit = 8) {
  const wanted = new Set(tags.map(normalize).filter(Boolean))
  if (!wanted.size) return []
  const docs = await documents(db)
  return docs
    .filter((d) => d.key !== exclude && !d.archived && (scope === 'personal' || !d.personal) && d.nTags.some((t) => wanted.has(t)))
    .map((d) => ({ doc: d, shared: d.tags.filter((t) => wanted.has(normalize(t))) }))
    .sort((a, b) => b.shared.length - a.shared.length || byTitle(a.doc, b.doc))
    .slice(0, limit)
    .map(({ doc, shared }) => ({ ref: doc.ref, key: doc.key, world: doc.world, type: doc.type, title: doc.title, href: doc.href, date: doc.date, shared }))
}

/** The tags of an indexed document, if it is searchable in the given scope. */
export async function tagsOf(db: WinterDB, ref: Ref) {
  const docs = await cacheOf(db).get(ref.table)
  return docs.find((d) => d.ref.id === ref.id)?.tags ?? []
}

/** The record types search can return, grouped by world, for filters and documentation. */
export function typeCatalogue() {
  return searchableTables.map((t) => ({ table: t, world: specOf(t)!.world }))
}
