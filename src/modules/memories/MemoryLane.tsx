import { WorldMural } from '../../atlas/WorldMural'
import { DayLink } from '../../core/DayLink'
import { lazy, Suspense, useEffect, useState } from 'react'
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
import { Camera, CalendarDays, Images } from 'lucide-react'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { localDay } from '../../core/dates'
import { openCommandPalette } from '../../atlas/command-trigger'
import {
  gallery,
  dailyAt,
  onThisDay,
  resurfacing,
  removePhoto,
  type Photo,
  type PhotoCollection,
} from './repository'
import {
  CollectionCards,
  Grid,
  Header,
  Image,
  Label,
  Modal,
  collectionPath,
  memoryRoot as root,
  photoPath,
  type MemoryContext,
} from './ui'
import './memory-lane.css'

const PhotoForm = lazy(() => import('./PhotoForm'))
const Collections = lazy(() => import('./Collections'))
const Workshop = lazy(() => import('./Workshop'))
const PAGE = 24

function AlbumIllustration() {
  return (
    <svg viewBox="0 0 380 250" className="ml-illustration" aria-hidden="true">
      <rect x="9" y="22" width="362" height="200" rx="7" fill="#503d32" />
      <path fill="#f0e5d2" d="M28 42h159v160H28zM193 42h159v160H193z" />
      <path
        d="M190 42v160M43 181h119M219 175h101M217 185h72"
        stroke="#ad8b74"
        fill="none"
      />
      <g transform="rotate(-8 107 106)">
        <rect
          x="56"
          y="57"
          width="104"
          height="108"
          fill="#fff8e8"
          stroke="#a66b50"
        />
        <rect x="65" y="66" width="86" height="72" fill="#777f6a" />
        <path fill="#f0e5d2" d="m65 133 24-31 14 13 16-36 32 54z" />
      </g>
      <g transform="rotate(7 268 108)">
        <rect
          x="219"
          y="59"
          width="99"
          height="99"
          fill="#fff8e8"
          stroke="#a66b50"
        />
        <rect x="227" y="67" width="83" height="65" fill="#ad705b" />
        <circle cx="276" cy="90" r="15" fill="#f0d19a" />
        <path d="M227 125q28-26 50 5 18-20 33-17v19h-83" fill="#594337" />
      </g>
    </svg>
  )
}
function Room({ db, today, active }: MemoryContext) {
  const [params] = useSearchParams()
  const [random, setRandom] = useState<Photo>()
  const [randomMessage, setRandomMessage] = useState('')
  const [visited] = useState<string[]>(() => {
    try {
      const ids: unknown = JSON.parse(
        localStorage.getItem('atlas.memories.visited.' + db.name) ?? '[]',
      )
      return Array.isArray(ids)
        ? ids.filter((id): id is string => typeof id === 'string')
        : []
    } catch {
      return []
    }
  })
  const contact = params.get('composition') === 'contact'
  const study = params.get('composition') === 'room'
  const data = useLiveQuery(async () => {
    const [recent, favorites, daily, anniversaries, collections] =
      await Promise.all([
        gallery(db, {}, 8),
        gallery(db, { favorite: true }, 8),
        dailyAt(db, active, today),
        onThisDay(db, today),
        db
          .rows('photoCollections')
          .orderBy('updated')
          .reverse()
          .filter((row) => !row.archived && !row.hidden)
          .limit(16)
          .toArray(),
      ])
    const safe = await resurfacing(db, [
      ...recent,
      ...favorites,
      ...(daily ? [daily] : []),
    ])
    const visible = new Set(safe.map((row) => row.id))
    const visitedAlbums = (
      await db.rows('photoCollections').bulkGet(visited)
    ).filter((row): row is PhotoCollection =>
      Boolean(row && row.kind === 'album' && !row.archived && !row.hidden),
    )
    const selected = [
      ...new Map(
        [...visitedAlbums, ...collections].map((row) => [row.id, row]),
      ).values(),
    ]
    const candidates = await db
      .rows('memories')
      .bulkGet(selected.map((row) => row.cover ?? row.photos[0] ?? ''))
    const covers = await resurfacing(
      db,
      candidates.filter((photo): photo is Photo => Boolean(photo)),
    )
    return {
      recent: recent.filter((row) => visible.has(row.id)),
      favorites: favorites.filter((row) => visible.has(row.id)),
      daily: daily && visible.has(daily.id) ? daily : undefined,
      anniversaries,
      collections: selected,
      covers,
    }
  }, [db, today, active, visited])
  const recent = (
    <section>
      <div className="ml-section-head">
        <h2>Recent photographs</h2>
        <Link to={root + '/gallery'}>Open gallery</Link>
      </div>
      <Grid db={db} rows={data?.recent ?? []} compact={contact} />
    </section>
  )
  const albums = data?.collections.filter((row) => row.kind === 'album') ?? []
  const stories = data?.collections.filter((row) => row.kind === 'story') ?? []
  async function randomMemory() {
    const rows = await resurfacing(db, await gallery(db, { to: today }, 2000))
    const past = rows.filter((row) => row.date < today)
    setRandom(past[Math.floor(Math.random() * past.length)])
    setRandomMessage(past.length ? '' : 'No eligible past photographs yet.')
  }
  return (
    <>
      {contact && recent}
      <div className={'ml-hero' + (study ? ' ml-study' : '')}>
        <div>
          <p className="ml-kicker">Memory Lane</p>
          <h1>The Memory Room</h1>
          <p>Ordinary days. Extraordinary memories.</p>
          <div className="ml-actions">
            <Link className="ml-primary" to="?capture=gallery">
              <Camera size={18} /> Add a photograph
            </Link>
            <Link to="?capture=daily">
              <CalendarDays size={18} /> Today’s memory
            </Link>
          </div>
        </div>
        <WorldMural world="memories"><AlbumIllustration /></WorldMural>
      </div>
      {!contact && recent}
      <div className="ml-paired">
        <section>
          <div className="ml-section-head">
            <h2>Today’s daily memory</h2>
            <Link to={root + '/calendar'}>Calendar</Link>
          </div>
          {data?.daily ? (
            <Grid db={db} rows={[data.daily]} />
          ) : (
            <p>A page for today, whenever you have a photograph to keep.</p>
          )}
        </section>
        <section>
          <div className="ml-section-head">
            <h2>On This Day</h2>
            <Link to={root + '/on-this-day'}>Look back</Link>
          </div>
          <Grid db={db} rows={data?.anniversaries.slice(0, 3) ?? []} />
        </section>
      </div>
      <section>
        <div className="ml-section-head">
          <h2>Favourites</h2>
          <button
            onClick={() => {
              void randomMemory()
            }}
          >
            Show a past memory
          </button>
        </div>
        {randomMessage && <p role="status">{randomMessage}</p>}
        {random && (
          <div role="status">
            <p>A randomly selected past photograph</p>
            <Grid db={db} rows={[random]} />
          </div>
        )}
        <Grid db={db} rows={data?.favorites ?? []} />
      </section>
      <div className="ml-paired">
        <section>
          <div className="ml-section-head">
            <h2>Recent albums</h2>
            <Link to={root + '/albums'}>All albums</Link>
          </div>
          <CollectionCards
            db={db}
            rows={albums.slice(0, 3)}
            covers={new Map(data?.covers.map((row) => [row.id, row]))}
          />
        </section>
        <section>
          <div className="ml-section-head">
            <h2>Recent photo stories</h2>
            <Link to={root + '/stories'}>All stories</Link>
          </div>
          <CollectionCards
            db={db}
            rows={stories.slice(0, 3)}
            covers={new Map(data?.covers.map((row) => [row.id, row]))}
          />
        </section>
      </div>
    </>
  )
}

