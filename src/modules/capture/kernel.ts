import type { WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import { historicalDate } from '../../core/life-schema'
import type { ActionDescriptor, Field, Undo } from './catalogue'

/**
 * Shared vocabulary of the action lifecycle. Handlers depend on this file only, never on the engine.
 */

/** Where a value came from. Proposed values (future assistants, imports) always need review. */
export type Provenance = 'user' | 'proposed' | 'default' | 'resolved'
export type Values = Record<string, unknown>

export type PreviewLine = { label: string; value: string; provenance?: Provenance; sensitive?: boolean; note?: string }
export type Duplicate = { title: string; href?: string; detail?: string }

export type Context = {
  /** The record ID: minted once per prepared capture and used as its idempotency key. */
  id: string
  values: Values
  today: string
  /** Pre-processed attachments (never read inside a transaction). */
  files?: unknown
}

export type Plan = {
  lines: PreviewLine[]
  /** The record's date, for the receipt and the Day Machine link. */
  date?: string
  duplicates?: Duplicate[]
  notices?: string[]
  /** Set when the owning world would refuse the record (with the world's own reason). */
  blocked?: string
  /** Workspace state the preview relied on. A change between preview and save makes it stale. */
  observed: string[]
  /** Writes through the canonical repository. Runs inside the engine's transaction. */
  write: (db: WinterDB) => Promise<void>
}

export type Persisted = { updated?: string } & Record<string, unknown>

export type Handler = {
  /** Every table the plan reads and the repository writes. The engine opens one transaction over them. */
  tables: readonly string[]
  plan(db: WinterDB, ctx: Context): Promise<Plan>
  /** Finds the persisted record (defaults to the descriptor's table by ID). */
  find?(db: WinterDB, id: string): Promise<Persisted | undefined>
  /** Runs before any transaction, e.g. to encode a photograph. */
  files?(values: Values, id: string): Promise<unknown>
  /** Why undo would be unsafe beyond the generic checks, or undefined. */
  dependants?(db: WinterDB, receipt: Receipt): Promise<string | undefined>
  /** Reverts through the world's own correction mechanism. Runs inside the engine's transaction. */
  undo?(db: WinterDB, receipt: Receipt, row: Persisted): Promise<void>
}
export type HandlerSet = Record<string, Handler>

export type Receipt = {
  action: string
  version: number
  world: ActionDescriptor['world']
  table: string
  id: string
  /** Privacy-safe: restricted records show only their kind. */
  title: string
  href: string
  date?: string
  at: string
  /** The record's `updated` stamp when saved; undo refuses if it has changed since. */
  updated?: string
  status: 'saved' | 'already-saved'
  undo: Undo
  inboxId?: string
}

export type ErrorCode =
  | 'invalid'
  | 'blocked'
  | 'stale'
  | 'confirmation-required'
  | 'acknowledgement-required'
  | 'denied'
  | 'already-processed'
  /** An inbox item whose processing history cannot be established: the owner decides. */
  | 'reconcile'
  | 'unsafe-undo'
  | 'failed'
export class CaptureError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

// ---- Field-level validation --------------------------------------------------------------------
const isoDay = /^\d{4}-\d{2}-\d{2}$/
const validDay = (v: string) => isoDay.test(v) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v
const empty = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)
const httpUrl = (v: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(v).protocol)
  } catch {
    return false
  }
}
export const splitTags = (v: unknown) =>
  [...new Set((Array.isArray(v) ? v.map(String) : String(v ?? '').split(',')).map((t) => t.trim()).filter(Boolean))]

