import type { Row, WinterDB } from '../../core/database'
import { calendarWorlds } from '../../core/calendar-schema'
import { historicalBounds } from '../../core/life-schema'
import { resurfacing } from '../memories/repository'
import { occurrences, within, type Range } from './dates'

export const calendarRoot = '/atlas/calendar'
export const worlds = calendarWorlds
export type WorldName = (typeof worlds)[number]
type Source =
  | 'books'
  | 'reading'
  | 'watch'
  | 'media'
  | 'memories'
  | 'vitalityEntries'
  | 'learning'
  | 'attempts'
  | 'practiceContests'
  | 'arcs'
  | 'journal'
  | 'brainEntries'
  | 'lifeEntries'
  | 'letters'
  | 'pressEditions'
  | 'hobbies' | 'creativeProjects' | 'experiments' | 'hobbySessions'
  | 'circlePeople' | 'circleOccasions'
  | 'adminAppointments' | 'adminInbox' | 'adminCases' | 'adminDocuments' | 'adminWarranties' | 'adminMemberships' | 'adminResidences' | 'adminPossessions' | 'adminRuns'
  | 'careerCredentials' | 'careerOpportunities' | 'careerReviews' | 'careerAchievements' | 'careerExperiences' | 'careerJournal'
  | 'moneyRecurring' | 'moneyJournal' | 'moneyPolicies'
  | 'journeys'
  | 'dreams'
  | 'calendarEvents'
export type Event = {
  key: string
  source: { table: Source; id: string }
  world: WorldName
  date: string
  category: string
  title: string
  href: string
  arc?: string
  chapters?: string[]
  instant?: string
  time?: string
  status?: Row<'calendarEvents'>['status']
  favorite?: boolean
}
type Projection = {
  db: WinterDB
  range: Range
  zone: string
  resurfacing?: boolean
  worlds?: readonly WorldName[]
}
type Route = [Source, WorldName, string]
type Entry = { id: string; arcId?: string }

export function event(
  route: Route,
  row: Entry,
  date: string,
  category: string,
  target = row.id,
  extras: Partial<
    Pick<
      Event,
      'instant' | 'time' | 'title' | 'status' | 'chapters' | 'favorite'
    >
  > = {},
): Event {
  const [table, world, url] = route
  return {
    key: [table, row.id, category, date].join(':'),
    source: { table, id: row.id },
    world,
    date,
    category,
    title: category,
    href: url.includes('{id}')
      ? url.replace('{id}', encodeURIComponent(target))
      : url,
    arc: row.arcId,
    ...extras,
  }
}

