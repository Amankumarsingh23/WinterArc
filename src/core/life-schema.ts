import { z } from 'zod'
import { brainTargets } from './brain-schema'

export const lifeKinds = [
  'Chapter',
  'Milestone',
  'Story',
  'Place',
  'Object',
] as const
export const lifeTargets = [
  ...brainTargets,
  'reading',
  'watch',
  'attempts',
  'journal',
  'letters',
  'lifeEntries',
] as const
const id = z.string().min(1).max(255)
export const historicalDate = z.string().refine((value) => {
  if (!/^[1-9][0-9]{3}(?:-[0-9]{2}(?:-[0-9]{2})?)?$/.test(value)) return false
  const normalized =
    value.length === 4
      ? value + '-01-01'
      : value.length === 7
        ? value + '-01'
        : value
  const date = new Date(normalized + 'T00:00:00Z')
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === normalized
  )
}, 'Use a year, year-month, or year-month-day.')
export function historicalBounds(value: string) {
  if (value.length === 10) return { from: value, to: value }
  if (value.length === 4)
    return { from: value + '-01-01', to: value + '-12-31' }
  const last = new Date(
    Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5)), 0),
  ).getUTCDate()
  return { from: value + '-01', to: value + '-' + last }
}
export const lifeRef = z.object({ table: z.enum(lifeTargets), id })
const optionalText = z.string().max(200000).optional()
export const lifeEntry = z
  .object({
    id,
    created: z.iso.datetime(),
    updated: z.iso.datetime(),
    kind: z.enum(lifeKinds),
    title: z.string().trim().min(1).max(240),
    subtitle: optionalText,
    body: z.string().max(200000),
    closing: optionalText,
    start: historicalDate.optional(),
    end: historicalDate.optional(),
    acquired: historicalDate.optional(),
    beginDay: z.iso.date().optional(),
    endDay: z.iso.date().optional(),
    ongoing: z.boolean(),
    favorite: z.boolean(),
    first: z.boolean(),
    order: z.number().int().min(0),
    featured: z.boolean(),
    theme: optionalText,
    category: optionalText,
    location: optionalText,
    map: z.url({ protocol: /^https?$/ }).optional(),
    cover: id.optional(),
    chapters: z.array(id).max(100),
    tags: z.array(z.string().max(120)).max(40),
    refs: z.array(lifeRef).max(100),
  })
  .superRefine((row, ctx) => {
    if (
      row.start &&
      row.end &&
      historicalBounds(row.start).from > historicalBounds(row.end).to
    )
      ctx.addIssue({
        code: 'custom',
        path: ['end'],
        message: 'The end must follow the beginning.',
      })
    if (row.first && row.kind !== 'Milestone')
      ctx.addIssue({
        code: 'custom',
        path: ['first'],
        message: 'A first experience must be a milestone.',
      })
    if (
      row.chapters.includes(row.id) ||
      row.refs.some((ref) => ref.table === 'lifeEntries' && ref.id === row.id)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['refs'],
        message: 'An entry cannot refer to itself.',
      })
    if (
      new Set(row.refs.map((ref) => ref.table + ':' + ref.id)).size !==
      row.refs.length
    )
      ctx.addIssue({
        code: 'custom',
        path: ['refs'],
        message: 'A source can appear once per entry.',
      })
  })
  .transform((row) => ({
    ...row,
    beginDay: row.start ? historicalBounds(row.start).from : undefined,
    endDay: row.end ? historicalBounds(row.end).to : undefined,
  }))
export const lifeSchemas = { lifeEntries: lifeEntry }
