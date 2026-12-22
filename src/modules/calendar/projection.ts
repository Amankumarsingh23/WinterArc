import { journeyEvents } from '../../core/reading-events'
import type { Key, Row, WinterDB } from '../../core/database'
import { calendarWorlds } from '../../core/calendar-schema'
import { historicalBounds } from '../../core/life-schema'
import { resurfacing } from '../memories/repository'
import { occurrences, within, type Range } from './dates'
import {
  occurrenceOf,
  precisionOf,
  privacyOf,
  type Occurrence,
  type Precision,
  type Privacy,
} from './semantics'

export const calendarRoot = '/atlas/calendar'
export const worlds = calendarWorlds
export type WorldName = (typeof worlds)[number]
export type { Occurrence, Precision, Privacy }
type Source =
  | 'books'
  | 'reading'
  | 'commonplace'
  | 'watch'
  | 'media'
  | 'memories'
  | 'photoCollections'
  | 'vitalityEntries'
  | 'weight'
  | 'learning'
  | 'skillEvidence'
  | 'skillReviews'
  | 'attempts'
  | 'dsa'
  | 'practiceContests'
  | 'arcs'
  | 'journal'
  | 'activities'
  | 'brainEntries'
  | 'lifeEntries'
  | 'letters'
  | 'interviews'
  | 'pressEditions'
  | 'hobbies' | 'creativeProjects' | 'experiments' | 'hobbySessions'
  | 'circlePeople' | 'circleOccasions' | 'circleMoments' | 'circleShared' | 'circleGratitude' | 'circleHeritage'
  | 'adminAppointments' | 'adminInbox' | 'adminCases' | 'adminDocuments' | 'adminWarranties' | 'adminMemberships' | 'adminResidences' | 'adminPossessions' | 'adminRuns' | 'adminService'
  | 'careerCredentials' | 'careerOpportunities' | 'careerReviews' | 'careerAchievements' | 'careerExperiences' | 'careerJournal'
  | 'moneyRecurring' | 'moneyJournal' | 'moneyPolicies' | 'moneyTransactions'
  | 'journeys'
  | 'dreams'
  | 'calendarEvents'
/**
 * A projected temporal event (contract version 2). Every field added in Phase 6A is additive, so
 * version 1 consumers keep working.
 *
 * Identity: `key` is `table:recordId:category:date`, so one record can contribute several roles
 * (a session and a completion) and a recurring record one event per occurrence date. It never
 * depends on a display title. Two separate records on the same date (a rewatch, a second reading
 * session) are separate events because their record IDs differ. Grouped financial days use
 * `moneyTransactions:day:<date>`.
 */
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
  /** Actual activity, a plan or due date, or an informational occasion. */
  occurrence: Occurrence
  /** Day, month or year: an approximate date is never placed on an invented day. */
  precision: Precision
  privacy: Privacy
  /** Safe display metadata. Present only in deliberate exploration and never for personal or sensitive events. */
  detail?: string
  /** Recorded minutes, when the source record holds them. */
  minutes?: number
  /** Number of canonical records summarised by a grouped event. */
  count?: number
}
/**
 * `incidental` is memory resurfacing (On This Day, random documented days): it omits personal and
 * financial worlds. `explore` is deliberate historical exploration in the Day Machine: it adds safe
 * display metadata. `direct` (the default) is the calendar's neutral view.
 */
export type Scope = 'direct' | 'explore' | 'incidental'
type Projection = {
  db: WinterDB
  range: Range
  zone: string
  /** Kept for compatibility: equivalent to `scope: 'incidental'`. */
  resurfacing?: boolean
  scope?: Scope
  worlds?: readonly WorldName[]
  /**
   * Set when building evidence (Phase 6D). Providers then read only what evidence may hold: no
   * health records unless `health` is granted, no career applications, reviews, notes or drafts, no
   * sealed letters, and no Inner Circle record that involves a private, hidden or archived person.
   */
  evidence?: { health: boolean }
}
type Route = [Source, WorldName, string]
type Entry = { id: string; arcId?: string }
type Extras = Partial<
  Pick<
    Event,
    | 'instant'
    | 'time'
    | 'title'
    | 'status'
    | 'chapters'
    | 'favorite'
    | 'detail'
    | 'minutes'
    | 'count'
  >
