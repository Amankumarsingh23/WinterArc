import type { WinterDB } from '../../core/database'
import { newId } from '../../core/identity'
import { photosOf, yearbook, yearbookContent, yearbookStyle, type BookStyle, type Yearbook } from '../../core/yearbook-schema'
import { photoStates, type PhotoState, type Version } from '../keepsakes/repository'
import { attachmentKey } from '../memories/repository'
import { birthdayYear } from './period'
import { arrange, contentFrom, type Content } from './content'

/** Yearbooks follow the keepsakes of Phase 7B: a draft may change, a kept book may not, and only the book is ever deleted. */
const hex = async (bytes: BufferSource) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
const later = (than?: string) => new Date(Math.max(Date.now(), than ? Date.parse(than) + 1 : 0)).toISOString()
const changed = 'This yearbook was changed in another tab. Open it again before saving.', fixed = 'A kept yearbook cannot be edited. Make a revised copy.'
const index = (c: Content) => ({ from: c.snapshot.span.from, photoIds: photosOf(c) })

export async function saveDraft(db: WinterDB, input: Content, at: Version, revises?: string): Promise<Yearbook> {
  const table = db.rows('yearbooks')
  return db.transaction('rw', table, async () => {
    const old = await table.get(at.id)
    if (old?.updated !== at.updated) throw Error(changed)
    if (old?.state === 'Kept') throw Error(fixed)
    const row = yearbook.parse({ ...contentFrom(input), ...index(input), id: at.id, created: old?.created ?? later(), updated: later(old?.updated), state: 'Draft', favorite: false, mark: '', revises: old?.revises ?? revises })
    await table.put(row)
    return row
  })
}
export const placedPhotos = (c: Pick<Content, 'snapshot' | 'picks' | 'coverPhoto' | 'coverPrint'>) => [...c.snapshot.panes.flatMap((p) => (p.moment ? [p.moment] : [])), ...Object.values(c.picks)].flatMap((m) => (m.type === 'photograph' ? [{ id: m.id, print: m.print ?? '', bytes: m.bytes ?? 0 }] : [])).concat(c.coverPhoto ? [{ id: c.coverPhoto, print: c.coverPrint ?? '', bytes: 0 }] : [])

/**
 * What goes into a kept book: the records as the owner arranged them, and nothing they took out. Afterwards the
 * choices are part of the picture, so a kept book needs no live record to be drawn.
 */
export function settle(c: Content): Content {
  const snapshot = { ...arrange(c.snapshot, c) }
  delete snapshot.few
  return yearbookContent.parse({ ...c, snapshot, removed: [], front: [], picks: {}, coverPhoto: c.style.cover === 'photo' ? c.coverPhoto : undefined })
}
/**
 * Keeps a yearbook for good. Its photographs are fingerprinted first; one that was deleted or hidden meanwhile
 * stops it. Keeping exactly the same book again opens the one that is there.
 */
