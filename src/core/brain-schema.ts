import { z } from 'zod'
export const brainKinds = [
  'Note',
  'Idea',
  'Question',
  'Quotation',
  'Link',
  'Observation',
  'Lesson',
  'Research',
  'Decision',
] as const
export const ideaStates = [
  'Captured',
  'Exploring',
  'Validating',
  'Building',
  'Completed',
  'Paused',
  'Archived',
] as const
export const brainTargets = [
  'brainEntries',
  'books',
  'chapters',
  'commonplace',
  'media',
  'skills',
  'expeditions',
  'problems',
  'memories',
  'photoCollections',
  'arcs',
  'pressEditions',
  'careerExperiences',
  'careerAchievements',
  'careerProjects',
  'circlePeople',
  'circleHeritage',
  'adminHandbook',
  'adminPossessions',
] as const
const id = z.string().min(1).max(255)
const short = z.string().max(240)
const text = z.string().max(200000)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
export const sourceUrl = z.url({ protocol: /^https?$/ })
export const brainRef = z.object({ table: z.enum(brainTargets), id })
const decision = z.object({
  context: text,
  options: text,
  information: text,
  assumptions: text,
  uncertainties: text,
  expected: text,
  chosen: text,
  reasoning: text,
})
export const brainSchemas = {
  brainEntries: z
    .object({
      ...stamp,
      kind: z.enum(brainKinds),
      title: short,
      body: text,
      date: z.iso.date().optional(),
      tags: z.array(short).max(30),
      collections: z.array(id).max(100),
      arcId: id.optional(),
      refs: z
        .array(brainRef)
        .max(100)
        .refine(
          (rows) =>
            new Set(rows.map((row) => row.table + ':' + row.id)).size ===
            rows.length,
        ),
      inbox: z.boolean(),
      archived: z.boolean(),
      favorite: z.boolean(),
      excluded: z.boolean(),
      attribution: short.optional(),
      sourceType: short.optional(),
      locator: short.optional(),
      url: sourceUrl.optional(),
      commentary: text.optional(),
      review: z.iso.date().optional(),
      ideaState: z.enum(ideaStates).optional(),
      origin: text.optional(),
      opportunity: text.optional(),
      assumptions: text.optional(),
      evidence: text.optional(),
      experiment: text.optional(),
      next: text.optional(),
      reflection: text.optional(),
      decision: decision.optional(),
      reviews: z
        .array(
          z.object({ at: z.iso.datetime(), outcome: text, reflection: text }),
        )
        .max(500)
        .optional(),
      // Atlas Inbox (Phase 6C). Additive and optional: older entries and backups need nothing.
      /** The world the owner thinks this belongs in. A hint only, never acted on automatically. */
      intended: short.optional(),
      /** Kept in the inbox because it needs more information. */
      awaiting: z.boolean().optional(),
      /** What processing this inbox item created, exactly once. */
      capture: z
        .object({ action: short, table: short, id, at: z.iso.datetime() })
        .optional(),
    })
    .refine(
      (row) => Boolean(row.title.trim() || row.body.trim() || row.url),
      'Enter a thought, a title or a link.',
    )
    .refine(
      (row) =>
        !row.refs.some(
          (ref) => ref.table === 'brainEntries' && ref.id === row.id,
        ),
      'Choose a different note.',
    ),
  brainCollections: z.object({
    ...stamp,
    title: short.min(1),
    description: text,
    favorite: z.boolean(),
    order: z.array(id).max(5000),
  }),
}
