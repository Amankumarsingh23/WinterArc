import { z } from 'zod'
import { date } from './dates'

const id = z.string().min(1)
const title = z.string().trim().min(1).max(160)
const text = z.string().max(20000)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
export const stationery = [
  'Parchment',
  'Ivory',
  'Airmail',
  'Botanical',
  'Midnight',
] as const
export const letterExtras = {
  condition: title.optional(),
  recipient: title.optional(),
  tags: z.array(title).max(20).optional(),
  stationery: z.enum(stationery).optional(),
  replyTo: id.optional(),
  conversation: id.optional(),
  archived: z.boolean().optional(),
}

export const capsuleSchemas = {
  capsuleBoxes: z
    .object({
      ...stamp,
      title,
      introduction: text,
      opening: date.optional(),
      condition: title.optional(),
      sealed: z.iso.datetime().optional(),
      opened: z.iso.datetime().optional(),
      items: z
        .array(
          z
            .object({
              kind: z.enum([
                'letter',
                'photo',
                'reflection',
                'date',
                'milestone',
                'quote',
                'song',
              ]),
              value: text.min(1),
            })
            .refine(
              (item) =>
                item.kind !== 'song' ||
                z.url({ protocol: /^https?$/ }).safeParse(item.value).success,
            ),
        )
        .max(100),
    })
    .refine(
      (row) =>
        (!row.sealed || Boolean(row.opening || row.condition)) &&
        (!row.opened || Boolean(row.sealed)),
    ),
  predictions: z
    .object({
      ...stamp,
      title,
      answer: text.min(1),
      written: date,
      review: date,
      outcome: text.optional(),
      reflection: text.optional(),
    })
    .refine((row) => row.review >= row.written),
  interviews: z.object({
    ...stamp,
    date,
    kind: z.enum(['Annual', 'Birthday', 'Personal']),
    answers: z
      .array(z.object({ id, question: title, answer: text }))
      .max(60)
      .refine(
        (rows) => new Set(rows.map((row) => row.id)).size === rows.length,
      ),
  }),
}
