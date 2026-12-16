import { z } from 'zod'
export const states = [
  'Someday',
  'Considering',
  'Planned',
  'In progress',
  'Fulfilled',
  'Outgrown',
] as const
export const sources = [
  'lifeEntries',
  'memories',
  'books',
  'media',
  'skills',
  'expeditions',
  'brainEntries',
  'arcs',
  'letters',
] as const
const intention = z.object({
  title: z.string().trim().min(1),
  why: z.string(),
  description: z.string(),
  status: z.enum(states),
  target: z.iso.date().optional(),
  updated: z.iso.datetime(),
  completed: z.iso.date().optional(),
  actual: z.string(),
  reflection: z.string(),
})
export const dream = intention.extend({
  id: z.string().min(1),
  created: z.iso.datetime(),
  category: z.string(),
  tags: z.string(),
  cost: z.number().nonnegative().optional(),
  currency: z.string(),
  steps: z.string(),
  links: z.string(),
  selected: z.boolean(),
  small: z.boolean(),
  loved: z.boolean(),
  first: z.boolean(),
  wish: z.boolean(),
  refs: z.array(z.object({ table: z.enum(sources), id: z.string().min(1) })),
  history: z.array(intention),
})
