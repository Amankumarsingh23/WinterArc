import { z } from 'zod'
import { historicalDate } from './life-schema'
import { words } from './career-schema'

/**
 * Inner Circle (Phase 5C). A personal archive of people, shared history and family heritage.
 * It is not a CRM: nothing here scores, ranks or measures a relationship. Every store is typed;
 * other worlds' records are referenced by canonical ID and never copied.
 */
const id = z.string().min(1).max(255)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
const short = z.string().trim().max(240).default('')
const title = z.string().trim().min(1).max(240)
const prose = z.string().max(20000).default('')
const when = z.union([historicalDate, z.literal('')]).default('')
const day = z.union([z.iso.date(), z.literal('')]).default('')
const list = z.array(z.string().trim().min(1).max(200)).max(80).default([])
const ids = z.array(id).max(500).default([])
const people = z.array(id).max(200).default([])
const history = z.array(z.object({ at: z.iso.datetime(), note: z.string().max(240), data: z.string().max(200000) })).max(30).default([])
const base = { ...stamp, history, archived: z.boolean().default(false) }

/** Worlds an Inner Circle record may point at. Only `{table, id}` is stored. */
export const circleRefTables = [
  'memories', 'photoCollections', 'journeys', 'places', 'lifeEntries', 'calendarEvents', 'dreams',
  'creativeProjects', 'hobbies', 'envelopes', 'brainEntries', 'arcs', 'pressEditions',
  'careerJournal', 'careerExperiences', 'careerAchievements', 'moneyTransactions',
] as const
export type CircleRefTable = (typeof circleRefTables)[number]
export const circleRef = z.object({ table: z.enum(circleRefTables), id })
const refs = z.array(circleRef).max(80).default([])

export const visibilities = ['Normal', 'Private', 'Hidden'] as const
export const calendarModes = ['Off', 'Generic', 'Named'] as const
/** Directed kinds read "from is <kind> of to". The others are symmetric. */
export const bondKinds = ['Parent', 'Guardian', 'Partner', 'Sibling', 'Chosen family', 'Other'] as const
export const directedBonds = new Set<string>(['Parent', 'Guardian'])
export const bondNatures = ['', 'Biological', 'Adoptive', 'Step', 'Foster', 'Half', 'In-law', 'Unknown'] as const
export const certainties = ['Documented', 'Remembered', 'Uncertain'] as const
export const momentKinds = ['First meeting', 'Shared chapter', 'Friendship milestone', 'Family occasion', 'Change in context', 'Reunion', 'Meaningful conversation', 'Shared achievement', 'Reflection', 'Other'] as const
export const quoteKinds = ['Remembered paraphrase', 'Recorded quotation'] as const
export const occasionKinds = ['Anniversary', 'Family celebration', 'Personal milestone', 'Remembrance', 'Reunion', 'Other'] as const
export const celebrationStates = ['Planned', 'Celebrated', 'Not this year'] as const
export const giftForms = ['Purchase', 'Experience', 'Handmade', 'Letter', 'Act of kindness', 'Other'] as const
export const giftStatuses = ['Idea', 'Planned', 'Given', 'Set aside'] as const
export const intentionKinds = ['Intention', 'Promise', 'Shared dream'] as const
export const intentionStatuses = ['Hoped for', 'Active', 'Paused', 'Fulfilled', 'Changed', 'Let go'] as const
export const heritageKinds = ['Family story', 'Oral history', 'Childhood memory', 'Tradition', 'Festival', 'Recipe', 'Ancestral place', 'Family object', 'Historical photograph', 'Occupation and work', 'Lesson between generations'] as const
export const reliabilities = ['Remembered story', 'Documented fact', 'Uncertain account'] as const

const monthDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
/** A partial calendar date: year alone, month alone, month and day, or all three. Day needs a month. */
export function validPartial(year?: number, month?: number, dayOf?: number) {
  if (dayOf !== undefined && month === undefined) return false
  if (month === undefined || dayOf === undefined) return true
  if (dayOf > monthDays[month - 1]) return false
  return !(month === 2 && dayOf === 29 && year !== undefined && !leap(year))
}
const year = z.number().int().min(1000).max(9999).optional()
const month = z.number().int().min(1).max(12).optional()
const dayOfMonth = z.number().int().min(1).max(31).optional()
/** "MM-DD" for annual lookups through the index, "MM-00" when only the month is known. */
export const monthDay = (m?: number, d?: number) => (m ? String(m).padStart(2, '0') + '-' + String(d ?? 0).padStart(2, '0') : '')

