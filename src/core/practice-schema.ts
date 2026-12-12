import { z } from 'zod'
import { date } from './dates'
const id = z.string().min(1)
const text = z.string().max(20000)
const title = z.string().trim().min(1).max(160)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
const url = z.url({ protocol: /^https?$/ })
const amount = z.number().nonnegative()
const ids = z.array(id).max(250)
export const arcStates = [
  'Planned',
  'Active',
  'Paused',
  'Completed',
  'Archived',
] as const
export const templates = [
  'Winter',
  'Fitness',
  'Learning',
  'Career',
  'Creative',
  'Graduation',
  'Adventure',
  'Custom',
] as const
export const goalKinds = [
  'Pages read',
  'Books finished',
  'Problems solved',
  'Learning sessions',
  'Workouts and sports',
  'Daily photographs',
  'Custom',
] as const
export const categories = [
  'Reading',
  'Cinema',
  'Photographs',
  'Learning',
  'DSA',
  'Vitality',
  'Journal',
] as const
export const platforms = [
  'Codeforces',
  'LeetCode',
  'AtCoder',
  'CodeChef',
  'CSES',
  'GeeksforGeeks',
  'Custom',
] as const
export const outcomes = ['Solved', 'Attempted', 'Studied'] as const
export const guidance = [
  'Independent',
  'Assisted',
  'Editorial-assisted',
] as const
export const timeStatuses = [
  'Active',
  'Paused',
  'Completed',
  'Archived',
] as const
export const arcFields = {
  state: z.enum(arcStates).optional(),
  theme: z.enum(templates).optional(),
  description: text.optional(),
  intention: text.optional(),
  targetEnd: date.optional(),
  categories: z.array(z.enum(categories)).optional(),
  goals: z
    .array(
      z.object({
        id,
        label: title,
        kind: z.enum(goalKinds),
        target: amount.positive().optional(),
        progress: amount.optional(),
        reflection: text.optional(),
      }),
    )
    .max(50)
    .optional(),
  milestones: z
    .array(z.object({ id, date, title, editorial: z.boolean().optional() }))
    .max(100)
    .optional(),
  closing: z
    .object({
      date,
      photoId: id.optional(),
      reflection: text.optional(),
      lessons: text.optional(),
      next: text.optional(),
      snapshot: z
        .object({
          pages: amount,
          books: amount.optional(),
          screenings: amount,
          problems: amount,
          legacy: amount,
          learning: amount,
          photos: amount,
          journal: amount,
          activity: amount,
          vitality: amount,
        })
        .optional(),
    })
    .optional(),
}
export const arcJournalFields = {
  arcId: id.optional(),
  tags: z.array(title).max(30).optional(),
  reflection: text.optional(),
  links: z
    .array(
      z.object({
        kind: z.enum(['books', 'media', 'memories', 'skills', 'problems']),
        id,
      }),
    )
    .max(30)
    .optional(),
}
export const practiceSchemas = {
  problems: z.object({
    ...stamp,
    title,
    platform: z.enum(platforms),
    externalId: title.optional(),
    identity: id.optional(),
    url: url.optional(),
    rating: amount.optional(),
    difficulty: title.optional(),
    tags: z.array(title).max(30),
    patternIds: ids,
    conceptIds: ids,
    status: z.enum(['To try', 'Practising', 'Solved', 'Archived']),
    notes: text.optional(),
    solution: text.optional(),
    code: text.optional(),
    favourite: z.boolean(),
    source: z.enum(['manual', 'codeforces']).optional(),
    review: date.optional(),
    revision: z.boolean().optional(),
    recall: z.enum(['Comfortable', 'Some effort', 'Needs practice']).optional(),
  }),
  attempts: z.object({
    ...stamp,
    problemId: id,
    date,
    occurred: z.iso.datetime().optional(),
    arcId: id.optional(),
    roadmapId: id.optional(),
    contestId: id.optional(),
    minutes: z.number().int().positive().max(1440).optional(),
    outcome: z.enum(outcomes),
    guidance: z.enum(guidance).optional(),
    language: title.optional(),
    approach: text.optional(),
    mistakes: text.optional(),
    revisionNotes: text.optional(),
    revision: z.boolean().optional(),
    upsolved: z.boolean().optional(),
    submission: id.optional(),
  }),
  patterns: z.object({
    ...stamp,
    title,
    parent: id.optional(),
    conceptIds: ids,
    description: text.optional(),
  }),
  practiceRoadmaps: z.object({
    ...stamp,
    title,
    state: z.enum(timeStatuses),
    objective: text.optional(),
    reflection: text.optional(),
    expeditionId: id.optional(),
    items: z
      .array(
        z.object({
          id,
          title,
          section: title.optional(),
          problemId: id.optional(),
          patternId: id.optional(),
          done: z.boolean(),
        }),
      )
      .max(250),
  }),
  practiceContests: z.object({
    ...stamp,
    title,
    platform: z.enum(platforms),
    start: z.iso.datetime(),
    zone: z.string(),
    externalId: title.optional(),
    identity: id.optional(),
    status: z.enum(['Upcoming', 'Participated', 'Skipped']),
    rank: z.number().int().positive().optional(),
    before: amount.optional(),
    after: amount.optional(),
    attempted: ids,
    solved: ids,
    upsolve: ids,
    reflection: text.optional(),
    source: z.enum(['manual', 'codeforces']).optional(),
  }),
}
