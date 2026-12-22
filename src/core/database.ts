import {playSchemas} from './play-schema'
import { careerSchemas, careerStores } from './career-schema'
import { circleSchemas, circleStores } from './circle-schema'
import { adminSchemas, adminStores } from './admin-schema'
import { keepsakeSchemas, keepsakeStores } from './keepsake-schema'
import { yearbookSchemas, yearbookStores } from './yearbook-schema'
import { moneySchemas, type Rollup } from './money-schema'
import {place,indexedJourney} from './travel-schema'
import { dream } from './dream-schema'
import { videoCategories } from './youtube'
import { brainSchemas } from './brain-schema'
import { lifeSchemas } from './life-schema'
import { calendarSchemas, calendarWorlds } from './calendar-schema'
import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import { date } from './dates'
import { arcFields, arcJournalFields, practiceSchemas } from './practice-schema'
import { pressSchemas } from './press-schema'
import type { IssueCard } from './issue-card'
import { personalSchemas } from './personal-schema'
import type { Picture } from './attachment-record'
import { workspaceName } from './workspace-identity'
import { setUpgradeBlocked } from './upgrade-status'
import { vitalityKinds, vitalitySchemas } from './vitality-schema'

import { capsuleSchemas } from './capsule-schema'
import { envelope, type Envelope } from './envelope'
import { sections, skillSchemas } from './skill-schema'

