import { careerKeys, type CareerKey } from '../../../core/career-schema'
import { remove, save } from '../../career/repository'
import { historicalLabel } from '../../life/repository'
import { fold, line, str, type HandlerSet, type Plan, type Values } from '../kernel'
import type { WinterDB } from '../../../core/database'

function career(key: CareerKey, build: (v: Values) => Record<string, unknown>, describe: (row: Record<string, unknown>) => Plan['lines'], same?: (db: WinterDB, row: Record<string, unknown>) => Promise<{ title: string; id: string }[]>): HandlerSet[string] {
  return {
    tables: [...careerKeys],
    async plan(db, { id, values: v }) {
      const row = { ...build(v), id }
      const matches = same ? await same(db, row) : []
      const slug = key.replace('career', '').toLowerCase()
      return {
        lines: describe(row),
        duplicates: matches.map((m) => ({ title: m.title, href: '/atlas/career/' + slug + '/' + encodeURIComponent(m.id) })),
        observed: [], write: async (db) => { await save(db, key, row, undefined, 'Captured') },
      }
    },
    undo: async (db, r) => { await remove(db, key, r.id) },
  }
}

export const handlers: HandlerSet = {
  // Drafts never appear in résumés or the Hall until the owner completes them.
  'career.achievement.create': career('careerAchievements', (v) => ({ title: str(v.title), date: str(v.date) ?? '', category: v.category, result: str(v.result) ?? '', draft: true }),
    (r) => [...line('Achievement', r.title), ...line('When', historicalLabel(String(r.date || '') || undefined)), ...line('Category', r.category), ...line('What changed', r.result, { sensitive: true }), ...line('Status', 'Draft', { provenance: 'default' })]),
  'career.project.idea': career('careerProjects', (v) => ({ title: str(v.title), description: str(v.description) ?? '', status: 'Idea' }),
    (r) => [...line('Project', r.title), ...line('Status', 'Idea', { provenance: 'default' }), ...line('Description', r.description, { sensitive: true })],
    async (db, row) => (await db.rows('careerProjects').filter((p) => fold(p.title) === fold(row.title)).limit(3).toArray()).map((p) => ({ title: p.title, id: p.id }))),
  'career.credential.create': career('careerCredentials', (v) => ({ name: str(v.name), issuer: str(v.issuer) ?? '', type: v.type, status: v.status, issued: str(v.issued) ?? '' }),
    (r) => [...line('Credential', r.name), ...line('Issuer', r.issuer), ...line('Type', r.type), ...line('Status', r.status), ...line('Issued', r.issued ? historicalLabel(String(r.issued)) : undefined)],
    async (db, row) => (await db.rows('careerCredentials').filter((c) => fold(c.name) === fold(row.name) && fold(c.issuer) === fold(row.issuer)).limit(3).toArray()).map((c) => ({ title: c.name, id: c.id }))),
  'career.opportunity.draft': career('careerOpportunities', (v) => ({ organization: str(v.organization), role: str(v.role), source: str(v.source) ?? '', status: 'Considering', stages: [] }),
    (r) => [...line('Organisation', r.organization, { sensitive: true }), ...line('Role', r.role, { sensitive: true }), ...line('Source', r.source), ...line('Status', 'Considering', { provenance: 'default' }), ...line('Compensation', 'Not recorded')],
    async (db, row) => (await db.rows('careerOpportunities').filter((o) => fold(o.organization) === fold(row.organization) && fold(o.role) === fold(row.role)).limit(3).toArray()).map((o) => ({ title: 'Career opportunity', id: o.id }))),
}
