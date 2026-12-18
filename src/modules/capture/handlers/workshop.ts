import { stampRow } from '../../../core/identity'
import { externalKey, saveAttempt, saveLegacyDsa, saveProblem, type Attempt, type Problem } from '../../dsa/repository'
import { line, num, stamp, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'dsa.problem.add': {
    tables: ['problems', 'patterns', 'skills', 'attempts'],
    async plan(db, { id, values: v }) {
      const row: Problem = { ...stampRow(id), title: str(v.title)!, platform: v.platform as Problem['platform'], externalId: str(v.externalId), url: str(v.url), difficulty: str(v.difficulty), tags: (v.tags as string[]) ?? [], patternIds: [], conceptIds: [], status: 'To try', favourite: false, source: 'manual' }
      const identity = externalKey(row.platform, row.externalId)
      const owner = identity ? await db.rows('problems').where('identity').equals(identity).first() : undefined
      const same = owner ? [] : await db.rows('problems').where('title').equalsIgnoreCase(row.title).filter((p) => p.platform === row.platform).limit(3).toArray()
      return {
        lines: [...line('Problem', row.title), ...line('Platform', row.platform), ...line('Identifier', row.externalId), ...line('Link', row.url), ...line('Difficulty', row.difficulty), ...line('Tags', row.tags), ...line('Status', 'To try', { provenance: 'default' })],
        duplicates: [...(owner ? [owner] : []), ...same].map((p) => ({ title: p.title + ' · ' + p.platform, href: '/atlas/dsa/problem/' + encodeURIComponent(p.id) })),
        blocked: owner ? 'This platform identifier already belongs to a problem.' : undefined,
        observed: [], write: (db) => saveProblem(db, row),
      }
    },
    dependants: async (db, r) => ((await db.rows('attempts').where('problemId').equals(r.id).count()) ? 'Attempts now belong to this problem.' : undefined),
    undo: async (db, r) => { await db.rows('problems').delete(r.id) },
  },
  'dsa.attempt.create': {
    tables: ['attempts', 'problems', 'arcs', 'practiceRoadmaps', 'practiceContests'],
    async plan(db, { id, values: v }) {
      const problem = await db.rows('problems').get(String(v.problemId))
      if (!problem) return { lines: [], blocked: 'Choose a problem from the practice bank.', observed: ['missing'], write: async () => {} }
      const arc = typeof v.arcId === 'string' ? await db.rows('arcs').get(v.arcId) : undefined
      const row: Attempt = { ...stampRow(id), problemId: problem.id, date: String(v.date), outcome: v.outcome as Attempt['outcome'], guidance: v.guidance as Attempt['guidance'], minutes: num(v.minutes), language: str(v.language), revision: v.revision === true || undefined, arcId: str(v.arcId), approach: str(v.approach) }
      const same = await db.rows('attempts').where('[problemId+date]').equals([problem.id, row.date]).count()
      return {
        lines: [...line('Problem', problem.title + ' · ' + problem.platform), ...line('Date', row.date), ...line('Outcome', row.outcome), ...line('Guidance', row.guidance), ...line('Minutes', row.minutes), ...line('Language', row.language), ...line('Revision', row.revision), ...line('Arc', arc?.name ?? 'Outside any arc'), ...line('Notes', row.approach)],
        date: row.date,
        notices: same ? ['This problem already has an attempt that day. This one is added as well.'] : [],
        observed: ['problem:' + stamp(problem)], write: (db) => saveAttempt(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('attempts').delete(r.id) },
  },
  'dsa.activity.capture': {
    tables: ['dsa', 'arcs'],
    async plan(db, { id, values: v }) {
      const arc = await db.rows('arcs').get(String(v.arcId))
      if (!arc) return { lines: [], blocked: 'Aggregate counts belong to an arc. Choose an arc.', observed: ['missing'], write: async () => {} }
      const row = { ...stampRow(id), arcId: arc.id, date: String(v.date), mode: 'Quick' as const, count: num(v.count)!, topic: str(v.topic), easy: num(v.easy), medium: num(v.medium), hard: num(v.hard), minutes: num(v.minutes), notes: str(v.notes) }
      if ((row.easy ?? 0) + (row.medium ?? 0) + (row.hard ?? 0) > row.count) throw Error('Difficulty totals must fit within the daily total.')
      const existing = await db.rows('dsa').where('date').equals(row.date).filter((r) => r.arcId === arc.id && r.mode === 'Quick').first()
      return {
        lines: [...line('Date', row.date), ...line('Problems practised', row.count), ...line('Topic', row.topic), ...line('Easy / medium / hard', [row.easy ?? 0, row.medium ?? 0, row.hard ?? 0].join(' / ')), ...line('Minutes', row.minutes), ...line('Arc', arc.name), ...line('Note', 'An aggregate count. No named problems are created.')],
        date: row.date,
        duplicates: existing ? [{ title: 'Practice count on ' + row.date, href: '/dsa' }] : [],
        blocked: existing ? 'That date already has a practice count in this arc. Edit it in Winter Arc.' : undefined,
        observed: ['arc:' + stamp(arc)], write: (db) => saveLegacyDsa(db, row),
      }
    },
    undo: async (db, r) => { await db.rows('dsa').delete(r.id) },
  },
}
