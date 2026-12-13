import { useMemo, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { openCommandPalette } from '../../atlas/command-trigger'
import {
  calendarKinds,
  calendarRules,
  calendarSchemas,
  calendarStatuses,
} from '../../core/calendar-schema'
import type { Row } from '../../core/database'
import { distance, formatDay, shift } from '../../core/dates'
import { stampRow } from '../../core/identity'
import { useWorld, type World } from '../../core/practice-ui'
import { LifePhoto } from '../life/Life'
import { collect } from '../press/reporting'
import { lifePeriod, overlaps } from '../life/repository'
import {
  calendarRoot as root,
  project,
  worlds,
  type Event,
  type WorldName,
} from './projection'
import {
  addMonths,
  calendarViews,
  fullDate,
  monthRange,
  occurrences,
  stepDate,
  visibleRange,
  weekRange,
  yearRange,
  type View,
} from './dates'
import { Compare } from './Compare'
import './calendar.css'

export const dayLink = (day: string) => root + '/day?date=' + day
const format = (day: string) =>
  formatDay(day, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  })

function Illustration() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <rect width="320" height="220" rx="6" fill="#28343d" />
      {[45, 70, 94].map((radius) => (
        <circle
          key={radius}
          cx="160"
          cy="110"
          r={radius}
          fill="none"
          stroke="#b39a70"
        />
      ))}
      <path
        d="M25 110H295M160 14V205M85 179L235 41"
        stroke="#8299aa"
        strokeDasharray="2 5"
      />
      <ellipse
        cx="160"
        cy="110"
        rx="109"
        ry="42"
        transform="rotate(-31 160 110)"
        fill="none"
        stroke="#899b84"
      />
      <circle cx="160" cy="110" r="27" fill="#efe6d4" />
      <circle cx="224" cy="58" r="8" fill="#b39a70" />
      <circle cx="78" cy="146" r="5" fill="#efe6d4" />
      <path
        d="M38 36h14m-7-7v14M265 176h14m-7-7v14M266 29h10m-5-5v10"
        stroke="#efe6d4"
      />
    </svg>
  )
}

function useDay(today: string) {
  const [params, set] = useSearchParams()
  const candidate = params.get('date') ?? ''
  return [
    fullDate(candidate)
      ? candidate
      : params.get('jump') === 'year'
        ? addMonths(today, -12)
        : today,
    (date: string) =>
      set((current) => {
        const next = new URLSearchParams(current)
        if (fullDate(date)) {
          next.set('date', date)
          next.delete('jump')
        }
        return next
      }),
  ] as const
}

function EventList({
  events,
  zone,
  from,
}: {
  events: Event[]
  zone: string
  from?: string
}) {
  const [limit, more] = useState(24)
  if (!events.length)
    return (
      <p>
        No matching records in this view. Some activity may be undocumented.
      </p>
    )
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: zone,
  })
  return (
    <>
      <ul className="cal-events">
        {events.slice(0, limit).map((row) => (
          <li key={row.key}>
            <span className="cal-source">{row.world}</span>
            <Link to={row.href}>{row.title}</Link>
            <span>
              {row.date !== from
                ? row.date + (row.date.length < 10 ? ' (approximate)' : '')
                : ''}
              {row.status ? ' · ' + row.status : ''}
              {row.instant
                ? ' · ' + time.format(new Date(row.instant))
                : row.time
                  ? ' · ' + row.time + ' local'
                  : ''}
            </span>
          </li>
        ))}
      </ul>
      {limit < events.length && (
        <button onClick={() => more(limit + 24)}>Show more records</button>
      )}
    </>
  )
}

