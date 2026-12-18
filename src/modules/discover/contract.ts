import type { WinterDB } from '../../core/database'
import { connections, neighbourhood, relations, relationContractVersion } from './graph'
import { parseRef, resolveRefs, specOf, type Ref, type Resolved, type World } from './records'
import { search, searchContractVersion, type Scope, type SearchRequest, type Sort } from './search'

/**
 * Atlas retrieval contract, version 1 (Phase 6B). A read-only, privacy-scoped interface future Atlas
 * Intelligence can call instead of reading the database. It complements the temporal contract
 * (`calendar/contract.ts`).
 *
 * - Only named operations; no arbitrary queries, code or writes.
 * - Every response states the contract version and the privacy scope that produced it.
 * - Restricted records (financial and health values, sealed letters, private people and moments,
 *   confidential career and sensitive administrative records) never appear, in any scope.
 * - `personal` scope must be passed explicitly; the default is `general`.
 * - Results are bounded: at most 50 search hits per page, 50 records per fetch, depth 2 and 40 nodes
 *   per traversal.
 * - No LLM, embedding or external service is involved. Ranking is deterministic and lexical; a
 *   semantic reranker could later reorder `searchRecords` hits without changing this shape.
 */
export const retrievalContractVersion = 1
const authorised = (scope: Scope) => (scope === 'personal' ? 'authorised-personal' : 'general') as 'general' | 'authorised-personal'
const visible = (r: Resolved, scope: Scope) => ['available', 'archived', 'merged'].includes(r.status) && (r.tier === 'standard' || (scope === 'personal' && r.tier === 'personal'))
const source = (r: Resolved) => ({ ref: r.canonical, world: r.world, type: r.type, title: r.title, href: r.href, status: r.status })
const check = (v: string | undefined) => {
  if (v !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new RangeError('Dates must be YYYY-MM-DD.')
}

export async function searchRecords(db: WinterDB, request: { query: string; worlds?: World[]; types?: string[]; tags?: string[]; from?: string; to?: string; scope?: Scope; sort?: Sort; offset?: number; limit?: number }) {
  check(request.from)
  check(request.to)
  const scope = request.scope ?? 'general'
  const result = await search(db, { ...(request as SearchRequest), scope, archived: true })
  return {
    contract: retrievalContractVersion,
    searchVersion: searchContractVersion,
    scope: authorised(scope),
    method: 'lexical' as const,
    total: result.total,
    results: result.hits.map((h) => ({ ref: h.ref, world: h.world, type: h.type, title: h.title, href: h.href, date: h.date, dateMeaning: h.dated, excerpt: h.excerpt, why: h.why, archived: h.archived })),
  }
}

/** Fetches up to 50 records by reference. Records outside the scope are reported as withheld. */
export async function getRecords(db: WinterDB, refs: (Ref | string)[], scope: Scope = 'general') {
  if (refs.length > 50) throw new RangeError('Request at most 50 records at a time.')
  const parsed = refs.map((r) => (typeof r === 'string' ? parseRef(r) : specOf(r.table) ? r : undefined))
  const resolved = await resolveRefs(db, parsed.filter((r): r is Ref => !!r))
  let i = 0
  return {
    contract: retrievalContractVersion,
    scope: authorised(scope),
    records: parsed.map((r) => {
      if (!r) return { status: 'invalid' as const }
      const one = resolved[i++]
      if (one.status === 'unavailable') return { ref: one.ref, status: 'unavailable' as const }
      return visible(one, scope) ? source(one) : { ref: one.ref, status: 'withheld' as const }
    }),
  }
}

/** Resolves references (including merged people) to their canonical record without revealing private ones. */
export async function resolveReferences(db: WinterDB, refs: Ref[], scope: Scope = 'general') {
  return getRecords(db, refs, scope)
}

/** Documented relationships of one record, with relationship explanations. */
export async function relationshipsOf(db: WinterDB, ref: Ref, scope: Scope = 'general') {
  const c = await connections(db, ref, scope)
  if (!c) return { contract: retrievalContractVersion, relationVersion: relationContractVersion, scope: authorised(scope), status: 'withheld' as const }
  return {
    contract: retrievalContractVersion,
    relationVersion: relationContractVersion,
    scope: authorised(scope),
    record: source(c.anchor),
    relationships: c.documented.flatMap((g) => g.items.map((r) => ({ relation: g.relation, explanation: g.label, direction: g.direction, record: source(r) }))),
    history: c.history.map((h) => ({ label: h.label, count: h.count, first: h.first, last: h.last })),
    // Contextual discovery is never presented as a relationship.
    contextual: {
      sharedTags: c.contextual.tags.map((t) => ({ ref: t.ref, world: t.world, title: t.title, tags: t.shared, explanation: 'Shares an explicitly assigned tag' })),
      chapters: c.contextual.chapters.filter((r) => visible(r, scope)).map((r) => ({ ...source(r), explanation: 'Life chapter covering this record’s date' })),
    },
  }
}

/** Related records within a bounded traversal of documented relationships. */
export async function relatedWithin(db: WinterDB, ref: Ref, options: { depth?: number; limit?: number; scope?: Scope; worlds?: World[] } = {}) {
  const scope = options.scope ?? 'general'
  const map = await neighbourhood(db, ref, { ...options, scope })
  if (!map) return { contract: retrievalContractVersion, scope: authorised(scope), status: 'withheld' as const }
  return {
    contract: retrievalContractVersion,
    scope: authorised(scope),
    centre: map.centre,
    records: map.nodes.map((n) => ({ ...source(n.record), depth: n.depth })),
    relationships: map.edges.map((e) => ({ from: e.from, to: e.to, relation: e.relation, explanation: relations[e.relation][0] })),
    truncated: map.truncated,
  }
}
