import type { WinterDB } from '../../core/database'
import { newId } from '../../core/identity'
import { specOf } from '../discover/records'
import { evidenceFor, evidenceTables, inboxDraftId } from './processing'
import { actionById, confirmationFor, type ActionDescriptor, type Confirmation, type HandlerModule } from './catalogue'
import {
  CaptureError,
  today,
  validate,
  withDefaults,
  type Duplicate,
  type Handler,
  type HandlerSet,
  type Persisted,
  type PreviewLine,
  type Provenance,
  type Receipt,
  type Values,
} from './kernel'

/**
 * The action lifecycle (Phase 6C).
 *
 *  1. select an authorised action        6. obtain the required confirmation
 *  2. collect and validate inputs        7. revalidate against the workspace, in one transaction
 *  3. resolve canonical references       8. execute through the canonical repository
 *  4. check duplicates and constraints   9. read the persisted record back
 *  5. prepare a read-only preview       10. derived search and relationship state refresh itself
 *
 * Step 10 needs no code: Connected Discovery listens to Dexie's `storagemutated` event, which fires
 * after every committed write, including these.
 */
const loaders: Record<HandlerModule, () => Promise<{ handlers: HandlerSet }>> = {
  library: () => import('./handlers/library'),
  cinema: () => import('./handlers/cinema'),
  workshop: () => import('./handlers/workshop'),
  skills: () => import('./handlers/skills'),
  brain: () => import('./handlers/brain'),
  memories: () => import('./handlers/memories'),
  vitality: () => import('./handlers/vitality'),
  arcs: () => import('./handlers/arcs'),
  capsule: () => import('./handlers/capsule'),
  life: () => import('./handlers/life'),
  dreams: () => import('./handlers/dreams'),
  explorer: () => import('./handlers/explorer'),
  playground: () => import('./handlers/playground'),
  money: () => import('./handlers/money'),
  career: () => import('./handlers/career'),
  circle: () => import('./handlers/circle'),
  admin: () => import('./handlers/admin'),
  calendar: () => import('./handlers/calendar'),
}

export function describe(actionId: string) {
  const action = actionById(actionId)
  if (!action) throw new CaptureError('denied', 'This action is not available.')
  return action
}
export async function handlerFor(action: ActionDescriptor): Promise<Handler> {
  const handler = (await loaders[action.handler]()).handlers[action.id]
  if (!handler) throw new CaptureError('denied', 'This action is not available.')
  return handler
}

export type Draft = {
  /** The new record's ID. Minted once per capture: retries and double submissions reuse it. */
  id: string
  action: string
  values: Values
  provenance: Record<string, Provenance>
  /** Set when processing an Atlas Inbox item: it is marked processed in the same transaction. */
  inboxId?: string
}
export function newDraft(action: string, values: Values = {}, provenance: Provenance = 'user', inboxId?: string): Draft {
  // A record made from an inbox item carries the item's ID in its own, so an older build that drops the
  // processing marker cannot erase the evidence (see processing.ts).
  return { id: inboxId ? inboxDraftId(inboxId) : newId(), action, values, provenance: Object.fromEntries(Object.keys(values).map((k) => [k, provenance])), inboxId }
}

export type Prepared = {
  draft: Draft
  action: ActionDescriptor
  values: Values
  provenance: Record<string, Provenance>
  lines: PreviewLine[]
  duplicates: Duplicate[]
  notices: string[]
  blocked?: string
  date?: string
  confirmation: Confirmation
  /** True when a likely duplicate must be acknowledged before saving. */
  acknowledge: boolean
  fingerprint: string
  files?: unknown
}

const fingerprintOf = (observed: string[], duplicates: Duplicate[], blocked?: string) =>
  JSON.stringify([observed, duplicates.map((d) => [d.title, d.href ?? '']), blocked ?? ''])

async function planFor(db: WinterDB, action: ActionDescriptor, handler: Handler, draft: Draft, values: Values, files: unknown) {
  return handler.plan(db, { id: draft.id, values, today: await today(db), files })
}

