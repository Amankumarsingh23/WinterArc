import type { WinterDB } from '../../core/database'
import { fullDate, type Range } from './dates'
import { project, worlds, type Event, type WorldName } from './projection'
import { summarize, type Summary } from './summary'

/**
 * Temporal evidence contract, version 1 (Phase 6A).
 *
 * A deterministic, read-only interface intended for future Atlas Intelligence features. It exposes
 * only authorized projections: no arbitrary database queries, no sensitive values, no network
 * access. Every response carries canonical references (`source`, `href`), date semantics
 * (`occurrence`, `precision`), privacy scope and metric provenance.
 *
 * Access scope is always `explore` minus sensitive detail: sensitive health and financial values
 * are not available through this contract. A local reveal on screen never widens it.
 */
export const temporalContractVersion = 1 as const
const maxDays = 3660

export type Evidence = Omit<Event, 'detail'> & { detail?: string }
export type EvidenceRequest = {
  db: WinterDB
  zone: string
  range: Range
  worlds?: readonly WorldName[]
  /** Exclude plans and occasions to answer "what actually happened". */
  actualOnly?: boolean
}
export type EvidenceResponse = {
  version: typeof temporalContractVersion
  range: Range
  zone: string
  scope: 'authorized-explore'
  events: Evidence[]
}

function check(range: Range) {
  if (!fullDate(range.from) || !fullDate(range.to) || range.from > range.to)
    throw new RangeError('Use an inclusive range of valid civil dates.')
  const days = (Date.parse(range.to) - Date.parse(range.from)) / 86400000 + 1
  if (days > maxDays) throw new RangeError('Request at most ten years at a time.')
}

/** Authorized events in an inclusive date range, optionally limited to selected worlds. */
export async function readRange({
  db,
  zone,
  range,
  worlds: selected,
  actualOnly,
}: EvidenceRequest): Promise<EvidenceResponse> {
  check(range)
  const events = await project({ db, range, zone, scope: 'explore', worlds: selected })
  return {
    version: temporalContractVersion,
    range,
    zone,
    scope: 'authorized-explore',
    events: events.filter((row) => !actualOnly || row.occurrence === 'actual'),
  }
}

/** One day: its authorized events plus the deterministic daily summary. */
export async function readDay(db: WinterDB, zone: string, day: string) {
  const range = { from: day, to: day }
  const [evidence, summary] = await Promise.all([
    readRange({ db, zone, range }),
    summarize(db, range, zone),
  ])
  return { ...evidence, summary }
}

/** Every authorized event contributed by one canonical record within a range. */
export async function readRecord(
  db: WinterDB,
  zone: string,
  range: Range,
  table: Event['source']['table'],
  id: string,
) {
  const { events, ...rest } = await readRange({ db, zone, range })
  return {
    ...rest,
    events: events.filter((row) => row.source.table === table && row.source.id === id),
  }
}

/** Two periods side by side, using the same summary definitions for both. */
export async function comparePeriods(
  db: WinterDB,
  zone: string,
  first: Range,
  second: Range,
): Promise<{ version: typeof temporalContractVersion; periods: [Summary, Summary] }> {
  check(first)
  check(second)
  const [a, b] = await Promise.all([
    summarize(db, first, zone),
    summarize(db, second, zone),
  ])
  return { version: temporalContractVersion, periods: [a, b] }
}

export const contractWorlds: readonly WorldName[] = worlds
