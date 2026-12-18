import { blank, save, type Dream } from '../../dreams/repository'
import { fold, line, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'dreams.dream.create': {
    tables: ['dreams'],
    async plan(db, { id, values: v }) {
      const status = v.status as Dream['status']
      // A capture can never mark an ambition fulfilled or outgrown.
      if (status === 'Fulfilled' || status === 'Outgrown') throw Error('Mark a dream fulfilled in Before 30.')
      const row: Dream = { ...blank(), id, title: str(v.title)!, why: str(v.why) ?? '', category: str(v.category) ?? '', status, target: str(v.target) }
      const same = await db.rows('dreams').filter((d) => fold(d.title) === fold(row.title)).limit(3).toArray()
      return {
        lines: [...line('Dream', row.title), ...line('Why', row.why), ...line('Category', row.category), ...line('Status', row.status), ...line('Target', row.target)],
        duplicates: same.map((d) => ({ title: d.title, href: '/atlas/before-30/edit/' + encodeURIComponent(d.id) })),
        observed: [], write: async (db) => { await save(db, row) },
      }
    },
    undo: async (db, r) => { await db.rows('dreams').delete(r.id) },
  },
}
