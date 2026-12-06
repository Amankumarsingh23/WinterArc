import { z } from 'zod'

const stamp = {
  id: z.string().min(1),
  arcId: z.string().min(1),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
}
const label = z.string().trim().min(1).max(160)
const notes = z.string().max(20000)
export const states = [
  'Not started',
  'Learning',
  'Understood',
  'Applied',
] as const
const status = z.enum(states)
export const personalSchemas = {
  memories: z.object({
    ...stamp,
    date: z.iso.date(),
    caption: z.string().max(500),
    location: z.string().max(160),
    tags: z.array(label).max(20),
    bytes: z.number().int().positive(),
  }),
  domains: z.object({ ...stamp, name: label }),
  skills: z.object({
    ...stamp,
    domainId: z.string(),
    name: label,
    status,
    description: notes,
    notes,
    evidence: notes,
    parent: z.string().optional(),
    prerequisites: z.array(z.string()),
    books: z.array(z.string()),
    chapters: z.array(z.string()),
    sessions: z.array(z.string()),
    resource: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]),
    started: z.iso.date().optional(),
    understood: z.iso.date().optional(),
    applied: z.iso.date().optional(),
  }),
  learning: z.object({
    ...stamp,
    skillId: z.string(),
    date: z.iso.date(),
    status,
  }),
  letters: z
    .object({
      ...stamp,
      title: label,
      body: notes.min(1),
      occasion: z.string().max(160),
      opening: z.iso.date(),
      color: z.enum(['Amber', 'Mint', 'Glacier']),
      attachment: z.boolean(),
      sealed: z.iso.datetime().optional(),
      opened: z.iso.datetime().optional(),
      reflection: notes.optional(),
    })
    .refine((row) => !row.opened || Boolean(row.sealed)),
  village: z.object({
    ...stamp,
    milestone: z.string(),
    unlocked: z.iso.datetime(),
  }),
}

export type Picture = { id: string; image: Blob; thumbnail: Blob }

export function letterStage(
  letter: z.infer<typeof personalSchemas.letters>,
  today: string,
) {
  if (letter.opened) return 'Opened'
  if (!letter.sealed) return 'Drafts'
  return letter.opening <= today ? 'Ready to open' : 'Sealed'
}