export async function project({
  db,
  range,
  zone,
  resurfacing: incidental,
  worlds: selected,
}: Projection) {
  if (range.from > range.to) return []
  const read = <T extends Source>(
    table: T,
    index = 'date',
    from = range.from,
    to = range.to,
  ) => db.rows(table).where(index).between(from, to, true, true).toArray()
  // Offset padding keeps timestamp queries indexed while local-day checks set the actual boundary.
  const timestamps = <T extends Source>(table: T, index: string) => {
    const offset = (day: string, days: number) =>
      new Date(Date.parse(day) + days * 86400000).toISOString()
    return read(table, index, offset(range.from, -1), offset(range.to, 2))
  }
  const formatter = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const timed = (
    route: Route,
    row: Entry,
    instant: string,
    category: string,
    target = row.id,
    favorite?: boolean,
  ) => {
    const parts = new Map(
      formatter
        .formatToParts(new Date(instant))
        .map((part) => [part.type, part.value]),
    )
    return event(
      route,
      row,
      [parts.get('year'), parts.get('month'), parts.get('day')].join('-'),
      category,
      target,
      { instant, favorite },
    )
  }
  const providers: Record<WorldName, () => Promise<Event[]>> = {
    // Privacy-safe financial dates: generic titles only, never amounts, payees or account names.
    // Inner Circle: birthdays and occasions as generic labels ("Birthday", "Anniversary"). A name
    // appears only where the owner chose it for a person who is not private. Never resurfaced.
    // Life Admin: always generic ("Appointment", "Document expiry", "Follow-up"). Never a document
    // name, organization, location or note. Never resurfaced.
    'Life Admin': async () => {
      if (incidental) return []
      const { calendarEvents } = await import('../admin/repository')
      return (await calendarEvents(db, range.from, range.to)).map((e) => event([e.table, 'Life Admin', '/atlas/admin/' + e.path + '/{id}'], { id: e.id }, e.date, e.label))
    },
    'Inner Circle': async () => {
      if (incidental) return []
      const { calendarEvents } = await import('../circle/repository')
      return (await calendarEvents(db, range.from, range.to)).map((e) =>
        event([e.table, 'Inner Circle', e.table === 'circlePeople' ? '/atlas/circle/people/{id}' : '/atlas/circle/occasions/{id}'], { id: e.id }, e.date, e.label))
    },
    // Career dates use generic categories only: never titles, organizations or outcomes.
    Career: async () => {
      if (incidental) return []
      const { calendarDates } = await import('../career/repository')
      const events: Event[] = []
      const add = (key: 'careerCredentials' | 'careerOpportunities' | 'careerReviews' | 'careerAchievements' | 'careerExperiences' | 'careerJournal', rows: { id: string }[]) => {
        for (const r of rows) for (const [d, label] of calendarDates(key, r as never)) if (d >= range.from && d <= range.to) events.push(event([key, 'Career', '/atlas/career/' + key.slice(6).toLowerCase() + '/{id}'], r, d, label))
      }
      add('careerCredentials', await read('careerCredentials', 'expires'))
      add('careerReviews', await read('careerReviews'))
      add('careerAchievements', await read('careerAchievements'))
      add('careerJournal', await read('careerJournal'))
      add('careerExperiences', await db.rows('careerExperiences').toArray())
      add('careerOpportunities', await db.rows('careerOpportunities').where('status').noneOf(['Accepted', 'Declined', 'Not selected', 'Withdrawn', 'Closed']).toArray())
      return events
    },
    MoneyOS: async () => {
      if (incidental) return []
      const { occurrences } = await import('../money/analysis')
      const path = '/atlas/money/'
      const events: Event[] = []
      for (const r of await db.rows('moneyRecurring').toArray()) if (r.active) for (const d of occurrences(r, range.from, range.to)) events.push(event(['moneyRecurring', 'MoneyOS', path + 'plans'], r, d, r.direction === 'Incoming' ? 'Expected income' : 'Payment due'))
      for (const r of await read('moneyJournal')) events.push(event(['moneyJournal', 'MoneyOS', path + 'journal/{id}'], r, r.date, r.kind === 'First salary' ? 'First salary' : 'Financial milestone'))
      for (const r of await read('moneyPolicies', 'renewal')) if (r.active) events.push(event(['moneyPolicies', 'MoneyOS', path + 'tax'], r, r.renewal!, 'Policy renewal'))
      return events
    },
    Playground: async () => {
      if (incidental) return []
      const path='/atlas/playground/'
      const events=(await read('hobbySessions')).map(r=>event(['hobbySessions','Playground',path+'hobbySessions/{id}'],r,r.date,'Hobby session'))
      for(const r of await read('hobbies','discovered')) if(r.discovered?.length===10) events.push(event(['hobbies','Playground',path+'hobbies/{id}'],r,r.discovered,'Hobby discovered'))
      for(const key of ['creativeProjects','experiments'] as const){
        for(const r of await db.rows(key).where('days').between(range.from,range.to,true,true).distinct().toArray()){
          for(const d of r.days) if(d>=range.from&&d<=range.to) events.push(event([key,'Playground',path+key+'/{id}'],r,d,key==='experiments'?'Experiment':r.entries.some(e=>e.kind==='Milestone'&&e.date===d)?'Creative milestone':'Creative project'))
        }
      }
      return events
    },
    Explorer: async () => {
      if (incidental) return []
      const trips=await db.rows('journeys').where('days').between(range.from,range.to,true,true).distinct().toArray()
      return trips.flatMap(j=>j.days.filter(d=>d>=range.from&&d<=range.to).map(d=>event(['journeys','Explorer','/atlas/explorer/journey/{id}'],j,d,j.stops.some(s=>s.date===d)?'Travel visit':'Journey')))
    },
    'Before 30': async () => {
      if (incidental) return []
      const route: Route = ['dreams','Before 30','/atlas/before-30/edit/{id}']
      const [targets, done] = await Promise.all([read('dreams','target'),read('dreams','completed')])
      return [
        ...targets.filter(d => !d.loved && !['Fulfilled','Outgrown'].includes(d.status)).map(d => event(route,d,d.target!,'Dream target')),
        ...done.filter(d => !d.loved && d.status === 'Fulfilled').map(d => event(route,d,d.completed!,'Dream fulfilled')),
      ]
    },
    Library: async () => {
      const [sessions, books] = await Promise.all([
        read('reading'),
        read('books', 'completed'),
      ])
      return [
        ...sessions.map((row) =>
          event(
            ['reading', 'Library', '/atlas/library/book/{id}'],
            row,
            row.date,
            'Reading session',
            row.bookId,
          ),
        ),
        ...books.map((row) =>
          event(
            ['books', 'Library', '/atlas/library/book/{id}'],
            row,
            row.completed!,
            'Book completed',
          ),
        ),
      ]
    },
    Cinema: async () => {
      const [sessions, titles] = await Promise.all([
        read('watch'),
        read('media', 'completed'),
      ])
      const media = await db
        .rows('media')
        .bulkGet([...new Set(sessions.map((row) => row.mediaId))])
      const types = new Map(
        media.flatMap((row) => (row ? [[row.id, row.type] as const] : [])),
      )
      return [
        ...sessions.map((row) =>
          event(
            ['watch', 'Cinema', '/atlas/cinema/title/{id}'],
            row,
            row.date,
            (types.get(row.mediaId) ?? 'Cinema') + ' screening',
            row.mediaId,
          ),
        ),
        ...titles.map((row) =>
          event(
            ['media', 'Cinema', '/atlas/cinema/title/{id}'],
            row,
            row.completed!,
            'Title completed',
          ),
        ),
      ]
    },
    'Memory Lane': async () =>
      (await resurfacing(db, await read('memories'))).map((row) =>
        event(
          ['memories', 'Memory Lane', '/atlas/memories/photo/{id}'],
          row,
          row.date,
          'Photograph',
          row.id,
          { favorite: row.favorite },
        ),
      ),
    Vitality: async () =>
      (await read('vitalityEntries'))
        .filter((row) => row.kind === 'sport' || row.kind === 'workout')
        .map((row) =>
          event(
            [
              'vitalityEntries',
              'Vitality',
              row.kind === 'sport'
                ? '/atlas/vitality/sports'
                : '/atlas/vitality/training',
            ],
            row,
            row.date,
            row.kind === 'sport' ? 'Sport' : 'Workout',
          ),
        ),
    Skills: async () =>
      (await read('learning')).map((row) =>
        event(
          [
            'learning',
            'Skills',
            row.kind === 'mastery'
              ? '/atlas/skills/concepts/{id}'
              : '/atlas/skills/journal/{id}',
          ],
          row,
          row.date,
          row.kind === 'mastery' ? 'Mastery transition' : 'Learning session',
          row.kind === 'mastery' ? row.skillId : row.id,
        ),
      ),
    Workshop: async () => {
      const [attempts, contests] = await Promise.all([
        read('attempts'),
        read('practiceContests', 'start'),
      ])
      return [
        ...attempts.map((row) =>
          event(
            ['attempts', 'Workshop', '/atlas/dsa/attempt/{id}'],
            row,
            row.date,
            'Practice attempt',
          ),
        ),
        ...contests.map((row) =>
          event(
            ['practiceContests', 'Workshop', '/atlas/dsa/contests'],
            row,
            row.start,
            'Contest',
          ),
        ),
      ]
    },
    Arcs: async () => {
      const [starts, ends, active] = await Promise.all([
        read('arcs', 'start'),
        read('arcs', 'end'),
        db.rows('arcs').where('start').belowOrEqual(range.to).toArray(),
      ])
      const route: Route = ['arcs', 'Arcs', '/atlas/arcs/arc/{id}']
      return [
        ...starts.map((row) =>
          event(route, { ...row, arcId: row.id }, row.start, 'Arc started'),
        ),
        ...ends.map((row) =>
          event(route, { ...row, arcId: row.id }, row.end!, 'Arc closed'),
        ),
        ...active.flatMap((row) =>
          (row.milestones ?? []).flatMap((item) =>
            within(item.date, range)
              ? [
                  {
                    ...event(
                      route,
                      { id: row.id, arcId: row.id },
                      item.date,
                      'Arc milestone',
                    ),
                    key: 'arc-milestone:' + row.id + ':' + item.id,
                  },
                ]
              : [],
          ),
        ),
      ]
    },
    Journal: async () =>
      incidental
        ? []
        : (await read('journal')).map((row) =>
            event(
              ['journal', 'Journal', '/atlas/arcs/journal/journal/{id}'],
              row,
              row.date,
              'Journal entry',
            ),
          ),
    'Second Brain': async () => {
      const lower = new Date(Date.parse(range.from) - 86400000).toISOString()
      const [created, updated] = await Promise.all([
        timestamps('brainEntries', 'created'),
        db
          .rows('brainEntries')
          .where('updated')
          .aboveOrEqual(lower)
          .filter((row) => !!row.reviews?.some((review) => review.at >= lower))
          .toArray(),
      ])
      const allowed = (row: Row<'brainEntries'>) =>
        !row.archived && !row.excluded && row.kind !== 'Decision'
      const route: Route = [
        'brainEntries',
        'Second Brain',
        '/atlas/second-brain/note/{id}',
      ]
      return [
        ...created
          .filter(allowed)
          .map((row) =>
            timed(
              route,
              row,
              row.created,
              row.kind === 'Idea' ? 'Idea captured' : 'Note created',
            ),
          ),
        ...updated
          .filter(allowed)
          .flatMap((row) =>
            (row.reviews ?? []).map((review) =>
              timed(route, row, review.at, 'Review recorded'),
            ),
          ),
      ]
    },
    'Life in Chapters': async () =>
      (await read('lifeEntries', 'beginDay')).flatMap((row) => {
        if (
          !row.start ||
          !['Milestone', 'Story'].includes(row.kind) ||
          (incidental && !row.favorite)
        )
          return []
        return [
          event(
            ['lifeEntries', 'Life in Chapters', '/atlas/chapters/entry/{id}'],
            row,
            row.start,
            row.first ? 'First experience' : row.kind,
            row.id,
            { chapters: row.chapters, favorite: row.favorite },
          ),
        ]
      }),
    'Time Capsule': async () =>
      incidental
        ? []
        : (
            await db.envelopes
              .where('opened')
              .between(
                new Date(Date.parse(range.from) - 86400000).toISOString(),
                new Date(Date.parse(range.to) + 172800000).toISOString(),
                true,
                true,
              )
              .toArray()
          ).map((row) =>
            timed(
              ['letters', 'Time Capsule', '/atlas/time-capsule/letter/{id}'],
              row,
              row.opened!,
              'Letter opened',
            ),
          ),
    'Atlas Press': async () =>
      (await timestamps('pressEditions', 'published')).map((row) =>
        timed(
          ['pressEditions', 'Atlas Press', '/atlas/press/issue/{id}'],
          row,
          row.published!,
          'Newspaper published',
        ),
      ),
    'Personal calendar': async () => {
      if (incidental) return []
      const [dated, recurring, completed] = await Promise.all([
        read('calendarEvents'),
        db
          .rows('calendarEvents')
          .where('recurrence')
          .anyOf('Weekly', 'Monthly', 'Annual')
          .filter(
            (row) =>
              row.date < range.from && (!row.until || row.until >= range.from),
          )
          .toArray(),
        read('calendarEvents', 'completed'),
      ])
      const route: Route = [
        'calendarEvents',
        'Personal calendar',
        calendarRoot + '/event/{id}',
      ]
      return [
        ...new Map(
          [...dated, ...recurring, ...completed].map((row) => [row.id, row]),
        ).values(),
      ].flatMap((row) => {
        const extras = { status: row.status }
        if (row.status === 'Completed' && row.completed) {
          const intended =
            row.date === row.completed
              ? []
              : [
                  event(
                    route,
                    row,
                    row.date,
                    row.kind + ' originally planned',
                    row.id,
                    { status: 'Planned', time: row.time },
                  ),
                ]
          return [
            ...intended,
            event(route, row, row.completed, row.kind, row.id, extras),
          ]
        }
        return occurrences(row, range).map((day) =>
          event(route, row, day, row.kind, row.id, {
            ...extras,
            time: row.time,
          }),
        )
      })
    },
  }
  const hidden = incidental
    ? (await db.rows('settings').get('preferences'))?.calendarHidden
    : undefined
  const results = await Promise.all(
    (selected ?? worlds)
      .filter((name) => !hidden?.includes(name))
      .map((name) => providers[name]()),
  )
  return [
    ...new Map(
      results
        .flat()
        .filter((row) =>
          row.date.length === 10
            ? within(row.date, range)
            : historicalBounds(row.date).from >= range.from &&
              historicalBounds(row.date).to <= range.to,
        )
        .map((row) => [row.key, row]),
    ).values(),
  ].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.instant ?? '').localeCompare(b.instant ?? '') ||
      a.category.localeCompare(b.category),
  )
}