export const circleSchemas = {
  circlePeople: z.object({
    ...base,
    displayName: title,
    preferredName: short,
    groups: ids,
    // The owner may optionally record themselves, once, as the family tree's anchor.
    self: z.boolean().default(false),
    birthYear: year,
    birthMonth: month,
    birthDay: dayOfMonth,
    birthMD: z.string().max(5).default(''),
    location: short,
    photoId: id.optional(),
    metWhen: when,
    metHow: prose,
    context: prose,
    lessons: prose,
    interests: list,
    preferences: prose,
    notes: prose,
    visibility: z.enum(visibilities).default('Normal'),
    featured: z.boolean().default(false),
    deceased: z.boolean().default(false),
    died: when,
    // After a bereavement the birthday is quiet unless the owner chooses a remembrance date.
    remember: z.boolean().default(false),
    birthdayCalendar: z.enum(calendarModes).default('Generic'),
    reminders: z.boolean().default(true),
    // IDs merged into this person: references made before a merge still resolve.
    aliases: ids,
    // People reviewed and confirmed as different from this one.
    distinct: ids,
    terms: z.array(z.string()).max(80).default([]),
  }).refine((p) => validPartial(p.birthYear, p.birthMonth, p.birthDay), 'The birthday is not a real calendar date.'),
  circleGroups: z.object({
    ...base,
    name: title,
    description: prose,
    order: z.number().int().min(0).max(10000).default(0),
  }),
  circleBonds: z.object({
    ...base,
    from: id,
    to: id,
    kind: z.enum(bondKinds),
    nature: z.enum(bondNatures).default(''),
    label: short,
    certainty: z.enum(certainties).default('Documented'),
    start: when,
    end: when,
    notes: prose,
    // Derived: kind plus the ordered pair. Unique, so an inverse duplicate cannot be stored.
    pair: z.string().max(600),
  }).refine((b) => b.from !== b.to, 'A person cannot be related to themselves.'),
  circleMoments: z.object({
    ...base,
    kind: z.enum(momentKinds),
    title,
    people,
    start: when,
    end: when,
    body: prose,
    context: prose,
    lesson: prose,
    quotes: z.array(z.object({ id, text: z.string().trim().min(1).max(4000), kind: z.enum(quoteKinds).default('Remembered paraphrase'), speaker: id.optional() })).max(40).default([]),
    private: z.boolean().default(false),
    refs,
    terms: z.array(z.string()).max(80).default([]),
  }),
  // One row per person and linked record: Our Story pages through an index, the source is never copied.
  circleShared: z.object({
    ...stamp,
    person: id,
    table: z.enum(circleRefTables),
    target: id,
    // Sort date read from the source when linked. Displays always read the source live.
    date: z.string().max(10).default(''),
    note: z.string().max(2000).default(''),
    // Letters only: the day the owner chose to share it, recorded by hand.
    shared: day,
    key: z.string().max(800),
  }),
  circleOccasions: z.object({
    ...base,
    title,
    kind: z.enum(occasionKinds),
    people,
    recurrence: z.enum(['Annual', 'Once']).default('Annual'),
    year,
    month: z.number().int().min(1).max(12),
    day: dayOfMonth,
    md: z.string().max(5).default(''),
    calendar: z.enum(calendarModes).default('Generic'),
    reminders: z.boolean().default(true),
    hidden: z.boolean().default(false),
    celebrations: z.array(z.object({ id, year: z.number().int().min(1000).max(9999), status: z.enum(celebrationStates), note: z.string().max(4000).default('') })).max(200).default([]),
    notes: prose,
    refs,
  }).refine((o) => validPartial(o.year, o.month, o.day), 'The occasion date is not a real calendar date.')
    .refine((o) => o.recurrence === 'Annual' || (o.year !== undefined && o.day !== undefined), 'A one-time occasion needs a full date.'),
  circleGifts: z.object({
    ...base,
    title,
    people,
    occasionId: id.optional(),
    form: z.enum(giftForms).default('Purchase'),
    motivation: prose,
    target: when,
    // An estimate in minor units. It is never spending: actual spending lives in MoneyOS.
    budget: z.number().int().nonnegative().max(1e13).optional(),
    currency: z.string().regex(/^[A-Z]{3}$/).default('INR'),
    status: z.enum(giftStatuses).default('Idea'),
    interests: list,
    transactions: ids,
    reflection: prose,
    refs,
  }),
  circleIntentions: z.object({
    ...base,
    title,
    people,
    kind: z.enum(intentionKinds).default('Intention'),
    // Only true when the owner records that the other person explicitly agreed.
    agreed: z.boolean().default(false),
    motivation: prose,
    target: when,
    status: z.enum(intentionStatuses).default('Hoped for'),
    dreamId: id.optional(),
    reflection: prose,
    refs,
  }),
  circleGratitude: z.object({
    ...base,
    title,
    people,
    date: when,
    what: prose,
    why: prose,
    reflection: prose,
    refs,
  }),
  circleHeritage: z.object({
    ...base,
    kind: z.enum(heritageKinds),
    title,
    body: z.string().max(60000).default(''),
    language: short,
    when,
    era: short,
    place: short,
    people,
    storyteller: id.optional(),
    storytellerName: short,
    recorded: day,
    source: prose,
    reliability: z.enum(reliabilities).default('Remembered story'),
    ingredients: list,
    method: prose,
    private: z.boolean().default(false),
    refs,
    terms: z.array(z.string()).max(80).default([]),
  }),
}
export type CircleKey = keyof typeof circleSchemas
export const circleKeys = Object.keys(circleSchemas) as CircleKey[]
export const circleStores = {
  circlePeople: 'id,displayName,updated,birthMD,*groups,*terms,*aliases',
  circleGroups: 'id,order,name',
  circleBonds: 'id,from,to,&pair,kind',
  circleMoments: 'id,kind,start,updated,*people,*terms',
  circleShared: 'id,&key,date,[person+date],[table+target],updated',
  circleOccasions: 'id,md,kind,updated,*people',
  circleGifts: 'id,status,target,updated,*people,*transactions',
  circleIntentions: 'id,status,target,updated,*people',
  circleGratitude: 'id,date,updated,*people',
  circleHeritage: 'id,kind,when,updated,*people,*terms',
} as const

