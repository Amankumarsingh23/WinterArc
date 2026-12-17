import { z } from 'zod'
import { historicalDate, historicalBounds } from './life-schema'
const id = z.string().min(1).max(255)
const short = z.string().trim().min(1).max(240)
const prose = z.string().max(20000).optional()
const common = {
  id,
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
  title: short,
  archived: z.boolean(),
  arcId: id.optional(),
  dreamId: id.optional(),
  lifeId: id.optional(),
  brainId: id.optional(),
  photoIds: z.array(id).max(80).optional(),
  reflection: prose,
}
export const place = z
  .object({
    ...common,
    category: short,
    country: short.optional(),
    region: short.optional(),
    city: short.optional(),
    address: prose,
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    status: z.enum(['Wishlist', 'Visited', 'Revisit']),
    motivation: prose,
    description: prose,
    tags: z.array(short).max(40),
    favorite: z.boolean(),
    local: z.boolean(),
    home: z.boolean(),
    source: z.url({ protocol: /^https?$/ }).optional(),
    rating: z.number().min(0).max(10).optional(),
  })
  .refine(
    (r) => (r.latitude === undefined) === (r.longitude === undefined),
    'Supply both latitude and longitude or leave both blank.',
  )
export const stop = z.object({
  id,
  placeId: id,
  date: historicalDate,
  activity: prose,
  journal: prose,
  highlight: prose,
  dish: prose,
  foodNote: prose,
  photoIds: z.array(id).max(80).optional(),
})
export const journey = z
  .object({
    ...common,
    start: historicalDate,
    end: historicalDate,
    status: z.enum(['Planned', 'Completed']),
    stops: z.array(stop).min(1).max(500),
    transport: prose,
    companions: prose,
    itinerary: prose,
    lessons: prose,
  })
  .superRefine((j, ctx) => {
    const lower = historicalBounds(j.start).from,
      upper = historicalBounds(j.end).to
    let earliest = lower
    if (lower > upper)
      ctx.addIssue({ code: 'custom', message: 'End precedes start.' })
    for (const s of j.stops) {
      const { from, to } = historicalBounds(s.date)
      if (to < earliest || from > upper)
        ctx.addIssue({
          code: 'custom',
          message: 'Keep stops chronological and inside the journey dates.',
        })
      if (from > earliest) earliest = from
    }
    if (new Set(j.stops.map((s) => s.id)).size !== j.stops.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate stop ID.' })
  })
export function actualDays(j: z.infer<typeof journey>) {
  return j.status === 'Completed' && !j.archived
    ? [
        ...new Set(
          [j.start, ...j.stops.map((s) => s.date), j.end].filter(
            (d) => d.length === 10,
          ),
        ),
      ]
    : []
}
export const indexedJourney = journey
  .safeExtend({ days: z.array(z.iso.date()) })
  .refine(
    (j) => JSON.stringify(j.days) === JSON.stringify(actualDays(j)),
    'Invalid travel day index.',
  )
