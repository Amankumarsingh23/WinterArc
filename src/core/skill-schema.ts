import { z } from 'zod'

const id = z.string().min(1)
const text = z.string().trim().max(20000)
const title = text.min(1).max(160)
const day = z.iso.date()
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
export const mastery = [
  'Unexplored',
  'Discovered',
  'Learning',
  'Understood',
  'Applied',
  'Mastered',
] as const
export const sections = [
  'Expeditions',
  'Recent concepts',
  'Revisions',
  'Mastery changes',
  'Evidence',
] as const
export const evidenceKinds = [
  'Project',
  'Solved problem',
  'Experiment',
  'Certification',
  'Course',
  'Explanation',
  'Presentation',
  'Demonstration',
  'External link',
] as const
export const referenceKinds = [
  'books',
  'chapters',
  'reading',
  'dsa',
  'link',
  'material',
] as const
export const reference = z
  .object({ kind: z.enum(referenceKinds), value: id })
  .refine(
    (item) =>
      item.kind !== 'link' ||
      z.url({ protocol: /^https?$/ }).safeParse(item.value).success,
    'Enter an HTTP or HTTPS URL.',
  )
export const concepts = z
  .array(id)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length)
export const skillFields = {
  mastery: z.enum(mastery).optional(),
  confidence: z.enum(['Unsure', 'Developing', 'Confident']).optional(),
  aliases: z.array(title).max(30).optional(),
  tags: z.array(title).max(30).optional(),
  examples: text.optional(),
  terminology: text.optional(),
  implementation: text.optional(),
  mistakes: text.optional(),
  tradeoffs: text.optional(),
  related: concepts.optional(),
  resources: z.array(reference).max(100).optional(),
}
const checkpoint = z.object({
  id,
  title,
  section: title.optional(),
  conceptId: id.optional(),
  complete: z.boolean(),
})
export const skillSchemas = {
  expeditions: z
    .object({
      ...stamp,
      title,
      objective: text,
      start: day.optional(),
      target: day.optional(),
      state: z.enum(['Active', 'Paused', 'Completed', 'Archived']),
      checkpoints: z
        .array(checkpoint)
        .max(250)
        .refine(
          (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
        ),
      prerequisites: concepts,
      resources: z.array(reference).max(100),
      reflection: text,
    })
    .refine(
      (row) => !row.start || !row.target || row.start <= row.target,
      'Target date must follow the start date.',
    ),
  skillEvidence: z.object({
    ...stamp,
    title,
    date: day,
    description: text,
    kind: z.enum(evidenceKinds),
    conceptIds: concepts.min(1),
    resources: z.array(reference).max(100),
    url: z.url({ protocol: /^https?$/ }).optional(),
  }),
  revisions: z.object({
    ...stamp,
    conceptId: id,
    due: day.optional(),
    question: text,
    answer: text,
    practice: z.boolean(),
    dismissed: z.boolean(),
  }),
  skillReviews: z.object({
    ...stamp,
    conceptId: id,
    date: day,
    difficulty: z
      .enum(['Easy recall', 'Some effort', 'Further practice'])
      .optional(),
  }),
}

export const learningFields = {
  conceptIds: concepts.min(1).optional(),
  kind: z.enum(['session', 'mastery']).optional(),
  from: z.enum(mastery).optional(),
  to: z.enum(mastery).optional(),
  minutes: z.number().int().min(1).max(1440).optional(),
  expeditionId: id.optional(),
  method: text.optional(),
  notes: text.optional(),
  difficulties: text.optional(),
  next: text.optional(),
}
