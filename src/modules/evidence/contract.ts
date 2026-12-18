import type { Aggregation, Unit, World } from './catalogue'
import type { Scope } from './scopes'

/**
 * Evidence Packet contract, version 1 (Phase 6D). See docs/EVIDENCE_CONTRACT.md.
 *
 * A packet is a bounded, self-describing set of evidence for one period. It belongs to no provider
 * and holds no instructions. Three kinds of content are kept apart and never mixed:
 * `metrics` (statistics Atlas calculated), `events` and `records` (facts as recorded) and `excerpts`
 * (the owner's own words or a quotation, which are not facts about the world).
 */
export const packetContractVersion = 1
export const limits = { events: 200, maxEvents: 1000, records: 50, relationships: 60, excerpts: 20, excerptLength: 1000, attachments: 24, editions: 12, buckets: 1200 } as const

export type Period = { from: string; to: string }
/** recorded: complete. partial: some records lack the measurement. unmeasured: records exist, none has it. none: nothing recorded. */
export type MetricState = 'recorded' | 'partial' | 'unmeasured' | 'none'
export type MetricResult = {
  /** Catalogue id and definition version, such as `library.pages@1`. */
  metric: string
  world: World
  name: string
  unit: Unit
  aggregation: Aggregation
  /** null when nothing was measured. Money is in minor units of `currency`. */
  value: number | null
  state: MetricState
  currency?: string
  /** For a measurement: how many of the records it belongs to have it. */
  coverage?: { measured: number; of: number }
}
/** A canonical reference. Absent from anything that may leave the device. */
export type Source = { table: string; id: string; href: string }
export type EventEvidence = {
  ref: string
  world: World
  /** Exactly as recorded: a day, a month or a year. */
  date: string
  precision: 'day' | 'month' | 'year'
  occurrence: 'actual' | 'planned' | 'informational'
  kind: string
  title?: string
  /** `self-assessed` marks the owner's own judgement, such as a mastery level. */
  nature: 'recorded' | 'self-assessed'
  source?: Source
}
export type RecordEvidence = { ref: string; world: World; kind: string; title: string; source?: Source }
export type Excerpt = { ref: string; world: World; nature: 'reflection' | 'quotation'; kind: string; date?: string; title?: string; text: string; truncated: boolean; source?: Source }
export type Relationship = { from: { world: World; title: string }; relation: string; to: { world: World; title: string } }
/** A reference to a photograph, never the photograph. See "Attachment references" in the contract. */
export type AttachmentRef = {
  ref: string
  kind: 'photograph'
  source: Source
  date: string
  caption?: string
  privacy: 'local'
  collections: { kind: string; title: string }[]
  /** Atlas keeps a resized copy (longest side 1920 px), so these are its dimensions, not the camera's. */
  stored: { width: number; height: number; orientation: 'landscape' | 'portrait' | 'square'; derivative: true } | null
}
export type PublishedEvidence = { title: string; number: string; revision: number; published: string; period: Period; frozen: true; figures: { name: string; value: number | null }[]; source?: Source }
export type Missing = { world: World; about: string; reason: 'none' | 'partial' | 'unmeasured' | 'unavailable'; note: string }
export type Tally = { bucket: string; world: World; count: number; minutes?: number }
export type Definition = { metric: string; name: string; meaning: string; dated: string; missing: string; limitations?: string }

export type EvidencePacket = {
  contract: typeof packetContractVersion
  id: string
  /** Same evidence, same fingerprint. It ignores the packet id and the time it was made. */
  fingerprint: string
  generated: string
  purpose: string
  scope: Scope
  period: Period & { days: number; zone: string; /** The last day counted, when the period is not over. */ through?: string }
  worlds: World[]
  filters: { events: EventSelection; plans: boolean; removed: number }
  metrics: MetricResult[]
  activity: { by: 'day' | 'month' | 'year'; total: number; rows: Tally[] }
  events: EventEvidence[]
  records: RecordEvidence[]
  relationships: Relationship[]
  excerpts: Excerpt[]
  attachments: AttachmentRef[]
  published: PublishedEvidence[]
  missing: Missing[]
  /** Nothing is cut silently: what was available and what is here. */
  truncation: { section: 'events' | 'relationships' | 'excerpts' | 'records' | 'attachments' | 'published'; included: number; available: number }[]
  limitations: string[]
  definitions: Definition[]
}
export type EventSelection = 'milestones' | 'all' | 'none'
export type Pick = { table: string; id: string }
/** Everything needed to make the same packet again from the same records. */
export type EvidenceRequest = {
  purpose: string
  period: Period
  worlds: readonly World[]
  events?: EventSelection
  maxEvents?: number
  plans?: boolean
  relationships?: boolean
  /** Event keys the owner took out of the list. Figures are not affected. */
  removed?: readonly string[]
  records?: readonly Pick[]
  excerpts?: readonly Pick[]
  photos?: readonly string[]
}
