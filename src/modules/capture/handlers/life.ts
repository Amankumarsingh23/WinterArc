import { historicalLabel, newLife, saveLife, type Life } from '../../life/repository'
import { fold, line, str, type HandlerSet } from '../kernel'

function life(kind: Life['kind'], first: boolean, duplicates: boolean): HandlerSet[string] {
  return {
    tables: ['lifeEntries'],
    async plan(db, { id, values: v }) {
      const base = newLife(kind)
      // Unknown dates stay unknown; approximate dates keep their precision.
      const row: Life = { ...base, id, title: str(v.title)!, body: str(v.body) ?? '', start: str(v.start), location: str(v.location), first, ongoing: false }
      const same = duplicates ? await db.rows('lifeEntries').where('kind').equals(kind).filter((e) => fold(e.title) === fold(row.title) && e.first === first).limit(3).toArray() : []
      return {
        lines: [...line('Kind', first ? 'First experience' : kind), ...line('Title', row.title), ...line('When', historicalLabel(row.start)), ...line('Where', row.location), ...line(kind === 'Story' ? 'Story' : 'What happened', row.body)],
        date: row.start?.length === 10 ? row.start : undefined,
        duplicates: same.map((e) => ({ title: e.title + ' · ' + historicalLabel(e.start), href: '/atlas/chapters/entry/' + encodeURIComponent(e.id) })),
        observed: [], write: async (db) => { await saveLife(db, row) },
      }
    },
    undo: async (db, r) => { await db.rows('lifeEntries').delete(r.id) },
  }
}

export const handlers: HandlerSet = {
  'life.milestone.create': life('Milestone', false, true),
  'life.first.create': life('Milestone', true, true),
  'life.story.draft': life('Story', false, false),
}