/** Steps 2–5. Reads only: nothing is written, whatever the input. */
export async function prepare(db: WinterDB, draft: Draft): Promise<Prepared> {
  const action = describe(draft.action)
  const handler = await handlerFor(action)
  const filled = await withDefaults(db, action, draft.values, draft.provenance)
  const values = validate(action, filled.values)
  const files = handler.files ? await handler.files(values, draft.id) : undefined
  let plan
  try {
    plan = await planFor(db, action, handler, draft, values, files)
  } catch (e) {
    throw e instanceof CaptureError ? e : new CaptureError('invalid', (e as Error).message)
  }
  const duplicates = plan.duplicates ?? []
  const proposed = Object.values(filled.provenance).includes('proposed')
  const base = confirmationFor(action)
  const lines = plan.lines.map((l) => ({ ...l, sensitive: l.sensitive ?? action.fields.some((f) => f.sensitive && f.label === l.label) }))
  return {
    draft,
    action,
    values,
    provenance: filled.provenance,
    lines,
    duplicates,
    notices: plan.notices ?? [],
    blocked: plan.blocked ?? (action.duplicates === 'block' && duplicates.length ? 'A matching record already exists.' : undefined),
    date: plan.date,
    // Values proposed by anyone other than the owner are always reviewed.
    confirmation: proposed && base === 'none' ? 'review' : base,
    acknowledge: action.duplicates === 'confirm' && duplicates.length > 0,
    fingerprint: fingerprintOf(plan.observed, duplicates, plan.blocked),
    files,
  }
}

const inflight = new Map<string, Promise<Receipt>>()

async function find(db: WinterDB, action: ActionDescriptor, handler: Handler, id: string): Promise<Persisted | undefined> {
  return handler.find ? handler.find(db, id) : ((await db.table(action.table).get(id)) as Persisted | undefined)
}

function receiptOf(action: ActionDescriptor, draft: Draft, row: Persisted, status: Receipt['status'], date?: string): Receipt {
  const spec = specOf(action.table)
  const record = row as Record<string, unknown>
  const restricted = action.privacy === 'restricted'
  const title = restricted ? (spec?.type({}) ?? action.title) : (spec?.title(record) || spec?.type(record) || action.title)
  return {
    action: action.id,
    version: action.version,
    world: action.world,
    table: action.table,
    id: draft.id,
    title,
    href: spec ? spec.path(record) : '/atlas',
    date,
    at: new Date().toISOString(),
    updated: row.updated,
    status,
    undo: action.undo,
    inboxId: draft.inboxId,
  }
}

/**
 * Steps 6–9. One transaction re-plans against the current workspace, refuses a stale preview,
 * writes through the repository and (for an inbox item) marks the item processed, all or nothing.
 * A second call with the same draft returns the saved record instead of writing again.
 */
export function commit(db: WinterDB, prepared: Prepared, options: { confirmed?: boolean; acknowledged?: boolean } = {}): Promise<Receipt> {
  const key = db.name + ':' + prepared.draft.id
  const running = inflight.get(key)
  if (running) return running
  const work = run(db, prepared, options).finally(() => inflight.delete(key))
  inflight.set(key, work)
  return work
}

