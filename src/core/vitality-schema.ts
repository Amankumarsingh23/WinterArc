import { z } from 'zod'
import { date } from './dates'

const label = z.string().trim().min(1).max(160)
const text = z.string().max(20000)
const stamp = {
  id: z.string().min(1),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
}
const entry = {
  ...stamp,
  date,
  arcId: label.optional(),
  notes: text.optional(),
}
const amount = z.number().finite().nonnegative()
const rating = z.number().int().min(1).max(5).optional()
const minutes = amount.max(1440).optional()
const instant = z.iso.datetime({ offset: true })
const zone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
})
export const vitalityKinds = [
  'body',
  'workout',
  'sport',
  'sleep',
  'meal',
  'water',
  'checkin',
] as const
export const vitalitySchemas = {
  vitalityEntries: z.discriminatedUnion('kind', [
    z.object({
      ...entry,
      kind: z.literal('body'),
      measurement: label,
      centimetres: amount.positive().max(500),
    }),
    z
      .object({
        ...entry,
        kind: z.literal('workout'),
        title: label,
        minutes,
        draft: z.boolean(),
        exercises: z
          .array(
            z.object({
              exerciseId: label.optional(),
              name: label,
              sets: z
                .array(
                  z.object({
                    reps: z.number().int().positive().max(10000),
                    kg: amount.max(10000).optional(),
                  }),
                )
                .max(100),
            }),
          )
          .max(100),
      })
      .refine(
        (row) =>
          row.draft ||
          row.exercises.some((exercise) => exercise.sets.length) ||
          row.minutes !== undefined,
      ),
    z.object({
      ...entry,
      kind: z.literal('sport'),
      title: label,
      minutes,
      distance: amount.optional(),
      location: text.optional(),
      result: text.optional(),
    }),
    z
      .object({
        ...entry,
        kind: z.literal('sleep'),
        start: instant,
        end: instant,
        zone,
        nap: z.boolean(),
        quality: rating,
      })
      .refine((row) => Date.parse(row.end) > Date.parse(row.start)),
    z.object({
      ...entry,
      kind: z.literal('meal'),
      category: label,
      title: label,
      favorite: z.boolean(),
      calories: amount.optional(),
      protein: amount.optional(),
      carbohydrate: amount.optional(),
      fat: amount.optional(),
    }),
    z.object({ ...entry, kind: z.literal('water'), ml: amount.positive() }),
    z
      .object({
        ...entry,
        kind: z.literal('checkin'),
        energy: rating,
        mood: rating,
        stress: rating,
        recovery: rating,
        wellbeing: rating,
      })
      .refine((row) =>
        Boolean(
          row.notes?.trim() ||
          row.energy ||
          row.mood ||
          row.stress ||
          row.recovery ||
          row.wellbeing,
        ),
      ),
  ]),
  vitalityLibrary: z.object({
    ...stamp,
    kind: z.enum(['exercise', 'routine', 'meal', 'recipe', 'sport', 'goal']),
    title: label,
    details: text.optional(),
    exercises: z
      .array(z.object({ id: label, name: label }))
      .max(100)
      .optional(),
    archived: z.boolean().optional(),
  }),
}
