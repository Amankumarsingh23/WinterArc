import { calendarSchemas } from '../../../core/calendar-schema'
import { stampRow } from '../../../core/identity'
import { fold, line, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'calendar.event.create': {
    tables: ['calendarEvents'],
    async plan(db, { id, values: v }) {
      // A plan is never recorded as completed activity.
      const row = calendarSchemas.calendarEvents.parse({ ...stampRow(id), title: str(v.title), description: str(v.description) ?? '', date: v.date, time: str(v.time), kind: v.kind, status: 'Planned', recurrence: 'Once', commemorate: false })
      const same = await db.rows('calendarEvents').where('date').equals(row.date).filter((e) => fold(e.title) === fold(row.title)).count()
      return {
        lines: [...line('Event', row.title), ...line('Date', row.date), ...line('Time', row.time), ...line('Kind', row.kind), ...line('Status', 'Planned (not yet done)', { provenance: 'default' }), ...line('Details', row.description)],
        date: row.date,
        notices: same ? ['An event with this title is already on that day.'] : [],
        observed: [], write: async (db) => { await db.rows('calendarEvents').add(row) },
      }
    },
    undo: async (db, r) => { await db.rows('calendarEvents').delete(r.id) },
  },
}
