import { occurrenceWithin } from '../life/repository'
import { comparisonHeading } from './repository'
import type { Key, Row, WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import {
  editorialSummary,
  inRange,
  type ReportRange,
} from '../../core/phase-two-reporting'
import { aggregateScreenings, tickets } from '../cinema/screenings'
import { resurfacing } from '../memories/repository'
import type { z } from 'zod'
import type {
  editionSchema,
  reportSchema,
  sourceSchema,
} from '../../core/press-schema'

export type Edition = z.infer<typeof editionSchema>
export type Report = z.infer<typeof reportSchema>
export type Source = z.infer<typeof sourceSchema>
export type Metric = Report['metrics'][number]
type Dated =
  | 'reading'
  | 'watch'
  | 'memories'
  | 'learning'
  | 'vitalityEntries'
  | 'journal'
  | 'commonplace'
  | 'skillEvidence'
  | 'skillReviews'
  | 'attempts'
const belongs = (row: { arcId?: string }, range: ReportRange) =>
  !range.arcId || row.arcId === range.arcId
const dated = <K extends Dated>(db: WinterDB, key: K, range: ReportRange) =>
  db
    .rows(key)
    .where('date')
    .between(range.from, range.to, true, true)
    .filter(
      (row) => !range.arcId || ('arcId' in row && row.arcId === range.arcId),
    )
    .toArray()
const useful = <T>(rows: (T | undefined)[]): T[] =>
  rows.filter((row) => row !== undefined)
const unique = <T>(values: T[]) => [...new Set(values)]
const minutes = (rows: { minutes?: number }[]) =>
  !rows.length
    ? 0
    : rows.some((row) => row.minutes !== undefined)
      ? rows.reduce((sum, row) => sum + (row.minutes ?? 0), 0)
      : null
const m = (key: string, label: string, value: number | null): Metric => ({
  key,
  label,
  value,
})
export const ref = (
  kind: Source['kind'],
  id: string,
  title: string,
  extra: Partial<Source> = {},
): Source => ({
  kind,
  id,
  key: kind + ':' + id,
  title: title.trim().slice(0, 240) || 'Untitled record',
  ...extra,
})
const label = (count: number, singular: string, plural = singular + 's') =>
  count + ' ' + (count === 1 ? singular : plural)
export const departmentTitles: Record<Report['id'], string> = {
  numbers: 'The Month in Numbers',
  literary: 'The Literary Review',
  cinema: 'The Cinema Gazette',
  coding: 'The Coding Chronicle',
  intellectual: 'The Intellectual Times',
  vitality: 'The Vitality Desk',
  photographs: 'A Month in Photographs',
  arcs: 'The Arc Report',
  editorial: 'The Monthly Editorial',
  letters: 'Letters to Tomorrow',
  ideas: 'Ideas & Reflections',
  creativity: 'Creativity & Hobbies',
  money: 'The Treasury Desk',
  travel: 'Travel & Exploration',
  dreams: 'Before 30',
  life: 'Life & Milestones',
  historical: 'A Year Ago',
  back: 'The Back Page',
}
type Context = { db: WinterDB; range: ReportRange; zone: string }
type Payload = Pick<Report, 'metrics' | 'sources' | 'prose' | 'status' | 'note'>
const ready = (
  has: boolean,
  metrics: Metric[],
  sources: Source[],
  prose: string,
  note?: string,
): Payload => ({
  status: has ? 'recorded' : 'empty',
  metrics,
  sources,
  prose: has ? prose : 'No activity was recorded.',
  note,
})
const timeBounds = (range: ReportRange) =>
  [
    range.from < '0002-01-01'
      ? '0001-01-01'
      : new Date(Date.parse(range.from) - 86400000).toISOString().slice(0, 10),
    new Date(Date.parse(range.to) + 86400000).toISOString().slice(0, 10) +
      '\uffff',
  ] as const
async function instantRows<K extends Key>(
  db: WinterDB,
  key: K,
  index: string,
  range: ReportRange,
  zone: string,
) {
  const [start, end] = timeBounds(range)
  return db
    .rows(key)
    .where(index)
    .between(start, end, true, true)
    .filter((row) => {
      const instant = (row as unknown as Record<string, unknown>)[index]
      return (
        typeof instant === 'string' &&
        inRange(localDay(zone, new Date(instant)), range)
      )
    })
    .toArray()
}
async function literary({ db, range }: Context) {
  const [sessions, completed, started, goals] = await Promise.all([
    dated(db, 'reading', range),
    db
      .rows('books')
      .where('completed')
      .between(range.from, range.to, true, true)
      .toArray(),
    db
      .rows('books')
      .where('start')
      .between(range.from, range.to, true, true)
      .toArray(),
    db.rows('readingGoals').toArray(),
  ])
  const related = new Set(sessions.map((row) => row.bookId))
  const done = completed.filter(
    (row) => belongs(row, range) || related.has(row.id),
  )
  const beginnings = started.filter(
    (row) => belongs(row, range) || related.has(row.id),
  )
  const books = useful(
    await db
      .rows('books')
      .bulkGet(
        unique([
          ...related,
          ...done.map((row) => row.id),
          ...beginnings.map((row) => row.id),
        ]),
      ),
  )
  const pageRecords = sessions.filter((row) => row.pagesRecorded !== false)
  const pages = pageRecords.reduce((sum, row) => sum + row.pages, 0)
  const doneIds = new Set(done.map((row) => row.id))
  const newIds = new Set(beginnings.map((row) => row.id))
  return ready(
    !!books.length || !!sessions.length,
    [
      m(
        'pages',
        'Pages read',
        sessions.length && !pageRecords.length ? null : pages,
      ),
      m('books', 'Books completed', done.length),
      m('reads', 'Reading sessions', sessions.length),
      m('reading-time', 'Recorded reading minutes', minutes(sessions)),
      m(
        'chapters',
        'Distinct linked chapter records',
        unique(sessions.flatMap((row) => row.chapters)).length,
      ),
    ],
    books.map((row) =>
      ref('book', row.id, row.title, {
        date: doneIds.has(row.id) ? row.completed : undefined,
        detail: [
          row.author,
          doneIds.has(row.id)
            ? 'Completed'
            : newIds.has(row.id)
              ? 'Started'
              : 'Continued',
        ]
          .filter(Boolean)
          .join(' · '),
      }),
    ),
    'Library records show ' +
      label(pages, 'page') +
      ' read across ' +
      label(sessions.length, 'reading session') +
      '. ' +
      label(done.length, 'book') +
      ' had a completion date in the period.',
    goals
      .filter((row) => row.start <= range.to && row.end >= range.from)
      .map((row) => row.title + ' (' + row.target + ' target)')
      .join(' · ') || undefined,
  )
}
async function cinema({ db, range }: Context) {
  const sessions = await dated(db, 'watch', range)
  const stats = aggregateScreenings(sessions)
  const titles = useful(await db.rows('media').bulkGet([...stats.titles]))
  const screenings = tickets(titles, sessions).filter(
    (row) => inRange(row.date, range) && belongs({ arcId: row.arc }, range),
  )
  const awards = (
    await db
      .rows('cinemaAwards')
      .where('year')
      .between(
        Number(range.from.slice(0, 4)),
        Number(range.to.slice(0, 4)),
        true,
        true,
      )
      .toArray()
  ).filter((row) => titles.some((title) => row.mediaId === title.id))

  const done = sessions.filter((row) => row.outcome === 'completed')
  const uniqueDone = new Set(done.map((row) => row.mediaId))
  const movies = titles.filter(
    (row) =>
      (row.type === 'Movie' || row.type === 'Short film') &&
      uniqueDone.has(row.id),
  ).length
  const series = titles.filter(
    (row) =>
      ['TV series', 'Web series', 'Anime'].includes(row.type) &&
      uniqueDone.has(row.id),
  ).length
  const videos = titles.filter((row) => row.type === 'YouTube Video')
  const other = titles.filter(
    (row) => row.type === 'Documentary' || row.type === 'Other',
  )
  const videoIds = new Set(videos.map((row) => row.id))
  return ready(
    sessions.length > 0,
    [
      m('titles', 'Unique screened titles', stats.titles.size),
      m('screenings', 'Screenings', sessions.length),
      m('films', 'Films completed', movies),
      m('series', 'Series completed', series),
      m(
        'films-watched',
        'Films watched',
        titles.filter(
          (row) => row.type === 'Movie' || row.type === 'Short film',
        ).length,
      ),
      m(
        'series-watched',
        'Series watched',
        titles.filter((row) =>
          ['TV series', 'Web series', 'Anime'].includes(row.type),
        ).length,
      ),
      m('videos-watched', 'YouTube videos watched', videos.length),
      m(
        'videos-completed',
        'YouTube videos completed',
        videos.filter((row) => uniqueDone.has(row.id)).length,
      ),
      m(
        'video-viewings',
        'YouTube viewing sessions',
        sessions.filter((row) => videoIds.has(row.mediaId)).length,
      ),
      m('other-watched', 'Other media watched', other.length),
      m(
        'other-completed',
        'Other media completed',
        other.filter((row) => uniqueDone.has(row.id)).length,
      ),
      m('cycles', 'Completion cycles', done.length),
      m(
        'seasons',
        'Season completion sessions',
        sessions.filter((row) => row.outcome === 'season').length,
      ),
      m('episodes', 'Identified episodes', stats.episodes),
      m('episode-counts', 'Count-only episodes', stats.unassignedEpisodes),
      m(
        'partials',
        'Partial screenings',
        sessions.filter((row) => row.outcome === 'partial').length,
      ),
      m(
        'rewatches',
        'Rewatch screenings',
        sessions.filter((row) => row.rewatch).length,
      ),
      m('watch-time', 'Recorded viewing minutes', minutes(sessions)),
    ],
    [
      ...titles.map((row) =>
        ref(
          row.type === 'YouTube Video' ? 'video' : 'film',
          row.id,
          row.title,
          {
            detail: [
              row.type,
              row.videoCategory,
              row.rating !== undefined ? 'Rating ' + row.rating + '/10' : '',
              uniqueDone.has(row.id) ? 'Completed in this period' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          },
        ),
      ),
      ...screenings.map((row) =>
        ref('ticket', row.id, 'Admission ticket | ' + row.title.title, {
          date: row.date,
          detail: row.rewatch ? 'Return screening' : 'Completed screening',
        }),
      ),
      ...awards.map((row) =>
        ref('award', row.id, row.category, {
          detail:
            String(row.year) +
            ' annual award | ' +
            titles.find((title) => title.id === row.mediaId)!.title,
        }),
      ),
    ],
    label(sessions.length, 'screening') +
      ' covered ' +
      label(stats.titles.size, 'distinct title') +
      '. ' +
      label(done.length, 'completion cycle') +
      ' was recorded.'.replace('was', done.length === 1 ? 'was' : 'were'),
    'Identified episode totals exclude partial viewings and rewatches. Count-only records are shown separately.',
  )
}
async function intellectual({ db, range, zone }: Context) {
  const [learning, created, reviews, evidence] = await Promise.all([
    dated(db, 'learning', range),
    instantRows(db, 'skills', 'created', range, zone),
    dated(db, 'skillReviews', range),
    dated(db, 'skillEvidence', range),
  ])
  const sessions = learning.filter((row) => row.kind === 'session')
  const studied = unique(
    sessions.flatMap((row) => row.conceptIds ?? [row.skillId]),
  )
  const concepts = useful(
    await db
      .rows('skills')
      .bulkGet(
        unique([
          ...studied,
          ...created.filter((row) => belongs(row, range)).map((row) => row.id),
        ]),
      ),
  )
  const domains = useful(
    await db
      .rows('domains')
      .bulkGet(unique(concepts.map((row) => row.domainId))),
  )
  const domainNames = new Map(domains.map((row) => [row.id, row.name]))
  const mastered = new Set(
    learning.filter((row) => row.kind === 'mastery').map((row) => row.skillId),
  )
  const tripIds = unique(
    sessions.flatMap((row) => (row.expeditionId ? [row.expeditionId] : [])),
  )
  const trips = useful(await db.rows('expeditions').bulkGet(tripIds))
  return ready(
    !!(learning.length || concepts.length || reviews.length || evidence.length),
    [
      m(
        'concepts-created',
        'Concepts created',
        created.filter((row) => belongs(row, range)).length,
      ),
      m('concepts-studied', 'Concepts studied', studied.length),
      m(
        'domains',
        'Domains represented',
        unique(concepts.map((row) => row.domainId)).length,
      ),
      m(
        'mastery',
        'Mastery transitions',
        learning.filter((row) => row.kind !== 'session').length,
      ),
      m('study', 'Learning sessions', sessions.length),
      m('study-time', 'Recorded learning minutes', minutes(sessions)),
      m('reviews', 'Reviews recorded', reviews.length),
      m('evidence', 'New evidence items', evidence.length),
      m('expeditions', 'Expeditions with sessions', trips.length),
    ],
    concepts.map((row) =>
      ref('concept', row.id, row.name, {
        detail: [
          mastered.has(row.id)
            ? 'Mastery updated'
            : studied.includes(row.id)
              ? 'Studied'
              : 'Created',
          domainNames.get(row.domainId),
        ]
          .filter(Boolean)
          .join(' ? '),
      }),
    ),
    label(sessions.length, 'learning session') +
      ' covered ' +
      label(studied.length, 'concept') +
      '.',
    trips
      .map(
        (row) =>
          row.title +
          ' (' +
          row.checkpoints.filter((task) => task.complete).length +
          '/' +
          row.checkpoints.length +
          ' currently complete)',
      )
      .join(' · ') || undefined,
  )
}
async function vitality({ db, range }: Context) {
  const rows = await dated(db, 'vitalityEntries', range)
  const workouts = rows.filter(
    (row): row is Extract<Row<'vitalityEntries'>, { kind: 'workout' }> =>
      row.kind === 'workout' && !row.draft,
  )
  const sports = rows.filter((row) => row.kind === 'sport')
  return ready(
    workouts.length + sports.length > 0,
    [
      m('workouts', 'Workouts', workouts.length),
      m('sports', 'Sports sessions', sports.length),
      m(
        'activity-time',
        'Recorded activity minutes',
        minutes([...workouts, ...sports]),
      ),
    ],
    [],
    label(workouts.length, 'workout') +
      ' and ' +
      label(sports.length, 'sports session') +
      ' were recorded.',
  )
}
async function photographs({ db, range }: Context) {
  const rows = await db
    .rows('memories')
    .where('date')
    .between(range.from, range.to, true, true)
    .filter(
      (row) =>
        !range.arcId ||
        row.arcId === range.arcId ||
        row.galleryArcId === range.arcId,
    )
    .toArray()
  const eligible = await resurfacing(db, rows)
  const available = new Set(eligible.map((row) => row.id))
  const collections = await db
    .rows('photoCollections')
    .where('photos')
    .anyOf([...available])
    .distinct()
    .filter((row) => !row.hidden)
    .toArray()
  return ready(
    eligible.length > 0,
    [
      m('photos', 'Eligible photographs', eligible.length),
      m(
        'photo-days',
        'Days photographed',
        unique(eligible.map((row) => row.date)).length,
      ),
    ],
    [
      ...eligible.map((row) =>
        ref('photo', row.id, 'Photograph ' + row.date, {
          date: row.date,
          sensitive: true,
        }),
      ),
      ...collections.map((row) =>
        ref('collection', row.id, row.title, {
          sensitive: true,
          photoIds: row.photos.filter((id) => available.has(id)).slice(0, 60),
        }),
      ),
    ],
    label(eligible.length, 'eligible photograph') +
      ' across ' +
      label(unique(eligible.map((row) => row.date)).length, 'day') +
      '.',
  )
}
async function letters({ db, range, zone }: Context) {
  const [written, opened] = await Promise.all([
    db.envelopes
      .where('created')
      .between(...timeBounds(range), true, true)
      .toArray(),
    db.envelopes
      .where('opened')
      .between(...timeBounds(range), true, true)
      .toArray(),
  ])
  const matches = (row: { arcId?: string }, value: string) =>
    belongs(row, range) && inRange(localDay(zone, new Date(value)), range)
  const started = written.filter((row) => matches(row, row.created)).length
  const read = opened.filter((row) => row.opened && matches(row, row.opened))
  return ready(
    started + read.length > 0,
    [
      m('letter-written', 'Letters written', started),
      m('letter-opened', 'Letters opened', read.length),
    ],
    read.map((row) =>
      ref('openedLetter', row.id, 'Opened correspondence', {
        date: localDay(zone, new Date(row.opened!)),
        sensitive: true,
      }),
    ),
    label(started, 'letter') +
      ' written and ' +
      label(read.length, 'letter') +
      ' opened.',
  )
}
async function ideas({db,range,zone}:Context) {
  const rows = await instantRows(db, 'brainEntries', 'created', range, zone)
  const entries = rows.filter(row => belongs(row,range))
  return ready(entries.length > 0, [
    m('brain-notes','Notes and fragments captured',entries.filter(row => !['Idea','Decision'].includes(row.kind)).length),
    m('brain-ideas','Ideas captured',entries.filter(row => row.kind === 'Idea').length),
    m('brain-decisions','Decisions recorded',entries.filter(row => row.kind === 'Decision').length),
  ], [], label(entries.length,'entry','entries') + ' recorded in Second Brain.')
}

async function life({db,range}:Context) {
  const [opening,closing]=await Promise.all([
    db.rows('lifeEntries').where('beginDay').between(range.from,range.to,true,true).toArray(),
    db.rows('lifeEntries').where('endDay').between(range.from,range.to,true,true).toArray(),
  ])
  const selected = range.arcId ? opening.filter(row=>row.refs.some(ref=>ref.table==='arcs'&&ref.id===range.arcId)) : opening
  const starts=selected.filter(row=>occurrenceWithin(row.start,range.from,range.to))
  const milestones=starts.filter(row=>row.kind==='Milestone')
  const chapters=starts.filter(row=>row.kind==='Chapter')
  const endings=closing.filter(row=>row.kind==='Chapter'&&!row.ongoing&&occurrenceWithin(row.end,range.from,range.to)&&(!range.arcId||row.refs.some(ref=>ref.table==='arcs'&&ref.id===range.arcId)))
  return ready(!!(milestones.length||chapters.length||endings.length),[
    m('life-milestones','Life milestones recorded',milestones.length),
    m('life-chapters-start','Life chapters begun',chapters.length),
    m('life-chapters-end','Life chapters completed',endings.length),
  ],[],label(milestones.length,'dated milestone')+' in the reporting period.')
}

async function creativity({db,range}:Context) {
  const count=await db.rows('hobbySessions').where('date').between(range.from,range.to,true,true).filter(s=>!range.arcId||s.arcId===range.arcId).count()
  return ready(count>0,[m('creative-sessions','Hobby sessions',count)],[],label(count,'hobby session')+' recorded.')
}
// Opt-in and value-free: counts of documented records, never amounts, balances or payees.
async function money({db,range}:Context) {
  const records=await db.rows('moneyTransactions').where('[date+id]').between([range.from,''],[range.to,'\uffff'],true,true).filter(t=>t.status==='Posted'&&(!range.arcId||t.arcId===range.arcId)).count()
  const budgets=await db.rows('moneyBudgets').where('period').between(range.from.slice(0,7),range.to.slice(0,7),true,true).count()
  return ready(records>0,[m('money-records','Financial records kept',records),m('money-budgets','Monthly plans made',budgets)],[],label(records,'financial record')+' kept this period.')
}
async function travel({db,range}:Context) {
  const trips=await db.rows('journeys').where('days').between(range.from,range.to,true,true).distinct().filter(j=>!range.arcId||j.arcId===range.arcId).toArray()
  const days=new Set(trips.flatMap(j=>j.days.filter(d=>d>=range.from&&d<=range.to)))
  return ready(days.size>0,[m('travel-days','Documented travel days',days.size)],[],label(days.size,'day')+' of travel recorded.')
}

async function dreams({db,range}:Context) {
  const count = await db.rows('dreams').where('completed').between(range.from,range.to,true,true)
    .filter(d => !d.loved && d.status === 'Fulfilled' && (!range.arcId || d.refs.some(r=>r.table==='arcs' && r.id===range.arcId))).count()
  return ready(count > 0,[m('dreams-fulfilled','Dreams fulfilled',count)],[],label(count,'dream')+' became reality this period.')
}

const registry: Partial<
  Record<Report['id'], (context: Context) => Promise<Payload>>
> = { literary, cinema, intellectual, vitality, photographs, letters, ideas, life, dreams, travel, creativity, money }

export async function collect(
  db: WinterDB,
  range: ReportRange,
  zone: string,
  comparison?: ReportRange,
  through?: string,
): Promise<Report[]> {
  const requested = range
  if (through && through < range.to) range = { ...range, to: through }
  const context = { db, range, zone }
  const elapsed = range.from <= range.to
  const shared = elapsed ? editorialSummary(db, range) : undefined
  const providers = {
    ...registry,
    coding: async () => {
      const { practice } = (await shared)!
      const attempts = await dated(db, 'attempts', range)
      const problems = useful(
        await db
          .rows('problems')
          .bulkGet(unique(attempts.map((row) => row.problemId))),
      )
      const patternRows = useful(
        await db.rows('patterns').bulkGet(Object.keys(practice.patterns)),
      )
      const names = new Map(patternRows.map((row) => [row.id, row.title]))
      return ready(
        !!(
          practice.attempts ||
          practice.legacyAggregate ||
          practice.legacyDetailed ||
          practice.contests.length
        ),
        [
          m('solves', 'Unique identified solves', practice.unique),
          m('new-solves', 'Newly solved problems', practice.newlySolved),
          m('attempts', 'Identified attempts', practice.attempts),
          m('resolves', 'Re-solves', practice.resolves),
          m('upsolves', 'Upsolves', practice.upsolved),
          m('legacy', 'Legacy aggregate problems', practice.legacyAggregate),
          m('named-legacy', 'Legacy named entries', practice.legacyDetailed),
          m(
            'practice-time',
            'Recorded practice minutes',
            practice.minutes ?? (practice.attempts ? null : 0),
          ),
          m('contests', 'Contest participations', practice.contests.length),
          m('revision', 'Revision attempts', practice.revisions),
        ],
        [
          ...problems.map((row) =>
            ref('problem', row.id, row.title, { detail: row.platform }),
          ),
          ...practice.contests.map((row) =>
            ref('contest', row.id, row.platform + ' contest', {
              date: row.date.slice(0, 10),
              detail:
                row.before !== undefined && row.after !== undefined
                  ? 'Rating ' + row.before + ' to ' + row.after
                  : undefined,
            }),
          ),
        ],
        label(practice.unique, 'identified problem') +
          ' solved across ' +
          label(practice.attempts, 'attempt') +
          '. Legacy aggregate practice remains separate.',
        [
          Object.entries(practice.patterns)
            .map(([id, count]) => (names.get(id) ?? 'Pattern') + ' ' + count)
            .join(', '),
          Object.entries(practice.difficulty)
            .map(([key, count]) => key + ' ' + count)
            .join(', '),
          practice.roadmaps
            .map((row) => 'Roadmap ' + row.done + '/' + row.total)
            .join(', '),
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      )
    },
    arcs: async () => {
      const value = (await shared)!
      const rows = await db
        .rows('arcs')
        .where('start')
        .belowOrEqual(range.to)
        .filter(
          (row) =>
            belongs({ arcId: row.id }, range) &&
            (!row.end || row.end >= range.from),
        )
        .toArray()
      return ready(
        !!rows.length,
        [
          m('arcs-start', 'Arcs started', value.starts.length),
          m('arcs-close', 'Arcs completed', value.completions.length),
          m('milestones', 'Selected arc milestones', value.milestones.length),
        ],
        [
          ...rows.map((row) =>
            ref('arc', row.id, row.name, {
              date: row.start,
              detail: row.goals
                ?.map(
                  (item) =>
                    item.label +
                    (item.target === undefined
                      ? ''
                      : ' (target ' + item.target + ')'),
                )
                .join(' · '),
            }),
          ),
          ...value.milestones.map((row) =>
            ref('milestone', row.id, row.title, { date: row.date }),
          ),
        ],
        label(value.starts.length, 'arc') +
          ' started and ' +
          label(value.completions.length, 'arc') +
          ' closed.',
      )
    },
    editorial: async () => {
      const value = (await shared)!
      return ready(
        value.journalCount > 0,
        [m('journal', 'Journal entries', value.journalCount)],
        [],
        label(value.journalCount, 'journal entry', 'journal entries') +
          ' recorded.',
      )
    },
  }
  const reports = await Promise.all(
    (Object.keys(providers) as (keyof typeof providers)[]).map(async (id) => {
      try {
        return {
          id,
          title: departmentTitles[id],
          version: 1 as const,
          ...(elapsed
            ? await providers[id]!(context)
            : ready(false, [], [], '')),
        }
      } catch {
        return {
          id,
          title: departmentTitles[id],
          version: 1 as const,
          status: 'unavailable' as const,
          metrics: [],
          sources: [],
          prose: 'This department could not be prepared.',
        }
      }
    }),
  )
  if (comparison) {
    const previous = await collect(db, comparison, zone, undefined, through)
    const figures = [
      'pages',
      'titles',
      'solves',
      'study',
      'photos',
      'arcs-start',
      'journal',
    ]
    const groups = previous
      .flatMap((report) => (report.status === 'recorded' ? report.metrics : []))
      .filter((row) => figures.includes(row.key))
    reports.push({
      id: 'historical',
      title: comparisonHeading(requested, comparison),
      version: 1,
      ...ready(
        groups.length > 0,
        groups.map((row) => ({
          ...row,
          key: 'comparison-' + row.key,
          label: row.label + ' in comparison period',
        })),
        [],
        comparison.from +
          ' to ' +
          comparison.to +
          '. Figures appear only where the earlier department has recorded activity.',
        'Comparison figures use the same measure as the current report.',
      ),
    })
  }
  return reports
}

export async function privateChoices(
  db: WinterDB,
  range: ReportRange,
  kind: string,
  zone: string,
  page: number,
  through?: string,
) {
  if (through && kind !== 'photo' && through < range.to)
    range = { ...range, to: through }
  if (kind !== 'photo' && range.from > range.to) return []
  const start = page * 20
  if (kind === 'lifeExcerpt') {
    const rows = await db.rows('lifeEntries').where('beginDay').between(range.from,range.to,true,true)
      .filter(row=>row.kind!=='Chapter'&&row.kind!=='Place'&&occurrenceWithin(row.start,range.from,range.to)&&(!range.arcId||row.refs.some(ref=>ref.table==='arcs'&&ref.id===range.arcId)))
      .offset(start).limit(21).toArray()
    return rows.map(row=>ref('lifeExcerpt',row.id,row.title,{sensitive:true,date:row.start?.length===10?row.start:undefined}))
  }
  if (kind === 'brainExcerpt') {
    const rows = (await instantRows(db,'brainEntries','created',range,zone))
      .filter(row => belongs(row,range) && !row.archived).slice(start,start+21)
    return rows.map(row => ref('brainExcerpt',row.id,row.title || row.kind,{
      sensitive:true, date:localDay(zone,new Date(row.created)),
    }))
  }
  if (kind === 'journal')
    return (
      await db
        .rows('journal')
        .where('date')
        .between(range.from, range.to, true, true)
        .filter((row) => belongs(row, range) && !!row.notes)
        .offset(start)
        .limit(21)
        .toArray()
    ).map((row) =>
      ref('journal', row.id, row.moment || 'Journal entry ' + row.date, {
        date: row.date,
        detail: row.notes?.slice(0, 500),
        sensitive: true,
      }),
    )
  if (kind === 'commonplace') {
    const bookIds = range.arcId
      ? new Set((await dated(db, 'reading', range)).map((row) => row.bookId))
      : undefined
    return (
      await db
        .rows('commonplace')
        .where('date')
        .between(range.from, range.to, true, true)
        .filter((row) => !bookIds || bookIds.has(row.bookId))
        .offset(start)
        .limit(21)
        .toArray()
    ).map((row) =>
      ref('commonplace', row.id, row.kind + ' · ' + row.date, {
        date: row.date,
        detail: row.text.slice(0, 500),
        sensitive: true,
      }),
    )
  }
  if (range.arcId && (kind === 'interview' || kind === 'prediction')) return []
  if (kind === 'openedLetter') {
    const eligible = await db.envelopes
      .where('opened')
      .between(...timeBounds(range), true, true)
      .filter(
        (row) =>
          belongs(row, range) &&
          !!row.opened &&
          inRange(localDay(zone, new Date(row.opened)), range),
      )
      .offset(start)
      .limit(21)
      .toArray()
    return eligible.map((row) =>
      ref(
        'openedLetter',
        row.id,
        'Opened letter · ' + localDay(zone, new Date(row.opened!)),
        { sensitive: true },
      ),
    )
  }
  if (kind === 'photo')
    return (
      await db
        .rows('memories')
        .orderBy('date')
        .reverse()
        .offset(start)
        .limit(21)
        .toArray()
    ).map((row) =>
      ref('photo', row.id, 'Photograph ' + row.date, {
        date: row.date,
        sensitive: true,
        historical:
          !inRange(row.date, range) ||
          !belongs({ arcId: row.arcId ?? row.galleryArcId }, range),
      }),
    )
  if (kind === 'interview')
    return (
      await db
        .rows('interviews')
        .where('date')
        .between(range.from, range.to, true, true)
        .offset(start)
        .limit(21)
        .toArray()
    ).map((row) =>
      ref('interview', row.id, 'Interview ' + row.date, {
        date: row.date,
        sensitive: true,
      }),
    )
  if (kind === 'prediction')
    return (
      await db
        .rows('predictions')
        .where('review')
        .between(range.from, range.to, true, true)
        .filter((row) => !!row.outcome)
        .offset(start)
        .limit(21)
        .toArray()
    ).map((row) =>
      ref('prediction', row.id, row.title, {
        date: row.review,
        detail: row.outcome?.slice(0, 500),
        sensitive: true,
      }),
    )
  if (kind === 'review' || kind === 'videoTakeaway')
    return useful(
      await db
        .rows('media')
        .bulkGet(
          unique((await dated(db, 'watch', range)).map((row) => row.mediaId)),
        ),
    )
      .filter((row) =>
        kind === 'review'
          ? row.review
          : row.type === 'YouTube Video' && row.takeaways,
      )
      .slice(start, start + 21)
      .map((row) =>
        ref(kind, row.id, row.title, {
          detail: (kind === 'review' ? row.review : row.takeaways)?.slice(
            0,
            500,
          ),
          sensitive: true,
        }),
      )
  if (kind === 'health') {
    const rows = await db
      .rows('weight')
      .where('date')
      .between(range.from, range.to, true, true)
      .filter((row) => belongs(row, range))
      .offset(start)
      .limit(21)
      .toArray()
    return rows.map((row) =>
      ref('health', row.id, 'Weight · ' + row.date, {
        date: row.date,
        detail: row.kg + ' kg',
        sensitive: true,
      }),
    )
  }
  return []
}
export async function explicitExcerpt(
  db: WinterDB,
  source: Source,
): Promise<Source> {
  if (source.kind === 'lifeExcerpt') {
    const row=await db.rows('lifeEntries').get(source.id)
    if(!row||row.kind==='Place'||row.kind==='Chapter')throw Error('This entry is unavailable.')
    return {...source,detail:row.body.slice(0,500),sensitive:true}
  }
  if (source.kind === 'brainExcerpt') {
    const row=await db.rows('brainEntries').get(source.id)
    if (!row || row.archived) throw Error('The entry is unavailable.')
    return {...source, detail:row.body.slice(0,500), sensitive:true}
  }
  if (source.kind === 'openedLetter') {
    const details = await db.transaction(
      'r',
      ['envelopes', 'letters'],
      async () => {
        const envelope = await db.envelopes.get(source.id)
        if (!envelope?.opened)
          throw Error('Only opened correspondence can be selected.')
        const letter = await db.rows('letters').get(source.id)
        if (!letter?.opened) throw Error('The opened letter is unavailable.')
        return letter.body.slice(0, 500)
      },
    )
    return { ...source, sensitive: true, detail: details }
  }
  if (source.kind === 'interview') {
    const row = await db.rows('interviews').get(source.id)
    return {
      ...source,
      sensitive: true,
      detail: row?.answers
        .map((item) => item.question + ' ' + item.answer)
        .join('\n')
        .slice(0, 500),
    }
  }
  return { ...source, sensitive: true }
}

export function sourceHref(source: Source) {
  const paths: Partial<Record<Source['kind'], string>> = {
    book: '/atlas/library/book/',
    lifeExcerpt: '/atlas/chapters/entry/',
    brainExcerpt: '/atlas/second-brain/note/',
    film: '/atlas/cinema/title/',
    video: '/atlas/cinema/title/',
    videoTakeaway: '/atlas/cinema/title/',
    problem: '/atlas/dsa/problem/',
    contest: '/atlas/dsa/contests/',
    concept: '/atlas/skills/concepts/',
    photo: '/atlas/memories/photo/',
    collection: '/atlas/memories/collection/',
    arc: '/atlas/arcs/arc/',
    journal: '/atlas/arcs/journal/journal/',
    openedLetter: '/atlas/time-capsule/letter/',
    interview: '/atlas/time-capsule/interviews/',
    prediction: '/atlas/time-capsule/predictions/',
  }
  const front = paths[source.kind]
  return front ? front + encodeURIComponent(source.id) : undefined
}
