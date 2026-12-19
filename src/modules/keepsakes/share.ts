import { secretProblem } from '../../core/admin-schema'
import type { WinterDB } from '../../core/database'
import type { Composition } from '../../core/keepsake-schema'
import { resolveRefs, type Resolved } from '../discover/records'
import { metricById } from '../evidence/catalogue'
import { defaultWorlds, privateTable, standardWorlds, textGuard } from '../evidence/scopes'
import { neutralTitle, verbatim } from './compose'
import { drawingFor, tells } from './subjects'
import { quoteAt } from './material'
import { photoStates } from './repository'

/**
 * A copy for somebody else. Saving a keepsake, or ticking something for it, never allows that thing to be shared:
 * every part is examined again, against the records as they are now, each time a shareable copy is made.
 *
 * - `ready`: ordinary figures and records. Ticked at first.
 * - `ask`: may be shared, but only when the owner ticks it for this copy. Photographs and all writing are here.
 * - `withheld`: cannot be ticked. Anything that cannot be checked is withheld.
 *
 * The choices are never stored.
 */
export type Part = { id: string; group: 'Words' | 'Records' | 'Figures' | 'Photographs'; label: string; state: 'ready' | 'ask' | 'withheld'; why?: string }

export async function review(db: WinterDB, row: Composition, zone: string): Promise<Part[]> {
  const items = row.leaves.flatMap((l) => l.items), photos = row.leaves.flatMap((l) => l.photos)
  const source = row.source.table && row.source.id ? { table: row.source.table, id: row.source.id } : undefined
  const refs = [...items.map((i) => ({ table: i.table, id: i.id })), ...(source ? [source] : [])]
  const [guard, resolved, states, links, quote] = await Promise.all([
    textGuard(db), resolveRefs(db, refs), photoStates(db, photos),
    db.rows('circleShared').where('[table+target]').anyOf([...refs.map((r) => [r.table, r.id]), ...photos.map((p) => ['memories', p.id])]).toArray(),
    row.quote ? quoteAt(db, row.quote, zone, 'shareable') : undefined,
  ])
  const people = new Map((await db.rows('circlePeople').bulkGet([...new Set(links.map((l) => l.person))])).flatMap((p) => (p ? [[p.id, p] as const] : [])))
  const linked = (table: string, id: string) => links.filter((l) => l.table === table && l.target === id).map((l) => people.get(l.person))
  const closed = (table: string, id: string) => linked(table, id).some((p) => !p || p.visibility !== 'Normal')
  // Closing an arc archives it, so only there does "archived" not mean "put away".
  const open = (r: Resolved) => r.tier === 'standard' && !!r.world && standardWorlds.includes(r.world) && !privateTable(r.ref.table) && !closed(r.ref.table, r.ref.id) &&
    (r.status === 'available' || (r.status === 'archived' && r.ref.table === 'arcs'))
  const parts: Part[] = []
  const words = (id: string, label: string, text: string, group: Part['group'] = 'Words', barred?: string) => {
    if (!text.trim()) return
    const why = barred ?? (secretProblem(text) ? 'It looks like it holds a number, password or code.' : undefined)
    parts.push(why ? { id, group, label, state: 'withheld', why } : { id, group, label, state: 'ask', why: guard(text) ? undefined : 'It may name a person or an organization you have recorded. Read it before you tick it.' })
  }
  const from = source && source.table !== 'memories' && !open(resolved[items.length]) ? 'The record it came from is private, or is no longer there to check.' : undefined
  words('title', 'Title: ' + row.title, row.title, 'Words', from)
  words('subtitle', 'Subtitle: ' + row.subtitle, row.subtitle, 'Words', from)
  words('place', 'Place: ' + row.place, row.place, 'Words', from)
  words('message', 'Your message', row.message)
  words('reflection', 'Your reflection', row.reflection)
  if (row.quote) words('quote', row.quote.nature === 'quotation' ? 'The quotation' : 'The excerpt', row.quote.text + ' ' + row.quote.credit, 'Words', quote && verbatim(row.quote.text, quote.text) ? undefined : 'Excerpts from private records, or from records that have changed, stay on this device.')
  let at = 0
  row.leaves.forEach((leaf, n) => {
    for (const i of leaf.items) {
      const r = resolved[at++], text = i.text ?? i.kind
      const why = !open(r) ? (r.status === 'unavailable' ? 'The record is no longer there to check.' : 'This kind of record stays on this device.') : !guard(text) ? 'It may name a person or hold an identifier.' : undefined
      parts.push({ id: 'item:' + n + ':' + i.key, group: 'Records', label: i.kind + (i.text ? ': ' + i.text : ''), state: why ? 'withheld' : defaultWorlds.shareable.includes(i.world) ? 'ready' : 'ask', why })
    }
    for (const f of leaf.figures) {
      const standard = metricById(f.metric.split('@')[0])?.privacy === 'standard'
      parts.push({ id: 'figure:' + n + ':' + f.metric, group: 'Figures', label: f.label + ': ' + f.value.toLocaleString('en-IN'), state: standard ? 'ready' : 'withheld', why: standard ? undefined : 'This figure stays on this device.' })
    }
    for (const p of leaf.photos) {
      const state = states.get(p.id), name = p.caption || 'Photograph of ' + p.date
      const why = state !== 'ready' ? 'It was deleted, hidden or replaced in Memory Lane.' : closed('memories', p.id) ? 'It is connected to a private person.' : undefined
      parts.push({ id: 'photo:' + n + ':' + p.id, group: 'Photographs', label: name, state: why ? 'withheld' : 'ask', why: why ?? (linked('memories', p.id).length ? 'It is connected to someone in Inner Circle.' : undefined) })
      if (!why) words('caption:' + n + ':' + p.id, 'Caption: ' + p.caption, p.caption, 'Photographs')
    }
  })
  return parts
}
export const firstTicks = (parts: readonly Part[]) => new Set(parts.filter((p) => p.state === 'ready').map((p) => p.id))

/** The copy itself. What is left out is absent from the result, not hidden in it. */
export function shareable(row: Composition, parts: readonly Part[], ticks: ReadonlySet<string>): Composition {
  const may = new Set(parts.filter((p) => p.state !== 'withheld' && ticks.has(p.id)).map((p) => p.id))
  const text = (id: string, value: string) => (may.has(id) ? value : '')
  const copy: Composition = {
    ...row,
    title: text('title', row.title) || neutralTitle(row),
    subtitle: text('subtitle', row.subtitle), place: text('place', row.place), message: text('message', row.message), reflection: text('reflection', row.reflection),
    quote: may.has('quote') ? row.quote : undefined,
    source: { type: 'custom' },
    leaves: row.leaves.map((l, n) => ({
      ...l,
      items: l.items.filter((i) => may.has('item:' + n + ':' + i.key)),
      figures: l.figures.filter((f) => may.has('figure:' + n + ':' + f.metric)),
      photos: l.photos.filter((p) => may.has('photo:' + n + ':' + p.id)).map((p) => ({ ...p, caption: text('caption:' + n + ':' + p.id, p.caption) })),
    })),
  }
  // A cinema drawn on the page would tell what the owner left out, so it needs something in the copy that says the same.
  return tells(row, copy, may.has('title')) ? copy : { ...copy, scene: drawingFor(copy, 0).scene }
}
