import type { Row, WinterDB } from '../../core/database'
import { mastery } from '../../core/skill-schema'
import { stage } from './repository'

export function learningEvent(row: Row<'learning'>) {
  return {
    id: row.id,
    date: row.date,
    arcId: row.arcId,
    kind: row.kind ?? 'assessment',
    conceptIds: row.conceptIds ?? [row.skillId],
  }
}

export async function report(db: WinterDB) {
  const [skills, history, expeditions, evidence, reviews] = await Promise.all([
    db.rows('skills').toArray(),
    db.rows('learning').orderBy('date').toArray(),
    db.rows('expeditions').toArray(),
    db.rows('skillEvidence').toArray(),
    db.rows('skillReviews').toArray(),
  ])
  const names = new Map(skills.map((row) => [row.id, row.name]))
  const sessions = history.filter((row) => row.kind === 'session')
  const studied = new Set(
    sessions.flatMap((row) => row.conceptIds ?? [row.skillId]),
  )
  const explored = new Set(
    skills
      .filter((row) => studied.has(row.id) || stage(row) !== 'Unexplored')
      .map((row) => row.domainId),
  )
  const periods = new Map<
    string,
    { minutes: number; sessions: number; assessments: number }
  >()
  for (const row of history) {
    for (const key of [row.date.slice(0, 4), row.date.slice(0, 7)]) {
      const period = periods.get(key) ?? {
        minutes: 0,
        sessions: 0,
        assessments: 0,
      }
      if (row.kind === 'session') {
        period.sessions++
        period.minutes += row.minutes ?? 0
      } else period.assessments++
      periods.set(key, period)
    }
  }
  return {
    explored: explored.size,
    studied: studied.size,
    sessions: sessions.length,
    timed: sessions.filter((row) => row.minutes !== undefined).length,
    minutes: sessions.reduce((sum, row) => sum + (row.minutes ?? 0), 0),
    assessments: history.length - sessions.length,
    reviews: reviews.length,
    evidence: evidence.length,
    stages: mastery.map((value) => ({
      value,
      count: skills.filter((row) => stage(row) === value).length,
    })),
    expeditions: expeditions.map((row) => ({
      id: row.id,
      title: row.title,
      state: row.state,
      done: row.checkpoints.filter((task) => task.complete).length,
      total: row.checkpoints.length,
    })),
    periods: [...periods].sort(([a], [b]) => b.localeCompare(a)),
    recentTransitions: history
      .filter((row) => row.kind !== 'session')
      .slice(-24)
      .reverse()
      .map((row) => ({
        ...learningEvent(row),
        from: row.from,
        to: row.to ?? row.status,
        name: names.get(row.skillId),
      })),
    notes: sessions
      .filter((row) => row.notes)
      .slice(-12)
      .reverse()
      .map((row) => ({ id: row.id, date: row.date, notes: row.notes })),
  }
}
