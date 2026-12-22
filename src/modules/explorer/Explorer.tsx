import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import {
  lazy,
  Suspense,
  useState,
  useMemo,
  useEffect,
  type ReactNode,
} from 'react'
import {
  Link,
  NavLink,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useWorld } from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { resurfacing } from '../memories/repository'
import { root, travelIndex, type Place, type Journey } from './repository'
import {
  Connections,
  Gallery,
  Photo,
  Stamp,
  locale,
  type Pictures,
} from './shared'
import { Editor } from './Editor'
import './explorer.css'
const MapView = lazy(() => import('./Map'))
const Print = lazy(() => import('./Print'))
const rooms = {
  home: 'Expedition Room',
  map: 'My World Map',
  places: 'Place catalogue',
  diaries: 'Journey Diaries',
  nearby: 'The Little Explorer',
  homes: 'Places I Called Home',
  wishlist: 'Travel Wishlist',
  food: 'Food Atlas',
  wrapped: 'Travel Wrapped',
  today: 'On This Day',
  passport: 'Passport',
  postcard: 'Postcards',
  book: 'The Travel Book',
}
const href = (room: string, id?: string) =>
  root + '/' + room + (id ? '/' + encodeURIComponent(id) : '')
function Pages<T>({
  rows,
  render,
  limit = 18,
}: {
  rows: T[]
  render: (r: T) => ReactNode
  limit?: number
}) {
  const [n, move] = useState(0)
  const page = n >= rows.length ? 0 : n
  return rows.length ? (
    <>
      <div className="xp-grid">
        {rows.slice(page, page + limit).map(render)}
      </div>
      <div className="xp-bar">
        {page > 0 && (
          <button onClick={() => move(page - limit)}>Previous</button>
        )}
        {rows.length > limit && (
          <small>
            {page + 1}–{Math.min(page + limit, rows.length)} of {rows.length}
          </small>
        )}
        {page + limit < rows.length && (
          <button onClick={() => move(page + limit)}>Next</button>
        )}
      </div>
    </>
  ) : (
    <p className="xp-empty">No entries here yet.</p>
  )
}
type Visit = ReturnType<typeof travelIndex>['visits'][number]
function VisitCard({ v, pics }: { v: Visit; pics: Pictures }) {
  const { trip, stop: s, place } = v
  return (
    <article>
      <small>{s.date}</small>
      <h3>
        <Link to={href('place', place.id)}>{place.title}</Link>
      </h3>
      <Link to={href('journey', trip.id)}>{trip.title}</Link>
      <p>{[s.activity, s.journal, s.highlight].filter(Boolean).join('\n')}</p>
      {s.dish && (
        <p>
          <b>{s.dish}</b> {s.foodNote}
        </p>
      )}
      <Gallery ids={s.photoIds} pics={pics} />
    </article>
  )
}
function JourneyCard({ j, pics }: { j: Journey; pics: Pictures }) {
  const photo = [
    ...(j.photoIds ?? []),
    ...j.stops.flatMap((s) => s.photoIds ?? []),
  ].find((id) => pics.has(id))
  return (
    <article>
      {photo && <Photo id={photo} />}
      <small>
        {j.status} · {j.start}
      </small>
      <h3>
        <Link to={href('journey', j.id)}>{j.title}</Link>
      </h3>
      <p>
        {j.stops.length} {j.stops.length === 1 ? 'stop' : 'stops'} ·{' '}
        {j.days.length} documented {j.days.length === 1 ? 'day' : 'days'}
      </p>
    </article>
  )
}
export default function Explorer() {
  const world = useWorld()
  const { db, today } = world
  const path = useLocation().pathname
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [path])
  const [params] = useSearchParams()
  const [section, ...segments] = (useParams()['*'] || 'home').split('/')
  const id = segments.join('/')
  const room = section as keyof typeof rooms
  const data = useLiveQuery(async () => {
    const [places, journeys] = await Promise.all([
      db.rows('places').toArray(),
      db.rows('journeys').toArray(),
    ])
    return {
      places: places.sort((a, b) => a.title.localeCompare(b.title)),
      journeys: journeys.sort((a, b) => b.start.localeCompare(a.start)),
    }
  }, [db])
  const pictures = useLiveQuery(async () => {
    const rows = await resurfacing(db, await db.rows('memories').toArray())
    return new Map(
      rows.map((r) => [r.id, r.date + ' · ' + (r.caption || 'Photograph')]),
    )
  }, [db])
  const index = useMemo(
    () => travelIndex(data?.places ?? [], data?.journeys ?? []),
    [data],
  )
  const [query, search] = useState(''),
    [category, filter] = useState(''),
    [archive, show] = useState(false),
    [status, setStatus] = useState(''),
    [favorite, star] = useState(false)
  const [year, setYear] = useState(today.slice(0, 4)),
    [day, setDay] = useState(today)
  const [layout, choose] = useState(() => {
    try {
      return (
        localStorage.getItem('atlas-explorer-layout-' + world.demo) ??
        'Expedition'
      )
    } catch {
      return 'Expedition'
    }
  })
  const design = layout
  if (!data || !pictures)
    return <p className="route-loading">Opening Explorer…</p>
  const { places, journeys } = data
  const pics: Pictures = pictures
  const { visited, visits, byId, trips } = index
  const active = places.filter((p) => !p.archived)
  const logged = active.filter((p) => visited.has(p.id))
  const planned = active.filter(
    (p) => !visited.has(p.id) && p.status === 'Wishlist',
  )
  const place = byId.get(id),
    trip = journeys.find((j) => j.id === id)
  const match = (s: string) => s.toLowerCase().includes(query.toLowerCase())
  const displayPlace = (p: Place) => (
    <article key={p.id}>
      <small>
        {p.favorite ? '★ ' : ''}
        {p.category} · {visited.has(p.id) ? 'Visited' : p.status}
      </small>
      <h3>
        <Link to={href('place', p.id)}>{p.title}</Link>
      </h3>
      <p>{locale(p)}</p>
    </article>
  )
  const displayVisit = (v: Visit) => (
    <VisitCard key={v.trip.id + ':' + v.stop.id} v={v} pics={pics} />
  )
  const displayTrip = (j: Journey) => (
    <JourneyCard key={j.id} j={j} pics={pics} />
  )
  const find = (
    <div className="xp-bar">
      <input
        aria-label="Search Explorer"
        placeholder="Search…"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={archive}
          onChange={(e) => show(e.target.checked)}
        />{' '}
        Archived
      </label>
    </div>
  )
  function screen() {
    if (section === 'place' || section === 'journey') {
      const isTrip = section === 'journey'
      const row = isTrip ? trip : place
      if (id !== 'new' && !row) return <h1>Entry unavailable</h1>
      if (id === 'new' || params.has('edit'))
        return (
          <Editor
            key={path}
            world={world}
            places={places}
            pics={pics}
            row={row}
            trip={isTrip}
            visit={params.get('visit') ?? undefined}
          />
        )
      if (!row) return null
      const history = visits.filter((v) => v.place.id === row.id)
      return (
        <>
          <small>
            {row.status}
            {row.archived ? ' · Archived' : ''}
          </small>
          <h1>{row.title}</h1>
          <div className="xp-bar">
            <Link className="primary" to="?edit">
              Edit {section}
            </Link>
            {isTrip && row.status === 'Completed' && !row.archived && (
              <Link
                to={
                  '/atlas/keepsakes/postcard?from=journey&id=' +
                  encodeURIComponent(row.id)
                }
              >
                Make a postcard
              </Link>
            )}
            {!isTrip && (
              <Link
                to={
                  href('journey', 'new') +
                  '?visit=' +
                  encodeURIComponent(row.id)
                }
              >
                Record a visit
              </Link>
            )}
          </div>
          <Connections row={row} />
          <ConnectionsPanel table={isTrip ? 'journeys' : 'places'} id={row.id} title="Connected across Atlas" />
          <Gallery ids={row.photoIds} pics={pics} />
          {'stops' in row ? (
            <>
              <h2>
                {row.start} — {row.end}
              </h2>
              <p>
                {[row.companions, row.transport, row.itinerary]
                  .filter(Boolean)
                  .join('\n')}
              </p>
              <ol>
                {row.stops.map((s) => (
                  <li key={s.id}>
                    <small>{s.date}</small>
                    <h3>
                      <Link to={href('place', s.placeId)}>
                        {byId.get(s.placeId)?.title}
                      </Link>
                    </h3>
                    <p>
                      {[s.activity, s.journal, s.highlight, s.dish, s.foodNote]
                        .filter(Boolean)
                        .join('\n')}
                    </p>
                    <Gallery ids={s.photoIds} pics={pics} />
                  </li>
                ))}
              </ol>
              <p>{row.lessons}</p>
            </>
          ) : (
            <>
              <h2>{locale(row)}</h2>
              <p>
                {[
                  row.category,
                  row.address,
                  row.latitude !== undefined
                    ? [row.latitude, row.longitude].join(', ')
                    : '',
                  row.tags.join(' · '),
                  row.rating != null ? row.rating + '/10' : '',
                  row.motivation,
                  row.description,
                ]
                  .filter(Boolean)
                  .join('\n')}
              </p>
              {row.source && (
                <a href={row.source} target="_blank" rel="noreferrer">
                  Open source ↗
                </a>
              )}
            </>
          )}
          <p>{row.reflection}</p>
          {!isTrip && (
            <>
              <h2>Compare visits · {history.length}</h2>
              <Pages rows={history} render={displayVisit} />
            </>
          )}
        </>
      )
    }
    if (room === 'map') return <MapView places={active} visited={visited} />
    if (['passport', 'postcard', 'book'].includes(room))
      return <Print key={room} mode={room} index={index} pics={pics} />
    if (room === 'diaries')
      return (
        <>
          <h1>Journey Diaries</h1>
          {find}
          <Pages
            key={query + archive}
            rows={journeys.filter(
              (j) => j.archived === archive && match(j.title + ' ' + j.status),
            )}
            render={displayTrip}
          />
        </>
      )
    if (['places', 'nearby', 'homes', 'wishlist'].includes(room)) {
      const filtered = places.filter(
        (p) =>
          p.archived === archive &&
          (room !== 'homes' || p.home) &&
          (room !== 'nearby' ||
            p.local ||
            /café|cafe|bookstore|park|museum/i.test(p.category)) &&
          (room !== 'wishlist' ||
            (p.status === 'Wishlist' && !visited.has(p.id))) &&
          (!favorite || p.favorite) &&
          (!category || p.category === category) &&
          (!status || p.status === status) &&
          match([p.title, locale(p), p.category, ...p.tags].join(' ')),
      )
      return (
        <>
          <h1>{rooms[room]}</h1>
          {room === 'nearby' && (
            <p>
              Everyday places and local discoveries, selected by you. No
              location access.
            </p>
          )}
          {find}
          <div className="xp-bar">
            <select
              aria-label="Category filter"
              value={category}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All categories</option>
              {[...new Set(places.map((p) => p.category))].sort().map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Status filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All catalogue statuses</option>
              {['Wishlist', 'Visited', 'Revisit'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={favorite}
                onChange={(e) => star(e.target.checked)}
              />{' '}
              Favourites
            </label>
          </div>
          <Pages
            key={room + query + category + status + favorite + archive}
            rows={filtered}
            render={displayPlace}
          />
        </>
      )
    }
    if (room === 'food')
      return (
        <>
          <h1>Food Atlas</h1>
          <Pages
            rows={visits.filter((v) => v.stop.dish || v.stop.foodNote)}
            render={displayVisit}
          />
        </>
      )
    if (room === 'today')
      return (
        <>
          <h1>On This Day</h1>
          <label>
            Look back from
            <input
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <Pages
            rows={visits.filter(
              (v) =>
                v.stop.date.length === 10 &&
                v.stop.date < day &&
                v.stop.date.slice(5) === day.slice(5),
            )}
            render={displayVisit}
          />
        </>
      )
    if (room === 'wrapped') {
      const memories = visits.filter((v) => v.stop.date.slice(0, 4) === year)
      const actual = trips.filter((j) =>
        [j.start, j.end, ...j.stops.map((s) => s.date)].some(
          (d) => d.slice(0, 4) === year,
        ),
      )
      const days = new Set(
        actual.flatMap((j) => j.days.filter((d) => d.startsWith(year))),
      )
      const photos = new Set(
        [
          ...memories.flatMap((v) => v.stop.photoIds ?? []),
          ...actual
            .filter((j) => j.start.startsWith(year))
            .flatMap((j) => j.photoIds ?? []),
        ].filter((id) => pics.has(id)),
      )
      return (
        <>
          <h1>Travel Wrapped</h1>
          <label>
            Year
            <input
              type="number"
              min="1000"
              max="9999"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <h2>
            {new Set(memories.map((v) => v.place.id)).size} destinations ·{' '}
            {actual.length} journeys
          </h2>
          <p>
            {days.size} documented {days.size === 1 ? 'day' : 'days'} ·{' '}
            {photos.size} linked{' '}
            {photos.size === 1 ? 'photograph' : 'photographs'}
          </p>
          <Pages rows={memories} render={displayVisit} />
        </>
      )
    }
    const latest = visits[0]
    const cover =
      latest &&
      [...(latest.stop.photoIds ?? []), ...(latest.trip.photoIds ?? [])].find(
        (id) => pics.has(id),
      )
    return (
      <>
        <div className="xp-hero">
          <div>
            <small>ATLAS FIELD NOTES / 01</small>
            <h1>
              {design === 'Journal'
                ? 'The Traveller’s Journal'
                : 'My World Map'}
            </h1>
            <p>
              {logged.length} destinations ·{' '}
              {new Set(logged.map((p) => p.country).filter(Boolean)).size}{' '}
              countries · {planned.length} wishes
            </p>
            <Link to={href(design === 'Journal' ? 'diaries' : 'map')}>
              {design === 'Journal' ? 'Read the diaries' : 'Unfold the map'} →
            </Link>
          </div>
          {design === 'Journal' && cover ? (
            <Photo id={cover} />
          ) : (
            <WorldMural world="explorer"><div className="xp-scene" /></WorldMural>
          )}
        </div>
        <h2>Last passage</h2>
        {latest ? (
          <div className="xp-feature">
            <Stamp p={latest.place} date={latest.stop.date} />
            <div>
              <small>
                {latest.stop.date} · {locale(latest.place)}
              </small>
              <h2>
                <Link to={href('journey', latest.trip.id)}>
                  {latest.trip.title}
                </Link>
              </h2>
              <p>{latest.stop.highlight}</p>
            </div>
          </div>
        ) : (
          <p>Save a place, then record your first visit to collect a stamp.</p>
        )}
        <h2>Journey Diaries</h2>
        <div className="xp-grid">{trips.slice(0, 3).map(displayTrip)}</div>
        <h2>Travel Wishlist</h2>
        <div className="xp-grid">{planned.slice(0, 3).map(displayPlace)}</div>
      </>
    )
  }
  return (
    <div className={'xp ' + design}>
      <header>
        <Link to="/atlas">← Atlas</Link>
        <Link to={root}>Explorer{world.demo ? ' · Demo' : ''}</Link>
        <button onClick={openCommandPalette}>Commands</button>
        <Link to="/settings/studio?dataset=places">Import / Export</Link>
      </header>
      <div className="xp-layout">
        <nav aria-label="Explorer rooms">
          {Object.entries(rooms).map(([key, label]) => (
            <NavLink end key={key} to={key === 'home' ? root : href(key)}>
              {label}
            </NavLink>
          ))}
        </nav>
        <main>
          <div className="xp-bar xp-toolbar">
            <Link className="primary" to={href('place', 'new')}>
              ＋ New place
            </Link>
            <Link to={href('journey', 'new')}>＋ New journey</Link>
            <select
              aria-label="Explorer layout"
              value={layout}
              onChange={(e) => {
                choose(e.target.value)
                try {
                  localStorage.setItem(
                    'atlas-explorer-layout-' + world.demo,
                    e.target.value,
                  )
                } catch {
                  /* Layout changes still apply for this session. */
                }
              }}
            >
              {['Expedition', 'Journal', 'Compact'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <Suspense fallback={<p>Opening…</p>}>{screen()}</Suspense>
        </main>
      </div>
    </div>
  )
}
