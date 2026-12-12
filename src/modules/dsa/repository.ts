import { schemas, type Row, type WinterDB } from '../../core/database'
import { problemKey } from '../../core/relationships'

export type Problem = Row<'problems'>
export type Attempt = Row<'attempts'>
export type Pattern = Row<'patterns'>
export const pageSize = 24
export const externalKey = (platform: string, externalId?: string) =>
  externalId?.trim()
    ? JSON.stringify([platform, externalId.trim().toLowerCase()])
    : undefined

export async function saveProblem(db: WinterDB, input: Problem) {
  const row = schemas.problems.parse({
    ...input,
    identity: externalKey(input.platform, input.externalId),
  })
  await db.transaction('rw', ['problems', 'patterns', 'skills'], async () => {
    const existing = row.identity
      ? await db.rows('problems').where('identity').equals(row.identity).first()
      : undefined
    if (existing && existing.id !== row.id)
      throw Error('This platform identifier already belongs to a problem.')
    await requireRows(db, 'patterns', row.patternIds)
    await requireRows(db, 'skills', row.conceptIds)
    await db.rows('problems').put(row)
  })
}
export async function saveAttempt(db: WinterDB, input: Attempt) {
  const row = schemas.attempts.parse(input)
  await db.transaction(
    'rw',
    ['attempts', 'problems', 'arcs', 'practiceRoadmaps', 'practiceContests'],
    async () => {
      await requireRows(db, 'problems', [row.problemId])
      if (row.arcId) await requireRows(db, 'arcs', [row.arcId])
      if (row.roadmapId)
        await requireRows(db, 'practiceRoadmaps', [row.roadmapId])
      if (row.contestId)
        await requireRows(db, 'practiceContests', [row.contestId])
      await db.rows('attempts').put(row)
    },
  )
}
async function requireRows(
  db: WinterDB,
  table:
    | 'arcs'
    | 'skills'
    | 'patterns'
    | 'practiceRoadmaps'
    | 'practiceContests'
    | 'problems'
    | 'expeditions',
  ids: string[],
) {
  if ((await db.rows(table).bulkGet(ids)).some((row) => !row))
    throw Error('A selected record is unavailable.')
}
export async function savePattern(db: WinterDB, input: Pattern) {
  const row = schemas.patterns.parse(input)
  await db.transaction('rw', ['patterns', 'skills'], async () => {
    const visited = new Set([row.id])
    let current = row.parent
    while (current) {
      if (visited.has(current))
        throw Error('A pattern cannot be its own ancestor.')
      visited.add(current)
      const parent = await db.rows('patterns').get(current)
      if (!parent) throw Error('The parent pattern is unavailable.')
      current = parent.parent
    }
    await requireRows(db, 'skills', row.conceptIds)
    await db.rows('patterns').put(row)
  })
}
export async function saveRoadmap(
  db: WinterDB,
  input: Row<'practiceRoadmaps'>,
) {
  const row = schemas.practiceRoadmaps.parse(input)
  await db.transaction(
    'rw',
    ['practiceRoadmaps', 'problems', 'patterns', 'expeditions'],
    async () => {
      await requireRows(
        db,
        'problems',
        row.items.flatMap((item) => (item.problemId ? [item.problemId] : [])),
      )
      await requireRows(
        db,
        'patterns',
        row.items.flatMap((item) => (item.patternId ? [item.patternId] : [])),
      )
      if (row.expeditionId)
        await requireRows(db, 'expeditions', [row.expeditionId])
      await db.rows('practiceRoadmaps').put(row)
    },
  )
}
export async function saveContest(
  db: WinterDB,
  input: Row<'practiceContests'>,
) {
  const row = schemas.practiceContests.parse({
    ...input,
    identity: externalKey(input.platform, input.externalId),
  })
  await db.transaction('rw', ['practiceContests', 'problems'], async () => {
    await requireRows(db, 'problems', [
      ...row.attempted,
      ...row.solved,
      ...row.upsolve,
    ])
    const existing = row.identity
      ? await db
          .rows('practiceContests')
          .where('identity')
          .equals(row.identity)
          .first()
      : undefined
    if (existing && existing.id !== row.id)
      throw Error('This contest identifier is already recorded.')
    await db.rows('practiceContests').put(row)
  })
}
export function searchProblems(
  db: WinterDB,
  search = '',
  filters: {
    platform?: string
    status?: string
    pattern?: string
    revision?: boolean
    difficulty?: string
  } = {},
  page = 0,
) {
  const term = search.trim().toLowerCase()
  const table = db.rows('problems')
  const rows = filters.pattern
    ? table.where('patternIds').equals(filters.pattern)
    : filters.platform
      ? table.where('platform').equals(filters.platform)
      : filters.status
        ? table.where('status').equals(filters.status)
        : table.orderBy('title')
  return rows
    .filter(
      (row) =>
        (!filters.status || row.status === filters.status) &&
        (!filters.platform || row.platform === filters.platform) &&
        (!filters.revision || Boolean(row.revision)) &&
        (!filters.difficulty ||
          (row.difficulty ?? String(row.rating ?? ''))
            .toLowerCase()
            .includes(filters.difficulty.toLowerCase())) &&
        (!term ||
          [row.title, row.externalId ?? '', ...row.tags].some((value) =>
            value.toLowerCase().includes(term),
          )),
    )
    .offset(page * pageSize)
    .limit(pageSize + 1)
    .toArray()
}
export async function saveLegacyDsa(db: WinterDB, input: Row<'dsa'>) {
  const row = schemas.dsa.parse(input)
  const table = db.rows('dsa')
  await db.transaction('rw', ['dsa', 'arcs'], async () => {
    if (!(await db.rows('arcs').get(row.arcId)))
      throw Error('The arc no longer exists.')
    if (
      row.mode === 'Detailed' &&
      !row.revision &&
      (await table
        .where('arcId')
        .equals(row.arcId)
        .filter(
          (other) =>
            other.id !== row.id &&
            other.mode === 'Detailed' &&
            !other.revision &&
            problemKey(other) === problemKey(row),
        )
        .count())
    )
      throw Error(
        'This problem was already logged. Mark it as a revision to record another practice session.',
      )
    if (
      await table
        .where('date')
        .equals(row.date)
        .filter(
          (other) =>
            other.arcId === row.arcId &&
            other.id !== row.id &&
            other.mode === row.mode &&
            (row.mode === 'Quick' ||
              (other.revision === row.revision &&
                problemKey(other) === problemKey(row))),
        )
        .count()
    )
      throw Error(
        (await table.get(row.id))
          ? 'That date already has a matching entry. Edit it from the timeline.'
          : 'An entry already exists. Reopen Quick log or edit it from the timeline.',
      )
    await table.put(row)
  })
}