function Browser({ db, today, zone, arcs }: World) {
  const [day, choose] = useDay(today)
  const [params] = useSearchParams()
  const [view, setView] = useState<View>(
    () => calendarViews.find((item) => item === params.get('view')) ?? 'Month',
  )
  const [observatory, showObservatory] = useState(false)
  const [world, setWorld] = useState('')
  const [category, setCategory] = useState('')
  const [arc, setArc] = useState('')
  const [chapter, setChapter] = useState('')
  const range = visibleRange(day, view)
  const chapters = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Chapter').toArray(),
    [db],
    [],
  )
  const period = chapters.find((row) => row.id === chapter)
  const results = useLiveQuery(
    () =>
      project({
        db,
        range,
        zone,
        worlds: world ? [world as WorldName] : undefined,
      }),
    [db, range.from, range.to, zone, world],
  )
  const categories = [...new Set(results?.map((row) => row.category))].sort()
  const rows = (results ?? []).filter(
    (row) =>
      (!category || row.category === category) &&
      (!arc || row.arc === arc) &&
      (!period ||
        row.chapters?.includes(period.id) ||
        (row.date.length === 10 && overlaps(period, row.date, row.date))),
  )
  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const row of rows)
      if (row.date.length === 10)
        result.set(row.date, (result.get(row.date) ?? 0) + 1)
    return result
  }, [rows])
  const dayWorlds = new Map<string, Set<WorldName>>()
  for (const row of rows) {
    if (row.date.length !== 10) continue
    const items = dayWorlds.get(row.date) ?? new Set<WorldName>()
    items.add(row.world)
    dayWorlds.set(row.date, items)
  }
  const month = monthRange(day)
  const first = view === 'Month' ? weekRange(range.from).from : range.from
  const last = view === 'Month' ? weekRange(range.to).to : range.to
  const cells =
    view === 'Week' || view === 'Month'
      ? Array.from({ length: distance(first, last) + 1 }, (_, i) =>
          shift(first, i),
        )
      : []
  const buckets = new Map<string, number>()
  const precision = view === 'Year' ? 7 : 4
  for (const row of rows) {
    const key = row.date.slice(0, precision)
    buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }
  const periods =
    view === 'Year'
      ? Array.from({ length: 12 }, (_, i) => addMonths(range.from, i))
      : view === 'Lifetime'
        ? Array.from({ length: 9 }, (_, i) => addMonths(range.from, i * 12))
        : []

  return (
    <>
      <header className="cal-hero">
        <div>
          <p className="cal-kicker">Life Calendar</p>
          <h1>{observatory ? 'The Time Observatory' : 'The Almanac'}</h1>
          <p>Time passes. Stories remain.</p>
          <div className="cal-actions">
            <Link to={dayLink(day)}>Open Day Machine</Link>
            <Link to={root + '/compare'}>Compare two periods</Link>
            <button onClick={() => showObservatory(!observatory)}>
              {observatory ? 'Show the Almanac' : 'Show the Time Observatory'}
            </button>
          </div>
        </div>
        {observatory && <Illustration />}
      </header>
      <section className="cal-panel">
        <h2>Browse recorded history</h2>
        <div className="cal-actions">
          <button onClick={() => choose(stepDate(day, view, -1))}>
            Previous
          </button>
          <button onClick={() => choose(today)}>Today</button>
          <button onClick={() => choose(stepDate(day, view, 1))}>Next</button>
          <label>
            Jump to date
            <input
              type="date"
              value={day}
              onChange={(e) => choose(e.target.value)}
            />
          </label>
          <label>
            Calendar view
            <select
              value={view}
              onChange={(e) => setView(e.target.value as View)}
            >
              {calendarViews.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <p aria-live="polite">
          {range.from} to {range.to}
          {view === 'Lifetime' ? ' · Nine-year window' : ''}
        </p>
        <div className="cal-actions">
          <label>
            World
            <select
              aria-label="World"
              value={world}
              onChange={(e) => {
                setWorld(e.target.value)
                setCategory('')
              }}
            >
              <option value="">All worlds</option>
              {worlds.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Arc
            <select value={arc} onChange={(e) => setArc(e.target.value)}>
              <option value="">All arcs</option>
              {arcs.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Life chapter
            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
            >
              <option value="">All chapters</option>
              {chapters.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>
          <Link to={root + '/new?date=' + day}>Add calendar event</Link>
          <Link to={'/atlas/chapters/new?kind=Milestone&date=' + day}>
            Record a life milestone
          </Link>
        </div>
        {!!cells.length && (
          <div className="cal-grid" aria-label="Calendar dates">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
              <b key={label}>{label}</b>
            ))}
            {cells.map((date) => (
              <Link
                key={date}
                to={dayLink(date)}
                data-outside={
                  view === 'Month' && (date < month.from || date > month.to)
                }
                aria-label={
                  format(date) + ', ' + (counts.get(date) ?? 0) + ' records'
                }
                aria-current={date === today ? 'date' : undefined}
              >
                <span>{Number(date.slice(8))}</span>
                {!!counts.get(date) && (
                  <small>
                    {Math.min(counts.get(date)!, 9)}
                    {counts.get(date)! > 9 ? '+' : ''}
                  </small>
                )}
                <span className="cal-dots" aria-hidden="true">
                  {[...(dayWorlds.get(date) ?? [])]
                    .slice(0, 3)
                    .map((source) => (
                      <i key={source} data-color={worlds.indexOf(source) % 4} />
                    ))}
                </span>
              </Link>
            ))}
          </div>
        )}
        {!!periods.length && (
          <div className="cal-periods">
            {periods.map((date) => (
              <button
                key={date}
                onClick={() => {
                  choose(date)
                  setView(view === 'Year' ? 'Month' : 'Year')
                }}
              >
                {view === 'Year'
                  ? formatDay(date, { month: 'long' })
                  : date.slice(0, 4)}{' '}
                · {buckets.get(date.slice(0, precision)) ?? 0}
              </button>
            ))}
          </div>
        )}
        <h3>Recorded events</h3>
        {results ? (
          <EventList
            key={range.from + range.to + world + category + arc + chapter}
            events={rows}
            zone={zone}
          />
        ) : (
          <p role="status">Reading this period…</p>
        )}
      </section>
    </>
  )
}

