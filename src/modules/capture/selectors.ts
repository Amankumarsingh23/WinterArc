import type { WinterDB } from '../../core/database'
import { normalize } from '../../core/text-search'
import type { Source } from './catalogue'

/**
 * Canonical record selectors. Each reads one small catalogue table (indexed where an index exists)
 * and returns at most `limit` options: no workspace-wide scan. Labels are names only, never
 * balances, values or private text. Hidden Inner Circle people are not offered.
 */
export type Option = { id: string; label: string; detail?: string }
type Row = Record<string, unknown> & { id: string }
const s = (v: unknown) => (typeof v === 'string' ? v : '')

const specs: Record<Source, { table: string; label: (r: Row) => string; detail?: (r: Row) => string; keep?: (r: Row) => boolean; rank?: (r: Row) => number }> = {
  books: { table: 'books', label: (r) => s(r.title), detail: (r) => [s(r.author), s(r.status)].filter(Boolean).join(' · '), rank: (r) => (r.status === 'Reading' ? 0 : r.status === 'Planned' ? 1 : 2) },
  media: { table: 'media', label: (r) => s(r.title), detail: (r) => [s(r.type), s(r.status)].join(' · '), keep: (r) => r.status !== 'Archived', rank: (r) => (r.status === 'Watching' ? 0 : r.status === 'Watchlist' ? 1 : 2) },
  problems: { table: 'problems', label: (r) => s(r.title), detail: (r) => s(r.platform), keep: (r) => r.status !== 'Archived' },
  skills: { table: 'skills', label: (r) => s(r.name), detail: (r) => s(r.mastery) || s(r.status) },
  domains: { table: 'domains', label: (r) => s(r.name) },
  hobbies: { table: 'hobbies', label: (r) => s(r.title), detail: (r) => s(r.category) },
  creativeProjects: { table: 'creativeProjects', label: (r) => s(r.title), detail: (r) => s(r.status) },
  places: { table: 'places', label: (r) => s(r.title), detail: (r) => [s(r.city), s(r.country)].filter(Boolean).join(', '), keep: (r) => !r.archived },
  expenseAccounts: { table: 'moneyAccounts', label: (r) => s(r.name), detail: (r) => s(r.kind) + ' · ' + s(r.currency), keep: (r) => !r.archived },
  incomeAccounts: { table: 'moneyAccounts', label: (r) => s(r.name), detail: (r) => s(r.kind) + ' · ' + s(r.currency), keep: (r) => !r.archived },
  transferAccounts: { table: 'moneyAccounts', label: (r) => s(r.name), detail: (r) => s(r.kind) + ' · ' + s(r.currency), keep: (r) => !r.archived },
  expenseCategories: { table: 'moneyCategories', label: (r) => s(r.name), keep: (r) => r.kind === 'expense' && !r.archived && !r.role },
  incomeCategories: { table: 'moneyCategories', label: (r) => s(r.name), keep: (r) => r.kind === 'income' && !r.archived && !r.role },
  people: { table: 'circlePeople', label: (r) => s(r.preferredName) || s(r.displayName), keep: (r) => r.visibility === undefined || r.visibility === 'Normal' },
  arcs: { table: 'arcs', label: (r) => s(r.name) + (r.archived ? ' (archived)' : ''), rank: (r) => (r.archived ? 1 : 0) },
  activeArcs: { table: 'arcs', label: (r) => s(r.name), keep: (r) => !r.archived },
}

export async function options(db: WinterDB, source: Source, query = '', limit = 40): Promise<Option[]> {
  const spec = specs[source]
  const q = normalize(query)
  const match = (r: Row) => (!spec.keep || spec.keep(r)) && (!q || normalize(spec.label(r)).includes(q) || normalize(spec.detail?.(r) ?? '').includes(q))
  const rows = (await db.table(spec.table).filter((r: Row) => match(r)).limit(limit * 4).toArray()) as Row[]
  return rows
    .sort((a, b) => (spec.rank?.(a) ?? 0) - (spec.rank?.(b) ?? 0) || spec.label(a).localeCompare(spec.label(b)))
    .slice(0, limit)
    .map((r) => ({ id: r.id, label: spec.label(r) || 'Untitled', detail: spec.detail?.(r) || undefined }))
}

export async function optionFor(db: WinterDB, source: Source, id: string): Promise<Option | undefined> {
  const spec = specs[source]
  const r = (await db.table(spec.table).get(id)) as Row | undefined
  return r && (!spec.keep || spec.keep(r)) ? { id: r.id, label: spec.label(r), detail: spec.detail?.(r) } : undefined
}