function Gallery({ db, arcs }: MemoryContext) {
  const [params] = useSearchParams()
  const [arc, setArc] = useState(params.get('arc') ?? '')
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [location, setLocation] = useState('')
  const [album, setAlbum] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [favorite, setFavorite] = useState(false)
  const [compact, setCompact] = useState(false)
  const [expandedFilters, expandFilters] = useState(false)
  const [offset, setOffset] = useState(0)
  const albums = useLiveQuery(
    () => db.rows('photoCollections').where('kind').equals('album').toArray(),
    [db],
    [],
  )
  const rows = useLiveQuery(
    () =>
      gallery(
        db,
        {
          arc,
          query,
          tag,
          location,
          favorite,
          from: from || undefined,
          to: to || undefined,
          members: album
            ? new Set(albums.find((row) => row.id === album)?.photos)
            : undefined,
        },
        PAGE + 1,
        offset,
      ),
    [db, arc, query, tag, location, favorite, from, to, album, albums, offset],
    [],
  )
  const months = new Map<string, Photo[]>()
  for (const row of rows.slice(0, PAGE)) {
    const month = row.date.slice(0, 7)
    const current = months.get(month) ?? []
    current.push(row)
    months.set(month, current)
  }
  return (
    <>
      <Header title="Lifetime Gallery">
        <Link className="ml-primary" to="?capture=gallery">
          Add photograph
        </Link>
        <button onClick={() => setCompact(!compact)}>
          {compact ? 'Prints view' : 'Contact sheet view'}
        </button>
      </Header>
      <div className="ml-fields">
        <label>
          Search photographs
          <input
            autoFocus={params.has('find')}
            value={query}
            onChange={(event) => {
              setOffset(0)
              setQuery(event.target.value)
            }}
          />
        </label>
        <label>
          Arc
          <select
            value={arc}
            onChange={(event) => {
              setOffset(0)
              setArc(event.target.value)
            }}
          >
            <option value="">All photographs</option>
            <option value="outside">Outside an arc</option>
            {arcs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="ml-filter-toggle"
          aria-expanded={expandedFilters}
          onClick={() => expandFilters(!expandedFilters)}
        >
          {expandedFilters ? 'Hide filters' : 'More filters'}
        </button>
        <div className="ml-filter-extra" data-expanded={expandedFilters}>
          <label>
            Album
            <select
              value={album}
              onChange={(event) => {
                setOffset(0)
                setAlbum(event.target.value)
              }}
            >
              <option value="">All albums</option>
              {albums.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setOffset(0)
                setFrom(event.target.value)
              }}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(event) => {
                setOffset(0)
                setTo(event.target.value)
              }}
            />
          </label>
          <label>
            Tag
            <input
              value={tag}
              onChange={(event) => {
                setOffset(0)
                setTag(event.target.value)
              }}
            />
          </label>
          <label>
            Location
            <input
              value={location}
              onChange={(event) => {
                setOffset(0)
                setLocation(event.target.value)
              }}
            />
          </label>
          <label className="ml-check">
            <input
              type="checkbox"
              checked={favorite}
              onChange={(event) => {
                setOffset(0)
                setFavorite(event.target.checked)
              }}
            />
            Favourites only
          </label>
        </div>
      </div>
      {!months.size && (
        <p className="ml-muted">No photographs match these filters.</p>
      )}
      {[...months].map(([month, photos]) => (
        <section key={month}>
          <h2>
            {new Intl.DateTimeFormat(undefined, {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            }).format(new Date(month + '-01T00:00:00Z'))}
          </h2>
          <Grid db={db} rows={photos} compact={compact} />
        </section>
      ))}
      <div className="ml-actions">
        {offset > 0 && (
          <button onClick={() => setOffset(offset - PAGE)}>
            Previous photographs
          </button>
        )}
        {rows.length > PAGE && (
          <button onClick={() => setOffset(offset + PAGE)}>
            Next photographs
          </button>
        )}
      </div>
    </>
  )
}

