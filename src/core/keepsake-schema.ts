import { z } from 'zod'
import { calendarWorlds } from './calendar-schema'
import { historicalDate } from './life-schema'

/**
 * Keepsakes (Phase 7B): Daily Portraits, postcards and Then & Now comparisons the owner chose to save.
 *
 * A keepsake is a composition, not an activity. It holds the words, figures and event labels as they were when
 * it was kept, with references to the records they came from. Nothing reads a keepsake as evidence that
 * something happened, and no figure anywhere counts one.
 *
 * Photographs are references, never copies. `print` is the SHA-256 of the picture at that moment, so a picture
 * that was replaced later is noticed instead of shown as if it were the original.
 */
const id = z.string().min(1).max(400)
const line = z.string().max(240)
const prose = z.string().max(6000)
const when = z.union([historicalDate, z.literal('')])
export const keepsakeKinds = ['Portrait', 'Postcard', 'Then & Now'] as const
export const portraitDesigns = ['Editorial', 'Minimal', 'Scrapbook'] as const
export const postcardDesigns = ['Photograph', 'Engraving', 'Lettering'] as const
export const keepsakeSizes = ['Page', 'Compact', 'Card', 'Large card'] as const
/** Decorative engravings. A portrait draws one only when it has no photograph; `None` leaves it out. */
export const scenes = ['Hills', 'Sea', 'Window', 'Night', 'Summit', 'Village', 'Road', 'Reading', 'Cinema', 'Study', 'Making', 'Pattern', 'None'] as const
export const seasons = ['Winter', 'Spring', 'Summer', 'Monsoon', 'Autumn'] as const
export const lights = ['Dawn', 'Day', 'Dusk', 'Night'] as const
/** How an engraving is drawn: the same values always give the same picture. It records nothing about the day. */
const art = z.object({ season: z.enum(seasons), light: z.enum(lights), moon: z.number().int().min(0).max(7), seed: z.number().int().min(0).max(999999) })
export type Art = z.infer<typeof art>
export const sourceTypes = ['day', 'photograph', 'journey', 'experience', 'milestone', 'book', 'film', 'arc', 'chapter', 'custom'] as const
/** The most one day may hold. The Studio says so when a limit is reached; nothing is dropped silently. */
export const keepsakeLimits = { items: 24, figures: 8, photos: 12 } as const

const item = z.object({
  /** The Day Machine's event key, so a draft can find the same event again. */
  key: id, table: z.string().min(1).max(60), id,
  world: z.enum(calendarWorlds),
  /** The neutral category, such as "Book completed", and the recorded detail when the world allows one. */
  kind: line, text: z.string().max(1200).optional(),
})
const figure = z.object({ metric: z.string().min(1).max(80), label: line, value: z.number().finite() })
const photo = z.object({ id, date: z.iso.date(), caption: z.string().max(600), print: z.union([z.string().regex(/^[\da-f]{64}$/), z.literal('')]), bytes: z.number().int().nonnegative() })
const leaf = z.object({
  date: when,
  /** The end of a period, for a journey, an arc or a chapter. */
  through: historicalDate.optional(),
  items: z.array(item).max(keepsakeLimits.items),
  figures: z.array(figure).max(keepsakeLimits.figures),
  photos: z.array(photo).max(keepsakeLimits.photos).refine((p) => new Set(p.map((x) => x.id)).size === p.length),
})
export const composition = z.object({
  kind: z.enum(keepsakeKinds),
  /** The renderer it was made for. A change that would move a kept page needs a new number. */
  renderer: z.literal(1),
  design: z.enum([...portraitDesigns, ...postcardDesigns]),
  size: z.enum(keepsakeSizes),
  /** The owner accepted that this one runs to more than one page. */
  long: z.boolean(),
  title: z.string().trim().min(1).max(240),
  subtitle: line,
  reflection: prose,
  /** Postcards only: the words on the back. */
  message: prose,
  place: line,
  scene: z.enum(scenes),
  quote: z.object({ text: z.string().min(1).max(6000), nature: z.enum(['quotation', 'reflection']), credit: z.string().max(600), table: z.string().min(1).max(60), id }).optional(),
  source: z.object({ type: z.enum(sourceTypes), table: z.string().min(1).max(60).optional(), id: id.optional() }),
  leaves: z.array(leaf).min(1).max(2),
  /** Absent on a page kept before drawings varied, which keeps its first drawing. */
  art: art.optional(),
  /** Photographs are printed in the colours of the engravings. The pictures themselves are not changed. */
  inked: z.literal(true).optional(),
})
export const keepsake = composition.extend({
  id: z.string().min(1).max(200),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
  state: z.enum(['Draft', 'Kept']),
  kept: z.iso.datetime().optional(),
  favorite: z.boolean(),
  /** The keepsake this one is a revised copy of. That one is never changed. */
  revises: z.string().min(1).max(200).optional(),
  /** Hash of the composition, so the same one is not kept twice. Empty on a draft. */
  mark: z.string().max(64),
  /** Copied from the leaves for the index. */
  date: when,
  photoIds: z.array(id).max(keepsakeLimits.photos * 2),
})
  .refine((r) => (r.kind === 'Postcard') === (postcardDesigns as readonly string[]).includes(r.design), 'This design belongs to another kind of keepsake.')
  .refine((r) => (r.kind === 'Postcard') === (r.size === 'Card' || r.size === 'Large card'), 'This size belongs to another kind of keepsake.')
  .refine((r) => r.leaves.length === (r.kind === 'Then & Now' ? 2 : 1), 'A comparison holds two days, and everything else holds one.')
  .refine((r) => (r.state === 'Kept') === !!r.kept && (r.state === 'Kept') === !!r.mark, 'A kept keepsake has a date and a mark.')
  .refine((r) => r.state === 'Draft' || r.leaves.every((l) => l.photos.every((p) => p.print)), 'A kept photograph needs its fingerprint.')
  .refine((r) => r.date === r.leaves.at(-1)!.date && JSON.stringify(r.photoIds) === JSON.stringify([...new Set(r.leaves.flatMap((l) => l.photos.map((p) => p.id)))]), 'The index of this keepsake does not match its contents.')
export type Composition = z.infer<typeof composition>
export type Keepsake = z.infer<typeof keepsake>
export type Leaf = Composition['leaves'][number]
export const keepsakeSchemas = { keepsakes: keepsake }
export const keepsakeStores = { keepsakes: 'id,date,state,mark,updated,*photoIds' }