/** Normalises one field. Returns the clean value (undefined when empty) or throws a message. */
export function normalize(field: Field, raw: unknown): unknown {
  if (field.kind === 'boolean') return raw === true || raw === 'true' || raw === 'on'
  if (field.kind === 'photo') {
    if (empty(raw)) return undefined
    if (typeof Blob === 'undefined' || !(raw instanceof Blob)) throw Error('Choose a photograph file.')
    return raw
  }
  if (field.kind === 'tags') {
    const tags = splitTags(raw)
    if (tags.length > 30 || tags.some((t) => t.length > 120)) throw Error('Use at most 30 short tags.')
    return tags.length ? tags : undefined
  }
  if (field.kind === 'people') {
    const ids = Array.isArray(raw) ? [...new Set(raw.map(String).filter(Boolean))] : []
    return ids.length ? ids : undefined
  }
  if (empty(raw)) return undefined
  const text = String(raw).trim()
  if (field.maxLength && text.length > field.maxLength) throw Error('Use at most ' + field.maxLength + ' characters.')
  if (text.length > 200000) throw Error('This text is too long.')
  switch (field.kind) {
    case 'url':
      if (!httpUrl(text)) throw Error('Enter an http or https link.')
      return text
    case 'number':
    case 'decimal': {
      if (!/^-?\d+(\.\d+)?$/.test(text)) throw Error('Enter a number.')
      const n = Number(text)
      if (!Number.isFinite(n)) throw Error('Enter a number.')
      if (field.kind === 'number' && !Number.isInteger(n)) throw Error('Enter a whole number.')
      if (field.min !== undefined && n < field.min) throw Error('Use ' + field.min + ' or more.')
      if (field.max !== undefined && n > field.max) throw Error('Use ' + field.max + ' or less.')
      return n
    }
    case 'money':
      // Parsed exactly by the MoneyOS handler once the account's currency is known.
      if (!/^[\d.,\s₹$€£¥+]+$/.test(text)) throw Error('Enter an amount such as 250 or 1,250.50.')
      return text
    case 'date':
      if (!validDay(text)) throw Error('Enter a valid date.')
      return text
    case 'history':
      if (!historicalDate.safeParse(text).success) throw Error('Use a year, year-month or full date.')
      return text
    case 'time':
      if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(text)) throw Error('Enter a time such as 07:30.')
      return text
    case 'datetime':
      if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(text) || !validDay(text.slice(0, 10))) throw Error('Enter a date and time.')
      return text
    case 'select':
      if (field.options?.length && !field.options.includes(text)) throw Error('Choose one of the listed options.')
      return text
    default:
      return text
  }
}

/** Validates every field of an action. Throws `invalid` with per-field messages. */
export function validate(action: ActionDescriptor, raw: Values): Values {
  const out: Values = {}
  const fields: Record<string, string> = {}
  for (const field of action.fields) {
    try {
      const value = normalize(field, raw[field.name])
      if (value === undefined && field.required) throw Error(field.kind === 'ref' || field.kind === 'select' ? 'Choose ' + field.label.toLowerCase() + '.' : 'Enter ' + field.label.toLowerCase() + '.')
      if (value !== undefined) out[field.name] = value
    } catch (e) {
      fields[field.name] = (e as Error).message
    }
  }
  const unknown = Object.keys(raw).filter((k) => !action.fields.some((f) => f.name === k))
  if (unknown.length) fields._ = 'Unknown input: ' + unknown.join(', ')
  if (Object.keys(fields).length) throw new CaptureError('invalid', 'Check the highlighted fields.', fields)
  return out
}

// ---- Context ---------------------------------------------------------------------------------
export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
export async function today(db: WinterDB) {
  const prefs = await db.rows('settings').get('preferences')
  return localDay(prefs?.zone || browserZone())
}
/** The active arc, when the day falls inside it (the same default as the Winter Arc daily log). */
export async function activeArcFor(db: WinterDB, day: string) {
  const prefs = await db.rows('settings').get('preferences')
  if (!prefs?.active) return undefined
  const arc = await db.rows('arcs').get(prefs.active)
  const state = arc?.state ?? (arc?.archived ? 'Archived' : 'Active')
  if (!arc || state !== 'Active' || day < arc.start || (arc.end && day > arc.end)) return undefined
  return arc
}

/** Fills empty fields with system defaults and marks them as such. */
export async function withDefaults(db: WinterDB, action: ActionDescriptor, values: Values, provenance: Record<string, Provenance>) {
  const out = { ...values }
  const from = { ...provenance }
  const day = await today(db)
  for (const field of action.fields) {
    if (!empty(out[field.name]) || field.default === undefined || field.default === 'activeArc') continue
    out[field.name] = field.default === 'today' ? day : field.default
    from[field.name] = 'default'
  }
  for (const field of action.fields) {
    if (field.default !== 'activeArc' || !empty(out[field.name]) || from[field.name] === 'user') continue
    const dated = typeof out.date === 'string' && validDay(out.date) ? out.date : day
    const arc = await activeArcFor(db, dated)
    if (arc) {
      out[field.name] = arc.id
      from[field.name] = 'default'
    }
  }
  return { values: out, provenance: from }
}

// ---- Small helpers shared by handlers ------------------------------------------------------------
export const fold = (v: unknown) => String(v ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
export const stamp = (row?: { updated?: string } | null) => (row ? String(row.updated ?? 'present') : 'absent')
export const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
export const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
export const line = (label: string, value: unknown, extra: Partial<PreviewLine> = {}): PreviewLine[] =>
  value === undefined || value === '' || value === null || (Array.isArray(value) && !value.length)
    ? []
    : [{ label, value: Array.isArray(value) ? value.join(', ') : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value), ...extra }]
export const nowIso = () => new Date().toISOString()
