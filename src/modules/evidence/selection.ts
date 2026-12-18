import type { Row, WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import { shift } from '../../core/dates'
import { attachmentKey, resurfacing } from '../memories/repository'
import { inside } from '../press/connected'
import type { World } from './catalogue'
import type { AttachmentRef, Excerpt, Period, Pick } from './contract'
import { leavesDevice, privateTable, type Scope } from './scopes'

/** Excerpts and photographs: the only evidence the owner adds one piece at a time. */
const localExcerpts = ['commonplace', 'media', 'brainEntries', 'journal', 'lifeEntries'] as const
const outgoingExcerpts: readonly string[] = ['commonplace', 'media', 'brainEntries']
const excerptTables = (scope: Scope) => localExcerpts.filter((t) => !leavesDevice(scope) || outgoingExcerpts.includes(t))
export type Draft = Omit<Excerpt, 'ref' | 'truncated' | 'source'> & { key: Pick; href: string }
const clean = (text: string | undefined) => (text ?? '').replace(/\r\n?/g, '\n').trim()

/** One excerpt, or nothing when the record is missing, outside the period or not allowed in this scope. */
export async function readExcerpt(db: WinterDB, pick: Pick, range: Period, zone: string, scope: Scope): Promise<Draft | undefined> {
  if (!(excerptTables(scope) as readonly string[]).includes(pick.table)) return undefined
  const ok = (date: string | undefined) => inside(date, range)
  const at = (base: string, id = pick.id) => base + encodeURIComponent(id)
  switch (pick.table) {
    case 'commonplace': {
      const r = await db.rows('commonplace').get(pick.id)
      if (!r || !ok(r.date)) return undefined
      return { key: pick, world: 'Library', nature: r.kind === 'Passage' ? 'quotation' : 'reflection', kind: 'Commonplace ' + r.kind.toLowerCase(), date: r.date, title: (await db.rows('books').get(r.bookId))?.title, text: clean(r.text), href: at('/atlas/library/book/', r.bookId) }
    }
    case 'media': {
      const r = await db.rows('media').get(pick.id)
      const text = clean(r?.review) || clean(r?.takeaways) || clean(r?.reflection)
      if (!r || !text || !ok(r.completed)) return undefined
      return { key: pick, world: 'Cinema', nature: 'reflection', kind: 'Review', date: r.completed, title: r.title, text, href: at('/atlas/cinema/title/') }
    }
    case 'brainEntries': {
      const r = await db.rows('brainEntries').get(pick.id)
      const day = r && localDay(zone, new Date(r.created))
      if (!r || !clean(r.body) || !ok(day) || r.archived) return undefined
      if (leavesDevice(scope) && (r.excluded || r.kind === 'Decision' || r.refs.some((x) => privateTable(x.table)))) return undefined
      return { key: pick, world: 'Second Brain', nature: r.kind === 'Quotation' ? 'quotation' : 'reflection', kind: r.kind, date: day, title: r.title || undefined, text: clean(r.body), href: at('/atlas/second-brain/note/') }
    }
    case 'journal': {
      const r = await db.rows('journal').get(pick.id)
      if (!r || !clean(r.notes) || !ok(r.date)) return undefined
      return { key: pick, world: 'Journal', nature: 'reflection', kind: 'Journal entry', date: r.date, text: clean(r.notes), href: at('/atlas/arcs/journal/journal/') }
    }
    case 'lifeEntries': {
      const r = await db.rows('lifeEntries').get(pick.id)
      if (!r || !clean(r.body) || !ok(r.start)) return undefined
      return { key: pick, world: 'Life in Chapters', nature: 'reflection', kind: r.kind, date: r.start, title: r.title, text: clean(r.body), href: at('/atlas/chapters/entry/') }
    }
  }
}

export type Choice = { pick: Pick; world: World; label: string; date?: string; preview: string }
/** Excerpts the owner could add, newest first, at most 40 per source. Shown on this device only. */
export async function excerptChoices(db: WinterDB, range: Period, zone: string, scope: Scope, worlds: readonly World[]): Promise<Choice[]> {
  const wants = (table: (typeof localExcerpts)[number], world: World) => excerptTables(scope).includes(table) && (worlds.includes(world) || (world === 'Second Brain' && leavesDevice(scope)))
  const dated = (t: 'commonplace' | 'journal') => db.rows(t).where('date').between(range.from, range.to, true, true).reverse().limit(40).primaryKeys()
  const none: string[] = []
  const [notes, films, brain, journal, life] = await Promise.all([
    wants('commonplace', 'Library') ? dated('commonplace') : none,
    wants('media', 'Cinema') ? db.rows('media').where('completed').between(range.from, range.to, true, true).reverse().filter((r) => !!(r.review || r.takeaways || r.reflection)).limit(40).primaryKeys() : none,
    wants('brainEntries', 'Second Brain') ? db.rows('brainEntries').where('created').between(shift(range.from, -1), shift(range.to, 1) + '\uffff', true, true).reverse().filter((r) => !r.archived && !!r.body).limit(40).primaryKeys() : none,
    wants('journal', 'Journal') ? dated('journal') : none,
    wants('lifeEntries', 'Life in Chapters') ? db.rows('lifeEntries').where('beginDay').between(range.from, range.to, true, true).reverse().filter((r) => !!r.body).limit(40).primaryKeys() : none,
  ])
  const picks = ([['commonplace', notes], ['media', films], ['brainEntries', brain], ['journal', journal], ['lifeEntries', life]] as const).flatMap(([table, ids]) => ids.map((id) => ({ table, id: String(id) })))
  const found = await Promise.all(picks.map((p) => readExcerpt(db, p, range, zone, scope)))
  return found.flatMap((r) => (r ? [{ pick: r.key, world: r.world, label: [r.kind, r.title].filter(Boolean).join(' · '), date: r.date, preview: r.text.slice(0, 140) }] : []))
}

/** Photographs that may be referenced: eligible, dated in the period, newest first. Local scopes only. */
export async function photoChoices(db: WinterDB, range: Period, scope: Scope, limit = 60) {
  if (leavesDevice(scope)) return []
  const rows = await db.rows('memories').where('date').between(range.from, range.to, true, true).reverse().toArray()
  return (await resurfacing(db, rows)).slice(0, limit).map((r) => ({ id: r.id, date: r.date, caption: r.caption }))
}

/** Width and height from a JPEG header, without decoding the picture. */
export async function jpegSize(blob: Blob) {
  const bytes = new DataView(await blob.slice(0, 65536).arrayBuffer())
  if (bytes.byteLength < 4 || bytes.getUint16(0) !== 0xffd8) return undefined
  for (let at = 2; at + 9 < bytes.byteLength; ) {
    if (bytes.getUint8(at) !== 0xff) return undefined
    const marker = bytes.getUint8(at + 1)
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: bytes.getUint16(at + 5), width: bytes.getUint16(at + 7) }
    at += 2 + bytes.getUint16(at + 2)
  }
  return undefined
}
export async function attachmentRefs(db: WinterDB, ids: readonly string[], range: Period): Promise<Omit<AttachmentRef, 'ref'>[]> {
  const rows = (await db.rows('memories').bulkGet([...new Set(ids)])).filter((r): r is Row<'memories'> => !!r && inside(r.date, range))
  const eligible = await resurfacing(db, rows)
  if (!eligible.length) return []
  const collections = (await db.rows('photoCollections').where('photos').anyOf(eligible.map((r) => r.id)).distinct().toArray()).filter((c) => !c.hidden)
  return Promise.all(eligible.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map(async (r) => {
    const picture = await db.pictures.get(attachmentKey(r.id))
    const size = picture && (await jpegSize(picture.image))
    return {
      kind: 'photograph' as const, source: { table: 'memories', id: r.id, href: '/atlas/memories/photo/' + encodeURIComponent(r.id) }, date: r.date, caption: r.caption?.trim() || undefined, privacy: 'local' as const,
      collections: collections.filter((c) => c.photos.includes(r.id)).map((c) => ({ kind: c.kind, title: c.title })),
      stored: size ? { ...size, orientation: size.width === size.height ? ('square' as const) : size.width > size.height ? ('landscape' as const) : ('portrait' as const), derivative: true as const } : null,
    }
  }))
}
