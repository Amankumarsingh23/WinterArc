import { adminKeys, secretProblem, type AdminKey } from '../../../core/admin-schema'
import { remove, save } from '../../admin/repository'
import { historicalLabel } from '../../life/repository'
import { fold, line, str, type HandlerSet, type Plan, type Values } from '../kernel'

/** Life Admin's own save() refuses passwords, codes and full identity numbers before anything is written. */
function admin(key: AdminKey, build: (v: Values) => Record<string, unknown>, describe: (row: Record<string, unknown>) => Plan['lines'], open?: (row: Record<string, unknown>) => (other: Record<string, unknown>) => boolean): HandlerSet[string] {
  return {
    tables: [...adminKeys],
    async plan(db, { id, values: v }) {
      const row: Record<string, unknown> = { ...build(v), id }
      const matches = open ? await db.rows(key).filter((r) => open(row)(r as never)).limit(3).toArray() : []
      const secret = secretProblem(row)
      if (secret) throw Error(secret)
      return {
        lines: describe(row),
        date: typeof row.date === 'string' ? row.date : typeof row.due === 'string' && row.due ? row.due : undefined,
        duplicates: matches.map((m) => ({ title: String((m as Record<string, unknown>).title ?? 'Life Admin record') })),
        observed: [], write: async (db) => { await save(db, key, row, undefined, 'Captured') },
      }
    },
    undo: async (db, r) => { await remove(db, key, r.id) },
  }
}
const openTitled = (statuses: string[]) => (row: Record<string, unknown>) => (o: Record<string, unknown>) => !o.archived && statuses.includes(String(o.status)) && fold(o.title) === fold(row.title)

export const handlers: HandlerSet = {
  'admin.task.create': admin('adminInbox', (v) => ({ title: str(v.title), description: str(v.description) ?? '', due: str(v.due) ?? '', deadline: v.deadline, priority: v.priority }),
    (r) => [...line('Task', r.title), ...line('Details', r.description), ...line('Due', r.due), ...line('Deadline', r.deadline), ...line('Priority', r.priority), ...line('Destination', 'Life Admin inbox')], openTitled(['Open', 'Waiting'])),
  'admin.renewal.create': admin('adminInbox', (v) => ({ title: str(v.title), description: str(v.description) ?? '', due: str(v.due) ?? '', category: 'Renewal', deadline: v.due ? 'Soft target' : 'None' }),
    (r) => [...line('Renewal', r.title), ...line('Renew by', r.due), ...line('Details', r.description), ...line('Destination', 'Life Admin inbox (category Renewal)')], openTitled(['Open', 'Waiting'])),
  'admin.case.create': admin('adminCases', (v) => ({ title: str(v.title), category: v.category, organization: str(v.organization) ?? '', opened: str(v.opened) ?? '', status: 'Planned' }),
    (r) => [...line('Case', r.title), ...line('Category', r.category), ...line('Organisation', r.organization), ...line('Opened', r.opened ? historicalLabel(String(r.opened)) : undefined), ...line('Status', 'Planned', { provenance: 'default' })], openTitled(['Planned', 'Submitted', 'Waiting', 'Blocked'])),
  'admin.appointment.create': admin('adminAppointments', (v) => ({ purpose: str(v.title), kind: v.kind, date: str(v.date), time: str(v.time), location: str(v.location) ?? '', status: 'Planned' }),
    (r) => [...line('Purpose', r.purpose), ...line('Kind', r.kind), ...line('Date', r.date), ...line('Time', r.time), ...line('Where', r.location), ...line('Status', 'Planned', { provenance: 'default' })]),
}