function Calendar({ db, today, active }: MemoryContext) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(today)
  const [yearly, setYearly] = useState(false)
  const year = month.slice(0, 4)
  const rows = useLiveQuery(
    () =>
      db
        .rows('memories')
        .where('date')
        .between(
          yearly ? year + '-01-01' : month + '-01',
          yearly ? year + '-12-31' : month + '-31',
          true,
          true,
        )
        .toArray(),
    [db, year, month, yearly],
    [],
  )
  const groups = new Map<string, Photo[]>()
  for (const row of rows) {
    const key = yearly ? row.date.slice(0, 7) : row.date
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  const start = new Date(month + '-01T12:00:00Z')
  const firstDay = start.getUTCDay()
  const days = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  ).getUTCDate()
  const shift = (amount: number) => {
    const date = new Date(start)
    date.setUTCMonth(date.getUTCMonth() + amount * (yearly ? 12 : 1))
    const next = date.toISOString().slice(0, 7)
    setMonth(next)
    setSelected(next + '-01')
  }
  const records = groups.get(selected) ?? []
  const daily = records.find(
    (row) => row.kind !== 'gallery' && row.arcId === active,
  )
  return (
    <>
      <Header title="One Photo a Day">
        <button onClick={() => setYearly(!yearly)}>
          {yearly ? 'Monthly calendar' : 'Year overview'}
        </button>
      </Header>
      <div className="ml-actions">
        <button onClick={() => shift(-1)}>
          Previous {yearly ? 'year' : 'month'}
        </button>
        <strong>{yearly ? year : month}</strong>
        <button onClick={() => shift(1)}>
          Next {yearly ? 'year' : 'month'}
        </button>
      </div>
      {yearly ? (
        <div className="ml-months">
          {Array.from(
            { length: 12 },
            (_, index) => year + '-' + String(index + 1).padStart(2, '0'),
          ).map((item) => (
            <button
              key={item}
              onClick={() => {
                setMonth(item)
                setSelected(item + '-01')
                setYearly(false)
              }}
            >
              {item} · {groups.get(item)?.length ?? 0} photographs
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="ml-calendar">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <b key={day}>{day}</b>
            ))}
            {Array.from({ length: firstDay }, (_, i) => (
              <span key={'gap' + i} />
            ))}
            {Array.from(
              { length: days },
              (_, index) => month + '-' + String(index + 1).padStart(2, '0'),
            ).map((day) => (
              <button
                key={day}
                aria-pressed={day === selected}
                onClick={() => setSelected(day)}
                aria-label={
                  day + ' · ' + (groups.get(day)?.length ?? 0) + ' photographs'
                }
              >
                {Number(day.slice(-2))}
                {groups.has(day) && <small>{groups.get(day)?.length}</small>}
              </button>
            ))}
          </div>
          <section>
            <div className="ml-section-head">
              <h2>{selected}</h2>
              {daily ? (
                <Link to={photoPath(daily.id) + '?edit=1'}>
                  Edit daily photograph
                </Link>
              ) : (
                <Link to={'?capture=daily&date=' + selected}>
                  Add daily photograph
                </Link>
              )}
            </div>
            <Grid db={db} rows={records} />
          </section>
        </>
      )}
    </>
  )
}
function Anniversary({ db, today }: MemoryContext) {
  const [index, setIndex] = useState(0)
  const data = useLiveQuery(async () => {
    const rows = await onThisDay(db, today)
    return {
      rows,
      fallback: rows.length
        ? null
        : (await resurfacing(db, await gallery(db, { favorite: true }, 48)))[0],
    }
  }, [db, today])
  const years = [...new Set(data?.rows.map((row) => row.date.slice(0, 4)))]
  const year = years[index]
  return (
    <>
      <Header title="On This Day" />
      {today.endsWith('02-29') && (
        <p>Leap-day memories appear here on 29 February.</p>
      )}
      {year ? (
        <>
          <div className="ml-actions">
            <button disabled={index === 0} onClick={() => setIndex(index - 1)}>
              Newer year
            </button>
            <strong>{year}</strong>
            <button
              disabled={index >= years.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              Earlier year
            </button>
          </div>
          <Grid
            db={db}
            rows={data?.rows.filter((row) => row.date.startsWith(year)) ?? []}
          />
        </>
      ) : (
        <>
          <p>No eligible photographs match this date in an earlier year.</p>
          {data?.fallback && (
            <section>
              <h2>A favourite from another day</h2>
              <Grid db={db} rows={[data.fallback]} />
            </section>
          )}
        </>
      )}
    </>
  )
}
function Detail(props: MemoryContext) {
  const { db, arcs } = props
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [playing, setPlaying] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const data = useLiveQuery(async () => {
    const photo = await db.rows('memories').get(id)
    if (!photo) return { photo }
    const same = await db
      .rows('memories')
      .where('date')
      .equals(photo.date)
      .toArray()
    const at = same.findIndex((row) => row.id === id)
    const [before, after, collections] = await Promise.all([
      at > 0
        ? same[at - 1]
        : db.rows('memories').where('date').below(photo.date).reverse().first(),
      at < same.length - 1
        ? same[at + 1]
        : db.rows('memories').where('date').above(photo.date).first(),
      db.rows('photoCollections').where('photos').equals(id).toArray(),
    ])
    return { photo, before, after, collections }
  }, [db, id])
  const viewer = params.has('view')
  const after = data?.after
  useEffect(() => {
    if (!playing || !after) return
    const timer = window.setTimeout(
      () => navigate(photoPath(after.id) + '?view=1'),
      3500,
    )
    return () => window.clearTimeout(timer)
  }, [playing, after, navigate])
  if (!data) return <p role="status">Opening photograph…</p>
  const { photo, before, collections } = data
  if (!photo)
    return (
      <Header title="Photograph unavailable">
        <Link to={root + '/gallery'}>Back to gallery</Link>
      </Header>
    )
  const keys = (
    <div className="ml-actions">
      {before && (
        <Link to={photoPath(before.id) + (viewer ? '?view=1' : '')}>
          Previous photograph
        </Link>
      )}
      {after && (
        <Link to={photoPath(after.id) + (viewer ? '?view=1' : '')}>
          Next photograph
        </Link>
      )}
      {!viewer && <DayLink date={photo.date} />}
      {!viewer && !photo.hidden && (
        <Link
          to={
            '/atlas/keepsakes/postcard?from=photograph&id=' +
            encodeURIComponent(photo.id)
          }
        >
          Make a postcard
        </Link>
      )}
      {viewer && (
        <button disabled={!after} onClick={() => setPlaying(!playing)}>
          {playing ? 'Pause slideshow' : 'Play slideshow'}
        </button>
      )}
    </div>
  )
  return (
    <>
      <Header title={photo.caption || 'Photograph'}>
        <button onClick={() => setParams({ view: '1' })}>
          Open full-screen viewer
        </button>
        <button onClick={() => setParams({ edit: '1' })}>
          Edit photograph
        </button>
      </Header>
      <Label photo={photo} arcs={arcs} />
      <Image db={db} photo={photo} full />
      {keys}
      {photo.description && <p className="ml-prose">{photo.description}</p>}
      {photo.location && <p>{photo.location}</p>}
      {photo.tags.length > 0 && <p>{photo.tags.join(' · ')}</p>}
      {collections?.map((row) => (
        <p key={row.id}>
          <Link to={collectionPath(row.id)}>{row.title}</Link>
        </p>
      ))}
      {confirming ? (
        <p className="ml-actions">
          Delete this photograph and remove it from every album, story and
          exhibition?
          <button
            onClick={async () => {
              try {
                await removePhoto(db, photo)
                navigate(root + '/gallery')
              } catch (failure) {
                setError(
                  failure instanceof Error
                    ? failure.message
                    : 'Deletion failed.',
                )
              }
            }}
          >
            Confirm deletion
          </button>
          <button onClick={() => setConfirming(false)}>Keep photograph</button>
        </p>
      ) : (
        <button onClick={() => setConfirming(true)}>Delete photograph</button>
      )}
      {error && <p role="alert">{error}</p>}
      {viewer && (
        <Modal
          title="Photograph viewer"
          close={() => {
            setPlaying(false)
            setParams({})
          }}
        >
          <div
            className="ml-viewer"
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' && before)
                navigate(photoPath(before.id) + '?view=1')
              if (event.key === 'ArrowRight' && after)
                navigate(photoPath(after.id) + '?view=1')
            }}
            tabIndex={0}
          >
            <Image db={db} photo={photo} full />
            <Label photo={photo} arcs={arcs} />
            {keys}
          </div>
        </Modal>
      )}
      {params.has('edit') && (
        <Modal title="Edit photograph" close={() => setParams({})}>
          <Suspense fallback={<p>Opening editor…</p>}>
            <PhotoForm {...props} row={photo} done={() => setParams({})} />
          </Suspense>
        </Modal>
      )}
    </>
  )
}