export const bondPair = (kind: string, from: string, to: string) =>
  kind + '|' + (directedBonds.has(kind) ? from + '|' + to : [from, to].sort().join('|'))
export const sharedKey = (person: string, table: string, target: string) => person + '|' + table + '|' + target
/** Reserved term for featured people: IndexedDB cannot index booleans, the multi-entry term index can. */
export const FEATURED = '__featured'
export const personTerms = (p: { displayName: string; preferredName?: string; interests?: string[]; location?: string; featured?: boolean; visibility?: string; archived?: boolean }) =>
  [...words(p.displayName, p.preferredName, p.location, p.interests ?? []).slice(0, 79), ...(p.featured && p.visibility !== 'Hidden' && !p.archived ? [FEATURED] : [])]
export const nameKey = (v: string) => v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
export { words }

type Edge = { id: string; from: string; to: string; kind: string; pair: string }
/** True when adding parent → child would make someone their own ancestor. */
export function makesCycle(edges: Edge[], parent: string, child: string, ignore?: string) {
  const children = new Map<string, string[]>()
  for (const e of edges) if (e.kind === 'Parent' && e.id !== ignore) children.set(e.from, [...(children.get(e.from) ?? []), e.to])
  const seen = new Set<string>()
  const stack = [child]
  while (stack.length) {
    const next = stack.pop()!
    if (next === parent) return true
    if (seen.has(next)) continue
    seen.add(next)
    stack.push(...(children.get(next) ?? []))
  }
  return false
}
/** Whole-archive integrity, used by restore. Links to other worlds stay advisory. */
export function validateCircle(data: { circlePeople: { id: string; self: boolean }[]; circleBonds: Edge[]; circleShared: { person: string; key: string; table: string; target: string }[] }) {
  const people = new Set(data.circlePeople.map((p) => p.id))
  if (data.circlePeople.filter((p) => p.self).length > 1) throw Error('Only one Inner Circle person can be marked as yourself.')
  const pairs = new Set<string>()
  for (const b of data.circleBonds) {
    if (!people.has(b.from) || !people.has(b.to)) throw Error('A family relationship references a missing person.')
    if (b.pair !== bondPair(b.kind, b.from, b.to)) throw Error('A family relationship has an inconsistent pair.')
    if (pairs.has(b.pair)) throw Error('A family relationship is recorded twice.')
    pairs.add(b.pair)
  }
  for (const b of data.circleBonds) if (b.kind === 'Parent' && makesCycle(data.circleBonds, b.from, b.to, b.id)) throw Error('The family tree contains an ancestry cycle.')
  const keys = new Set<string>()
  for (const s of data.circleShared) {
    if (!people.has(s.person)) throw Error('A shared experience references a missing person.')
    if (s.key !== sharedKey(s.person, s.table, s.target) || keys.has(s.key)) throw Error('A shared experience is inconsistent or duplicated.')
    keys.add(s.key)
  }
}
