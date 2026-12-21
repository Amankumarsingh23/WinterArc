import type { WinterDB } from '../../core/database'
import type { Composition } from '../../core/keepsake-schema'
import { historicalBounds } from '../../core/life-schema'
import { shift } from '../../core/dates'
import type { Event } from '../calendar/projection'
import type { World } from '../evidence/catalogue'
import type { Definition, EvidencePacket, MetricResult, Missing } from '../evidence/contract'
import { buildPacket, type Reuse } from '../evidence/packet'
import { eventAllowed, standardWorlds, type Authorization } from '../evidence/scopes'
import { photoChoices } from '../keepsakes/material'
import type { ChapterId } from './line'
import type { Part, Span } from './period'
import { noRooms, readRooms, type Rooms } from './rooms'

/**
 * The one retrospective behind the Journey, the Almanac and the Yearbook. Figures come from an Evidence Packet,
 * and events from the same single reading of the Day Machine's projection. This file chooses and groups them. It
 * calculates no figure of its own, so a number here can never differ from the Research Desk.
 */
export type Day = { date: string; worlds: World[] }
/** A photograph or keepsake suggested for one part of the period, with the recorded reason it was chosen. */
export type Moment = { id: string; date: string; caption: string; reason: string } & ({ type: 'photograph'; /** Set only in a yearbook that was kept. */ print?: string; bytes?: number } | { type: 'keepsake'; kind: Composition['kind']; scene: Composition['scene']; art?: Composition['art'] })
/** open: something to show. closed: nothing chosen. ahead: that part of the period has not come yet. */
export type Pane = { part: Part; state: 'open' | 'closed' | 'ahead'; moment?: Moment; others: number }
export const landmarkKinds = ['arc-began', 'arc-ended', 'arc-milestone', 'milestone', 'first', 'dream', 'chapter-began', 'chapter-ended'] as const
export type LandmarkKind = (typeof landmarkKinds)[number]
export type Landmark = { key: string; /** `table:id` */ record: string; kind: LandmarkKind; date: string; title: string; href: string; /** Linked to the arc this period is about. */ belongs: boolean }
export type Stretch = { part: Part; landmarks: Landmark[] }
export type Retrospective = {
  span: Span
  worlds: World[]
  seed: number
  figures: MetricResult[]
  definitions: Definition[]
  missing: Missing[]
  limitations: string[]
  days: Day[]
  panes: Pane[]
  stretches: Stretch[]
  /** Known only to a span that crosses several parts, such as "2031". Listed beside the road, never placed on it. */
  undated: Landmark[]
  /** The records behind the pictures of the other chapters. */
  rooms: Rooms
  /** Chapters the owner wants airy. A choice and not evidence. */
  few?: readonly ChapterId[]
}

const kindOf: Partial<Record<string, LandmarkKind>> = {
  'Arcs|Arc started': 'arc-began', 'Arcs|Arc closed': 'arc-ended', 'Arcs|Arc milestone': 'arc-milestone', 'Before 30|Dream fulfilled': 'dream',
  'Life in Chapters|Milestone': 'milestone', 'Life in Chapters|First experience': 'first', 'Life in Chapters|Chapter began': 'chapter-began', 'Life in Chapters|Chapter ended': 'chapter-ended',
}
/** The decorative seed. The same period always looks the same, and the next one looks different. */
export function seedOf(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) % 1_000_000
}
/** Which worlds have something recorded on each day. An approximate date is on no single day, so it is left out. */
export function daysOf(events: readonly Event[]): Day[] {
  const days = new Map<string, Set<World>>()
  for (const e of events) if (e.precision === 'day') days.set(e.date, (days.get(e.date) ?? new Set()).add(e.world))
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, worlds]) => ({ date, worlds: [...worlds].sort() }))
}
export function landmarksOf(events: readonly Event[], arcId?: string): Landmark[] {
  return events.flatMap((e): Landmark[] => {
    const kind = kindOf[e.world + '|' + e.category]
    return kind ? [{ key: e.key, record: e.source.table + ':' + e.source.id, kind, date: e.date, title: e.detail ?? e.category, href: e.href, belongs: !arcId || e.arc === arcId }] : []
  }).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))
}
/** Each landmark stands in the part its date falls inside. One that could be in several parts stands in none. */
export function place(parts: readonly Part[], landmarks: readonly Landmark[]): Pick<Retrospective, 'stretches' | 'undated'> {
  const stretches = parts.map((part): Stretch => ({ part, landmarks: [] })), undated: Landmark[] = []
  for (const l of landmarks) {
    const { from, to } = historicalBounds(l.date), at = stretches.find((s) => s.part.from <= from && to <= s.part.to)
    if (at) at.landmarks.push(l)
    else undated.push(l)
  }
  return { stretches, undated }
}