async function run(db: WinterDB, prepared: Prepared, options: { confirmed?: boolean; acknowledged?: boolean }): Promise<Receipt> {
  const { action, draft } = prepared
  if (prepared.confirmation !== 'none' && !options.confirmed)
    throw new CaptureError('confirmation-required', action.risk === 'high' ? 'Confirm this ' + (action.scopes.includes('capture.finance') ? 'financial transaction' : 'sensitive record') + ' before saving.' : 'Review the preview before saving.')
  if (prepared.blocked) throw new CaptureError('blocked', prepared.blocked)
  if (prepared.acknowledge && !options.acknowledged) throw new CaptureError('acknowledgement-required', 'A similar record already exists. Choose to add it anyway, or open the existing one.')
  const handler = await handlerFor(action)
  const tables = [...new Set([...handler.tables, action.table, ...(draft.inboxId ? ['brainEntries', ...evidenceTables] : [])])]
  const today_ = await today(db)
  const saveEntry = draft.inboxId ? (await import('../brain/repository')).saveEntry : undefined
  let status: Receipt['status'] = 'saved'
  let date = prepared.date
  try {
    await db.transaction('rw', tables, async () => {
      if (await find(db, action, handler, draft.id)) {
        status = 'already-saved'
        return
      }
      const inbox = draft.inboxId ? await db.rows('brainEntries').get(draft.inboxId) : undefined
      if (draft.inboxId && !inbox) throw new CaptureError('stale', 'This inbox item is no longer available.')
      if (inbox?.capture) throw new CaptureError('already-processed', 'This inbox item was already processed. Open what it became instead.')
      if (inbox) {
        // The marker may be missing because an older build re-saved the item. The record itself is evidence.
        if (await evidenceFor(db, inbox.id)) throw new CaptureError('already-processed', 'This inbox item already became a record, although its processing note is missing. Use “Restore processing notes” in the Atlas Inbox to reconnect them.')
        if (!inbox.inbox) throw new CaptureError('reconcile', 'This item is no longer in the Atlas Inbox, and nothing shows what happened to it. Check your records, then return it to the inbox from Second Brain if it still needs processing.')
      }
      const plan = await handler.plan(db, { id: draft.id, values: prepared.values, today: today_, files: prepared.files })
      if (fingerprintOf(plan.observed, plan.duplicates ?? [], plan.blocked) !== prepared.fingerprint)
        throw new CaptureError('stale', 'Something changed since the preview. Review the capture again before saving.')
      if (plan.blocked) throw new CaptureError('blocked', plan.blocked)
      date = plan.date
      await plan.write(db)
      if (inbox && saveEntry)
        await saveEntry(db, { ...inbox, inbox: false, archived: true, awaiting: undefined, capture: { action: action.id, table: action.table, id: draft.id, at: new Date().toISOString() } }, true)
    })
  } catch (e) {
    if (e instanceof CaptureError) throw e
    // The world's own validation message, never the entered values.
    throw new CaptureError('failed', (e as Error).message || 'This capture could not be saved.')
  }
  // Success only means the record is really there.
  const row = await find(db, action, handler, draft.id)
  if (!row) throw new CaptureError('failed', 'The record could not be found after saving. Nothing was reported as saved.')
  return receiptOf(action, draft, row, status, date)
}

/**
 * Reverts a capture through the owning world's correction mechanism. Refused when the record has
 * changed since it was captured or when another record now links to it.
 */
export async function undo(db: WinterDB, receipt: Receipt) {
  const action = describe(receipt.action)
  if (action.undo === 'none') throw new CaptureError('unsafe-undo', 'Correct this record in ' + action.world + '.')
  const handler = await handlerFor(action)
  if (!handler.undo) throw new CaptureError('unsafe-undo', 'Correct this record in its world.')
  const current = await find(db, action, handler, receipt.id)
  if (!current) throw new CaptureError('unsafe-undo', 'This record is no longer there.')
  if (current.updated !== receipt.updated) throw new CaptureError('unsafe-undo', 'This record changed after it was captured. Correct it in its world instead.')
  if (action.undo === 'remove') {
    const { edgesOf } = await import('../discover/graph')
    const { incoming } = await edgesOf(db, { table: receipt.table as never, id: receipt.id })
    if (incoming.length) throw new CaptureError('unsafe-undo', 'Other records now link to this one. Remove those links first, or keep it.')
  }
  const reason = await handler.dependants?.(db, receipt)
  if (reason) throw new CaptureError('unsafe-undo', reason)
  const saveEntry = receipt.inboxId ? (await import('../brain/repository')).saveEntry : undefined
  const tables = [...new Set([...handler.tables, action.table, ...(receipt.inboxId ? ['brainEntries'] : [])])]
  try {
    await db.transaction('rw', tables, async () => {
      const row = await find(db, action, handler, receipt.id)
      if (!row || row.updated !== receipt.updated) throw new CaptureError('unsafe-undo', 'This record changed after it was captured. Correct it in its world instead.')
      await handler.undo!(db, receipt, row)
      if (receipt.inboxId && saveEntry) {
        const entry = await db.rows('brainEntries').get(receipt.inboxId)
        // The inbox item returns to the inbox with its original words.
        // Also when an older build dropped the marker: the record just removed was made from this item.
        if (entry && (entry.capture ? entry.capture.id === receipt.id : !entry.inbox)) await saveEntry(db, { ...entry, inbox: true, archived: false, capture: undefined }, true)
      }
    })
  } catch (e) {
    if (e instanceof CaptureError) throw e
    throw new CaptureError('unsafe-undo', (e as Error).message)
  }
}

/** For tests and diagnostics: whether a draft has been persisted. */
export async function persisted(db: WinterDB, draft: Draft) {
  const action = describe(draft.action)
  return Boolean(await find(db, action, await handlerFor(action), draft.id))
}
