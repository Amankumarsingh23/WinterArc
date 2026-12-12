import { z } from 'zod'
import { schemas, type Row, type WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import { platforms } from '../../core/practice-schema'
import { stampRow } from '../../core/identity'
import { externalKey, type Attempt, type Problem } from './repository'

const problems = z
  .array(
    z.object({
      platform: z.enum(platforms),
      externalId: z.string().trim().min(1).max(160),
      title: z.string().trim().min(1).max(160),
      url: z.url({ protocol: /^https?$/ }).optional(),
      rating: z.number().nonnegative().optional(),
      tags: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
    }),
  )
  .max(5000)
type ImportProblem = z.infer<typeof problems>[number]
type ImportAttempt = Omit<
  Attempt,
  'id' | 'created' | 'updated' | 'problemId'
> & { origin: string }
type ImportContest = Omit<
  Row<'practiceContests'>,
  'id' | 'created' | 'updated' | 'identity'
>
export type Preview = {
  problems: ImportProblem[]
  attempts: ImportAttempt[]
  contests: ImportContest[]
  skipped: number
}

export function filePreview(json: string): Preview {
  return {
    problems: problems.parse(JSON.parse(json)),
    attempts: [],
    contests: [],
    skipped: 0,
  }
}

const submission = z.object({
  id: z.number().int().positive(),
  creationTimeSeconds: z.number().int().nonnegative(),
  verdict: z.string().optional(),
  programmingLanguage: z.string().max(160).optional(),
  problem: z.object({
    contestId: z.number().int().positive().optional(),
    index: z.string().min(1),
    name: z.string().min(1),
    rating: z.number().nonnegative().optional(),
    tags: z.array(z.string()).default([]),
  }),
  author: z.object({ participantType: z.string().optional() }).optional(),
})
const change = z.object({
  contestId: z.number().int().positive(),
  contestName: z.string().min(1),
  rank: z.number().int().positive(),
  ratingUpdateTimeSeconds: z.number().int().nonnegative(),
  oldRating: z.number().nonnegative(),
  newRating: z.number().nonnegative(),
})
const contest = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  phase: z.string(),
  startTimeSeconds: z.number().int().nonnegative().optional(),
})
const response = z.object({
  status: z.string(),
  comment: z.string().optional(),
  result: z.unknown().optional(),
})
const instant = (seconds: number) => new Date(seconds * 1000).toISOString()

export function submissionsPreview(value: unknown, zone: string): Preview {
  const parsed = z.array(submission).max(500).parse(value)
  const catalogue = new Map<string, ImportProblem>()
  const attempts: ImportAttempt[] = []
  let skipped = 0
  for (const row of parsed) {
    if (!row.problem.contestId || !row.verdict || row.verdict === 'TESTING') {
      skipped++
      continue
    }
    const externalId = row.problem.contestId + ':' + row.problem.index
    const origin = externalKey('Codeforces', externalId)!
    catalogue.set(origin, {
      platform: 'Codeforces',
      externalId,
      title: row.problem.name.slice(0, 160),
      rating: row.problem.rating,
      tags: row.problem.tags.slice(0, 30),
      url:
        'https://codeforces.com/problemset/problem/' +
        row.problem.contestId +
        '/' +
        encodeURIComponent(row.problem.index),
    })
    attempts.push({
      origin,
      submission: 'Codeforces:' + row.id,
      occurred: instant(row.creationTimeSeconds),
      date: localDay(zone, new Date(instant(row.creationTimeSeconds))),
      outcome: row.verdict === 'OK' ? 'Solved' : 'Attempted',
      language: row.programmingLanguage,
    })
  }
  return { problems: [...catalogue.values()], attempts, contests: [], skipped }
}

