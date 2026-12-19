import type { WinterDB } from '../../core/database'
import { composition, keepsake, type Composition, type Keepsake } from '../../core/keepsake-schema'
import { matchesSearch } from '../../core/search'
import { attachmentKey, resurfacing } from '../memories/repository'

const hex = async (bytes: BufferSource) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('')

/**
 * What became of a photograph since it was placed. Only `ready` is ever shown.
 * hidden: the owner hid it, or its album, in Memory Lane. replaced: another picture was stored in its place.
 */
export type PhotoState = 'ready' | 'hidden' | 'replaced' | 'deleted'
type Placed = { id: string; print: string; bytes: number }
/** `quick` compares sizes only, for a page of covers. Opening a keepsake compares the pictures themselves. */
export async function photoStates(db: WinterDB, photos: readonly Placed[], quick = false): Promise<Map<string, PhotoState>> {
  const ids = [...new Set(photos.map((p) => p.id))]
  const [rows, pictures] = await Promise.all([db.rows('memories').bulkGet(ids), quick ? [] : db.pictures.bulkGet(ids.map(attachmentKey))])
  const open = new Set((await resurfacing(db, rows.flatMap((r) => (r ? [r] : [])))).map((r) => r.id))
  const prints = new Map(await Promise.all(pictures.map(async (p, i) => [ids[i], p ? await hex(await p.image.arrayBuffer()) : ''] as const)))
  return new Map(photos.map((p): [string, PhotoState] => {
    const row = rows[ids.indexOf(p.id)]
    if (!row || (!quick && !prints.get(p.id))) return [p.id, 'deleted']
    if (!open.has(p.id)) return [p.id, 'hidden']
    return [p.id, p.print && (quick ? row.bytes !== p.bytes : prints.get(p.id) !== p.print) ? 'replaced' : 'ready']
  }))
}

const index = (c: Composition) => ({ date: c.leaves.at(-1)!.date, photoIds: [...new Set(c.leaves.flatMap((l) => l.photos.map((p) => p.id)))] })
const later = (than?: string) => new Date(Math.max(Date.now(), than ? Date.parse(than) + 1 : 0)).toISOString()
/** `updated` is the version the caller read, so a change made in another tab is never overwritten. */
export type Version = { id: string; updated?: string }
const changed = 'This keepsake was changed in another tab. Open it again before saving.'

export async function saveDraft(db: WinterDB, input: Composition, at: Version, revises?: string): Promise<Keepsake> {
  const table = db.rows('keepsakes')
  return db.transaction('rw', table, async () => {
    const old = await table.get(at.id)
    if (old?.updated !== at.updated) throw Error(changed)
    if (old?.state === 'Kept') throw Error('A kept keepsake cannot be edited. Make a revised copy.')
    const row = keepsake.parse({ ...input, ...index(input), id: at.id, created: old?.created ?? later(), updated: later(old?.updated), state: 'Draft', favorite: false, mark: '', revises: old?.revises ?? revises })
    await table.put(row)
    return row
  })
}

/**
 * Keeps a composition for good. Pictures are fingerprinted first; one that was deleted or hidden meanwhile stops
 * it. Keeping exactly the same composition again opens the one that is there instead of adding another.
 */
