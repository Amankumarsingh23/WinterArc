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
  // Phase 7A, also opt-in.
  'career',
  'letters',
  'historical',
  'back',
] as const
/** Departments an issue never includes until the owner adds them. */
export const optInDepartments: readonly string[] = ['ideas', 'life', 'dreams', 'travel', 'creativity', 'money', 'people', 'practical', 'career']
/** Opt-in departments whose prepared report is discarded, not just hidden, while they are excluded. */
export const discardedWhenExcluded: readonly string[] = ['dreams', 'travel', 'creativity', 'money', 'people', 'practical', 'career']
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
  'journey',
  'place',
  'dream',
  'creation',
  'achievement',
  'credential',
  'careerProject',
] as const

/*
 * Editorial Renaissance (Phase 7A). Everything below is optional, so an edition made before it reads
 * exactly as it was saved. `layoutVersion` says which renderer an edition belongs to: 1 is the
 * original design and never changes; 2 is the set of layouts in `modules/press/layouts.ts`.
 */
export const purposeIds = ['daily', 'sunday', 'monthly', 'annual', 'birthday', 'era', 'travel', 'intellectual', 'career', 'custom'] as const
export const layoutStyles = ['broadsheet', 'journal', 'literary', 'collector'] as const
export const densities = ['Airy', 'Balanced', 'Compact'] as const
export const heroPlacements = ['Beside', 'Above', 'Plate', 'None'] as const
export const photoSizes = ['Small', 'Medium', 'Large'] as const
export const tones = ['Factual', 'Literary', 'Reflective'] as const
export const cropShapes = ['Whole', 'Landscape', 'Wide', 'Square', 'Portrait'] as const
/** The typed pieces an edition can hold. The front page story and the back page are fields of the edition itself. */
export const pieceKinds = ['article', 'brief', 'reflection', 'photo', 'essay', 'quote', 'timeline', 'facts', 'figures', 'spotlight', 'milestone', 'letter'] as const
/** What kind of statement a piece makes. Statistics need none: only a `figures` piece holds them, read from the report. */
export const natures = ['Fact', 'Reflection', 'Interpretation', 'Creative'] as const
const short = z.string().max(600)
const layoutSchema = z.object({
  style: z.enum(layoutStyles),
  columns: z.number().int().min(1).max(3),
  density: z.enum(densities),
  hero: z.enum(heroPlacements),
  photos: z.enum(photoSizes),
  /** Departments that start on a new printed page. */
  breaks: z.array(z.enum(departmentIds)).max(departmentIds.length),
})
/** A crop is an instruction for this edition. The photograph itself is never changed. */
const cropSchema = z.object({ shape: z.enum(cropShapes), x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
const evidenceSchema = z.object({
  label: z.string().min(1).max(600),
  /** A source key of this edition, such as `book:…`. */
  source: id.optional(),
  /** Or a canonical record. */
  table: z.string().min(1).max(60).optional(),
  id: id.optional(),
  /** Or a catalogue metric, such as `library.pages@1`. */
  metric: z.string().min(1).max(80).optional(),
})
const credit = {
  nature: z.enum(natures).optional(),
  /** Absent means the owner wrote it. */
  origin: z.literal('External draft').optional(),
  evidence: z.array(evidenceSchema).max(40).optional(),
}
const articleSchema = z.object({
  id,
  title: label,
  body: text,
  sensitive: z.boolean(),
  kind: z.enum(pieceKinds).optional(),
  department: z.enum(departmentIds).optional(),
  deck: short.optional(),
  byline: z.string().max(240).optional(),
  attribution: z.string().max(240).optional(),
  photos: z.array(id).max(24).optional(),
  arrangement: z.enum(['Essay', 'Contact sheet']).optional(),
  entries: z.array(z.object({ label: z.string().max(240), text: z.string().max(2000) })).max(40).optional(),
  /** Metric keys. The values are read from the edition's own report, never typed. */
  figures: z.array(id).max(12).optional(),
  ...credit,
})
export const proposalKinds = ['lead', 'article', 'brief', 'spotlight', 'milestone', 'photo', 'quote', 'back'] as const
const proposalSchema = z.object({
  id,
  state: z.enum(['Waiting', 'Accepted', 'Rejected']),
  kind: z.enum(proposalKinds),
  department: z.enum(departmentIds),
  headline: z.string().max(240),
  deck: short,
  body: text,
  references: z.array(z.string().max(120)).max(40),
  claims: z.array(z.object({ metric: z.string().max(80), value: z.number().finite().nullable() })).max(40),
  quotes: z.array(z.object({ reference: z.string().max(120), text: z.string().max(1200) })).max(20),
  photographs: z.array(z.string().max(12)).max(24),
  captions: z.array(z.object({ photograph: z.string().max(12), text: short })).max(24),
  uncertainty: z.string().max(2000),
  notes: z.string().max(2000),
})
/** What an external assistant was sent for this draft, and what came back. Kept on the draft only: publishing removes it. */
const bridgeSchema = z.object({
  /** A one-time code. It stands for the edition outside Atlas, so the edition's own id never leaves. */
  request: id,
  contract: z.literal(1),
  fingerprint: z.string().min(1).max(80),
  prepared: z.iso.datetime(),
  /** The writing as it was when the prompt was made, as a hash. */
  base: z.string().max(80),
  selection: z.object({
    purpose: z.string().max(200),
    worlds: z.array(z.string().max(60)).max(30),
    removed: z.array(z.string().max(600)).max(1000),
    excerpts: z.array(z.object({ table: z.string().max(60), id })).max(20),
  }),
  kinds: z.array(z.enum(proposalKinds)).min(1),
  departments: z.array(z.enum(departmentIds)),
  photos: z.array(id).max(24),
  evidence: z.array(z.object({ ref: z.string().max(120), label: z.string().max(1200), text: z.string().max(1200).optional(), value: z.number().finite().nullable().optional(), table: z.string().max(60).optional(), id: id.optional() })).max(1200),
  proposals: z.array(proposalSchema).max(60),
  /** Hashes of the responses already read, so the same one is not added twice. */
  imported: z.array(z.string().max(80)).max(60),
})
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
    /** Headline and standfirst of the back page. Only the new layouts print them. */
    backTitle: z.string().max(240).optional(),
    backDeck: z.string().max(600).optional(),
    articles: z.array(articleSchema).max(50),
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
    layoutVersion: z.union([z.literal(1), z.literal(2)]),
    purpose: z.enum(purposeIds).optional(),
    layout: layoutSchema.optional(),
    crops: z.record(id, cropSchema).optional(),
    tone: z.enum(tones).optional(),
    favorite: z.boolean().optional(),
    byline: z.string().max(240).optional(),
    credits: z.object({ front: z.object(credit).optional(), back: z.object(credit).optional() }).optional(),
    bridge: bridgeSchema.optional(),
  })
  .refine((row) => !row.published || !!row.snapshot)
  .refine((row) => row.state !== 'Published' || !!row.published)
  .refine((row) => (row.layoutVersion === 2) === !!row.layout, 'This edition has no layout.')
  .refine((row) => row.layoutVersion === 2 || !row.articles.some((a) => a.kind), 'The original layouts cannot hold this piece.')
  .refine((row) => row.layoutVersion === 2 || (row.backTitle === undefined && row.backDeck === undefined), 'The original layouts print no back page headline.')
  .refine((row) => !row.published || !row.bridge, 'A published edition keeps no external drafts.')
export const pressSchemas = { pressEditions: editionSchema }