async function panesOf(db: WinterDB, span: Span, worlds: readonly World[]): Promise<Pane[]> {
  const range = [span.from, span.through!, true, true] as const
  const [rows, kept] = await Promise.all([
    worlds.includes('Memory Lane') ? db.rows('memories').where('date').between(...range).toArray() : [],
    db.rows('keepsakes').where('date').between(...range).filter((k) => k.state === 'Kept').toArray(),
  ])
  const mine = span.arcId ? rows.filter((r) => r.arcId === span.arcId || r.galleryArcId === span.arcId) : rows
  const liked = new Set(mine.filter((r) => r.favorite).map((r) => r.id)), first = mine.map((r) => r.date).sort()[0]
  // Favourites, then those with a caption, then the earliest. One that is connected to somebody is never suggested.
  const photos = (await photoChoices(db, mine)).filter((p) => !p.people)
  const cards = span.arcId ? [] : [...kept].sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const inside = (p: Part) => (x: { date: string }) => x.date.length === 10 && p.from <= x.date && x.date <= p.to
  return span.parts.map((part): Pane => {
    if (part.ahead) return { part, state: 'ahead', others: 0 }
    const own = photos.filter(inside(part)), made = cards.filter(inside(part)), p = own[0], k = made[0]
    const moment: Moment | undefined = p && !(k?.favorite && !liked.has(p.id))
      ? { type: 'photograph', id: p.id, date: p.date, caption: p.caption, reason: liked.has(p.id) ? 'You marked this as a favourite.' : p.caption ? 'You gave it a caption.' : p.date === first ? 'The first photograph of this period.' : 'The first photograph here.' }
      : k && { type: 'keepsake', id: k.id, date: k.date, caption: '', kind: k.kind, scene: k.scene, art: k.art, reason: k.favorite ? 'A keepsake you marked as a favourite.' : 'A keepsake you kept.' }
    return { part, state: moment ? 'open' : 'closed', moment, others: Math.max(0, own.length + made.length - 1) }
  })
}

export type Reading = {
  zone: string; today: string; worlds?: readonly World[]; auth?: Authorization
  /** Private worlds the owner added by hand. Only their figures are read. They never reach the wheel or any other picture. */
  drawer?: readonly World[]
  /** Set for a long period: the worlds are then read one after another, so that the owner can see how far it is and stop it. */
  steps?: Steps
}
export type Steps = { tell: (world: World, at: number, of: number) => void; stopped: () => boolean }
export class Stopped extends Error {}
/** Reads each world once. Nothing is written. A future period reads nothing at all. */
export const readRetrospective = async (db: WinterDB, span: Span, reading: Reading): Promise<Retrospective> => (await readEvidence(db, span, reading)).r
/** The same, with the packet behind it for the Almanac's comparisons. */
export async function readEvidence(db: WinterDB, span: Span, { zone, today, worlds = standardWorlds, auth = { scope: 'local' }, drawer = [], steps }: Reading): Promise<{ r: Retrospective; packet?: EvidencePacket }> {
  const base = { span, worlds: [...worlds], seed: seedOf(span.kind + ' ' + span.from + ' ' + span.to) }
  if (!span.through) return { r: { ...base, figures: [], definitions: [], missing: [], limitations: [], days: [], panes: span.parts.map((part) => ({ part, state: 'ahead', others: 0 })), ...place(span.parts, []), rooms: noRooms() } }
  const reuse: Reuse = { version: 0 }
  const closed = drawer.length ? buildPacket(db, { purpose: 'The private drawer', period: { from: span.from, to: span.to }, worlds: drawer, events: 'none' }, drawer.includes('MoneyOS') ? { scope: 'local-sensitive', grants: ['MoneyOS'] } : { scope: 'local' }, { zone, today }) : undefined
  const ask = (own: readonly World[], reuse: Reuse) => buildPacket(db, { purpose: 'A retrospective', period: { from: span.from, to: span.to }, worlds: own, events: 'none' }, auth, { zone, today, reuse })
  const [{ packet, found }, panes, kept] = await Promise.all([
    steps ? inSteps(worlds, steps, ask) : ask(worlds, reuse).then(async ({ packet }) => ({ packet, found: (await reuse.reading!)[1] })),
    panesOf(db, span, worlds), closed,
  ])
  // The packet's own reading, used again. These are the rules the packet applies to its events.
  const events = found.filter((e) => eventAllowed(e, auth) && e.occurrence === 'actual' && historicalBounds(e.date).from <= span.through!)
  const r: Retrospective = {
    ...base, figures: [...packet.metrics, ...(kept?.packet.metrics ?? [])], definitions: [...packet.definitions, ...(kept?.packet.definitions ?? [])], missing: packet.missing, limitations: packet.limitations,
    days: daysOf(events), panes, ...place(span.parts, landmarksOf(events, span.arcId)), rooms: await readRooms(db, span, worlds, events),
  }
  return { r, packet }
}

