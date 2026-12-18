import { stampRow } from '../../../core/identity'
import { links, rooms, save, type Kind } from '../../playground/repository'
import { historicalLabel } from '../../life/repository'
import { fold, line, num, stamp, str, type HandlerSet, type Plan } from '../kernel'
import type { WinterDB } from '../../../core/database'

const tables = [...Object.keys(rooms), 'memories', ...Object.values(links).map((l) => l[0])]
const optional = async (db: WinterDB, table: 'hobbies' | 'creativeProjects', id: unknown) => (typeof id === 'string' ? db.rows(table).get(id) : undefined)

function item(kind: Kind, build: (db: WinterDB, v: Record<string, unknown>, base: ReturnType<typeof stampRow>, today: string) => Promise<{ row: Record<string, unknown>; lines: Plan['lines']; observed?: string[]; duplicates?: Plan['duplicates']; blocked?: string; date?: string }>): HandlerSet[string] {
  return {
    tables,
    async plan(db, { id, values: v, today }) {
      const { row, ...rest } = await build(db, v, stampRow(id), today)
      return { observed: [], ...rest, write: async (db) => { await save(db, kind, row) } }
    },
    dependants: async (db, r) => (kind === 'hobbies' && ((await db.rows('hobbySessions').where('hobbyId').equals(r.id).count()) || (await db.rows('creativeProjects').where('hobbyId').equals(r.id).count())) ? 'Sessions or projects now belong to this hobby.' : undefined),
    undo: async (db, r) => { await db.rows(kind).delete(r.id) },
  }
}

export const handlers: HandlerSet = {
  'play.hobby.add': item('hobbies', async (db, v, base) => {
    const row = { ...base, title: str(v.title)!, category: str(v.category)!, status: v.status, discovered: str(v.discovered), tags: [], entries: [] }
    const same = await db.rows('hobbies').filter((h) => fold(h.title) === fold(row.title)).limit(3).toArray()
    return { row, lines: [...line('Hobby', row.title), ...line('Category', row.category), ...line('Status', row.status), ...line('Discovered', row.discovered ? historicalLabel(row.discovered) : undefined)], duplicates: same.map((h) => ({ title: h.title, href: '/atlas/playground/hobbies/' + encodeURIComponent(h.id) })) }
  }),
  'play.project.create': item('creativeProjects', async (db, v, base) => {
    const hobby = await optional(db, 'hobbies', v.hobbyId)
    if (v.hobbyId && !hobby) return { row: {}, lines: [], blocked: 'Choose a saved hobby.' }
    const row = { ...base, title: str(v.title)!, category: str(v.category)!, hobbyId: hobby?.id, description: str(v.description), status: 'Idea', selected: false, tags: [], entries: [] }
    return { row, lines: [...line('Project', row.title), ...line('Category', row.category), ...line('Hobby', hobby?.title), ...line('Status', 'Idea', { provenance: 'default' }), ...line('Description', row.description)], observed: ['hobby:' + stamp(hobby)] }
  }),
  'play.session.create': item('hobbySessions', async (db, v, base) => {
    const hobby = await optional(db, 'hobbies', v.hobbyId)
    const project = await optional(db, 'creativeProjects', v.projectId)
    if (!hobby || (v.projectId && !project)) return { row: {}, lines: [], blocked: 'Choose a saved hobby and project.' }
    const row = { ...base, hobbyId: hobby.id, projectId: project?.id, title: str(v.title)!, date: String(v.date), minutes: num(v.minutes), reflection: str(v.reflection) }
    return { row, date: row.date, lines: [...line('Hobby', hobby.title), ...line('Session', row.title), ...line('Date', row.date), ...line('Minutes', row.minutes), ...line('Project', project?.title), ...line('Reflection', row.reflection)], observed: ['hobby:' + stamp(hobby), 'project:' + stamp(project)] }
  }),
  'play.experiment.create': item('experiments', async (db, v, base) => {
    const hobby = await optional(db, 'hobbies', v.hobbyId)
    if (v.hobbyId && !hobby) return { row: {}, lines: [], blocked: 'Choose a saved hobby.' }
    // The hypothesis is written once; Playground refuses to change it later.
    const row = { ...base, title: str(v.title)!, hypothesis: str(v.hypothesis)!, hobbyId: hobby?.id, start: str(v.start), entries: [] }
    return { row, lines: [...line('Experiment', row.title), ...line('Hypothesis', row.hypothesis), ...line('Hobby', hobby?.title), ...line('Start', row.start ? historicalLabel(row.start) : undefined)], observed: ['hobby:' + stamp(hobby)] }
  }),
}