const text = z.string().max(20000)
const int = z.number().int().nonnegative()
const positive = int.min(1)
const rating = z.number().min(0).max(10).optional()
const instant = int.max(8640000000000000)
const readingClock = z.object({
  start: instant,
  zone: z.string().refine(zone => {
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true }
    catch { return false }
  }),
  intervals: z.array(z.tuple([instant, instant])),
})
function validClock(clock: z.infer<typeof readingClock> & {running?:number; end?:number}) {
  let last = clock.start
  for (const [start,end] of clock.intervals) {
    if (start < last || end < start) return false
    last = end
  }
  return !(clock.running !== undefined && clock.end !== undefined) &&
    (clock.running ?? clock.end ?? last) >= last
}
const stamp = {
  id: z.string().min(1),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
}
const owned = { ...stamp, arcId: z.string().min(1) }
const entry = { ...owned, date, notes: text.optional() }
const journey = z.object({
  id: text.min(1),
  kind: z.enum(['First reading','Reread','Selective revisit']),
  status: z.enum(['Reading','Paused','Set aside','Did not finish','Finished']),
  start: date, completed: date.optional(),
  initial: int, intention: text.optional(), reason: text.optional(),
  rating, reflection: text.optional(), takeaway: text.optional(),
  reread: z.enum(['Yes','No','Maybe']).optional(),
  editionId: text.optional(), arcId: text.optional(),
}).refine(j => j.status === 'Finished' ? Boolean(j.completed && j.completed >= j.start) : !j.completed)
const cover = z.string().max(2500000).regex(/^data:image\/(png|jpeg|webp|gif);base64,/).optional()
const edition = z.object({
  image: cover,
  id: text.min(1), label: text.min(1), total: int,
  isbn: text.optional(), publisher: text.optional(), published: text.optional(),
  language: text.optional(), translator: text.optional(), format: text.optional(),
})
const bookOwnership = { ...stamp, arcId: owned.arcId.optional() }
export const schemas = {
  ...keepsakeSchemas,
  ...yearbookSchemas,
  ...adminSchemas,
  ...circleSchemas,
  ...careerSchemas,
  ...moneySchemas,
  ...playSchemas,
  places: place, journeys: indexedJourney,
  dreams: dream,
  ...calendarSchemas,
  ...lifeSchemas,
  ...brainSchemas,
  ...pressSchemas,
  ...practiceSchemas,
  ...capsuleSchemas,
  ...skillSchemas,
  ...vitalitySchemas,
  ...personalSchemas,
  arcs: z
    .object({
      ...stamp,
      name: text.min(1),
      ...arcFields,
      start: date,
      end: date.optional(),
      archived: z.boolean(),
    })
    .refine(
      (a) =>
        (!a.end || a.end >= a.start) &&
        (!a.targetEnd || a.targetEnd >= a.start),
    ),
  books: z
    .object({
      ...bookOwnership,
      journeys: z.array(journey).optional(),
      editions: z.array(edition).optional(),
      title: text.min(1),
      author: text,
      category: z.enum([
        'Art & Design',
        'Biography',
        'Business',
        'Career',
        'Communication',
        'Decision Making',
        'Economics',
        'Fantasy',
        'Fiction',
        'Finance',
        'Health & Fitness',
        'History',
        'Horror',
        'Literature',
        'Mathematics',
        'Memoir',
        'Mystery & Thriller',
        'Other',
        'Personal Development',
        'Philosophy',
        'Poetry',
        'Politics',
        'Productivity',
        'Psychology',
        'Relationships',
        'Romance',
        'Science',
        'Science Fiction',
        'Society & Culture',
        'Spirituality',
        'Technical',
        'Travel',
        'Writing',
      ]),
      edition: text.optional(),
      isbn: text.optional(),
      collections: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
      recommendedBy: z.string().max(200).optional(),
      priority: z.boolean().optional(),
      total: int,
      starting: int,
      current: int,
      start: date,
      completed: date.optional(),
      status: z.enum([
        'Planned',
        'Reading',
        'Paused',
        'Completed',
        'Abandoned',
      ]),
      genre: text.optional(),
      tags: z.array(text).max(30).optional(),
      reflection: text.optional(),
      image: cover,
      description: text.optional(),
      rating,
      notes: text.optional(),
    })
    .refine(b => {
      const list = b.journeys ?? []
      const editions = new Map(b.editions?.map(e => [e.id,e]))
      return editions.size === (b.editions?.length ?? 0) &&
        new Set(list.map(j=>j.id)).size === list.length &&
        list.filter(j=>j.status==='Reading').length <= 1 &&
        list.filter(j=>j.kind==='First reading').length <= 1 &&
        list.every(j=>{
          const total = j.editionId ? editions.get(j.editionId)?.total : b.total
          return total!==undefined && (!total || j.initial<=total)
        })
    })
    .refine(
      (b) => b.starting <= b.current && (!b.total || b.current <= b.total),
    ),
  chapters: z
    .object({
      ...bookOwnership,
      bookId: z.string(),
      title: text.min(1),
      number: positive,
      summary: text.optional(),
      takeaway: text.optional(),
      first: int,
      last: int,
    })
    .refine((c) => c.first <= c.last && Boolean(c.first) === Boolean(c.last)),
  reading: z.object({
    journeyId: text.optional(),
    timing: readingClock.extend({ end: instant }).refine(validClock).optional(),
    ...entry,
    arcId: owned.arcId.optional(),
    position: z.enum(['advance', 'reread', 'set']).optional(),
    pagesRecorded: z.boolean().optional(),
    bookId: z.string(),
    from: int,
    to: int,
    pages: int,
    chapters: z.array(z.string()),
    minutes: int.optional(),
    concepts: text.optional(),
  }),
  readingGoals: z
    .object({
      ...stamp,
      title: text.min(1),
      start: date,
      end: date,
      kind: z.enum(['books', 'pages', 'book', 'days', 'minutes']),
      target: positive,
      bookId: z.string().optional(),
    })
    .refine(
      (row) =>
        row.start <= row.end &&
        (row.kind !== 'book' || (Boolean(row.bookId) && row.target === 1)),
    ),
  commonplace: z.object({
    journeyId: text.optional(),
    ...stamp,
    bookId: z.string().min(1),
    chapterId: z.string().optional(),
    commentary: text.optional(),
    tags: z.array(text).max(30).optional(),
    page: positive.optional(),
    kind: z.enum([
      'Passage',
      'Observation',
      'Question',
      'Concept',
      'Reflection',
    ]),
    date,
    text: text.min(1),
  }),
  dsa: z
    .object({
      ...entry,
      mode: z.enum(['Quick', 'Detailed']),
      count: int.optional(),
      topic: text.optional(),
      easy: int.optional(),
      medium: int.optional(),
      hard: int.optional(),
      minutes: int.optional(),
      title: text.optional(),
      platform: text.optional(),
      url: z.url({ protocol: /^https?$/ }).optional(),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
      revision: z.boolean().optional(),
    })
    .superRefine((r, ctx) => {
      if (
        r.mode === 'Quick' &&
        (r.count === undefined ||
          (r.easy ?? 0) + (r.medium ?? 0) + (r.hard ?? 0) > r.count)
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Difficulty totals must fit within the daily total.',
        })
      if (r.mode === 'Detailed' && !r.title)
        ctx.addIssue({ code: 'custom', message: 'Enter a problem name.' })
    }),
  media: z.object({
    ...bookOwnership,
    title: text.min(1),
    type: z.enum([
      'Movie',
      'TV series',
      'Web series',
      'Anime',
      'Documentary',
      'Short film',
      'YouTube Video',
      'Other',
    ]),
    year: positive.optional(),
    status: z.enum([
      'Watchlist',
      'Watching',
      'Completed',
      'Paused',
      'Dropped',
      'Archived',
    ]),
    genre: text.optional(),
    language: text.optional(),
    country: text.optional(),
    creator: text.optional(),
    videoCategory: z.enum(videoCategories).optional(),
    resumeSeconds: int.max(31536000).optional(),
    videoDurationSeconds: positive.max(31536000).optional(),
    videoReleaseDate: date.optional(),
    takeaways: text.optional(),
    conceptIds: z.array(z.string().min(1)).max(100).optional(),
    expeditionIds: z.array(z.string().min(1)).max(100).optional(),
    runtime: positive.optional(),
    seasons: positive.optional(),
    seasonTotals: z.record(z.string().regex(/^[1-9]\d*$/), positive).optional(),
    tags: z.array(text).max(30).optional(),
    favorite: z.boolean().optional(),
    priority: int.max(3).optional(),
    reference: z.url({ protocol: /^https?$/ }).optional(),
    spoilers: z.boolean().optional(),
    reflection: text.optional(),
    characters: text.optional(),
    scenes: text.optional(),
    quote: text.optional(),
    total: positive.optional(),
    season: positive.optional(),
    episode: int.optional(),
    image: z
      .string()
      .max(2500000)
      .regex(/^data:image\/(png|jpeg|webp|gif);base64,/)
      .optional(),
    rating,
    review: text.optional(),
    completed: date.optional(),
  }),
  watch: z.object({
    ...entry,
    arcId: owned.arcId.optional(),
    mediaId: z.string(),
    episodes: z.number().nonnegative().optional(),
    season: positive.optional(),
    episode: text.optional(),
    minutes: int.optional(),
    episodeIds: z.array(positive).max(500).optional(),
    outcome: z.enum(['partial', 'watched', 'season', 'completed']).optional(),
    rewatch: z.boolean().optional(),
    spoilers: z.boolean().optional(),
  }),
  cinemaAwards: z.object({
    ...stamp,
    year: int.min(1900).max(9999),
    category: text.min(1),
    mediaId: z.string().min(1).optional(),
    reflection: text.optional(),
  }),
  weight: z.object({
    ...entry,
    arcId: owned.arcId.optional(),
    kg: z.number().positive().max(1000),
    time: z.iso.time().optional(),
  }),
  journal: z.object({
    ...entry,
    ...arcJournalFields,
    mood: z.enum(['', 'Bright', 'Calm', 'Neutral', 'Low', 'Heavy']),
    moment: text.optional(),
  }),
  activities: z.object({ ...entry, ...arcJournalFields, title: text.min(1) }),
  settings: z.object({
    readingTimer: readingClock.extend({
      journeyId: text.optional(),
      id: z.string(),
      bookId: z.string(),
      from: int,
      revision: int,
      running: instant.optional(),
      end: instant.optional(),
    }).refine(validClock).optional(),
    ...stamp,
    id: z.literal('preferences'),
    name: text,
    zone: z.string().refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone })
        return true
      } catch {
        return false
      }
    }),
    theme: z.enum(['Dark', 'Light']),
    animation: z.boolean(),
    active: z.string().optional(),
    daily: int.optional(),
    weekly: int.optional(),
    target: z.number().positive().optional(),
    lastBackup: z.iso.datetime().optional(),
    vitalityHidden: z.array(z.enum(['weight', ...vitalityKinds])).optional(),
    skillHidden: z.array(z.enum(sections)).optional(),
    capsuleReadiness: z.boolean().optional(),
    skillHome: z.enum(['Galaxy', 'Journal']).optional(),
    vitalityNutrition: z.boolean().optional(),
    calendarHidden: z.array(z.enum(calendarWorlds)).max(calendarWorlds.length).optional(),
  }),
  achievements: z.object({
    ...owned,
    unlocked: z.array(z.string()),
    cabin: int,
  }),
}
export type Key = keyof typeof schemas
export type Row<K extends Key> = z.infer<(typeof schemas)[K]>
export type Data = { [K in Key]: Row<K>[] }
export const keys = Object.keys(schemas) as Key[]
export class WinterDB extends Dexie {
  constructor(demo = false) {
    super(workspaceName(demo))
    this.on('blocked', () => {
      setUpgradeBlocked(this, true)
    })
    this.on(
      'ready',
      () => {
        setUpgradeBlocked(this, false)
      },
      true,
    )
    this.on('close', () => {
      setUpgradeBlocked(this, false)
    })
    const tables = {
      arcs: 'id,start',
      books: 'id,arcId',
      chapters: 'id,arcId,bookId',
      reading: 'id,arcId,date,bookId',
      dsa: 'id,arcId,date',
      media: 'id,arcId',
      watch: 'id,arcId,date,mediaId',
      weight: 'id,arcId,date',
      journal: 'id,arcId,date',
      activities: 'id,arcId,date',
      settings: 'id',
      achievements: 'id,arcId',
    }
    this.version(1).stores(tables)
    this.version(2).stores({
      ...tables,
      reading: 'id,arcId,date,bookId,[arcId+date]',
      watch: 'id,arcId,date,mediaId,[arcId+date]',
    })
    this.version(3).stores({
      memories: 'id,arcId,&[arcId+date]',
      pictures: 'id',
      domains: 'id,arcId',
      skills: 'id,arcId,domainId',
      learning: 'id,arcId,skillId',
      letters: 'id,arcId',
      village: 'id,arcId,&[arcId+milestone]',
    })
    this.version(4).stores({
      reading: 'id,arcId,date,bookId,[arcId+date],[bookId+date]',
      readingGoals: 'id,bookId',
      commonplace: 'id,bookId,chapterId,date',
    })
    this.version(5).stores({
      media: 'id,arcId,status,title,completed,updated,type',
      watch: 'id,arcId,date,mediaId,[arcId+date],[mediaId+date],[outcome+date]',
      cinemaAwards: 'id,year,mediaId',
    })
    this.version(6).stores({
      memories: 'id,arcId,date,&[arcId+date],[galleryArcId+date],*tags',
      photoCollections: 'id,kind,updated,*photos,albumId',
    })
    this.version(7).stores({
      weight: 'id,arcId,date,[arcId+date]',
      vitalityEntries: 'id,date,arcId,[kind+date],[arcId+date]',
      vitalityLibrary: 'id,kind',
    })
    this.version(8).stores({
      domains: 'id,arcId,name',
      skills:
        'id,arcId,domainId,name,status,updated,parent,*prerequisites,*related,*tags',
      learning:
        'id,arcId,skillId,date,[arcId+date],[kind+date],kind,*conceptIds',
      expeditions: 'id,state,updated,[state+updated]',
      skillEvidence: 'id,date,*conceptIds',
      revisions: 'id,due,&conceptId',
      skillReviews: 'id,conceptId,date,[conceptId+date]',
    })
    this.version(9)
      .stores({
        envelopes:
          'id,arcId,created,updated,opening,opened,[state+updated],[state+eligibility],conversation,type,*tags',
        capsuleBoxes: 'id,created,opening',
        predictions: 'id,created,written,review',
        interviews: 'id,date,kind',
      })
      .upgrade((tx) =>
        tx.table('letters').each((row) => {
          void tx.table('envelopes').put(envelope(row))
        }),
      )
    this.version(10).stores({
      arcs: 'id,start,state',
      journal: 'id,arcId,date,[arcId+date]',
      activities: 'id,arcId,date,[arcId+date]',
      problems: 'id,&identity,title,platform,status,updated,*tags,*patternIds',
      attempts:
        'id,&submission,date,arcId,[arcId+date],[problemId+date],problemId,roadmapId,contestId',
      patterns: 'id,title,parent',
      practiceRoadmaps: 'id,state,updated',
      practiceContests: 'id,start,&identity',
    })
    this.version(11).stores({
      pressEditions: 'id,&slot,state,published,updated',
      issueCards: 'id,slot,year,kind,state,updated,[state+updated]',
      books: 'id,arcId,start,completed',
      skills:
        'id,arcId,domainId,name,status,updated,parent,*prerequisites,*related,*tags,created',
      skillEvidence: 'id,date,*conceptIds',
      envelopes:
        'id,arcId,created,updated,opening,opened,[state+updated],[state+eligibility],conversation,type,*tags',
    })
    this.version(12).stores({ brainEntries: 'id,kind,updated,created,date,review,ideaState,*tags,*collections', brainCollections: 'id,title,updated' })
    this.version(13).stores({ lifeEntries: 'id,kind,updated,beginDay,endDay,[kind+order],*chapters' })
    this.version(14).stores({ calendarEvents: 'id,date,completed,recurrence,commemorate', arcs: 'id,start,end,state' })
    this.version(15).stores({ dreams: 'id,completed,target' })
    this.version(16).stores({ importJournal: 'id,at' })
    this.version(17).stores({ places: 'id,title,status', journeys: 'id,start,end,*days,arcId' })
    this.version(18).stores({ hobbies:'id,discovered', creativeProjects:'id,hobbyId,*days', experiments:'id,hobbyId,*days', hobbySessions:'id,hobbyId,date,projectId' })
    // MoneyOS (Phase 5A). Additive stores only. moneyRollups is derived from posted transactions.
    this.version(19).stores({
      moneyAccounts: 'id,kind',
      moneyCategories: 'id,kind,parent',
      moneyTransactions: 'id,date,[date+id],*accountDays,*categories,*holdings,*terms,recurringId,compensationId,reverses,updated',
      moneyHoldings: 'id,accountId',
      moneyValuations: 'id,date,accountId,holdingId',
      moneyRates: 'id,date',
      moneyBudgets: 'id,period',
      moneyRecurring: 'id,accountId',
      moneyGoals: 'id,dreamId',
      moneyCompensation: 'id,effective',
      moneyPolicies: 'id,renewal',
      moneyTaxYears: 'id',
      moneyJournal: 'id,kind,date',
      moneyRollups: 'id,month,[subject+month]',
    })
    // Career Chronicle (Phase 5B). Additive typed stores only.
    this.version(20).stores(careerStores)
    // Inner Circle (Phase 5C). Additive typed stores only.
    this.version(21).stores(circleStores)
    // Life Admin (Phase 5D). Additive typed stores only.
    this.version(22).stores(adminStores)
    // Keepsakes (Phase 7B). One additive store.
    this.version(23).stores(keepsakeStores)
    // Life Wrapped (Phase 7C). Two additive stores.
    this.version(24).stores(yearbookStores)
  }
  get issueCards(): Table<IssueCard, string> {
    return this.table('issueCards')
  }
  get moneyRollups(): Table<Rollup, string> {
    return this.table('moneyRollups')
  }
  get envelopes(): Table<Envelope, string> {
    return this.table('envelopes')
  }
  get pictures(): Table<Picture, string> {
    return this.table('pictures')
  }
  rows<K extends Key>(key: K): Table<Row<K>, string> {
    return this.table(key)
  }
  async snapshot(): Promise<Data> {
    return this.transaction(
      'r',
      this.tables,
      async () =>
        Object.fromEntries(
          await Promise.all(
            keys.map(async (k) => [k, await this.rows(k).toArray()]),
          ),
        ) as Data,
    )
  }
}