>

export function event(
  route: Route,
  row: Entry,
  date: string,
  category: string,
  target = row.id,
  extras: Extras = {},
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
    occurrence: 'actual',
    precision: precisionOf(date),
    privacy: 'standard',
    ...extras,
  }
}

const join = (...parts: (string | number | undefined | false)[]) =>
  parts.filter((part) => part !== undefined && part !== false && part !== '').join(' · ') ||
  undefined
const plural = (count: number, one: string, many = one + 's') =>
  count + ' ' + (count === 1 ? one : many)

export async function project({
  db,
  range,
  zone,
  resurfacing: legacyIncidental,
  scope: requested,
  worlds: selected,
  evidence,
}: Projection): Promise<Event[]> {
  if (range.from > range.to) return []
  const scope: Scope = legacyIncidental ? 'incidental' : (requested ?? 'direct')
  const incidental = scope === 'incidental'
  const explore = scope === 'explore'
  const read = <T extends Source & Key>(
    table: T,
    index = 'date',
    from = range.from,
    to = range.to,
  ) => db.rows(table).where(index).between(from, to, true, true).toArray()
  // Offset padding keeps timestamp queries indexed while local-day checks set the actual boundary.
  const timestamps = <T extends Source & Key>(table: T, index: string) => {
    const offset = (day: string, days: number) =>
      new Date(Date.parse(day) + days * 86400000).toISOString()
    return read(table, index, offset(range.from, -1), offset(range.to, 2))
  }
  // Bounded detail lookups, shared between providers and only used in deliberate exploration.
  const cache = new Map<string, Promise<Map<string, Record<string, unknown>>>>()
  const lookup = async (table: Key, ids: string[]) => {
    const wanted = [...new Set(ids)].sort()
    const id = table + ':' + wanted.join('|')
    if (!explore || !wanted.length) return new Map<string, Record<string, unknown>>()
    if (!cache.has(id))
      cache.set(
        id,
        db
          .rows(table)
          .bulkGet(wanted)
          .then(
            (rows) =>
              new Map(
                rows.flatMap((row) =>
                  row ? [[row.id, row as unknown as Record<string, unknown>]] : [],
                ),
              ),
          ),
      )
    return cache.get(id)!
  }
  const named = (rows: Map<string, Record<string, unknown>>, id?: string) => {
    const row = id ? rows.get(id) : undefined
    const value = row?.title ?? row?.name
    return typeof value === 'string' ? value : undefined
  }
  const formatter = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const localDay = (instant: string) => {
    const parts = new Map(
      formatter
        .formatToParts(new Date(instant))
        .map((part) => [part.type, part.value]),
    )
    return [parts.get('year'), parts.get('month'), parts.get('day')].join('-')
  }
  const timed = (
    route: Route,
    row: Entry,
    instant: string,
    category: string,
    target = row.id,
    favorite?: boolean,
    extras: Extras = {},
  ) =>
    event(route, row, localDay(instant), category, target, {
      instant,
      favorite,
      ...extras,
    })
  /**
   * Shared experiences (Phase 6B): a record from another world that the owner shared with people in
   * Inner Circle. Placed on the source record's current date, read live, so editing the original
   * moves it; the sort date Inner Circle stores is only an index and may lag until it is reconciled.
   * Generic label only, never names; sealed letters, private photographs and financial records are
   * never placed. Each source appears once, however many people it is shared with.
   */
  const sharedExperiences = async () => {
    const { sharedRecords, refHref } = await import('../circle/repository')
    return (await sharedRecords(db, range.from, range.to)).map((row) =>
      event(['circleShared', 'Inner Circle', refHref(row.table, row.id)], { id: row.table + ':' + row.id }, row.date, 'Shared experience'))
  }
  /** Life chapter boundaries: when a chapter began and ended, with the precision the owner gave. */
  const chapterBoundaries = async () => {
    const [began, ended] = await Promise.all([read('lifeEntries', 'beginDay'), read('lifeEntries', 'endDay')])
    const route: Route = ['lifeEntries', 'Life in Chapters', '/atlas/chapters/entry/{id}']
    const chapter = (row: Row<'lifeEntries'>) => row.kind === 'Chapter' && (!incidental || row.favorite)
    return [
      ...began.filter((row) => chapter(row) && row.start).map((row) => event(route, row, row.start!, 'Chapter began', row.id, { favorite: row.favorite, detail: explore ? row.title : undefined })),
      ...ended.filter((row) => chapter(row) && row.end && !row.ongoing).map((row) => event(route, row, row.end!, 'Chapter ended', row.id, { favorite: row.favorite, detail: explore ? row.title : undefined })),
    ]
  }
  const providers: Record<WorldName, () => Promise<Event[]>> = {
    // Privacy-safe financial dates: generic titles only, never amounts, payees or account names.
    // Inner Circle: birthdays and occasions as generic labels ("Birthday", "Anniversary"). A name
    // appears only where the owner chose it for a person who is not private. Never resurfaced.
    // Life Admin: always generic ("Appointment", "Document expiry", "Follow-up"). Never a document
    // name, organization, location or note. Never resurfaced.
    'Life Admin': async () => {
      if (incidental) return []
      const { calendarEvents, completedWork } = await import('../admin/repository')
      // A completed appointment is labelled as such (actual history); a scheduled one stays a plan.
      return (await calendarEvents(db, range.from, range.to)).concat(await completedWork(db, range.from, range.to)).map((e) => ({
        ...event([e.table, 'Life Admin', '/atlas/admin/' + e.path + '/{id}'], { id: e.id }, e.date, e.label),
        // Several updates of one case can share a day.
        ...(e.part ? { key: 'admin-update:' + e.id + ':' + e.part } : {}),
      }))
    },
    'Inner Circle': async () => {
      if (incidental) return []
      if (evidence) {
        const { peopleRecords } = await import('../press/connected')
        const { refHref } = await import('../circle/repository')
        const found = await peopleRecords(db, range)
        const place = (rows: { id: string; date: string }[], table: Source, path: string, label: string) =>
          rows.map((r) => event([table, 'Inner Circle', '/atlas/circle/' + path + '/{id}'], { id: r.id }, r.date, label))
        return [
          ...place(found.moments, 'circleMoments', 'moments', 'Shared moment'),
          ...place(found.celebrations, 'circleOccasions', 'occasions', 'Occasion celebrated'),
          ...place(found.gratitude, 'circleGratitude', 'gratitude', 'Gratitude recorded'),
          ...place(found.heritage, 'circleHeritage', 'heritage', 'Heritage recorded'),
          ...found.shared.map((r) => event(['circleShared', 'Inner Circle', refHref(r.table as never, r.id)], { id: r.table + ':' + r.id }, r.date, 'Shared experience')),
        ]
      }
      const { calendarEvents } = await import('../circle/repository')
      const events = (await calendarEvents(db, range.from, range.to)).map((e) =>
        event([e.table, 'Inner Circle', e.table === 'circlePeople' ? '/atlas/circle/people/{id}' : '/atlas/circle/occasions/{id}'], { id: e.id }, e.date, e.label))
      // Shared moments: generic label only, never people, titles or text. Private and archived
      // moments are excluded at the query boundary. Partial dates keep their precision.
      const moments = await db.rows('circleMoments').where('start').between(range.from.slice(0, 4), range.to + '\uffff', true, true)
        .filter((m) => !m.private && !m.archived && !!m.start).toArray()
      for (const m of moments) events.push(event(['circleMoments', 'Inner Circle', '/atlas/circle/moments/{id}'], m, m.start, 'Shared moment'))
      // Gratitude and heritage (Phase 6D): generic labels, only where the owner recorded a date.
      for (const g of await db.rows('circleGratitude').where('date').between(range.from.slice(0, 4), range.to + '\uffff', true, true).filter((g) => !g.archived && !!g.date).toArray())
        events.push(event(['circleGratitude', 'Inner Circle', '/atlas/circle/gratitude/{id}'], g, g.date, 'Gratitude recorded'))
      for (const h of await db.rows('circleHeritage').filter((h) => !h.archived && !h.private && !!h.recorded && within(h.recorded, range)).toArray())
        events.push(event(['circleHeritage', 'Inner Circle', '/atlas/circle/heritage/{id}'], h, h.recorded, 'Heritage recorded'))
      events.push(...(await sharedExperiences()))
      return events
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
      add('careerAchievements', (await read('careerAchievements')).filter((r) => !evidence || !r.archived))
      if (!evidence) add('careerReviews', await read('careerReviews'))
      if (!evidence) add('careerJournal', await read('careerJournal'))
      add('careerExperiences', (await db.rows('careerExperiences').toArray()).filter((r) => !evidence || !r.archived))
      if (!evidence) add('careerOpportunities', await db.rows('careerOpportunities').where('status').noneOf(['Accepted', 'Declined', 'Not selected', 'Withdrawn', 'Closed']).toArray())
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
      // Posted transactions become one value-free group per day: a count and a link to that
      // day's ledger. Amounts, payees, accounts and notes are never read into the projection.
      const days = new Map<string, number>()
      await db.rows('moneyTransactions').where('date').between(range.from, range.to, true, true).each((t) => {
        if (t.status === 'Posted') days.set(t.date, (days.get(t.date) ?? 0) + 1)
      })
      for (const [d, count] of days) {
        const group = event(['moneyTransactions', 'MoneyOS', path + 'ledger?from=' + d + '&to=' + d], { id: 'day:' + d }, d, 'Financial records', undefined, { count, title: plural(count, 'financial record') })
        events.push(group)
      }
      return events
    },
    Playground: async () => {
      if (incidental) return []
      const path='/atlas/playground/'
      const sessions = await read('hobbySessions')
      const hobbies = await lookup('hobbies', sessions.map((r) => r.hobbyId))
      const events=sessions.map(r=>event(['hobbySessions','Playground',path+'hobbySessions/{id}'],r,r.date,'Hobby session',r.id,{minutes:r.minutes,detail:explore?join(named(hobbies,r.hobbyId),r.minutes!==undefined&&r.minutes+' min'):undefined}))
      for(const r of await read('hobbies','discovered')) if(r.discovered?.length===10) events.push(event(['hobbies','Playground',path+'hobbies/{id}'],r,r.discovered,'Hobby discovered',r.id,{detail:explore?r.title:undefined}))
      // Dated hobby journal entries (Phase 6D). Their text stays in Playground.
      for(const r of await db.rows('hobbies').filter(h=>h.entries.length>0).toArray())
        for(const e of r.entries) if(e.date<=range.to&&historicalBounds(e.date).to>=range.from) events.push({...event(['hobbies','Playground',path+'hobbies/{id}'],r,e.date,e.kind==='Milestone'?'Creative milestone':'Hobby journal entry',r.id,{detail:explore?r.title:undefined}),key:'hobby-entry:'+r.id+':'+e.id})
      for(const key of ['creativeProjects','experiments'] as const){
        for(const r of await db.rows(key).where('days').between(range.from,range.to,true,true).distinct().toArray()){
          for(const d of r.days) if(d>=range.from&&d<=range.to) events.push(event([key,'Playground',path+key+'/{id}'],r,d,key==='experiments'?'Experiment':r.entries.some(e=>e.kind==='Milestone'&&e.date===d)?'Creative milestone':'Creative project',r.id,{detail:explore?r.title:undefined}))
        }
      }
      return events
    },
    Explorer: async () => {
      if (incidental) return []
      // `days` indexes only completed, unarchived journeys, so itineraries never become history.
      const trips=await db.rows('journeys').where('days').between(range.from,range.to,true,true).distinct().toArray()
      const events=trips.flatMap(j=>j.days.filter(d=>d>=range.from&&d<=range.to).map(d=>event(['journeys','Explorer','/atlas/explorer/journey/{id}'],j,d,j.stops.some(s=>s.date===d)?'Travel visit':'Journey',j.id,{detail:explore?j.title:undefined})))
      const planned=await db.rows('journeys').where('start').between(range.from,range.to,true,true).filter(j=>j.status==='Planned'&&!j.archived&&j.start.length===10).toArray()
      for(const j of planned) events.push(event(['journeys','Explorer','/atlas/explorer/journey/{id}'],j,j.start,'Planned journey',j.id,{detail:explore?j.title:undefined}))
      return events
    },
    'Before 30': async () => {
      if (incidental) return []
      const route: Route = ['dreams','Before 30','/atlas/before-30/edit/{id}']
      const [targets, done] = await Promise.all([read('dreams','target'),read('dreams','completed')])
      return [
        ...targets.filter(d => !d.loved && !['Fulfilled','Outgrown'].includes(d.status)).map(d => event(route,d,d.target!,'Dream target',d.id,{detail:explore?d.title:undefined})),
        ...done.filter(d => !d.loved && d.status === 'Fulfilled').map(d => event(route,d,d.completed!,'Dream fulfilled',d.id,{detail:explore?d.title:undefined})),
      ]
    },
    Library: async () => {
      const [sessions, books, started, notes, milestones] = await Promise.all([
        read('reading'),
        read('books', 'completed'),
        read('books', 'start'),
        read('commonplace'), journeyEvents(db,range),
      ])
      const titles = await lookup('books', [
        ...sessions.map((row) => row.bookId),
        ...notes.map((row) => row.bookId),
      ])
      const route: Route = ['reading', 'Library', '/atlas/library/book/{id}']
      return [
        ...sessions.map((row) =>
          event(row.journeyId ? ['reading','Library','/atlas/library/book/{id}?journey='+encodeURIComponent(row.journeyId)] : route, row, row.date, 'Reading session', row.bookId, {
            minutes: row.minutes,
            detail: explore
              ? join(
                  named(titles, row.bookId),
                  row.pagesRecorded !== false && plural(row.pages, 'page'),
                  row.minutes !== undefined && row.minutes + ' min',
                  row.position === 'reread' && 'Reread',
                )
              : undefined,
          }),
        ),
        ...milestones.map(({bookId,title,journey,date,finished}) => {
          const category = (journey.kind === 'First reading' ? 'Book' : journey.kind) + (finished ? ' completed' : ' started')
          const item = event(['books','Library','/atlas/library/book/{id}'],{id:bookId,arcId:journey.arcId},date,category,bookId,{detail:explore?title:undefined})
          return {...item,key:item.key+':'+journey.id,href:item.href+'?journey='+encodeURIComponent(journey.id)}
        }),
        ...books.filter(row=>!row.journeys?.some(j=>j.kind==='First reading' && j.completed===row.completed)).map((row) =>
          event(
            ['books', 'Library', '/atlas/library/book/{id}'],
            row,
            row.completed!,
            'Book completed',
            row.id,
            { detail: explore ? row.title : undefined },
          ),
        ),
        // The recorded start of reading, not the date the book entered the catalogue.
        ...started
          .filter((row) => row.status !== 'Planned' && !row.journeys?.some(j=>j.kind==='First reading'))
          .map((row) =>
            event(
              ['books', 'Library', '/atlas/library/book/{id}'],
              row,
              row.start,
              'Book started',
              row.id,
              { detail: explore ? row.title : undefined },
            ),
          ),
        ...notes.map((row) =>
          event(
            ['commonplace', 'Library', '/atlas/library/book/{id}?entry='+encodeURIComponent(row.id)],
            row,
            row.date,
            'Commonplace entry',
            row.bookId,
            { detail: explore ? join(named(titles, row.bookId), row.kind) : undefined },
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
      const known = new Map(
        media.flatMap((row) => (row ? [[row.id, row] as const] : [])),
      )
      return [
        ...sessions.map((row) => {
          const title = known.get(row.mediaId)
          return event(
            ['watch', 'Cinema', '/atlas/cinema/title/{id}'],
            row,
            row.date,
            (title?.type ?? 'Cinema') + ' screening',
            row.mediaId,
            {
              minutes: row.minutes,
              detail: explore
                ? join(
                    title?.title,
                    row.season !== undefined && 'Season ' + row.season,
                    row.episode && 'Episode ' + row.episode,
                    !row.episode && row.episodes !== undefined && row.episodes > 0 && plural(row.episodes, 'episode'),
                    row.minutes !== undefined && row.minutes + ' min',
                    row.rewatch && 'Rewatch',
                    row.outcome === 'partial' && 'Partial',
                    row.outcome === 'completed' && 'Finished',
                  )
                : undefined,
            },
          )
        }),
        ...titles.map((row) =>
          event(
            ['media', 'Cinema', '/atlas/cinema/title/{id}'],
            row,
            row.completed!,
            'Title completed',
            row.id,
            { detail: explore ? row.title : undefined },
          ),
        ),
      ]
    },
    'Memory Lane': async () => {
      const photos = (await resurfacing(db, await read('memories'))).map((row) =>
        event(
          ['memories', 'Memory Lane', '/atlas/memories/photo/{id}'],
          row,
          row.date,
          'Photograph',
          row.id,
          { favorite: row.favorite },
        ),
      )
      if (incidental) return photos
      // Stories and exhibitions with a recorded beginning. Hidden collections never appear.
      const collections = (await db.rows('photoCollections').where('kind').anyOf('story', 'exhibition').toArray())
        .filter((row) => !row.hidden && !!row.start && within(row.start, range))
      return [
        ...photos,
        ...collections.map((row) =>
          event(['photoCollections', 'Memory Lane', '/atlas/memories/collection/{id}'], row, row.start!, row.kind === 'story' ? 'Photo story' : 'Exhibition', row.id, { detail: explore ? row.title : undefined }),
        ),
      ]
    },
    Vitality: async () => {
      const hidden = new Set(
        (await db.rows('settings').get('preferences'))?.vitalityHidden ?? [],
      )
      const active = async () =>
        (await Promise.all((['workout', 'sport'] as const).map((kind) =>
          db.rows('vitalityEntries').where('[kind+date]').between([kind, range.from], [kind, range.to], true, true).toArray()))).flat()
      const values = !evidence || evidence.health
      const rows = (await (values ? read('vitalityEntries') : active())).filter(
        (row) => !hidden.has(row.kind),
      )
      const room = {
        body: 'measurements',
        workout: 'training',
        sport: 'sports',
        sleep: 'sleep',
        meal: 'kitchen',
        water: 'water',
        checkin: 'journal',
      } as const
      const events = rows.flatMap((row): Event[] => {
        const route: Route = ['vitalityEntries', 'Vitality', '/atlas/vitality/' + room[row.kind]]
        switch (row.kind) {
          // Draft workouts were planned or abandoned, not performed.
          case 'workout':
            return row.draft ? [] : [event(route, row, row.date, 'Workout', row.id, { minutes: row.minutes, detail: explore ? join(row.title, row.minutes !== undefined && row.minutes + ' min') : undefined })]
          case 'sport':
            return [event(route, row, row.date, 'Sport', row.id, { minutes: row.minutes, detail: explore ? join(row.title, row.minutes !== undefined && row.minutes + ' min') : undefined })]
          // Health measurements are never resurfaced and carry no values.
          case 'sleep':
            return incidental ? [] : [event(route, row, row.date, row.nap ? 'Nap recorded' : 'Sleep recorded')]
          case 'meal':
            return incidental ? [] : [event(route, row, row.date, 'Meal recorded')]
          case 'water':
            return incidental ? [] : [event(route, row, row.date, 'Hydration recorded')]
          case 'checkin':
            return incidental ? [] : [event(route, row, row.date, 'Wellbeing check-in')]
          case 'body':
            return incidental ? [] : [event(route, row, row.date, 'Body measurement')]
        }
      })
      if (!incidental && values && !hidden.has('weight'))
        for (const row of await read('weight'))
          events.push(event(['weight', 'Vitality', '/atlas/vitality/body'], row, row.date, 'Weight recorded'))
      return events
    },
    Skills: async () => {
      const [learning, evidence, reviews] = await Promise.all([
        read('learning'),
        read('skillEvidence'),
        read('skillReviews'),
      ])
      const concepts = await lookup('skills', [
        ...learning.flatMap((row) => row.conceptIds ?? [row.skillId]),
        ...evidence.flatMap((row) => row.conceptIds),
        ...reviews.map((row) => row.conceptId),
      ])
      const names = (ids: string[]) =>
        explore ? join(...ids.slice(0, 3).map((id) => named(concepts, id))) : undefined
      return [
        ...learning.map((row) =>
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
            // Early Winter Arc rows without a kind are self-assessments, not sessions.
            row.kind === 'mastery' ? 'Mastery transition' : row.kind === 'session' ? 'Learning session' : 'Skill self-assessment',
            row.kind === 'mastery' ? row.skillId : row.id,
            {
              minutes: row.minutes,
              detail: explore
                ? join(
                    names(row.conceptIds ?? [row.skillId]),
                    row.kind === 'mastery' && row.to && 'Now ' + row.to,
                    row.minutes !== undefined && row.minutes + ' min',
                  )
                : undefined,
            },
          ),
        ),
        ...evidence.map((row) =>
          event(['skillEvidence', 'Skills', '/atlas/skills/evidence/{id}'], row, row.date, 'Learning evidence', row.id, {
            detail: explore ? join(row.title, row.kind) : undefined,
          }),
        ),
        ...reviews.map((row) =>
          event(['skillReviews', 'Skills', '/atlas/skills/concepts/{id}'], row, row.date, 'Concept review', row.conceptId, {
            detail: names([row.conceptId]),
          }),
        ),
      ]
    },
    Workshop: async () => {
      const [attempts, contests, legacy] = await Promise.all([
        read('attempts'),
        timestamps('practiceContests', 'start'),
        read('dsa'),
      ])
      const problems = await lookup('problems', attempts.map((row) => row.problemId))
      return [
        ...attempts.map((row) =>
          event(
            ['attempts', 'Workshop', '/atlas/dsa/attempt/{id}'],
            row,
            row.date,
            'Practice attempt',
            row.id,
            {
              minutes: row.minutes,
              detail: explore
                ? join(
                    named(problems, row.problemId),
                    row.outcome,
                    row.revision && 'Revision',
                    row.upsolved && 'Upsolve',
                  )
                : undefined,
            },
          ),
        ),
        // Contest starts are instants, placed on the workspace's local day.
        ...contests.map((row) =>
          timed(
            ['practiceContests', 'Workshop', '/atlas/dsa/contests'],
            row,
            row.start,
            'Contest',
            row.id,
            undefined,
            { detail: explore ? row.platform : undefined },
          ),
        ),
        // Legacy Winter Arc DSA records stay separate from identified attempts: an aggregate
        // count is never presented as named problems, and neither is merged into the other.
        ...legacy.map((row) =>
          event(
            ['dsa', 'Workshop', '/dsa'],
            row,
            row.date,
            row.mode === 'Quick' ? 'Legacy practice count' : 'Legacy named problem',
            row.id,
            {
              minutes: row.minutes,
              count: row.mode === 'Quick' ? row.count : undefined,
              detail: explore
                ? row.mode === 'Quick'
                  ? join(plural(row.count ?? 0, 'problem') + ' (aggregate)', row.topic)
                  : join(row.title, row.difficulty, row.revision && 'Revision')
                : undefined,
            },
          ),
        ),
      ]
    },
    Arcs: async () => {
      const [starts, ends, active, activities] = await Promise.all([
        read('arcs', 'start'),
        read('arcs', 'end'),
        db.rows('arcs').where('start').belowOrEqual(range.to).toArray(),
        incidental ? [] : read('activities'),
      ])
      const route: Route = ['arcs', 'Arcs', '/atlas/arcs/arc/{id}']
      return [
        ...starts.map((row) =>
          event(route, { ...row, arcId: row.id }, row.start, 'Arc started', row.id, { detail: explore ? row.name : undefined }),
        ),
        ...ends.map((row) =>
          event(route, { ...row, arcId: row.id }, row.end!, 'Arc closed', row.id, { detail: explore ? row.name : undefined }),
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
                      row.id,
                      { detail: explore ? item.title : undefined },
                    ),
                    key: 'arc-milestone:' + row.id + ':' + item.id,
                  },
                ]
              : [],
          ),
        ),
        // General activity records from Winter Arc. One canonical store, so no duplicate stream.
        ...activities.map((row) =>
          event(['activities', 'Arcs', '/atlas/arcs/journal/activities/{id}'], row, row.date, 'Activity record', row.id, {
            detail: explore ? row.title : undefined,
          }),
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
      const [created, updated, dated] = await Promise.all([
        timestamps('brainEntries', 'created'),
        db
          .rows('brainEntries')
          .where('updated')
          .aboveOrEqual(lower)
          .filter((row) => !!row.reviews?.some((review) => review.at >= lower))
          .toArray(),
        incidental ? [] : read('brainEntries'),
      ])
      const allowed = (row: Row<'brainEntries'>) =>
        !row.archived && !row.excluded && row.kind !== 'Decision'
      const route: Route = [
        'brainEntries',
        'Second Brain',
        '/atlas/second-brain/note/{id}',
      ]
      const detail = (row: Row<'brainEntries'>) =>
        explore ? join(row.title, row.kind) : undefined
      return [
        ...created
          .filter(allowed)
          .map((row) =>
            timed(
              route,
              row,
              row.created,
              row.kind === 'Idea' ? 'Idea captured' : 'Note created',
              row.id,
              undefined,
              { detail: detail(row) },
            ),
          ),
        ...updated
          .filter(allowed)
          .flatMap((row) =>
            (row.reviews ?? []).map((review) =>
              timed(route, row, review.at, 'Review recorded', row.id, undefined, {
                detail: detail(row),
              }),
            ),
          ),
        // The historical date the information refers to, kept apart from its capture time.
        ...dated
          .filter(allowed)
          .map((row) =>
            event(route, row, row.date!, 'Dated knowledge', row.id, {
              detail: detail(row),
            }),
          ),
      ]
    },
    'Life in Chapters': async () => [
      ...(await chapterBoundaries()),
      ...(await read('lifeEntries', 'beginDay')).flatMap((row) => {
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
            {
              chapters: row.chapters,
              favorite: row.favorite,
              detail: explore ? row.title : undefined,
            },
          ),
        ]
      }),
    ],
    // Correspondence events never carry titles, text, attachments or opening conditions.
    'Time Capsule': async () => {
      if (incidental) return []
      const lower = new Date(Date.parse(range.from) - 86400000).toISOString()
      const upper = new Date(Date.parse(range.to) + 172800000).toISOString()
      const [opened, written, interviews] = await Promise.all([
        db.envelopes.where('opened').between(lower, upper, true, true).toArray(),
        db.envelopes.where('created').between(lower, upper, true, true).filter((row) => !evidence || row.state === 'Opened').toArray(),
        read('interviews'),
      ])
      return [
        ...opened.map((row) =>
          timed(
            ['letters', 'Time Capsule', '/atlas/time-capsule/letter/{id}'],
            row,
            row.opened!,
            'Letter opened',
          ),
        ),
        // Unopened letters link to the archive room, which enforces its own sealing rules.
        ...written.map((row) =>
          timed(
            [
              'letters',
              'Time Capsule',
              row.opened ? '/atlas/time-capsule/letter/{id}' : '/atlas/time-capsule/archive',
            ],
            row,
            row.created,
            'Letter written',
          ),
        ),
        ...interviews.map((row) =>
          event(['interviews', 'Time Capsule', '/atlas/time-capsule/interviews/{id}'], row, row.date, row.kind + ' interview'),
        ),
      ]
    },
    'Atlas Press': async () =>
      // Only published editions: a draft has no `published` value.
      (await timestamps('pressEditions', 'published')).map((row) =>
        timed(
          ['pressEditions', 'Atlas Press', '/atlas/press/issue/{id}'],
          row,
          row.published!,
          'Newspaper published',
          row.id,
          undefined,
          { detail: explore ? row.headline : undefined },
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
        .map((row): [string, Event] => {
          const privacy = privacyOf(row.world, row.category)
          return [
            row.key,
            {
              ...row,
              occurrence: occurrenceOf(row.world, row.category, row.status),
              precision: precisionOf(row.date),
              privacy,
              // Defence in depth: personal and sensitive events never carry display metadata.
              detail: privacy === 'standard' ? row.detail : undefined,
            },
          ]
        }),
    ).values(),
  ].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.instant ?? '').localeCompare(b.instant ?? '') ||
      a.category.localeCompare(b.category),
  )
}
