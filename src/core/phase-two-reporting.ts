import type { Row, WinterDB } from './database'

export type ReportRange = { from: string; to: string; arcId?: string }
export function inRange(date: string, range: ReportRange) {
  return date >= range.from && date <= range.to
}
const belongs = (row: { arcId?: string }, range: ReportRange) =>
  !range.arcId || row.arcId === range.arcId
async function dated<
  K extends
    | 'attempts'
    | 'dsa'
    | 'journal'
    | 'activities'
    | 'reading'
    | 'watch'
    | 'learning'
    | 'vitalityEntries'
    | 'memories',
>(db: WinterDB, table: K, range: ReportRange) {
  return (await db
    .rows(table)
    .where('date')
    .between(range.from, range.to, true, true)
    .toArray()) as Row<K>[]
}
export async function practiceReport(db: WinterDB, range: ReportRange) {
  const [allAttempts, legacy, allProblems, contests, roadmaps] =
    await Promise.all([
      db.rows('attempts').orderBy('date').toArray(),
      dated(db, 'dsa', range),
      db.rows('problems').toArray(),
      db
        .rows('practiceContests')
        .where('start')
        .between(range.from, range.to + '\uffff', true, true)
        .toArray(),
      db.rows('practiceRoadmaps').toArray(),
    ])
  const first = new Map<string, string>()
  allAttempts.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.occurred ?? a.created).localeCompare(b.occurred ?? b.created) ||
      a.id.localeCompare(b.id),
  )
  for (const row of allAttempts)
    if (row.outcome === 'Solved' && !first.has(row.problemId))
      first.set(row.problemId, row.id)
  const attempts = allAttempts.filter(
    (row) => inRange(row.date, range) && belongs(row, range),
  )
  const solved = attempts.filter((row) => row.outcome === 'Solved')
  const unique = new Set(solved.map((row) => row.problemId))
  const known = allProblems.filter((row) => unique.has(row.id))
  const counts = (groups: string[]) => {
    const counts = new Map<string, number>()
    for (const group of groups) counts.set(group, (counts.get(group) ?? 0) + 1)
    return Object.fromEntries(
      [...counts].sort(([a], [b]) => a.localeCompare(b)),
    )
  }
  const history = legacy.filter((row) => belongs(row, range))
  const contestIds = new Set(
    attempts.flatMap((row) => (row.contestId ? [row.contestId] : [])),
  )
  const participation = contests.filter(
    (row) =>
      row.status === 'Participated' && (!range.arcId || contestIds.has(row.id)),
  )
  return {
    unique: unique.size,
    newlySolved: solved.filter((row) => first.get(row.problemId) === row.id)
      .length,
    attempts: attempts.length,
    resolves: solved.filter((row) => first.get(row.problemId) !== row.id)
      .length,
    upsolved: solved.filter((row) => row.upsolved).length,
    revisions: attempts.filter((row) => row.revision).length,
    legacyAggregate: history
      .filter((row) => row.mode === 'Quick')
      .reduce((sum, row) => sum + (row.count ?? 0), 0),
    legacyDetailed: history.filter((row) => row.mode === 'Detailed').length,
    minutes: attempts.some((row) => row.minutes !== undefined)
      ? attempts.reduce((sum, row) => sum + (row.minutes ?? 0), 0)
      : undefined,
    patterns: counts(known.flatMap((row) => [...new Set(row.patternIds)])),
    difficulty: counts(
      known.map(
        (row) =>
          row.difficulty ??
          (row.rating !== undefined ? String(row.rating) : 'Unspecified'),
      ),
    ),
    bestRatings: Object.fromEntries(
      [...new Set(participation.map((row) => row.platform))].flatMap(
        (platform) => {
          const values = participation
            .filter((row) => row.platform === platform)
            .flatMap((row) => [row.before, row.after])
            .filter((value): value is number => value !== undefined)
          return values.length ? [[platform, Math.max(...values)]] : []
        },
      ),
    ),
    contests: participation.map((row) => ({
      id: row.id,
      date: row.start,
      platform: row.platform,
      rank: row.rank,
      before: row.before,
      after: row.after,
    })),
    roadmaps: roadmaps.map((row) => ({
      id: row.id,
      title: row.title,
      done: row.items.filter((item) => item.done).length,
      total: row.items.length,
    })),
  }
}

