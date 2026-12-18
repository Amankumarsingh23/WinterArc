import { newId } from '../../core/identity'
import type { Row, WinterDB } from '../../core/database'
import { saveEntry } from '../brain/repository'
import { actions } from './catalogue'

/**
 * Durable evidence that an Atlas Inbox item was processed (Phase 6D).
 *
 * The processing marker (`brainEntries.capture`) is an optional field added in 6C. Builds from before
 * 6C open the same database version but validate with a schema that does not know the field, so saving
 * a processed item there removes the marker. Nothing in those builds changes a record's ID, so the
 * record made from an item carries the item's ID in its own: `inbox-<item ID>~<random>`. That canonical
 * reference survives older builds, backups and restores.
 *
 * Evidence is only ever this exact reference. Similar text or dates are never treated as proof.
 */
const PREFIX = 'inbox-'
export const inboxDraftId = (inboxId: string) => PREFIX + inboxId + '~' + newId().slice(0, 8)
const itemOf = (recordId: string) => {
  const at = recordId.lastIndexOf('~')
  return recordId.startsWith(PREFIX) && at > PREFIX.length ? recordId.slice(PREFIX.length, at) : undefined
}
/** Every table an action can create a record in. An arc milestone is stored inside its arc. */
export const evidenceTables: readonly string[] = [...new Set(actions.map((a) => a.table))]

type Evidence = { table: string; id: string; at?: string }
const nested = async (db: WinterDB, matches: (id: string) => boolean): Promise<Evidence[]> =>
  (await db.rows('arcs').toArray()).flatMap((arc) =>
    (arc.milestones ?? []).filter((m) => matches(m.id)).map((m) => ({ table: 'arcs', id: m.id, at: arc.updated })))

/** The record made from this inbox item, if one exists. Reads primary keys only, plus the few arcs. */
export async function evidenceFor(db: WinterDB, inboxId: string): Promise<Evidence | undefined> {
  const prefix = PREFIX + inboxId + '~'
  const found = await Promise.all(evidenceTables.map(async (table) => {
    const [id] = await db.table(table).where(':id').startsWith(prefix).limit(1).primaryKeys()
    return id === undefined ? undefined : { table, id: String(id) }
  }))
  return found.find((r) => r !== undefined) ?? (await nested(db, (id) => id.startsWith(prefix)))[0]
}

/** Items that demonstrably became a record but no longer say so. */
export async function lostMarkers(db: WinterDB): Promise<{ entry: Row<'brainEntries'>; evidence: Evidence }[]> {
  const found = new Map<string, Evidence>()
  const add = (e: Evidence) => {
    const item = itemOf(e.id)
    if (item && !found.has(item)) found.set(item, e)
  }
  await Promise.all(evidenceTables.map(async (table) => {
    for (const id of await db.table(table).where(':id').startsWith(PREFIX).primaryKeys()) add({ table, id: String(id) })
  }))
  for (const e of await nested(db, (id) => id.startsWith(PREFIX))) add(e)
  const entries = await db.rows('brainEntries').bulkGet([...found.keys()])
  return entries.flatMap((entry) => (entry && !entry.capture ? [{ entry, evidence: found.get(entry.id)! }] : []))
}

/**
 * Restores the processing marker where the canonical reference proves it. Nothing else about the item
 * changes except that it leaves the inbox, as it did when it was first processed. The original action
 * is not recorded anywhere an older build keeps, so the marker says so instead of guessing.
 */
export async function restoreMarkers(db: WinterDB) {
  return db.transaction('rw', [...new Set(['brainEntries', 'arcs', ...evidenceTables])], async () => {
    const lost = await lostMarkers(db)
    for (const { entry, evidence } of lost) {
      const row = evidence.table === 'arcs' ? undefined : ((await db.table(evidence.table).get(evidence.id)) as { created?: string } | undefined)
      await saveEntry(db, { ...entry, inbox: false, archived: true, awaiting: undefined, capture: { action: 'recovered', table: evidence.table, id: evidence.id, at: row?.created ?? evidence.at ?? entry.updated } }, true)
    }
    return lost.length
  })
}
