import { stampRow } from '../../../core/identity'
import { removeEntry, removeWeight, saveEntry, saveWeight, type Entry } from '../../vitality/repository'
import { browserZone, line, num, str, type HandlerSet, type Plan, type Values } from '../kernel'
import type { WinterDB } from '../../../core/database'

const arcName = async (db: WinterDB, v: Values) => (typeof v.arcId === 'string' ? (await db.rows('arcs').get(v.arcId))?.name : undefined) ?? 'Outside any arc'
/** Local wall time on this device to an exact instant with its offset, as Vitality records it. */
const instant = (local: string) => {
  const d = new Date(local)
  if (!Number.isFinite(d.getTime())) throw Error('Enter a valid time.')
  return d.toISOString()
}

function entry(build: (v: Values, base: { id: string; created: string; updated: string; date: string; arcId?: string }) => Entry, describe: (row: Entry) => Plan['lines'], same?: (row: Entry, other: Entry) => boolean): HandlerSet[string] {
  return {
    tables: ['vitalityEntries', 'arcs'],
    async plan(db, { id, values: v }) {
      const row = build(v, { ...stampRow(id), date: String(v.date ?? ''), arcId: str(v.arcId) })
      const others = same ? await db.rows('vitalityEntries').where('[kind+date]').equals([row.kind, row.date]).filter((o) => same(row, o)).count() : 0
      return {
        lines: [...describe(row), ...line('Date', row.date), ...line('Arc', await arcName(db, v))],
        date: row.date,
        notices: others ? ['A similar ' + row.kind + ' is already recorded that day. This one is added as well.'] : [],
        observed: [], write: (db) => saveEntry(db, row),
      }
    },
    undo: async (db, r) => { await removeEntry(db, r.id) },
  }
}

export const handlers: HandlerSet = {
  'vitality.weight.create': {
    tables: ['weight', 'arcs'],
    async plan(db, { id, values: v }) {
      const row = { ...stampRow(id), arcId: str(v.arcId), date: String(v.date), kg: Math.round(Number(v.kg) * 100) / 100, time: str(v.time) }
      const conflict = await db.rows('weight').where('date').equals(row.date).filter((o) => o.arcId === row.arcId).first()
      return {
        lines: [...line('Weight', row.kg + ' kg', { sensitive: true }), ...line('Date', row.date), ...line('Time', row.time), ...line('Arc', await arcName(db, v))],
        date: row.date,
        duplicates: conflict ? [{ title: 'Weight on ' + row.date, href: '/atlas/vitality/body' }] : [],
        blocked: conflict ? 'A weight measurement already exists for this date and arc. Edit the existing measurement.' : undefined,
        observed: [], write: (db) => saveWeight(db, row),
      }
    },
    undo: async (db, r) => { await removeWeight(db, r.id) },
  },
  'vitality.sleep.create': entry((v, b) => {
    const start = instant(String(v.start)), end = instant(String(v.end))
    if (Date.parse(end) <= Date.parse(start)) throw Error('Wake-up must be after bedtime.')
    return { ...b, date: String(v.end).slice(0, 10), kind: 'sleep', start, end, zone: browserZone(), nap: v.nap === true, quality: num(v.quality) }
  }, (r) => (r.kind === 'sleep' ? [...line('Slept', ((Date.parse(r.end) - Date.parse(r.start)) / 3600000).toFixed(1) + ' hours', { sensitive: true }), ...line('Nap', r.nap), ...line('Quality', r.quality, { sensitive: true }), ...line('Timezone', r.zone, { provenance: 'resolved' })] : []), (r, o) => r.kind === 'sleep' && o.kind === 'sleep' && r.nap === o.nap),
  'vitality.water.create': entry((v, b) => ({ ...b, kind: 'water', ml: num(v.ml)! }), (r) => (r.kind === 'water' ? line('Water', r.ml + ' ml', { sensitive: true }) : [])),
  'vitality.workout.create': entry((v, b) => ({ ...b, kind: 'workout', title: str(v.title)!, minutes: num(v.minutes), draft: false, exercises: [], notes: str(v.notes) }), (r) => (r.kind === 'workout' ? [...line('Workout', r.title), ...line('Minutes', r.minutes), ...line('Notes', r.notes)] : []), (r, o) => r.kind === 'workout' && o.kind === 'workout' && r.title === o.title),
  'vitality.sport.create': entry((v, b) => ({ ...b, kind: 'sport', title: str(v.title)!, minutes: num(v.minutes), distance: num(v.distance), location: str(v.location), result: str(v.result) }), (r) => (r.kind === 'sport' ? [...line('Sport', r.title), ...line('Minutes', r.minutes), ...line('Distance', r.distance !== undefined ? r.distance + ' km' : undefined), ...line('Where', r.location), ...line('Result', r.result)] : []), (r, o) => r.kind === 'sport' && o.kind === 'sport' && r.title === o.title),
  'vitality.meal.create': entry((v, b) => ({ ...b, kind: 'meal', category: String(v.category), title: str(v.title)!, favorite: false, calories: num(v.calories), protein: num(v.protein) }), (r) => (r.kind === 'meal' ? [...line('Meal', r.category + ' · ' + r.title), ...line('Calories', r.calories, { sensitive: true }), ...line('Protein (g)', r.protein, { sensitive: true })] : [])),
}