async function findDocumented(
  { db, today, zone }: Pick<World, 'db' | 'today' | 'zone'>,
  day: string,
  side: -1 | 0 | 1,
) {
  const candidates: string[] = []
  // Query one year at a time so a distant jump never hydrates lifetime history.
  const pivot = side ? day : today
  for (let n = 0; n < 12; n++) {
    const direction = side === 1 ? 1 : -1
    const edge = n === 0 ? pivot : addMonths(pivot, n * 12 * direction)
    const other = addMonths(pivot, (n + 1) * 12 * direction)
    const range =
      direction < 0
        ? { from: other, to: shift(edge, -1) }
        : { from: shift(edge, 1), to: other }
    if (range.from > today) break
    range.to = range.to > today ? today : range.to
    const eligible = await project({ db, range, zone, resurfacing: true })
    candidates.push(
      ...new Set(
        eligible.filter((row) => row.date.length === 10).map((row) => row.date),
      ),
    )
    if (candidates.length) break
  }
  return side > 0
    ? candidates[0]
    : side < 0
      ? candidates.at(-1)
      : candidates[Math.floor(Math.random() * candidates.length)]
}

function DayMachine({ db, today, zone, arcs }: World) {
  const [selectedDay, choose] = useDay(today)
  const [params] = useSearchParams()
  const random = params.get('jump') === 'random' && !params.has('date')
  const automatic = useLiveQuery(
    async () =>
      random
        ? ((await findDocumented({ db, today, zone }, today, 0)) ?? null)
        : null,
    [db, today, zone, random],
  )
  const day = automatic ?? selectedDay
  const [notice, announce] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPhotos, setShowPhotos] = useState(false)
  const events = useLiveQuery(
    () => project({ db, range: { from: day, to: day }, zone }),
    [db, day, zone],
  )
  const chapterRows = useLiveQuery(
    () =>
      db
        .rows('lifeEntries')
        .where('kind')
        .anyOf('Chapter', 'Milestone')
        .toArray(),
    [db],
    [],
  )
  const contextual = chapterRows.filter(
    (row) => row.kind === 'Chapter' && overlaps(row, day, day),
  )
  const relevantArcs = arcs.filter(
    (row) => row.start <= day && (!row.end || row.end >= day),
  )
  const jumpPoints = chapterRows.filter((row) => row.start?.length === 10)
  async function documented(side: -1 | 0 | 1) {
    setBusy(true)
    announce('')
    try {
      const found = await findDocumented({ db, today, zone }, day, side)
      if (found) choose(found)
      else
        announce('No eligible documented day was found in the search window.')
    } catch {
      announce('The archive could not be read. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <header className="cal-hero cal-night">
        <div>
          <p className="cal-kicker">The Day Machine</p>
          <h1>{format(day)}</h1>
          <p>A day from another chapter of life.</p>
        </div>
        <Illustration />
      </header>
      <div className="cal-actions cal-panel cal-control">
        <button onClick={() => choose(shift(day, -1))}>Previous day</button>
        <button onClick={() => choose(today)}>Today</button>
        <button onClick={() => choose(shift(day, 1))}>Next day</button>
        <label>
          Historical date
          <input
            type="date"
            value={day}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        {[
          ['One month ago', -1],
          ['One year ago', -12],
          ['Five years ago', -60],
          ['Ten years ago', -120],
        ].map(([label, offset]) => (
          <button
            key={label}
            onClick={() => choose(addMonths(day, Number(offset)))}
          >
            {label}
          </button>
        ))}
        <label>
          Jump to a chapter or milestone
          <select value="" onChange={(e) => choose(e.target.value)}>
            <option value="">Choose a recorded beginning</option>
            {jumpPoints.map((row) => (
              <option key={row.id} value={row.start}>
                {row.title} · {row.start}
              </option>
            ))}
          </select>
        </label>
        <button disabled={busy} onClick={() => void documented(-1)}>
          Previous documented day
        </button>
        <button disabled={busy} onClick={() => void documented(0)}>
          Take me back
        </button>
        <button disabled={busy} onClick={() => void documented(1)}>
          Next documented day
        </button>
        <Link to={root + '/postcard?date=' + day}>Create a postcard</Link>
        <Link to={root + '/on-this-day?date=' + day}>On This Day</Link>
        <p role="status">
          {busy || (random && automatic === undefined)
            ? 'Looking through documented days…'
            : random
              ? automatic
                ? 'A randomly selected documented day.'
                : 'No eligible documented day was found in the search window.'
              : notice}
        </p>
      </div>
      <section className="cal-panel">
        <h2>Chapters and arcs</h2>
        {!contextual.length && !relevantArcs.length && (
          <p>No dated chapter or arc covers this day.</p>
        )}
        {contextual.map((row) => (
          <p key={row.id}>
            <Link to={'/atlas/chapters/entry/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>{' '}
            · {lifePeriod(row)}
          </p>
        ))}
        {relevantArcs.map((row) => (
          <p key={row.id}>
            <Link to={'/atlas/arcs/arc/' + encodeURIComponent(row.id)}>
              {row.name}
            </Link>
          </p>
        ))}
      </section>
      <section className="cal-panel">
        <h2>What was recorded</h2>
        {!!events?.some((row) => row.world === 'Memory Lane') && (
          <>
            <button onClick={() => setShowPhotos(!showPhotos)}>
              {showPhotos
                ? 'Hide photographs'
                : 'Show photographs from this day'}
            </button>
            {showPhotos && (
              <div className="cal-pairs">
                {events
                  .filter((row) => row.world === 'Memory Lane')
                  .slice(0, 3)
                  .map((row) => (
                    <LifePhoto db={db} key={row.key} id={row.source.id} />
                  ))}
              </div>
            )}
          </>
        )}
        {events === undefined && <p role="status">Reading this date…</p>}
        {events?.length === 0 && (
          <p>
            This is a quiet page in the archive. The day may hold memories that
            were never recorded.
          </p>
        )}
        {!!events?.some((row) => row.instant || row.time) && (
          <>
            <h3>Timed records</h3>
            <EventList
              key={day}
              events={events
                .filter((row) => row.instant || row.time)
                .sort((a, b) =>
                  (a.instant ?? a.time ?? '').localeCompare(
                    b.instant ?? b.time ?? '',
                  ),
                )}
              zone={zone}
              from={day}
            />
          </>
        )}
        {worlds.map((world) => {
          const group =
            events?.filter(
              (row) => row.world === world && !row.instant && !row.time,
            ) ?? []
          return group.length ? (
            <section key={world}>
              <h3>{world}</h3>
              <EventList key={day} events={group} zone={zone} from={day} />
            </section>
          ) : null
        })}
      </section>
    </>
  )
}

function EventEditor({ db, today }: World) {
  const { id } = useParams()
  const row = useLiveQuery(
    async () =>
      id ? ((await db.rows('calendarEvents').get(id)) ?? null) : null,
    [db, id],
  )
  if (id && row === undefined) return <p role="status">Opening event…</p>
  if (id && row === null) return <p>This calendar event is unavailable.</p>
  return (
    <EventForm key={id ?? 'new'} db={db} today={today} row={row ?? undefined} />
  )
}

function EventForm({
  db,
  today,
  row,
}: {
  db: World['db']
  today: string
  row?: Row<'calendarEvents'>
}) {
  const navigate = useNavigate()
  const [date] = useDay(today)
  const [status, setStatus] = useState(row?.status ?? 'Planned')
  const [error, setError] = useState('')
  const milestones = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Milestone').toArray(),
    [db],
    [],
  )
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const field = (key: string) => String(f.get(key) ?? '')
    const parsed = calendarSchemas.calendarEvents.safeParse({
      ...(row ?? stampRow()),
      updated: new Date().toISOString(),
      title: field('title'),
      description: field('description'),
      date: field('date'),
      time: field('time') || undefined,
      until: field('until') || undefined,
      completed:
        status === 'Completed' ? field('completed') || undefined : undefined,
      kind: field('kind'),
      status,
      recurrence: field('recurrence'),
      commemorate: f.has('commemorate'),
      milestone: field('milestone') || undefined,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    try {
      await db.rows('calendarEvents').put(parsed.data)
      navigate(dayLink(parsed.data.completed ?? parsed.data.date))
    } catch {
      setError('The calendar event could not be saved.')
    }
  }
  return (
    <section className="cal-panel">
      <h1>{row ? 'Edit calendar event' : 'Add calendar event'}</h1>
      <p>
        For a historical milestone, you can{' '}
        <Link to="/atlas/chapters/new?kind=Milestone">
          record it in Life in Chapters
        </Link>{' '}
        and link it here for an anniversary.
      </p>
      <form className="cal-form" onSubmit={save}>
        <label>
          Title
          <input
            name="title"
            required
            maxLength={240}
            defaultValue={row?.title}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            maxLength={20000}
            defaultValue={row?.description}
          />
        </label>
        <label>
          Intended date
          <input
            name="date"
            type="date"
            required
            defaultValue={row?.date ?? date}
          />
        </label>
        <label>
          Local time
          <input name="time" type="time" defaultValue={row?.time} />
        </label>
        <label>
          Event category
          <select name="kind" defaultValue={row?.kind ?? 'Custom'}>
            {calendarKinds.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            {calendarStatuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {status === 'Completed' && (
          <label>
            Actual completion date
            <input
              name="completed"
              type="date"
              required
              defaultValue={row?.completed ?? today}
            />
          </label>
        )}
        <label>
          Recurrence
          <select name="recurrence" defaultValue={row?.recurrence ?? 'Once'}>
            {calendarRules.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Repeat through
          <input name="until" type="date" defaultValue={row?.until} />
        </label>
        <label>
          <input
            type="checkbox"
            name="commemorate"
            defaultChecked={row?.commemorate}
          />{' '}
          Keep in the Anniversary Book
        </label>
        <label>
          Linked milestone
          <select name="milestone" defaultValue={row?.milestone ?? ''}>
            <option value="">None</option>
            {milestones.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        {row?.milestone && (
          <Link
            to={'/atlas/chapters/entry/' + encodeURIComponent(row.milestone)}
          >
            Open linked milestone
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="cal-actions">
          <button>Save event</button>
          {row && (
            <button
              type="button"
              onClick={async () => {
                if (
                  !window.confirm(
                    'Delete this calendar event and its recurrence?',
                  )
                )
                  return
                await db.rows('calendarEvents').delete(row.id)
                navigate(root)
              }}
            >
              Delete event
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

function Anniversaries({ db, today }: World) {
  const rows = useLiveQuery(
    () =>
      db
        .rows('calendarEvents')
        .filter(
          (row) =>
            row.commemorate ||
            row.kind === 'Birthday' ||
            row.kind === 'Anniversary',
        )
        .toArray(),
    [db],
    [],
  )
  const upcoming = rows
    .flatMap((row) =>
      occurrences(row, { from: today, to: addMonths(today, 12) })
        .slice(0, 1)
        .map((date) => ({ date, row })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
  return (
    <section className="cal-panel">
      <h1>Anniversary Book</h1>
      <p>Meaningful dates you choose to remember.</p>
      <Link to={root + '/new'}>Add an anniversary</Link>
      <h2>Coming up</h2>
      {!upcoming.length && <p>No upcoming anniversaries in the next year.</p>}
      <ul>
        {upcoming.map(({ date, row }) => (
          <li key={row.id}>
            <Link to={root + '/event/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>{' '}
            · {format(date)} ·{' '}
            <Link to={root + '/on-this-day?date=' + date}>
              Earlier memories
            </Link>
          </li>
        ))}
      </ul>
      <h2>Saved dates</h2>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <Link to={root + '/event/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>{' '}
            · {row.date} ·{' '}
            <Link to={root + '/postcard?date=' + row.date}>Postcard</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Remember({ db, today, zone, prefs }: World) {
  const [day, choose] = useDay(today)
  const [sessionExcluded, setSessionExcluded] = useState<WorldName[]>([])
  const excluded = prefs?.calendarHidden ?? sessionExcluded
  const [saveError, setSaveError] = useState('')
  const [favorites, setFavorites] = useState(false)
  const events = useLiveQuery(async () => {
    const dates = Array.from(
      { length: 20 },
      (_, index) =>
        day.slice(0, 4) &&
        String(Number(day.slice(0, 4)) - index - 1) + day.slice(4),
    ).filter(fullDate)
    const selected = worlds.filter((item) => !excluded.includes(item))
    const matches = await Promise.all(
      dates.map((date) =>
        project({
          db,
          range: { from: date, to: date },
          zone,
          resurfacing: true,
          worlds: selected,
        }),
      ),
    )
    return matches.flat().filter((row) => !favorites || row.favorite)
  }, [db, day, zone, excluded, favorites])
  return (
    <section className="cal-panel">
      <h1>On This Day</h1>
      <p>Exact calendar matches from the preceding 20 years.</p>
      <label>
        Anniversary date
        <input
          type="date"
          value={day}
          onChange={(e) => choose(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={favorites}
          onChange={(e) => setFavorites(e.target.checked)}
        />{' '}
        Only favourites
      </label>
      <details>
        <summary>Resurfacing categories</summary>
        <div className="cal-actions">
          {worlds
            .filter(
              (world) =>
                !['Journal', 'Time Capsule', 'Personal calendar'].includes(
                  world,
                ),
            )
            .map((world) => (
              <label key={world}>
                <input
                  type="checkbox"
                  checked={!excluded.includes(world)}
                  onChange={async (e) => {
                    const next = e.target.checked
                      ? excluded.filter((item) => item !== world)
                      : [...excluded, world]
                    if (!prefs) {
                      setSessionExcluded(next)
                      return
                    }
                    setSaveError('')
                    try {
                      await db
                        .rows('settings')
                        .update(prefs.id, {
                          calendarHidden: next,
                          updated: new Date().toISOString(),
                        })
                    } catch {
                      setSaveError(
                        'Resurfacing preferences could not be saved.',
                      )
                    }
                  }}
                />
                {world}
              </label>
            ))}
        </div>
        {saveError && <p role="alert">{saveError}</p>}
      </details>
      {!events ? (
        <p role="status">Looking for earlier records…</p>
      ) : (
        <EventList
          key={day + excluded.join() + favorites}
          events={events}
          zone={zone}
        />
      )}
      <Link to={dayLink(day)}>
        Explore this date or find a different documented day
      </Link>
    </section>
  )
}

function Weeks({ db, today }: World) {
  const [birth, setBirth] = useState('')
  const [years, setYears] = useState(85)
  const [page, setPage] = useState(0)
  const valid = fullDate(birth)
  const blocks = Math.ceil(years / 5)
  const from = valid ? addMonths(birth, page * 60) : today
  const until = valid
    ? addMonths(birth, Math.min(years, (page + 1) * 5) * 12)
    : today
  const chapters = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Chapter').toArray(),
    [db],
    [],
  )
  const markers = useLiveQuery(
    async () =>
      valid
        ? db
            .rows('lifeEntries')
            .where('beginDay')
            .between(from, until, true, false)
            .filter(
              (row) => row.kind === 'Milestone' && row.start?.length === 10,
            )
            .toArray()
        : [],
    [db, valid, from, until],
    [],
  )
  const length = valid ? Math.ceil(distance(from, until) / 7) : 0
  return (
    <section className="cal-panel">
      <h1>Life in Weeks</h1>
      <p>
        An optional horizon for reflection. Your birth information stays in this
        view for this visit.
      </p>
      <div className="cal-actions">
        <label>
          Birth date or year
          <input
            placeholder="YYYY or YYYY-MM-DD"
            value={birth}
            onChange={(e) => {
              setBirth(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label>
          Visualization years
          <input
            type="number"
            min={5}
            max={120}
            value={years}
            onChange={(e) => {
              setYears(Math.min(120, Math.max(5, Number(e.target.value))))
              setPage(0)
            }}
          />
        </label>
      </div>
      {/^[1-9]\d{3}$/.test(birth) && (
        <p>
          With a birth year alone, use the{' '}
          <Link to={root + '?view=Year&date=' + birth + '-01-01'}>
            calendar year view
          </Link>
          . Exact life weeks require a complete birth date.
        </p>
      )}
      {valid && (
        <>
          <div className="cal-actions">
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Earlier years
            </button>
            <span>
              {from} to {shift(until, -1)}
            </span>
            <button
              disabled={page + 1 >= blocks}
              onClick={() => setPage(page + 1)}
            >
              Later years
            </button>
          </div>
          <p>
            Sage indicates past weeks. Brass marks the current week. A dot marks
            a recorded milestone.
          </p>
          <div className="cal-weeks">
            {Array.from({ length }, (_, i) => {
              const date = shift(from, i * 7)
              const end = shift(date, 6)
              const milestone = markers.some(
                (row) => row.start! >= date && row.start! <= end,
              )
              return (
                <Link
                  key={date}
                  aria-label={
                    'Week beginning ' +
                    date +
                    (milestone ? ', milestone recorded' : '')
                  }
                  data-time={
                    date > today ? 'future' : end < today ? 'past' : 'current'
                  }
                  to={root + '?view=Week&date=' + date}
                >
                  {milestone ? '•' : ''}
                </Link>
              )
            })}
          </div>
          <h2>Chapters in view</h2>
          <ul>
            {chapters
              .filter((row) => overlaps(row, from, until))
              .map((row) => (
                <li key={row.id}>
                  <Link
                    to={'/atlas/chapters/entry/' + encodeURIComponent(row.id)}
                  >
                    {row.title}
                  </Link>
                </li>
              ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Portrait({ db, today, zone }: World) {
  const [day, choose] = useDay(today)
  const [year, setYear] = useState(true)
  const [photo, setPhoto] = useState('')
  const range = year ? yearRange(day) : monthRange(day)
  const events = useLiveQuery(
    () =>
      project({
        db,
        range,
        zone,
        worlds: ['Life in Chapters', 'Memory Lane', 'Arcs', 'Atlas Press'],
      }),
    [db, zone, range.from, range.to],
  )
  const chapterRows = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Chapter').toArray(),
    [db],
    [],
  )
  const summary = useLiveQuery(
    () => collect(db, range, zone, undefined, today),
    [db, range.from, range.to, zone, today],
    [],
  )
  const available =
    events?.filter((row) => row.world === 'Memory Lane').slice(0, 120) ?? []
  return (
    <section className="cal-panel">
      <h1>{year ? 'Portrait of a Year' : 'Monthly Chronicle'}</h1>
      <div className="cal-actions">
        <button onClick={() => setYear(!year)}>
          {year ? 'Show Monthly Chronicle' : 'Show Portrait of a Year'}
        </button>
        <label>
          Period date
          <input
            type="date"
            value={day}
            onChange={(e) => {
              choose(e.target.value)
              setPhoto('')
            }}
          />
        </label>
        <Link to={'/atlas/chapters/almanac?year=' + day.slice(0, 4)}>
          Open Personal Almanac
        </Link>
      </div>
      <p>
        {range.from} to {range.to}
      </p>
      <label>
        Choose a photograph for this view
        <select value={photo} onChange={(e) => setPhoto(e.target.value)}>
          <option value="">No photograph</option>
          {available.map((row) => (
            <option key={row.key} value={row.source.id}>
              {row.date} · {row.source.id.slice(-6)}
            </option>
          ))}
        </select>
      </label>
      {photo && available.some((row) => row.source.id === photo) && (
        <LifePhoto db={db} id={photo} />
      )}
      <h2>Life chapters</h2>
      {chapterRows
        .filter((row) => overlaps(row, range.from, range.to))
        .map((row) => (
          <p key={row.id}>
            <Link to={'/atlas/chapters/entry/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>
          </p>
        ))}
      <h2>Archive</h2>
      <EventList
        key={range.from + range.to}
        events={(events ?? []).filter((row) => row.world !== 'Memory Lane')}
        zone={zone}
      />
      <h2>Recorded activity</h2>
      {summary.every((row) => row.status !== 'recorded') && (
        <p>No factual summaries are available for this period.</p>
      )}
      <div className="cal-pairs">
        {summary
          .filter(
            (row) =>
              row.status === 'recorded' &&
              [
                'literary',
                'cinema',
                'coding',
                'intellectual',
                'photographs',
              ].includes(row.id),
          )
          .map((row) => (
            <section key={row.id}>
              <h3>{row.title}</h3>
              <p>{row.prose}</p>
            </section>
          ))}
      </div>
    </section>
  )
}

function Postcard({ db, today, zone }: World) {
  const [day, choose] = useDay(today)
  const [title, setTitle] = useState('A day to remember')
  const [caption, setCaption] = useState('')
  const [picture, setPicture] = useState('')
  const [include, setInclude] = useState(false)
  const photos = useLiveQuery(
    () =>
      project({ db, zone, range: monthRange(day), worlds: ['Memory Lane'] }),
    [db, zone, day],
    [],
  )
  return (
    <section className="cal-panel">
      <div className="cal-control">
        <h1>Time Travel Postcard</h1>
        <div className="cal-form">
          <label>
            Postcard date
            <input
              type="date"
              value={day}
              onChange={(e) => {
                choose(e.target.value)
                setPicture('')
              }}
            />
          </label>
          <label>
            Postcard title
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Personal caption
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>
          <label>
            Photograph
            <select
              value={picture}
              onChange={(e) => setPicture(e.target.value)}
            >
              <option value="">Use original illustration</option>
              {photos.map((row) => (
                <option key={row.key} value={row.source.id}>
                  {row.date} · {row.source.id.slice(-6)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => setInclude(e.target.checked)}
            />{' '}
            Include my caption and selected photograph in print
          </label>
          <button
            onClick={async () => {
              await document.fonts.ready
              await Promise.all(
                Array.from(
                  document.querySelectorAll<HTMLImageElement>('.cal-print img'),
                  (img) => img.decode().catch(() => {}),
                ),
              )
              window.print()
            }}
          >
            Print or save postcard
          </button>
        </div>
      </div>
      <article className="cal-postcard cal-print">
        {include &&
        picture &&
        photos.some((row) => row.source.id === picture) ? (
          <LifePhoto db={db} id={picture} />
        ) : (
          <Illustration />
        )}
        <div>
          <p className="cal-kicker">Time Travel Postcard</p>
          <h2>{title}</h2>
          <p>{format(day)}</p>
          {include && caption && <p>{caption}</p>}
        </div>
      </article>
    </section>
  )
}

const rooms = [
  ['', 'Calendar'],
  ['/day', 'Day Machine'],
  ['/compare', 'Parallel Lives'],
  ['/on-this-day', 'On This Day'],
  ['/anniversaries', 'Anniversary Book'],
  ['/weeks', 'Life in Weeks'],
  ['/portrait', 'Portrait of a Year'],
  ['/postcard', 'Postcards'],
] as const

export default function CalendarWorld() {
  const world = useWorld()
  return (
    <div className="temporal">
      <header className="cal-nav cal-control">
        <div>
          <Link to="/atlas">Atlas</Link> <strong>Life Calendar</strong>{' '}
          <button onClick={openCommandPalette}>Command palette</button>
          {world.demo && <span> Demo workspace</span>}
        </div>
        <nav aria-label="Life Calendar rooms">
          {rooms.map(([path, name]) => (
            <NavLink key={path} to={root + path} end={!path}>
              {name}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="cal-main">
        <Routes>
          <Route index element={<Browser {...world} />} />
          <Route path="day" element={<DayMachine {...world} />} />
          <Route path="compare" element={<Compare {...world} />} />
          <Route path="on-this-day" element={<Remember {...world} />} />
          <Route path="anniversaries" element={<Anniversaries {...world} />} />
          <Route path="weeks" element={<Weeks {...world} />} />
          <Route path="portrait" element={<Portrait {...world} />} />
          <Route path="postcard" element={<Postcard {...world} />} />
          <Route path="new" element={<EventEditor {...world} />} />
          <Route path="event/:id" element={<EventEditor {...world} />} />
          <Route
            path="*"
            element={
              <p>
                This calendar page is unavailable.{' '}
                <Link to={root}>Open the calendar</Link>
              </p>
            }
          />
        </Routes>
      </main>
    </div>
  )
}