export async function arcReport(db: WinterDB, range: ReportRange) {
  const [
    reading,
    watch,
    learning,
    vitality,
    photos,
    journals,
    activities,
    attempts,
    legacy,
    books,
  ] = await Promise.all([
    dated(db, 'reading', range),
    dated(db, 'watch', range),
    dated(db, 'learning', range),
    dated(db, 'vitalityEntries', range),
    dated(db, 'memories', range),
    dated(db, 'journal', range),
    dated(db, 'activities', range),
    dated(db, 'attempts', range),
    dated(db, 'dsa', range),
    db
      .rows('books')
      .filter((row) => !!row.completed && inRange(row.completed, range))
      .toArray(),
  ])
  const reads = reading.filter((row) => belongs(row, range))
  const associatedBooks = new Set(reads.map((row) => row.bookId))
  return {
    pages: reads.reduce((sum, row) => sum + row.pages, 0),
    books: books.filter(
      (row) => belongs(row, range) || associatedBooks.has(row.id),
    ).length,
    screenings: watch.filter((row) => belongs(row, range)).length,
    problems: new Set(
      attempts
        .filter((row) => row.outcome === 'Solved' && belongs(row, range))
        .map((row) => row.problemId),
    ).size,
    legacy: legacy
      .filter((row) => row.mode === 'Quick' && belongs(row, range))
      .reduce((sum, row) => sum + (row.count ?? 0), 0),
    learning: learning.filter(
      (row) => row.kind === 'session' && belongs(row, range),
    ).length,
    photos: photos.filter(
      (row) => row.kind !== 'gallery' && belongs(row, range),
    ).length,
    journal: journals.filter((row) => belongs(row, range)).length,
    activity: activities.filter((row) => belongs(row, range)).length,
    vitality: vitality.filter(
      (row) =>
        belongs(row, range) &&
        ((row.kind === 'workout' && !row.draft) || row.kind === 'sport'),
    ).length,
  }
}

export async function editorialSummary(
  db: WinterDB,
  range: ReportRange,
  selection: {
    journalIds?: string[]
    milestoneIds?: string[]
    achievementIds?: string[]
  } = {},
) {
  const [arcs, journal, practice, achievements] = await Promise.all([
    db.rows('arcs').orderBy('start').toArray(),
    dated(db, 'journal', range),
    practiceReport(db, range),
    db.rows('village').bulkGet([...new Set(selection.achievementIds ?? [])]),
  ])
  const relevant = arcs.filter((row) => !range.arcId || row.id === range.arcId)
  return {
    range,
    starts: relevant
      .filter((row) => inRange(row.start, range))
      .map(({ id, name, start }) => ({ id, name, date: start })),
    completions: relevant.flatMap((row) =>
      row.end &&
      inRange(row.end, range) &&
      (row.state === 'Completed' || row.archived)
        ? [{ id: row.id, name: row.name, date: row.end }]
        : [],
    ),
    milestones: relevant.flatMap((row) =>
      (row.milestones ?? [])
        .filter(
          (item) =>
            inRange(item.date, range) &&
            (item.editorial || selection.milestoneIds?.includes(item.id)),
        )
        .map(({ id, date, title }) => ({ id, date, title, arcId: row.id })),
    ),
    achievements: achievements.flatMap((row) =>
      row && belongs(row, range) && inRange(row.unlocked.slice(0, 10), range)
        ? [
            {
              id: row.id,
              date: row.unlocked.slice(0, 10),
              key: row.milestone,
              arcId: row.arcId,
            },
          ]
        : [],
    ),
    journalCount: journal.filter((row) => belongs(row, range)).length,
    excerpts: journal
      .filter(
        (row) =>
          belongs(row, range) &&
          selection.journalIds?.includes(row.id) &&
          row.notes,
      )
      .map(({ id, date, notes }) => ({ id, date, text: notes?.slice(0, 500) })),
    practice: {
      ...practice,
      roadmaps: practice.roadmaps.map(({ id, done, total }) => ({
        id,
        done,
        total,
      })),
    },
  }
}