function Capture(props: MemoryContext) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  if (!params.has('capture')) return null
  const daily = params.get('capture') === 'daily'
  return (
    <Modal
      title={daily ? 'Add a daily photograph' : 'Add photographs'}
      close={() => setParams({})}
    >
      <Suspense fallback={<p>Opening editor…</p>}>
        <PhotoForm
          {...props}
          today={params.get('date') ?? props.today}
          daily={daily}
          done={(id) => navigate(photoPath(id))}
        />
      </Suspense>
    </Modal>
  )
}
const navigation = [
  ['Memory Room', ''],
  ['Gallery', 'gallery'],
  ['Calendar', 'calendar'],
  ['Albums', 'albums'],
  ['Photo Stories', 'stories'],
  ['On This Day', 'on-this-day'],
  ['Museum', 'museum'],
  ['Then & Now', 'compare'],
  ['Exports', 'exports'],
  ['Storage', 'storage'],
]
export default function MemoryLane() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const data = useLiveQuery(
    async () => ({
      prefs: await db.rows('settings').get('preferences'),
      arcs: await db.rows('arcs').orderBy('start').reverse().toArray(),
    }),
    [db],
  )
  const props: MemoryContext = {
    db,
    today: localDay(
      data?.prefs?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
    arcs: data?.arcs ?? [],
    active: data?.prefs?.active,
    lastBackup: data?.prefs?.lastBackup,
  }
  return (
    <div className="ml-shell">
      <header className="ml-nav">
        <div>
          <Link to="/atlas">
            <Images size={17} /> Atlas
          </Link>
          <Link to="/personal/memories">Winter Arc Memory Wall</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label="Memory Lane navigation">
          {navigation.map(([label, path]) => (
            <NavLink key={path} end to={root + (path ? '/' + path : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="ml-main">
        {demo && (
          <p role="status">
            Demo workspace · <Link to="/">Exit demo in Winter Arc</Link>
          </p>
        )}
        <Suspense fallback={<p role="status">Opening Memory Lane…</p>}>
          <Routes>
            <Route index element={<Room {...props} />} />
            <Route path="gallery" element={<Gallery {...props} />} />
            <Route path="calendar" element={<Calendar {...props} />} />
            <Route path="on-this-day" element={<Anniversary {...props} />} />
            <Route path="photo/:id" element={<Detail {...props} />} />
            <Route
              path="albums"
              element={<Collections {...props} kind="album" />}
            />
            <Route
              path="stories"
              element={<Collections {...props} kind="story" />}
            />
            <Route
              path="museum"
              element={<Collections {...props} kind="exhibition" />}
            />
            <Route path="collection/:id" element={<Collections {...props} />} />
            <Route
              path="compare"
              element={<Workshop {...props} mode="compare" />}
            />
            <Route
              path="storage"
              element={<Workshop {...props} mode="storage" />}
            />
            <Route
              path="exports"
              element={<Workshop {...props} mode="exports" />}
            />
            <Route path="*" element={<Header title="Page unavailable" />} />
          </Routes>
        </Suspense>
        <Capture {...props} />
      </main>
    </div>
  )
}
