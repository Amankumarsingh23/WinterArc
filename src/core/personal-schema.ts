import { z } from 'zod'
import { letterExtras } from './capsule-schema'
import { learningFields, skillFields } from './skill-schema'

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
    arcId: stamp.arcId.optional(),
    galleryArcId: stamp.arcId.optional(),
    date: z.iso.date(),
    caption: z.string().max(500),
    location: z.string().max(160),
    tags: z.array(label).max(20),
    bytes: z.number().int().positive(),
    kind: z.enum(['daily', 'gallery']).optional(),
    description: notes.optional(),
    favorite: z.boolean().optional(),
    hidden: z.boolean().optional(),
  }).refine((row) => row.kind === 'gallery' ? !row.arcId : !row.galleryArcId),
  photoCollections: z.object({
    ...stamp,
    arcId: stamp.arcId.optional(),
    kind: z.enum(['album', 'story', 'exhibition']),
    title: label,
    intro: notes.optional(),
    narrative: notes.optional(),
    location: z.string().max(160).optional(),
    start: z.iso.date().optional(),
    end: z.iso.date().optional(),
    tags: z.array(label).max(20).optional(),
    photos: z.array(z.string().min(1)),
    cover: z.string().optional(),
    captions: z.record(z.string(), z.string().max(500)).optional(),
    albumId: z.string().optional(),
    objectIds: z.array(z.string().min(1)).max(100).optional(),
    archived: z.boolean().optional(),
    hidden: z.boolean().optional(),
  }).refine((row) =>
    (!row.start || !row.end || row.start <= row.end) &&
    new Set(row.photos).size === row.photos.length &&
    (!row.cover || row.photos.includes(row.cover)) &&
    Object.keys(row.captions ?? {}).every((id) => row.photos.includes(id)),
  ),
  domains: z.object({ ...stamp, arcId: stamp.arcId.optional(), name: label, description: notes.optional() }),
  skills: z.object({
    ...stamp,
    arcId: stamp.arcId.optional(),
    ...skillFields,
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
    arcId: stamp.arcId.optional(),
    ...learningFields,
    skillId: z.string(),
    date: z.iso.date(),
    status,
  }).refine(row => row.kind === 'session' ? row.conceptIds?.[0] === row.skillId : row.kind === 'mastery' ? Boolean(row.from && row.to && row.from !== row.to) : true),
  letters: z
    .object({
      ...stamp,
      arcId: stamp.arcId.optional(),
      ...letterExtras,
      title: z.string().max(160),
      body: notes,
      occasion: z.string().max(160),
      opening: z.iso.date().optional(),
      color: z.enum(['Amber', 'Mint', 'Glacier']),
      attachment: z.boolean(),
      sealed: z.iso.datetime().optional(),
      opened: z.iso.datetime().optional(),
      reflection: notes.optional(),
    })
    .refine(row => (!row.opened || Boolean(row.sealed)) && (!row.sealed || Boolean(row.opening || row.condition))),
  village: z.object({
    ...stamp,
    milestone: z.string(),
    unlocked: z.iso.datetime(),
  }),
}
