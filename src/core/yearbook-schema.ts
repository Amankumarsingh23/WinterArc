import { z } from 'zod'
import { calendarWorlds } from './calendar-schema'
import { keepsakeKinds, lights, scenes, seasons } from './keepsake-schema'

/**
 * Yearbooks (Phase 7C). A yearbook is a whole retrospective the owner kept: up to hundreds of records, a style and
 * their own words. It does not fit a keepsake, which holds one or two days of at most 24 records, so it has a store
 * of its own. Like a keepsake it is a composition and never evidence that something happened.
 *
 * `snapshot` is the retrospective as it read on the day it was kept. Photographs are references with the SHA-256 of
 * the picture at that moment, never copies.
 */
const id = z.string().min(1).max(400)
const day = z.iso.date()
const line = z.string().max(600)
/** Titles keep the length their own world allows. */
const named = z.string().max(20_000)
const href = z.string().max(1200).regex(/^\/atlas\//)
const hex = z.string().regex(/^#[\da-f]{6}$/i)
const count = z.number().int().nonnegative()
const worlds = z.array(z.enum(calendarWorlds)).max(calendarWorlds.length)
export const bookChapters = ['opening', 'mind', 'culture', 'made', 'world', 'moments', 'motion', 'road', 'letter'] as const
export const drawerWorlds = ['Career', 'Inner Circle', 'MoneyOS', 'Life Admin'] as const

export const bookStyle = z.object({
  edition: z.enum(['almanac', 'exhibition', 'night', 'monsoon', 'matchbox', 'cinema']),
  palette: z.enum(['own', 'madder', 'indigo', 'neem', 'turmeric', 'jamun', 'peacock', 'clay', 'graphite', 'photo']),
  /** Colours already taken from a photograph. The picture itself is not needed again. */
  photo: z.object({ wash: hex, deep: hex, line: hex, lamp: hex }).optional(),
  pen: z.enum(['ink', 'brush', 'thread', 'chalk']),
  letters: z.enum(['book', 'label', 'italic', 'poster']),
  paper: z.enum(['smooth', 'laid', 'cotton', 'dark']),
  cover: z.enum(['wheel', 'photo', 'house', 'road', 'letters', 'cloth']),
  renditions: z.partialRecord(z.enum(bookChapters), z.string().max(20)),
}).refine((s) => s.palette !== 'photo' || !!s.photo, 'A palette from a photograph needs its colours.')
export type BookStyle = z.infer<typeof bookStyle>

const item = { key: id, title: named, href: href.optional() }
const part = z.object({ key: day, from: day, to: day, label: line, short: z.string().max(60), ahead: z.boolean() })
const span = z.object({
  kind: z.enum(['year', 'quarter', 'month', 'birthday', 'arc', 'chapter', 'custom', 'lifetime']), key: id, title: named, dates: line, from: day, to: day, days: count,
  state: z.enum(['complete', 'unfinished', 'future']), through: day.optional(), arcId: id.optional(), parts: z.array(part).max(400), partName: z.enum(['day', 'week', 'month', 'year']),
})
const art = z.object({ season: z.enum(seasons), light: z.enum(lights), moon: count.max(7), seed: count.max(999999) })
const moment = z.discriminatedUnion('type', [
  z.object({ type: z.literal('photograph'), id, date: day, caption: named, reason: line, print: z.union([z.string().regex(/^[\da-f]{64}$/), z.literal('')]).optional(), bytes: count.optional() }),
  z.object({ type: z.literal('keepsake'), id, date: day, caption: named, reason: line, kind: z.enum(keepsakeKinds), scene: z.enum(scenes), art: art.optional() }),
])
/** The units of the metric catalogue, as they were when the first yearbook could be kept. */
const units = [
  'pages', 'minutes', 'hours', 'ml', 'kg', 'days', 'money', 'books', 'chapters', 'titles', 'sessions', 'episodes', 'problems', 'attempts', 'contests', 'concepts', 'domains', 'changes', 'reviews', 'items',
  'expeditions', 'photographs', 'arcs', 'milestones', 'entries', 'letters', 'records', 'dreams', 'journeys', 'places', 'moments', 'occasions', 'cases', 'checklists',
  'jobs', 'appointments', 'tasks', 'editions', 'events', 'plans',
] as const
const landmark = z.object({
  key: id, record: id, kind: z.enum(['arc-began', 'arc-ended', 'arc-milestone', 'milestone', 'first', 'dream', 'chapter-began', 'chapter-ended']),
  date: z.string().regex(/^\d{4}(-\d\d){0,2}$/), title: named, href, belongs: z.boolean(),
})
const figure = z.object({
  metric: z.string().min(1).max(80), world: z.enum(calendarWorlds), name: line, unit: z.enum(units), aggregation: z.enum(['count', 'distinct', 'sum', 'average', 'latest']),
  value: z.number().finite().nullable(), state: z.enum(['recorded', 'partial', 'unmeasured', 'none']), currency: z.string().max(10).optional(), coverage: z.object({ measured: count, of: count }).optional(),
})
export const snapshot = z.object({
  span, worlds, seed: count.max(999999),
  figures: z.array(figure).max(300),
  definitions: z.array(z.object({ metric: z.string().max(80), name: line, meaning: line, dated: line, missing: line, limitations: line.optional() })).max(300),
  missing: z.array(z.object({ world: z.enum(calendarWorlds), about: line, reason: z.enum(['none', 'partial', 'unmeasured', 'unavailable']), note: line })).max(400),
  limitations: z.array(line).max(20),
  days: z.array(z.object({ date: day, worlds })).max(40_000),
  panes: z.array(z.object({ part, state: z.enum(['open', 'closed', 'ahead']), moment: moment.optional(), others: count })).max(400),
  stretches: z.array(z.object({ part, landmarks: z.array(landmark).max(5000) })).max(400),
  undated: z.array(landmark).max(5000),
  rooms: z.object({
    books: z.array(z.object({ ...item, author: named, pages: count.optional(), date: day, rating: z.number().optional() })).max(10_000),
    stars: z.array(z.object({ ...item, domain: named, sessions: count, joined: z.array(id).max(2000) })).max(10_000),
    films: z.array(z.object({ ...item, kind: line, date: day, screenings: count, completed: z.boolean(), favourite: z.boolean(), rating: z.number().optional() })).max(20_000),
    works: z.array(z.object({ ...item, category: named, date: z.string().max(10) })).max(10_000),
    cloth: z.object({ unit: z.enum(['week', 'year']), threads: z.array(z.object({ name: line, counts: z.array(count).max(400) })).max(6), starts: z.array(day).max(400) }),
    visits: z.array(z.object({ ...item, date: day, where: line, latitude: z.number().optional(), longitude: z.number().optional() })).max(10_000),
    movements: z.array(z.object({ ...item, date: day, kind: z.enum(['Workout', 'Sport']), minutes: z.number().optional() })).max(40_000),
  }),
})
export type Snapshot = z.infer<typeof snapshot>
/** Every photograph a book refers to: those in its windows, and the one on its cover. */
export const photosOf = ({ snapshot: s, coverPhoto }: { snapshot: Pick<Snapshot, 'panes'>; coverPhoto?: string }) => [...new Set([...s.panes.flatMap((p) => (p.moment?.type === 'photograph' ? [p.moment.id] : [])), ...(coverPhoto ? [coverPhoto] : [])])]

export const captionLimit = 280
export const yearbookContent = z.object({
  /** The renderer it was made for. */
  renderer: z.literal(1),
  title: z.string().trim().min(1).max(240),
  introduction: z.string().max(6000),
  letter: z.string().max(20_000),
  /** The owner's own line under a chapter. */
  captions: z.partialRecord(z.enum(bookChapters), z.string().max(captionLimit)),
  /** The owner's own names for chapters. */
  titles: z.partialRecord(z.enum(bookChapters), z.string().max(80)),
  order: z.array(z.enum(bookChapters)).min(1).max(bookChapters.length).refine((o) => new Set(o).size === o.length, 'A chapter can be in a book once.'),
  /** Records the owner took out of the pictures. The figures still count them. */
  removed: z.array(id).max(2000),
  /** Records the owner moved to the front of their chapter, in order. */
  front: z.array(id).max(400),
  /** Pictures the owner chose for a window instead of the suggestion. */
  picks: z.record(day, moment),
  /** Chapters drawn airily, with twelve things at most. */
  few: z.array(z.enum(bookChapters)).max(bookChapters.length),
  /** The photograph on the cover, when the cover is one. */
  coverPhoto: id.optional(),
  /** Its fingerprint, set only in a kept book. */
  coverPrint: z.string().regex(/^[\da-f]{64}$/).optional(),
  /** Worlds from the private drawer, each added by hand. */
  drawer: z.array(z.enum(drawerWorlds)).max(drawerWorlds.length),
  style: bookStyle,
  snapshot,
})
export type YearbookContent = z.infer<typeof yearbookContent>
export const yearbook = yearbookContent.extend({
  id: z.string().min(1).max(200), created: z.iso.datetime(), updated: z.iso.datetime(),
  state: z.enum(['Draft', 'Kept']), kept: z.iso.datetime().optional(), favorite: z.boolean(),
  /** The yearbook this one is a revised copy of. That one is never changed. */
  revises: z.string().min(1).max(200).optional(),
  mark: z.string().max(64),
  // A revised copy can reapply exclusions and ordering without retaining any omitted text or images.
  layout: z.object({ removed: yearbookContent.shape.removed, front: yearbookContent.shape.front, picked: z.array(day).max(400) }).optional(),
  /** Copied from the snapshot for the index. */
  from: day, photoIds: z.array(id).max(401),
})
  .refine((r) => (r.state === 'Kept') === !!r.kept && (r.state === 'Kept') === !!r.mark, 'A kept yearbook has a date and a mark.')
  .refine((r) => r.state === 'Draft' || r.snapshot.panes.every((p) => p.moment?.type !== 'photograph' || !!p.moment.print) && !r.coverPhoto === !r.coverPrint, 'A kept photograph needs its fingerprint.')
  .refine((r) => r.from === r.snapshot.span.from && JSON.stringify(r.photoIds) === JSON.stringify(photosOf(r)), 'The index of this yearbook does not match its contents.')
export type Yearbook = z.infer<typeof yearbook>
/** A style the owner saved by name, for next year's book. */
export const yearbookStyle = z.object({ id: z.string().min(1).max(200), created: z.iso.datetime(), updated: z.iso.datetime(), name: z.string().trim().min(1).max(80), style: bookStyle })
export const yearbookSchemas = { yearbooks: yearbook, yearbookStyles: yearbookStyle }
export const yearbookStores = { yearbooks: 'id,from,state,mark,updated,*photoIds', yearbookStyles: 'id,updated' }