/** The same packet, put together from one packet for each world. A world never changes what another one counts. */
async function inSteps(worlds: readonly World[], { tell, stopped }: Steps, ask: (own: readonly World[], reuse: Reuse) => ReturnType<typeof buildPacket>): Promise<{ packet: EvidencePacket; found: Event[] }> {
  const packets: EvidencePacket[] = [], found: Event[] = []
  for (const [i, world] of worlds.entries()) {
    if (stopped()) throw new Stopped()
    tell(world, i, worlds.length)
    const reuse: Reuse = { version: 0 }
    packets.push((await ask([world], reuse)).packet)
    for (const e of (await reuse.reading!)[1]) found.push(e)
  }
  if (stopped()) throw new Stopped()
  return { packet: { ...packets[0], worlds: [...worlds], metrics: packets.flatMap((p) => p.metrics), definitions: packets.flatMap((p) => p.definitions), missing: packets.flatMap((p) => p.missing), limitations: [...new Set(packets.flatMap((p) => p.limitations))] }, found }
}

/** The figure with this catalogue id, when it was recorded. Every sentence in a chapter takes its number from here. */
export const figureOf = (r: Pick<Retrospective, 'figures'>, id: string) => r.figures.find((f) => f.metric.split('@')[0] === id && f.value !== null && f.state !== 'none')?.value ?? undefined

/** Quiet periods have compositions of their own. These only choose a layout. They are never shown or called a score. */
export const quietWindows = (r: Retrospective) => r.panes.length > 4 && r.panes.filter((p) => p.moment).length <= 3
export const quietRoad = (r: Retrospective) => r.stretches.reduce((n, s) => n + s.landmarks.length, 0) <= 3
export const quietWheel = (r: Retrospective) => r.days.length <= 30

/* The wheel. */
export type Ray = { from: string; to: string; worlds: number; ahead: boolean }
/** One ray for each day, or for each month when the period is longer than four hundred days. */
export function raysOf(r: Pick<Retrospective, 'span' | 'days'>): { unit: 'day' | 'month'; rays: Ray[] } {
  const { from, to, days, through = '' } = r.span, worlds = new Map(r.days.map((d) => [d.date, d.worlds]))
  if (days <= 400) return { unit: 'day', rays: Array.from({ length: days }, (_, i) => { const d = shift(from, i); return { from: d, to: d, worlds: worlds.get(d)?.length ?? 0, ahead: d > through } }) }
  const rays: Ray[] = [], found = new Map<string, Set<World>>()
  for (const d of r.days) for (const w of d.worlds) found.set(d.date.slice(0, 7), (found.get(d.date.slice(0, 7)) ?? new Set()).add(w))
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = shift(historicalBounds(m).to, 1).slice(0, 7)) rays.push({ ...historicalBounds(m), worlds: found.get(m)?.size ?? 0, ahead: m > through })
  return { unit: 'month', rays }
}
const synodic = 29.530588853, epoch = Date.parse('2000-01-06T18:14:00Z')
/** The new, half and full moons of a range, each on the evening nearest to its mean time. 0 is new and 4 is full. */
export function moonsOf(from: string, to: string): { date: string; phase: 0 | 2 | 4 | 6 }[] {
  const quarter = synodic / 4, first = Math.ceil((Date.parse(from + 'T00:00:00Z') - epoch) / 864e5 / quarter), out: { date: string; phase: 0 | 2 | 4 | 6 }[] = []
  for (let n = first; ; n++) {
    const date = new Date(epoch + n * quarter * 864e5).toISOString().slice(0, 10)
    if (date > to) return out
    out.push({ date, phase: ((((n % 4) + 4) % 4) * 2) as 0 | 2 | 4 | 6 })
  }
}
