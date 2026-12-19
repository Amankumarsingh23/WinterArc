import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { shift } from '../../core/dates'
import type { World } from '../../core/practice-ui'
import { LifePhoto } from '../life/Life'
import { lifePeriod, overlaps } from '../life/repository'
import { calendarRoot as root, project, worlds, type Event } from './projection'
import { addMonths, fullDate, monthRange } from './dates'
import { summarize } from './summary'
import { healthDetails, moneyDetails, type Detail } from './details'
import { findDocumented, format, Illustration, useDay } from './parts'
import { liveParams } from '../../core/live-params'

type Occurrence = 'all' | 'actual' | 'planned'
const galleryLimit = 8
const pageSize = 24

/** Moves to the same day of another month or year, clamped to that month's last day. */
function moveTo(day: string, month: string) {
  const last = monthRange(month).to
  const candidate = month + day.slice(7)
  return candidate > last ? last : candidate
}

function Entry({
  row,
  zone,
  rich,
}: {
  row: Event
  zone: string
  rich: boolean
}) {
  const time = row.instant
    ? new Intl.DateTimeFormat('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: zone,
      }).format(new Date(row.instant))
    : row.time
      ? row.time + ' local'
      : ''
  return (
    <li data-occurrence={row.occurrence} data-privacy={row.privacy}>
      <span className="cal-source">{rich ? time : row.world}</span>
      <span>
        <Link to={row.href}>{row.title}</Link>
        {row.detail && <span className="dm-detail">{row.detail}</span>}
      </span>
      <span className="dm-meta">
        {[
          !rich && time,
          row.precision !== 'day' && 'Approximate date (' + row.date + ')',
          row.occurrence === 'planned' && 'Planned or due',
          row.occurrence === 'informational' && 'Occasion',
          row.status && row.occurrence !== 'planned' && row.status,
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </li>
  )
}

function Records({
  events,
  zone,
  rich,
}: {
  events: Event[]
  zone: string
  rich: boolean
}) {
  const [limit, more] = useState(pageSize)
  return (
    <>
      <ul className="cal-events dm-events">
        {events.slice(0, limit).map((row) => (
          <Entry key={row.key} row={row} zone={zone} rich={rich} />
        ))}
      </ul>
      {limit < events.length && (
        <button onClick={() => more(limit + pageSize)}>
          Show more records ({events.length - limit} remaining)
        </button>
      )}
    </>
  )
}

const timeOf = (row: Event) => row.instant ?? row.time ?? ''

function Reveal({
  db,
  day,
  events,
}: Pick<World, 'db'> & { day: string; events: Event[] }) {
  const [health, showHealth] = useState(false)
  const [money, showMoney] = useState(false)
  const hasHealth = events.some(
    (row) => row.privacy === 'sensitive' && row.world === 'Vitality',
  )
  const hasMoney = events.some(
    (row) => row.privacy === 'sensitive' && row.world === 'MoneyOS',
  )
  // Values are read only while a switch is on; switching off or leaving the page discards them.
  const healthRows = useLiveQuery(
    async () => (health ? healthDetails(db, day) : []),
    [db, day, health],
  )
  const moneyRows = useLiveQuery(
    async () => (money ? moneyDetails(db, day) : []),
    [db, day, money],
  )
  if (!hasHealth && !hasMoney) return null
  const list = (rows: Detail[] | undefined, empty: string) =>
    rows === undefined ? (
      <p role="status">Reading local records…</p>
    ) : rows.length ? (
      <dl className="dm-reveal">
        {rows.map((row, i) => (
          <div key={row.label + i}>
            <dt>{row.label}</dt>
            <dd>
              <Link to={row.href}>{row.value}</Link>
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <p>{empty}</p>
    )
  return (
    <section className="cal-panel" aria-labelledby="dm-private">
      <h2 id="dm-private">Private details</h2>
      <p>
        Health and financial values stay concealed by default. Revealing them
        shows them on this screen only. They are not saved, added to the
        address, exported or carried into other views.
      </p>
      {hasHealth && (
        <>
          <label>
            <input
              type="checkbox"
              checked={health}
              onChange={(e) => showHealth(e.target.checked)}
            />{' '}
            Reveal health details on this screen
          </label>
          {health && list(healthRows, 'No health values are recorded for this day.')}
        </>
      )}
      {hasMoney && (
        <>
          <label>
            <input
              type="checkbox"
              checked={money}
              onChange={(e) => showMoney(e.target.checked)}
            />{' '}
            Reveal financial details on this screen
          </label>
          {money &&
            list(moneyRows, 'Posted records on this day have no income or spending.')}
        </>
      )}
    </section>
  )
}

export function DayMachine({ db, today, zone, arcs }: World) {
  const [selectedDay, choose] = useDay(today)
  const [params, setParams] = useSearchParams()
  const random = params.get('jump') === 'random' && !params.has('date')
  const automatic = useLiveQuery(
    async () =>
      random
        ? ((await findDocumented({ db, today, zone }, today, 0)) ?? null)
        : null,
    [db, today, zone, random],
  )
  const day = automatic ?? selectedDay
  // Presentation preferences live in the address, so every arrangement has a stable deep link.
  const rich = params.get('layout') !== 'compact'
  const timeline = params.get('view') === 'timeline'
  const world = worlds.find((name) => name === params.get('world')) ?? ''
  const category = params.get('category') ?? ''
  const occurrence: Occurrence =
    params.get('show') === 'actual' || params.get('show') === 'planned'
      ? (params.get('show') as Occurrence)
      : 'all'
  // One update per change: separate calls in one handler would each start from the same params.
  const setParam = (changes: Record<string, string>) =>
    setParams(
      () => {
        const next = liveParams()
        for (const [key, value] of Object.entries(changes))
          if (value) next.set(key, value)
          else next.delete(key)
        return next
      },
      { replace: true },
    )
  const [notice, announce] = useState('')
  const [busy, setBusy] = useState(false)
  const [gallery, setGallery] = useState<boolean | undefined>()
  const events = useLiveQuery(
    () => project({ db, range: { from: day, to: day }, zone, scope: 'explore' }),
    [db, day, zone],
  )
  const summary = useLiveQuery(
    () => summarize(db, { from: day, to: day }, zone),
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
  const visible = (events ?? []).filter(
    (row) =>
      (!world || row.world === world) &&
      (!category || row.category === category) &&
      (occurrence === 'all' || row.occurrence === occurrence ||
        (occurrence === 'planned' && row.occurrence === 'informational')),
  )
  const history = visible.filter((row) => row.occurrence === 'actual')
  const plans = visible.filter((row) => row.occurrence !== 'actual')
  const photos = (events ?? []).filter(
    (row) => row.source.table === 'memories',
  )
  const showGallery = gallery ?? rich
  const presentWorlds = worlds.filter((name) =>
    events?.some((row) => row.world === name),
  )
  const categories = [
    ...new Set(
      (events ?? [])
        .filter((row) => !world || row.world === world)
        .map((row) => row.category),
    ),
  ].sort()
  const grouped = (rows: Event[]) =>
    timeline ? (
      <>
        {rows.some(timeOf) && (
          <>
            <h3>Through the day</h3>
            <Records
              key={day + 'timed'}
              events={rows.filter(timeOf).sort((a, b) => timeOf(a).localeCompare(timeOf(b)))}
              zone={zone}
              rich={false}
            />
          </>
        )}
        {rows.some((row) => !timeOf(row)) && (
          <>
            <h3>Recorded for the day, without a time</h3>
            <Records
              key={day + 'untimed'}
              events={rows.filter((row) => !timeOf(row))}
              zone={zone}
              rich={false}
            />
          </>
        )}
      </>
    ) : (
      <div className={rich ? 'dm-worlds' : undefined}>
        {worlds.map((name) => {
          const group = rows.filter((row) => row.world === name)
          return group.length ? (
            <section key={name} className={rich ? 'dm-world' : undefined}>
              <h3>{name}</h3>
              <Records key={day + name} events={group} zone={zone} rich={rich} />
            </section>
          ) : null
        })}
      </div>
    )
  const month = day.slice(0, 7)
  return (
    <>
      <header className="cal-hero cal-night">
        <div>
          <p className="cal-kicker">The Day Machine</p>
          <h1>{format(day)}</h1>
          {(!!contextual.length || !!relevantArcs.length) && (
            <p className="dm-context">
              {[
                ...contextual.map((row) => row.title),
                ...relevantArcs.map((row) => row.name),
              ].join(' · ')}
            </p>
          )}
          {day > today && (
            <p>This date is in the future. Only plans and due dates can appear.</p>
          )}
        </div>
        <Illustration />
      </header>
      <nav className="cal-actions cal-panel cal-control" aria-label="Choose a day">
        <button onClick={() => choose(shift(day, -1))}>Previous day</button>
        <button onClick={() => choose(today)}>Today</button>
        <button onClick={() => choose(shift(day, 1))}>Next day</button>
        <label>
          Historical date
          <input
            type="date"
            value={day}
            onChange={(e) => fullDate(e.target.value) && choose(e.target.value)}
          />
        </label>
        <label>
          Month
          <input
            type="month"
            value={month}
            onChange={(e) =>
              /^\d{4}-\d{2}$/.test(e.target.value) &&
              choose(moveTo(day, e.target.value))
            }
          />
        </label>
        <label>
          Year
          <input
            type="number"
            min={1}
            max={9999}
            value={Number(day.slice(0, 4))}
            onChange={(e) => {
              const year = Number(e.target.value)
              if (Number.isInteger(year) && year >= 1 && year <= 9999)
                choose(moveTo(day, String(year).padStart(4, '0') + day.slice(4, 7)))
            }}
          />
        </label>
        {(
          [
            ['Previous month', -1],
            ['Next month', 1],
            ['One year ago', -12],
            ['Five years ago', -60],
            ['Ten years ago', -120],
          ] as const
        ).map(([label, offset]) => (
          <button key={label} onClick={() => choose(addMonths(day, offset))}>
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
        <Link to={'/atlas/keepsakes/portrait?date=' + day}>Daily Portrait</Link>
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
      </nav>
      {!!summary?.figures.length && (
        <section className="cal-panel" aria-labelledby="dm-numbers">
          <h2 id="dm-numbers">The day in numbers</h2>
          <ul className="dm-figures">
            {summary.figures.map((row) => (
              <li key={row.provenance} data-provenance={row.provenance}>
                <strong>{row.value === null ? '—' : row.value.toLocaleString('en-IN')}</strong>
                <span>
                  {row.label}
                  {row.value === null && ' (not recorded)'}
                </span>
              </li>
            ))}
          </ul>
          {!!summary.unavailable.length && (
            <p>Unavailable: {summary.unavailable.join(', ')}.</p>
          )}
        </section>
      )}
      {!!photos.length && (
        <section className="cal-panel" aria-labelledby="dm-photos">
          <h2 id="dm-photos">Photographs from this day</h2>
          <button onClick={() => setGallery(!showGallery)}>
            {showGallery ? 'Hide photographs' : 'Show photographs from this day'}
          </button>
          {showGallery && (
            <div className="dm-gallery">
              {photos.slice(0, galleryLimit).map((row) => (
                <Link key={row.key} to={row.href} aria-label="Open photograph">
                  <LifePhoto db={db} id={row.source.id} thumb />
                </Link>
              ))}
            </div>
          )}
          {photos.length > galleryLimit && (
            <p>
              {photos.length - galleryLimit} more photographs are listed under
              Memory Lane below.
            </p>
          )}
        </section>
      )}
      <section className="cal-panel" aria-labelledby="dm-context">
        <h2 id="dm-context">Chapters and arcs</h2>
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
      <section className="cal-panel" aria-labelledby="dm-records">
        <h2 id="dm-records">What was recorded</h2>
        <div className="cal-actions cal-control dm-filters">
          <label>
            World
            <select
              value={world}
              onChange={(e) => {
                setParam({ world: e.target.value, category: '' })
              }}
            >
              <option value="">Every world</option>
              {presentWorlds.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setParam({ category: e.target.value })}
            >
              <option value="">Every category</option>
              {categories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Show
            <select
              value={occurrence}
              onChange={(e) => setParam({ show: e.target.value === 'all' ? '' : e.target.value })}
            >
              <option value="all">What happened and what was planned</option>
              <option value="actual">Only what happened</option>
              <option value="planned">Only plans, due dates and occasions</option>
            </select>
          </label>
          <fieldset className="dm-toggle">
            <legend>Arrangement</legend>
            <button aria-pressed={!timeline} onClick={() => setParam({ view: '' })}>
              By world
            </button>
            <button aria-pressed={timeline} onClick={() => setParam({ view: 'timeline' })}>
              Timeline
            </button>
          </fieldset>
          <fieldset className="dm-toggle">
            <legend>Layout</legend>
            <button aria-pressed={rich} onClick={() => setParam({ layout: '' })}>
              Rich
            </button>
            <button aria-pressed={!rich} onClick={() => setParam({ layout: 'compact' })}>
              Compact
            </button>
          </fieldset>
        </div>
        {events === undefined && <p role="status">Reading this date…</p>}
        {events?.length === 0 && (
          <p>
            This is a quiet page in the archive. Nothing was recorded in Atlas
            for this day, which says nothing about how the day was lived.
          </p>
        )}
        {!!events?.length && !visible.length && (
          <p>No records match these filters.</p>
        )}
        {!!history.length && grouped(history)}
        {!!plans.length && (
          <section aria-labelledby="dm-plans">
            <h2 id="dm-plans">Plans, due dates and occasions</h2>
            <p>
              Scheduled or recurring dates. They show what was intended, not
              what happened.
            </p>
            {grouped(plans)}
          </section>
        )}
      </section>
      {events && <Reveal key={day} db={db} day={day} events={events} />}
    </>
  )
}
