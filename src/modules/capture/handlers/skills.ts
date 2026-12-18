import { stampRow } from '../../../core/identity'
import { blank, removeSession, saveConcept, saveEvidence, saveSession, type Skill } from '../../skills/repository'
import { line, num, stamp, str, type HandlerSet } from '../kernel'

const conceptHref = (id: string) => '/atlas/skills/concepts/' + encodeURIComponent(id)

export const handlers: HandlerSet = {
  'skills.concept.create': {
    tables: ['domains', 'skills', 'learning', 'arcs', 'skillEvidence', 'revisions', 'skillReviews', 'problems'],
    async plan(db, { id, values: v, today }) {
      const domain = await db.rows('domains').get(String(v.domainId))
      if (!domain) return { lines: [], blocked: 'Choose a knowledge domain.', observed: ['missing'], write: async () => {} }
      const row: Skill = { ...stampRow(id), ...blank, arcId: domain.arcId, domainId: domain.id, name: str(v.name)!, description: str(v.description) ?? '' }
      const same = await db.rows('skills').where('name').equalsIgnoreCase(row.name).limit(3).toArray()
      return {
        lines: [...line('Concept', row.name), ...line('Domain', domain.name), ...line('Description', row.description), ...line('Mastery', 'Unexplored', { provenance: 'default' })],
        duplicates: same.map((s) => ({ title: s.name, href: conceptHref(s.id) })),
        observed: ['domain:' + stamp(domain)], write: (db) => saveConcept(db, row, undefined, today),
      }
    },
    async dependants(db, r) {
      const n = (await db.rows('learning').where('skillId').equals(r.id).count()) + (await db.rows('skillEvidence').where('conceptIds').equals(r.id).count()) + (await db.rows('revisions').where('conceptId').equals(r.id).count()) + (await db.rows('skills').filter((s) => s.parent === r.id || s.prerequisites.includes(r.id)).count())
      return n ? 'Sessions, evidence or other concepts now depend on this concept.' : undefined
    },
    undo: async (db, r) => { await db.rows('skills').delete(r.id) },
  },
  'skills.session.create': {
    tables: ['skills', 'arcs', 'expeditions', 'learning'],
    async plan(db, { id, values: v }) {
      const skill = await db.rows('skills').get(String(v.skillId))
      if (!skill) return { lines: [], blocked: 'Choose a concept.', observed: ['missing'], write: async () => {} }
      const arc = typeof v.arcId === 'string' ? await db.rows('arcs').get(v.arcId) : undefined
      const row = { ...stampRow(id), arcId: str(v.arcId), skillId: skill.id, conceptIds: [skill.id], kind: 'session' as const, date: String(v.date), status: skill.status, minutes: num(v.minutes), method: str(v.method), notes: str(v.notes) }
      return {
        lines: [...line('Concept', skill.name), ...line('Date', row.date), ...line('Minutes', row.minutes), ...line('Method', row.method), ...line('Arc', arc?.name ?? 'Outside any arc'), ...line('Notes', row.notes), ...line('Mastery', 'Unchanged', { provenance: 'resolved' })],
        date: row.date, observed: ['skill:' + stamp(skill)], write: (db) => saveSession(db, row),
      }
    },
    undo: async (db, r) => { await removeSession(db, r.id) },
  },
  'skills.evidence.create': {
    tables: ['skills', 'skillEvidence'],
    async plan(db, { id, values: v }) {
      const skill = await db.rows('skills').get(String(v.skillId))
      if (!skill) return { lines: [], blocked: 'Choose a concept.', observed: ['missing'], write: async () => {} }
      const row = { ...stampRow(id), title: str(v.title)!, date: String(v.date), description: str(v.description) ?? '', kind: v.kind as 'Project', conceptIds: [skill.id], resources: [], url: str(v.url) }
      return {
        lines: [...line('Evidence', row.title), ...line('Kind', row.kind), ...line('Concept', skill.name), ...line('Date', row.date), ...line('Link', row.url), ...line('Description', row.description)],
        date: row.date, observed: ['skill:' + stamp(skill)], write: (db) => saveEvidence(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('skillEvidence').delete(r.id) },
  },
}