export async function keep(db: WinterDB, input: Composition, at: Version, revises?: string): Promise<{ row: Keepsake; existing: boolean }> {
  const parsed = composition.parse(input)
  const placed = parsed.leaves.flatMap((l) => l.photos)
  // On a draft the fingerprint is empty, so this asks only whether each picture is there and may be shown.
  const states = await photoStates(db, placed)
  if (placed.some((p) => states.get(p.id) !== 'ready')) throw Error('One of these photographs is no longer available. Choose another before keeping this.')
  const pictures = await db.pictures.bulkGet(placed.map((p) => attachmentKey(p.id)))
  const rows = await db.rows('memories').bulkGet(placed.map((p) => p.id))
  const prints = new Map(await Promise.all(pictures.map(async (p, i) => [placed[i].id, { print: await hex(await p!.image.arrayBuffer()), bytes: rows[i]!.bytes }] as const)))
  const fixed: Composition = { ...parsed, leaves: parsed.leaves.map((l) => ({ ...l, photos: l.photos.map((p) => ({ ...p, ...prints.get(p.id)! })) })) }
  const mark = await hex(new TextEncoder().encode(JSON.stringify(fixed)))
  const table = db.rows('keepsakes')
  return db.transaction('rw', table, async () => {
    const old = await table.get(at.id)
    const same = await table.where('mark').equals(mark).first()
    // The second press of a button, or a draft that says what is already kept.
    if (same) {
      if (old && old.id !== same.id && old.state === 'Draft' && old.updated === at.updated) await table.delete(old.id)
      return { row: same, existing: true }
    }
    if (old?.updated !== at.updated) throw Error(changed)
    if (old?.state === 'Kept') throw Error('A kept keepsake cannot be edited. Make a revised copy.')
    const now = later(old?.updated)
    const row = keepsake.parse({ ...fixed, ...index(fixed), id: at.id, created: old?.created ?? now, updated: now, kept: now, state: 'Kept', favorite: false, mark, revises: old?.revises ?? revises })
    await table.put(row)
    return { row, existing: false }
  })
}
export async function setFavorite(db: WinterDB, id: string, favorite: boolean) {
  const table = db.rows('keepsakes')
  await db.transaction('rw', table, async () => {
    const row = await table.get(id)
    if (row) await table.put({ ...row, favorite, updated: later(row.updated) })
  })
}
/** Removes the keepsake only. The records and photographs it was made from are not touched. */
export async function removeKeepsake(db: WinterDB, at: Version) {
  const table = db.rows('keepsakes')
  await db.transaction('rw', table, async () => {
    if ((await table.get(at.id))?.updated !== at.updated) throw Error(changed)
    await table.delete(at.id)
  })
}

/** Pages already kept of the same day, or cards made from the same thing. There may be as many as the owner likes. */
export async function alike(db: WinterDB, { kind, source, leaves }: Pick<Composition, 'kind' | 'source' | 'leaves'>) {
  const same = (r: Keepsake) => r.kind === kind && r.state === 'Kept' && (source.id ? r.source.id === source.id : r.source.type === source.type && r.leaves.every((l, i) => l.date === leaves[i]?.date))
  return (await db.rows('keepsakes').where('state').equals('Kept').filter(same).toArray()).sort((a, b) => a.kept!.localeCompare(b.kept!)).map(({ id, title, scene, art }) => ({ id, title, drawn: art && scene }))
}

export const pageSize = 24
export type Filters = { kind?: string; year?: string; query?: string; favorite?: boolean; order?: string }
/** The cabinet looks at titles, places and dates. What is written inside a keepsake is never searched. */
export async function browse(db: WinterDB, filters: Filters, page: number) {
  const rows = (await db.rows('keepsakes').where('state').equals('Kept').toArray()).filter((r) =>
    (!filters.kind || r.kind === filters.kind) && (!filters.year || r.date.startsWith(filters.year)) && (!filters.favorite || r.favorite) &&
    (!filters.query?.trim() || matchesSearch(filters.query, [r.title, r.subtitle, r.place, r.date])))
  const way = filters.order === 'Oldest first' ? 1 : -1
  rows.sort(filters.order === 'Recently kept'
    ? (a, b) => b.kept!.localeCompare(a.kept!)
    // Cards without a date come last, whichever way the years run.
    : (a, b) => Number(!a.date) - Number(!b.date) || way * a.date.localeCompare(b.date) || b.kept!.localeCompare(a.kept!))
  const shown = rows.slice(page * pageSize, (page + 1) * pageSize)
  const covers = shown.flatMap((r) => r.leaves.flatMap((l) => l.photos).slice(0, 1))
  return { rows: shown, total: rows.length, covers: await photoStates(db, covers, true) }
}
export const drafts = async (db: WinterDB) => (await db.rows('keepsakes').where('state').equals('Draft').toArray()).sort((a, b) => b.updated.localeCompare(a.updated))
export const keptYears = async (db: WinterDB) => [...new Set((await db.rows('keepsakes').orderBy('date').uniqueKeys()).map((d) => String(d).slice(0, 4)).filter(Boolean))].reverse()