export async function keep(db: WinterDB, input: Content, at: Version, revises?: string): Promise<{ row: Yearbook; existing: boolean }> {
  const settled = settle(input), ids = photosOf(settled), states = await photoStates(db, ids.map((id) => ({ id, print: '', bytes: 0 })))
  if (ids.some((id) => states.get(id) !== 'ready')) throw Error('One of these photographs is no longer available. Choose another for its window before keeping this.')
  // One picture at a time: a year of photographs is not read into memory together.
  const prints = new Map<string, { print: string; bytes: number }>()
  for (const id of ids) prints.set(id, { print: await hex(await (await db.pictures.get(attachmentKey(id)))!.image.arrayBuffer()), bytes: (await db.rows('memories').get(id))!.bytes })
  const content: Content = { ...settled, ...(settled.coverPhoto && { coverPrint: prints.get(settled.coverPhoto)!.print }), snapshot: { ...settled.snapshot, panes: settled.snapshot.panes.map((p) => (p.moment?.type === 'photograph' ? { ...p, moment: { ...p.moment, ...prints.get(p.moment.id)! } } : p)) } }
  const layout = { removed: input.removed, front: input.front, picked: Object.keys(input.picks).sort() }
  const mark = await hex(new TextEncoder().encode(JSON.stringify({ content, layout })))
  const table = db.rows('yearbooks')
  return db.transaction('rw', table, async () => {
    const old = await table.get(at.id), same = await table.where('mark').equals(mark).first()
    // The second press of a button, or a draft that says what is already kept.
    if (same) {
      if (old && old.id !== same.id && old.state === 'Draft' && old.updated === at.updated) await table.delete(old.id)
      return { row: same, existing: true }
    }
    if (old?.updated !== at.updated) throw Error(changed)
    if (old?.state === 'Kept') throw Error(fixed)
    const now = later(old?.updated)
    const row = yearbook.parse({ ...content, ...index(content), layout, id: at.id, created: old?.created ?? now, updated: now, kept: now, state: 'Kept', favorite: false, mark, revises: old?.revises ?? revises })
    await table.put(row)
    return { row, existing: false }
  })
}
/** A draft that begins as the kept book stands. The kept one is not touched. */
export function forRevision(row: Yearbook): Content {
  const original = contentFrom(row), { layout } = row
  const picks = Object.fromEntries(original.snapshot.panes.flatMap(({ part, moment }) =>
    moment && layout?.picked.includes(part.key) ? [[part.key, moment]] : []))
  return { ...original, coverPrint: undefined, removed: layout?.removed ?? [], front: layout?.front ?? [], picks }
}
export const revise = (db: WinterDB, row: Yearbook) => saveDraft(db, forRevision(row), { id: newId() }, row.id)
export async function setFavorite(db: WinterDB, id: string, favorite: boolean) {
  const table = db.rows('yearbooks')
  await db.transaction('rw', table, async () => {
    const row = await table.get(id)
    if (row) await table.put({ ...row, favorite, updated: later(row.updated) })
  })
}
/** Removes the yearbook only. The records and photographs it was made from are not touched. */
export async function removeBook(db: WinterDB, at: Version) {
  const table = db.rows('yearbooks')
  await db.transaction('rw', table, async () => {
    if ((await table.get(at.id))?.updated !== at.updated) throw Error(changed)
    await table.delete(at.id)
  })
}
/** The draft that belongs to a period. The Journey and the Almanac show it, so the choices made in the studio are seen there too. */
export const draftOf = async (db: WinterDB, kind: string, key: string, born = '') =>
  (await db.rows('yearbooks').where('state').equals('Draft').filter((r) => !r.revises && r.snapshot.span.kind === kind && r.snapshot.span.key === key && (kind !== 'birthday' || r.from === birthdayYear(born, Number(key))?.range.from)).toArray()).sort((a, b) => b.updated.localeCompare(a.updated))[0]

/** Incidental previews must not disclose writing or names of arcs and life chapters. */
export type Spine = Pick<Yearbook, 'id' | 'title' | 'state' | 'favorite' | 'kept' | 'updated' | 'revises' | 'from'> & { style: BookStyle; seed: number; span: { days: number } }
export async function shelf(db: WinterDB): Promise<{ kept: Spine[]; drafts: Spine[] }> {
  const all: Spine[] = []
  await db.rows('yearbooks').each(({ id, state, favorite, kept, updated, revises, from, style, snapshot: { span, seed } }) => {
    const title = span.kind === 'year' ? from.slice(0, 4) : span.kind === 'month' ? from.slice(0, 7) : span.kind === 'birthday' ? 'Birthday edition' : from + ' to ' + span.to
    all.push({ id, title, state, favorite, kept, updated, revises, from, style, seed, span: { days: span.days } })
  })
  return { kept: all.filter((s) => s.state === 'Kept').sort((a, b) => a.from.localeCompare(b.from) || a.kept!.localeCompare(b.kept!)), drafts: all.filter((s) => s.state === 'Draft').sort((a, b) => b.updated.localeCompare(a.updated)) }
}
export type { PhotoState }

export const styles = async (db: WinterDB) => (await db.rows('yearbookStyles').orderBy('updated').toArray()).reverse()
export async function saveStyle(db: WinterDB, name: string, style: BookStyle) {
  const now = later(), row = yearbookStyle.parse({ id: newId(), created: now, updated: now, name, style })
  await db.rows('yearbookStyles').put(row)
  return row
}
export const removeStyle = (db: WinterDB, id: string) => db.rows('yearbookStyles').delete(id)
