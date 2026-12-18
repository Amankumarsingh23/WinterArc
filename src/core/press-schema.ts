import { z } from 'zod'
const id = z.string().min(1).max(200)
const text = z.string().max(20000)
const label = z.string().trim().min(1).max(240)
const day = z.iso.date()
export const departmentIds = [
  'numbers',
  'literary',
  'cinema',
  'coding',
  'intellectual',
  'vitality',
  'photographs',
  'arcs',
  'editorial',
  'ideas',
  'life',
  'travel', 'creativity', 'money',
  'dreams',
  // Phase 6D, always opt-in. Builds from before 6D cannot read an edition that includes them.
  'people',
  'practical',
  'letters',
  'historical',
  'back',
] as const
/** Departments an issue never includes until the owner adds them. */
export const optInDepartments: readonly string[] = ['ideas', 'life', 'dreams', 'travel', 'creativity', 'money', 'people', 'practical']
/** Opt-in departments whose prepared report is discarded, not just hidden, while they are excluded. */
export const discardedWhenExcluded: readonly string[] = ['dreams', 'travel', 'creativity', 'money', 'people', 'practical']
export const formats = ['Brief', 'Classic', 'Collector'] as const
export const themes = ['Broadsheet', 'Illustrated'] as const
export const editionTypes = ['Monthly', 'Annual', 'Custom', 'Special'] as const
export const modes = ['Private', 'Shareable'] as const
export const sourceKinds = [
  'book',
  'film',
  'video',
  'videoTakeaway',
  'ticket',
  'award',
  'problem',
  'contest',
  'concept',
  'photo',
  'collection',
  'arc',
  'milestone',
  'journal',
  'brainExcerpt',
  'lifeExcerpt',
  'commonplace',
  'openedLetter',
  'prediction',
  'interview',
  'review',
  'health',
  'moment',
  'occasion',
  'shared',
  'gratitude',
  'heritage',
  'adminCase',
  'adminRun',
  'adminService',
] as const
export const periodSchema = z
  .object({ from: day, to: day, arcId: id.optional() })
  .refine(
    (row) => row.from <= row.to,
    'The reporting period ends before it starts.',
  )
export const sourceSchema = z.object({
  key: id,
  kind: z.enum(sourceKinds),
  id,
  title: label,
  date: day.optional(),
  detail: text.optional(),
  sensitive: z.boolean().optional(),
  historical: z.boolean().optional(),
  photoIds: z.array(id).max(60).optional(),
})
export const metricSchema = z.object({
  key: id,
  label,
  value: z.number().finite().nullable(),
})
export const reportSchema = z.object({
  id: z.enum(departmentIds),
  version: z.literal(1),
  title: label,
  status: z.enum(['recorded', 'empty', 'unavailable']),
  metrics: z.array(metricSchema),
  sources: z.array(sourceSchema),
  prose: text,
  note: text.optional(),
})
export const editionSchema = z
  .object({
    id,
    created: z.iso.datetime(),
    updated: z.iso.datetime(),
    slot: id,
    number: label,
    kind: z.enum(editionTypes),
    format: z.enum(formats),
    theme: z.enum(themes),
    mode: z.enum(modes),
    period: periodSchema,
    comparison: periodSchema.optional(),
    reportedThrough: day.optional(),
    omitZero: z.boolean().optional(),
    zone: z.string().refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone })
        return true
      } catch {
        return false
      }
    }),
    headline: label,
    subtitle: text,
    coverStory: text,
    cover: id.optional(),
    captions: z.record(id, text),
    back: text,
    articles: z
      .array(z.object({ id, title: label, body: text, sensitive: z.boolean() }))
      .max(50),
    sections: z
      .array(z.enum(departmentIds))
      .max(departmentIds.length)
      .refine((rows) => new Set(rows).size === rows.length),
    hiddenFigures: z.array(id),
    edits: z.partialRecord(z.enum(departmentIds), text),
    selections: z.array(id).max(500),
    excerpts: z.array(sourceSchema).max(100),
    photoOrder: z.array(id).max(60),
    charts: z.boolean(),
    reports: z.array(reportSchema).max(departmentIds.length),
    snapshot: z.array(reportSchema).max(departmentIds.length).optional(),
    state: z.enum(['Draft', 'Published', 'Archived']),
    published: z.iso.datetime().optional(),
    corrected: z.iso.datetime().optional(),
    revision: z.number().int().min(0),
    layoutVersion: z.literal(1),
  })
  .refine((row) => !row.published || !!row.snapshot)
  .refine((row) => row.state !== 'Published' || !!row.published)
export const pressSchemas = { pressEditions: editionSchema }