let nextRequest = 0
export async function onlinePreview(
  mode: 'submissions' | 'ratings' | 'upcoming',
  handle: string,
  page: number,
  zone: string,
  fetcher = fetch,
): Promise<Preview> {
  if (mode !== 'upcoming' && !/^[\w.-]{1,32}$/.test(handle))
    throw Error('Enter a public Codeforces handle.')
  if (!Number.isSafeInteger(page) || page < 1)
    throw Error('Enter a valid page number.')
  const target = new URL(
    'https://codeforces.com/api/' +
      {
        submissions: 'user.status',
        ratings: 'user.rating',
        upcoming: 'contest.list',
      }[mode],
  )
  if (mode !== 'upcoming') target.searchParams.set('handle', handle)
  if (mode === 'submissions') {
    target.searchParams.set('from', String((page - 1) * 100 + 1))
    target.searchParams.set('count', '100')
  }
  const now = Date.now()
  if (nextRequest > now)
    throw Error('Wait two seconds between Codeforces requests.')
  nextRequest = now + 2100
  const result = await fetcher(target, {
    signal: AbortSignal.timeout(12000),
    credentials: 'omit',
  })
  if (!result.ok)
    throw Error(
      'Codeforces is unavailable. Try again later or import a local file.',
    )
  const body = response.parse(await result.json())
  if (body.status !== 'OK')
    throw Error(body.comment ?? 'Codeforces could not complete the request.')
  if (mode === 'submissions') return submissionsPreview(body.result, zone)
  const common = {
    platform: 'Codeforces' as const,
    zone,
    attempted: [],
    solved: [],
    upsolve: [],
    source: 'codeforces' as const,
  }
  const contests: ImportContest[] =
    mode === 'ratings'
      ? z
          .array(change)
          .parse(body.result)
          .map((row) => ({
            ...common,
            externalId: String(row.contestId),
            title: row.contestName.slice(0, 160),
            start: instant(row.ratingUpdateTimeSeconds),
            status: 'Participated',
            rank: row.rank,
            before: row.oldRating,
            after: row.newRating,
          }))
      : z
          .array(contest)
          .parse(body.result)
          .filter(
            (row) =>
              row.phase === 'BEFORE' && row.startTimeSeconds !== undefined,
          )
          .slice(0, 50)
          .map((row) => ({
            ...common,
            externalId: String(row.id),
            title: row.name.slice(0, 160),
            start: instant(row.startTimeSeconds!),
            status: 'Upcoming',
          }))
  return { problems: [], attempts: [], contests, skipped: 0 }
}

export async function applyPreview(db: WinterDB, preview: Preview) {
  return db.transaction(
    'rw',
    ['problems', 'attempts', 'practiceContests'],
    async () => {
      const known = new Map<string, Problem>()
      let added = 0
      for (const input of problems.parse(preview.problems)) {
        const identity = externalKey(input.platform, input.externalId)!
        const existing =
          known.get(identity) ??
          (await db.rows('problems').where('identity').equals(identity).first())
        const row =
          existing ??
          schemas.problems.parse({
            ...stampRow(),
            ...input,
            identity,
            patternIds: [],
            conceptIds: [],
            status: 'To try',
            favourite: false,
            source: preview.attempts.length ? 'codeforces' : 'manual',
          })
        if (!existing) {
          await db.rows('problems').add(row)
          added++
        }
        known.set(identity, row)
      }
      for (const attempt of preview.attempts) {
        const { origin, ...input } = attempt
        if (
          !input.submission ||
          (await db
            .rows('attempts')
            .where('submission')
            .equals(input.submission)
            .count())
        )
          continue
        const problem = known.get(origin)
        if (!problem) throw Error('A submission references an unknown problem.')
        await db.rows('attempts').add(
          schemas.attempts.parse({
            ...stampRow(),
            ...input,
            problemId: problem.id,
          }),
        )
        added++
      }
      for (const input of preview.contests) {
        const identity = externalKey(input.platform, input.externalId)
        if (!identity)
          throw Error('An imported contest needs a platform identifier.')
        const previous = await db
          .rows('practiceContests')
          .where('identity')
          .equals(identity)
          .first()
        if (!previous) {
          await db.rows('practiceContests').add(
            schemas.practiceContests.parse({
              ...stampRow(),
              ...input,
              identity,
            }),
          )
          added++
        } else if (
          previous.source === 'codeforces' &&
          previous.status === 'Upcoming' &&
          input.status === 'Participated'
        ) {
          await db.rows('practiceContests').put(
            schemas.practiceContests.parse({
              ...previous,
              ...stampRow(previous.id, previous.created),
              status: input.status,
              rank: input.rank,
              before: input.before,
              after: input.after,
            }),
          )
        }
      }
      return added
    },
  )
}
