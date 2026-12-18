import type { WinterDB } from '../../../core/database'
import { circleKeys, type CircleKey } from '../../../core/circle-schema'
import { personName, remove, save } from '../../circle/repository'
import { historicalLabel } from '../../life/repository'
import { fold, line, str, type HandlerSet, type Plan, type Values } from '../kernel'

/** Existing people only: capture never creates or merges a person. */
async function people(db: WinterDB, v: Values) {
  const ids = (v.people as string[] | undefined) ?? []
  const rows = await db.rows('circlePeople').bulkGet(ids)
  if (rows.some((p) => !p)) throw Error('A chosen person is no longer in Inner Circle.')
  return rows.map((p) => p!)
}

function circle(key: CircleKey, build: (v: Values) => Record<string, unknown>, describe: (row: Record<string, unknown>) => Plan['lines'], dup?: (db: WinterDB, row: Record<string, unknown>) => Promise<number>): HandlerSet[string] {
  return {
    tables: [...circleKeys],
    async plan(db, { id, values: v }) {
      const chosen = await people(db, v)
      const { date: shown, ...built } = build(v)
      const row = { ...built, id, people: chosen.map((p) => p.id) }
      if (shown !== undefined && !('start' in built) && key !== 'circleOccasions') (row as Record<string, unknown>).date = shown
      const n = dup ? await dup(db, row) : 0
      return {
        lines: [...describe(row), ...line('People', chosen.length ? chosen.map(personName).join(', ') : 'No one chosen')],
        duplicates: n ? [{ title: 'A similar ' + key.replace('circle', '').toLowerCase().replace(/s$/, '') + ' already exists' }] : [],
        observed: chosen.map((p) => p.id + ':' + p.updated), write: async (db) => { await save(db, key, row, undefined, 'Captured') },
      }
    },
    undo: async (db, r) => { await remove(db, key, r.id) },
  }
}

export const handlers: HandlerSet = {
  'circle.gratitude.create': circle('circleGratitude', (v) => ({ title: str(v.title), date: str(v.date) ?? '', what: str(v.what) ?? '' }),
    (r) => [...line('Gratitude for', r.title), ...line('When', historicalLabel(String(r.date || '') || undefined)), ...line('What happened', r.what, { sensitive: true })]),
  'circle.moment.create': circle('circleMoments', (v) => ({ title: str(v.title), kind: v.kind, start: str(v.start) ?? '', body: str(v.body) ?? '', private: v.private !== false }),
    (r) => [...line('Moment', r.title), ...line('Kind', r.kind), ...line('When', historicalLabel(String(r.start || '') || undefined)), ...line('What happened', r.body, { sensitive: true }), ...line('Private', r.private)]),
  'circle.gift.create': circle('circleGifts', (v) => ({ title: str(v.title), form: v.form, target: str(v.target) ?? '', motivation: str(v.motivation) ?? '', status: 'Idea' }),
    (r) => [...line('Gift idea', r.title), ...line('Form', r.form), ...line('For when', r.target ? historicalLabel(String(r.target)) : undefined), ...line('Why', r.motivation, { sensitive: true }), ...line('Spending', 'Not recorded here')]),
  'circle.occasion.create': circle('circleOccasions', (v) => {
    // Inner Circle stores the parts it knows. A month is needed; a day is never invented.
    const [year, month, day] = String(v.date).split('-').map(Number)
    if (!month) throw Error('Enter at least the month of the occasion.')
    return { title: str(v.title), kind: v.kind, year, month, day, date: str(v.date), recurrence: v.recurrence }
  },
    (r) => [...line('Occasion', r.title), ...line('Kind', r.kind), ...line('Date', [r.year, r.month, r.day].filter(Boolean).join('-')), ...line('Repeats', r.recurrence)],
    async (db, row) => db.rows('circleOccasions').filter((o) => fold(o.title) === fold(row.title)).count()),
}
