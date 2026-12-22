import { JourneyHistory } from './JourneyHistory'
import { ReadingTimer } from './ReadingTimer'
import {
  startTimer,
  timeRange,
  activeMs,
  elapsed,
  durationMinutes,
  type Timer,
} from './timer'
import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { importPlan } from './reading-plan'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Compass,
  Plus,
  Search,
} from 'lucide-react'
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { openCommandPalette } from '../../atlas/command-trigger'
import { formatDay, localDay } from '../../core/dates'
import { Collections } from './CollectionPanel'
import type { WinterDB } from '../../core/database'
import { matchesSearch } from '../../core/search'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { workspace } from '../../core/workspace'
import {
  BookEditor,
  ChapterEditor,
  GoalEditor,
  PassageEditor,
  SessionEditor,
} from './library-forms'
import {
  bookDetails,
  bookCategories,
  bookStatuses,
  readingContext,
  removeSession,
  type Book,
  type Chapter,
  type Commonplace,
  type Goal,
  type Session,
} from './repository'
import {
  activeJourney,
  chronological,
  forecast,
  goalValue,
  groupReading,
  inPeriod,
  position,
  positionAfter,
} from './reading-model'
import './library.css'

const root = '/atlas/library'
const Analytics = lazy(() => import('./ReadingAnalytics'))
const statusName = (status: Book['status']) =>
  status === 'Planned' ? 'Want to read' : status
const bookPath = (id: string) => root + '/book/' + encodeURIComponent(id)
const sections = [
  ['Reading Room', ''],
  ['Bookshelf', '/shelf'],
  ['Journal', '/journal'],
  ['Analytics', '/analytics'],
  ['Goals', '/goals'],
] as const
const spineColours = ['moss', 'umber', 'oxblood', 'indigo', 'olive', 'clay']
type Context = Awaited<ReturnType<typeof readingContext>>
type Edit =
  | { kind: 'book'; book?: Book }
  | {
      kind: 'session'
      id?: string
      row?: Session
      timer?: Timer
      start?: boolean
      quick?: boolean
    }
  | { kind: 'chapter'; book: Book; chapter?: Chapter; next: number }
  | {
      kind: 'passage'
      book: Book
      chapters: Chapter[]
      entry?: Commonplace
      chapterId?: string
    }
  | { kind: 'goal'; goal?: Goal }

function ReadingLamp() {
  return (
    <svg className="lib-lamp" viewBox="0 0 450 292" aria-hidden="true">
      <defs>
        <pattern
          id="lib-wall"
          width="34"
          height="34"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M34 0H0v34"
            fill="none"
            stroke="#a8a177"
            strokeOpacity=".12"
          />
        </pattern>
        <linearGradient id="lib-light" x2="0" y2="1">
          <stop stopColor="#d6ac69" stopOpacity=".5" />
          <stop offset="1" stopColor="#d6ac69" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="450" height="292" fill="url(#lib-wall)" />
      <path
        d="M48 48h176v153H48zM55 55h162v139H55z"
        fill="#28362d"
        fillRule="evenodd"
        stroke="#ad9461"
        strokeWidth="2"
      />
      <path
        d="M76 172q57-15 115 0m-108-9 42-50 28 27 24-41 20 55"
        fill="none"
        stroke="#81947b"
        strokeWidth="1.5"
      />
      <path
        d="M68 67h136v113H68z"
        fill="none"
        stroke="#708069"
        strokeDasharray="2 4"
      />
      <circle cx="166" cy="91" r="12" fill="#d7b679" />
      <path d="m279 126-53 116h165l-52-116Z" fill="url(#lib-light)" />
      <path
        d="M309 111v118h-25m25 0h24"
        fill="none"
        stroke="#bf975f"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="m293 76-27 54h86l-26-54Z"
        fill="#dbbb7d"
        stroke="#8e6b44"
        strokeWidth="2"
      />
      <path
        d="m295 82-16 42m28-42-5 42m21-42 16 42"
        stroke="#a68150"
        opacity=".52"
      />
      <path d="M0 239h450v52H0Z" fill="#614330" />
      <path
        d="M0 240h450m-450 15q108-8 226 1t224-2m-450 20q84-5 214 2t236-5"
        stroke="#9b6b4b"
        fill="none"
      />
      <path
        d="m118 220 63-11 43 11 61-6-7 45-53 7-45-17-55 9Z"
        fill="#352821"
        stroke="#c39a6b"
        strokeWidth="2"
      />
      <path
        d="m123 216 55-11 46 15 60-9-9 41-50 8-46-17-53 10Z"
        fill="#e9d9b4"
      />
      <path
        d="m224 220 1 40m-81-35 35-6m-35 14 35-6m66 4 22-4m-22 12 20-4"
        stroke="#91734e"
        fill="none"
      />
      <path
        d="M374 218h36v22h-36z"
        fill="#3f5542"
        stroke="#c19b60"
        strokeWidth="2"
      />
      <path
        d="M410 220q24-2 12 14h-12"
        fill="none"
        stroke="#c19b60"
        strokeWidth="2"
      />
      <path
        d="M387 206q-12-9 2-16t0-15"
        fill="none"
        stroke="#bdab8a"
        opacity=".55"
      />
    </svg>
  )
}

function Cover({
  book,
  horizontal = false,
}: {
  book: Book
  horizontal?: boolean
}) {
  const editionId = activeJourney(book)?.editionId
  const image =
    book.editions?.find((e) => e.id === editionId)?.image ?? book.image
  const hash = Array.from(book.id).reduce(
    (sum, letter) => sum + letter.charCodeAt(0),
    0,
  )
  return (
    <div
      className={
        'lib-cover ' +
        spineColours[hash % spineColours.length] +
        (horizontal ? ' lib-cover-small' : '')
      }
      aria-hidden="true"
    >
      {image ? (
        <img src={image} loading="lazy" decoding="async" alt="" />
      ) : (
        <>
          <Bookmark size={17} />
          <strong>{book.title}</strong>
          <small>{book.author}</small>
        </>
      )}
    </div>
  )
}

function PagePosition({ book, reads }: { book: Book; reads: Session[] }) {
  const journey = activeJourney(book)
  const total =
    book.editions?.find((e) => e.id === journey?.editionId)?.total ?? book.total
  if (!journey && book.status === 'Completed')
    return (
      <div className="lib-position">
        {total ? total + '-page edition' : 'Page total unknown'}
      </div>
    )
  const page = position(book, reads, journey)
  return (
    <div className="lib-position">
      <span>
        {total
          ? 'Page ' + page + ' of ' + total
          : page
            ? 'Page ' + page + ' · total unknown'
            : 'Page total unknown'}
      </span>
      {total > 0 && (
        <progress
          max={total}
          value={Math.min(page, total)}
          aria-label={'Progress for ' + book.title}
        />
      )}
    </div>
  )
}

function BookRow({ book, reads }: { book: Book; reads: Session[] }) {
  return (
    <Link className="lib-book-row" to={bookPath(book.id)}>
      <Cover book={book} horizontal />
      <span>
        <strong>{book.title}</strong>
        <small>
          {[
            book.author,
            book.edition,
            activeJourney(book)?.kind ?? statusName(book.status),
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
        <PagePosition book={book} reads={reads} />
      </span>
      <ArrowRight size={17} aria-hidden="true" />
    </Link>
  )
}

function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="lib-section">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

function ReadingRoom({
  data,
  groups,
  edit,
}: {
  data: Context
  groups: Map<string, Session[]>
  edit: (item: Edit) => void
}) {
  const current = data.books
    .filter((book) => book.status === 'Reading' || Boolean(activeJourney(book)))
    .sort((a, b) =>
      (groups.get(b.id)?.at(-1)?.date ?? b.start).localeCompare(
        groups.get(a.id)?.at(-1)?.date ?? a.start,
      ),
    )
  const completed = data.books
    .filter((book) => book.status === 'Completed')
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''))
  const featured = current[0]
  const recent = data.sessions.slice(-3).reverse()
  const bookIndex = new Map(data.books.map((book) => [book.id, book]))
  return (
    <>
      <header className="lib-room">
        <div className="lib-room-copy">
          <h1>Reading Room</h1>
          <Link to="/settings/studio?dataset=books">Import / Export</Link>
          <p>
            {featured
              ? 'Pick up ' + featured.title + ' where you left off.'
              : 'A place for the books you’re reading and the ones you’ll return to.'}
          </p>
          <div className="lib-actions">
            {featured && (
              <Link
                className="lib-button lib-primary"
                to={bookPath(featured.id)}
              >
                Resume reading <ArrowRight size={16} />
              </Link>
            )}
            {featured && !data.preferences?.readingTimer && (
              <button
                className="lib-button"
                onClick={() =>
                  edit({ kind: 'session', id: featured.id, start: true })
                }
              >
                Start timer
              </button>
            )}
            {data.books.length ? (
              <button
                className={'lib-button ' + (featured ? '' : 'lib-primary')}
                onClick={() =>
                  edit({
                    kind: 'session',
                    id: featured?.id,
                    quick: Boolean(featured),
                  })
                }
              >
                <Plus size={16} /> Log reading
              </button>
            ) : (
              <button
                className="lib-button lib-primary"
                onClick={() => edit({ kind: 'book' })}
              >
                <Plus size={16} /> Add a book
              </button>
            )}
            <Link className="lib-text-button" to={root + '/shelf'}>
              Browse shelves
            </Link>
          </div>
        </div>
        <WorldMural world="library">
          <ReadingLamp />
        </WorldMural>
      </header>
      <div className="lib-room-grid">
        <Section
          title="Currently reading"
          action={
            <Link to={root + '/shelf?status=Reading'}>
              See collection <ArrowRight size={14} />
            </Link>
          }
        >
          {current.length ? (
            current
              .slice(0, 4)
              .map((book) => (
                <BookRow
                  key={book.id}
                  book={book}
                  reads={groups.get(book.id) ?? []}
                />
              ))
          ) : (
            <p className="lib-muted">Books marked Reading will appear here.</p>
          )}
        </Section>
        <Section
          title="Recent reading"
          action={
            <Link to={root + '/journal'}>
              Journal <ArrowRight size={14} />
            </Link>
          }
        >
          {recent.length ? (
            recent.map((row) => (
              <div className="lib-small-log" key={row.id}>
                <time>{formatDay(row.date)}</time>
                <Link to={bookPath(row.bookId)}>
                  {bookIndex.get(row.bookId)?.title}
                </Link>
                <small>
                  {row.pages
                    ? row.pages + ' pages'
                    : row.chapters.length
                      ? row.chapters.length + ' chapters'
                      : 'Session'}
                </small>
              </div>
            ))
          ) : (
            <p className="lib-muted">
              Your reading sessions will appear here when you log them.
            </p>
          )}
        </Section>
        {completed.length > 0 && (
          <Section title="Recently completed">
            {completed.slice(0, 3).map((book) => (
              <BookRow
                key={book.id}
                book={book}
                reads={groups.get(book.id) ?? []}
              />
            ))}
          </Section>
        )}
        {data.goals.length > 0 && (
          <Section
            title="Reading goals"
            action={
              <Link to={root + '/goals'}>
                All goals <ArrowRight size={14} />
              </Link>
            }
          >
            {data.goals.slice(0, 3).map((goal) => (
              <GoalProgress key={goal.id} goal={goal} data={data} />
            ))}
          </Section>
        )}
      </div>
    </>
  )
}

function Bookshelf({
  db,
  data,
  groups,
  edit,
}: {
  db: WinterDB
  data: Context
  groups: Map<string, Session[]>
  edit: (item: Edit) => void
}) {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('title')
  const [list, setList] = useState(false)
  const [limit, setLimit] = useState(48)
  const requested = params.get('collection') ?? ''
  const collection = data.books.some((b) => b.collections?.includes(requested))
    ? requested
    : ''
  const status = params.get('status') ?? ''
  const rows = useMemo(
    () =>
      data.books
        .filter(
          (book) =>
            (!status ||
              (status === 'archive'
                ? ['Completed', 'Abandoned', 'Paused'].includes(book.status)
                : book.status === status ||
                  (status === 'Reading' && Boolean(activeJourney(book))))) &&
            (!collection || book.collections?.includes(collection)) &&
            (!category || book.category === category) &&
            matchesSearch(search, [
              book.title,
              book.author,
              book.edition ?? '',
              book.isbn ?? '',
              book.recommendedBy ?? '',
              ...(book.collections ?? []),
              book.genre ?? '',
              ...(book.tags ?? []),
            ]),
        )
        .sort((a, b) => {
          if (sort === 'recent')
            return (
              (groups.get(b.id)?.at(-1)?.date ?? b.start).localeCompare(
                groups.get(a.id)?.at(-1)?.date ?? a.start,
              ) || a.title.localeCompare(b.title)
            )
          if (sort === 'rating')
            return (
              (b.rating ?? -1) - (a.rating ?? -1) ||
              a.title.localeCompare(b.title)
            )
          return (
            a.title.localeCompare(b.title) ||
            a.edition?.localeCompare(b.edition ?? '') ||
            a.id.localeCompare(b.id)
          )
        }),
    [data.books, groups, status, category, search, sort, collection],
  )
  return (
    <>
      <header className="lib-title">
        <div>
          <h1>Bookshelf</h1>
          <p>
            {data.books.length.toLocaleString()}{' '}
            {data.books.length === 1 ? 'book' : 'books'} in your collection
          </p>
        </div>
        <button
          className="lib-button lib-primary"
          onClick={() => edit({ kind: 'book' })}
        >
          <Plus size={16} /> Add a book
        </button>
      </header>
      <Collections
        sessions={groups}
        db={db}
        books={data.books}
        collection={collection}
        select={(name) => {
          const next = new URLSearchParams(params)
          if (name) next.set('collection', name)
          else next.delete('collection')
          setParams(next)
          setLimit(48)
        }}
      />
      <div className="lib-filters">
        <label className="lib-search">
          <Search size={17} />
          <input
            aria-label="Find a book"
            autoFocus={params.has('find')}
            value={search}
            type="search"
            placeholder="Title, author, or tag"
            onChange={(e) => {
              setSearch(e.target.value)
              setLimit(48)
            }}
          />
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              const next = new URLSearchParams(params)
              if (e.target.value) next.set('status', e.target.value)
              else next.delete('status')
              setParams(next)
              setLimit(48)
            }}
          >
            <option value="">All books</option>
            {bookStatuses.map((name) => (
              <option key={name} value={name}>
                {statusName(name)}
              </option>
            ))}
            <option value="archive">Archive</option>
          </select>
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setLimit(48)
            }}
          >
            <option value="">All categories</option>
            {bookCategories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value)
              setLimit(48)
            }}
          >
            <option value="title">Title</option>
            <option value="recent">Recent activity</option>
            <option value="rating">Rating</option>
          </select>
        </label>
        <div className="lib-view">
          <button aria-pressed={!list} onClick={() => setList(false)}>
            Shelf
          </button>
          <button aria-pressed={list} onClick={() => setList(true)}>
            List
          </button>
        </div>
      </div>
      <div className="lib-shelf-links" aria-label="Collection shortcuts">
        <Link
          to={
            root +
            '/shelf?status=Planned' +
            (collection ? '&collection=' + encodeURIComponent(collection) : '')
          }
        >
          Wishlist
        </Link>
        <Link
          to={
            root +
            '/shelf?status=archive' +
            (collection ? '&collection=' + encodeURIComponent(collection) : '')
          }
        >
          Archive
        </Link>
      </div>
      {!rows.length && (
        <div className="lib-empty">
          <BookOpen size={33} />
          <h2>{data.books.length ? 'No matching books' : 'An empty shelf'}</h2>
          <p>
            {data.books.length
              ? 'Try another search or filter.'
              : 'Add a book to start your collection.'}
          </p>
        </div>
      )}
      <div className={list ? 'lib-list' : 'lib-shelves'}>
        {rows.slice(0, limit).map((book) =>
          list ? (
            <BookRow
              key={book.id}
              book={book}
              reads={groups.get(book.id) ?? []}
            />
          ) : (
            <Link
              className="lib-shelf-book"
              to={bookPath(book.id)}
              key={book.id}
            >
              <Cover book={book} />
              <strong>{book.title}</strong>
              <small>
                {activeJourney(book)?.kind ?? statusName(book.status)}
              </small>
            </Link>
          ),
        )}
      </div>
      {rows.length > limit && (
        <button
          className="lib-button lib-more"
          onClick={() => setLimit(limit + 48)}
        >
          Show more books ({rows.length - limit} remaining)
        </button>
      )}
    </>
  )
}

function SessionRows({
  rows,
  data,
  edit,
  remove,
  showTitle = false,
}: {
  rows: Session[]
  data: Context
  edit: (item: Edit) => void
  remove: (row: Session) => void
  showTitle?: boolean
}) {
  const [limit, setLimit] = useState(25)
  const books = new Map(data.books.map((row) => [row.id, row]))
  const arcs = new Map(data.arcs.map((row) => [row.id, row.name]))
  if (!rows.length)
    return <p className="lib-muted">No reading sessions in this view.</p>
  return (
    <>
      <ul className="lib-session-list">
        {rows.slice(0, limit).map((row) => (
          <li key={row.id}>
            <div>
              <time dateTime={row.date}>
                {formatDay(row.date, { dateStyle: 'medium' })}
              </time>
              {showTitle && (
                <Link to={bookPath(row.bookId)}>
                  {books.get(row.bookId)?.title}
                </Link>
              )}
              <span>
                {row.pagesRecorded === false
                  ? 'Pages unrecorded'
                  : row.pages + ' pages'}{' '}
                ·{' '}
                {row.minutes === undefined
                  ? 'Time unrecorded'
                  : row.minutes + ' min'}{' '}
                · {row.arcId ? arcs.get(row.arcId) : 'Outside any arc'}
              </span>
              {row.journeyId && (
                <small>
                  {
                    books
                      .get(row.bookId)
                      ?.journeys?.find((j) => j.id === row.journeyId)?.kind
                  }
                </small>
              )}
              {row.timing && (
                <small>
                  {timeRange(row.timing)} &middot;{' '}
                  {elapsed(activeMs(row.timing))} active
                  {row.pages && durationMinutes(row)
                    ? ' \u00b7 ' +
                      ((row.pages * 60) / durationMinutes(row)!).toFixed(1) +
                      ' pages/h'
                    : ''}
                </small>
              )}
              {row.chapters.length > 0 && (
                <small>
                  {row.chapters.length}{' '}
                  {row.chapters.length === 1 ? 'chapter' : 'chapters'} finished
                </small>
              )}
              {row.position === 'reread' && <small>Reread</small>}
              {row.position === 'set' && (
                <small>Bookmark set to page {row.to}</small>
              )}
              {row.notes && <p>{row.notes}</p>}
              {row.concepts && <p>{row.concepts}</p>}
            </div>
            <div className="lib-actions">
              <button onClick={() => edit({ kind: 'session', row })}>
                Edit session
              </button>
              <button onClick={() => remove(row)}>Delete session</button>
            </div>
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button
          className="lib-button lib-more"
          onClick={() => setLimit(limit + 25)}
        >
          Show older sessions
        </button>
      )}
    </>
  )
}

function Journal({
  data,
  edit,
  remove,
}: {
  data: Context
  edit: (item: Edit) => void
  remove: (row: Session) => void
}) {
  const [arc, setArc] = useState('')
  const [search, setSearch] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const books = new Map(data.books.map((row) => [row.id, row.title]))
  const rows = data.sessions
    .filter(
      (row) =>
        inPeriod(row.date, { start, end }) &&
        (!arc || (arc === 'outside' ? !row.arcId : row.arcId === arc)) &&
        matchesSearch(search, [
          books.get(row.bookId) ?? '',
          row.notes ?? '',
          row.concepts ?? '',
        ]),
    )
    .reverse()
  return (
    <>
      <header className="lib-title">
        <h1>Reading Journal</h1>
        <button
          className="lib-button lib-primary"
          onClick={() => edit({ kind: 'session' })}
        >
          <Plus size={16} /> Log reading
        </button>
      </header>
      <div className="lib-filters">
        <label className="lib-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search journal"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Books, notes, concepts"
          />
        </label>
        <label>
          From
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <label>
          Arc
          <select value={arc} onChange={(e) => setArc(e.target.value)}>
            <option value="">All reading</option>
            <option value="outside">Outside any arc</option>
            {data.arcs.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <SessionRows
        rows={rows}
        data={data}
        edit={edit}
        remove={remove}
        showTitle
      />
    </>
  )
}

function ProgressCurve({ book, rows }: { book: Book; rows: Session[] }) {
  if (!rows.length) return null
  const ordered = rows.slice().sort(chronological)
  let page = book.current
  const points = [
    page,
    ...ordered.map((row) => (page = positionAfter(page, row))),
  ]
  const ceiling = Math.max(book.total, 1, ...points)
  const line = points
    .map(
      (point, index) =>
        10 +
        index * (540 / (points.length - 1)) +
        ',' +
        (97 - (point / ceiling) * 78),
    )
    .join(' ')
  return (
    <svg
      className="lib-curve"
      viewBox="0 0 560 105"
      role="img"
      aria-label={
        'Bookmark position across ' + rows.length + ' reading sessions'
      }
    >
      <path
        d="M10 19H550M10 58H550M10 97H550"
        stroke="currentColor"
        opacity=".2"
      />
      <polyline
        points={line}
        fill="none"
        stroke="#926036"
        strokeWidth="3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function Details({
  data,
  groups,
  db,
  today,
  edit,
  remove,
}: {
  data: Context
  groups: Map<string, Session[]>
  db: ReturnType<typeof workspace>
  today: string
  edit: (item: Edit) => void
  remove: (row: Session) => void
}) {
  const { id } = useParams()
  const book = data.books.find((row) => row.id === id)
  const [annotationQuery, setAnnotationQuery] = useState('')
  const [params] = useSearchParams()
  const target = params.get('journey')
    ? 'journey-' + params.get('journey')
    : params.get('chapter')
      ? 'chapter-' + params.get('chapter')
      : params.get('entry')
        ? 'entry-' + params.get('entry')
        : ''
  const detail = useLiveQuery(
    async () => (id ? bookDetails(db, id) : undefined),
    [db, id],
  )
  const ready = !!detail
  useEffect(() => {
    if (!ready || !target) return
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(target)
      if (element instanceof HTMLDetailsElement) element.open = true
      element?.focus({ preventScroll: true })
      element?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [id, ready, target])
  if (!book)
    return (
      <div className="lib-empty">
        <h1>Book not found</h1>
        <Link to={root + '/shelf'}>Return to Bookshelf</Link>
      </div>
    )
  const sessions = groups.get(book.id) ?? []
  const chapters = detail?.chapters ?? []
  const journey = activeJourney(book)
  const relevant = sessions.filter((s) => s.journeyId === journey?.id)
  const byChapter = new Map<string, Commonplace[]>()
  for (const item of detail?.entries ?? []) {
    if (!item.chapterId) continue
    const group = byChapter.get(item.chapterId) ?? []
    group.push(item)
    byChapter.set(item.chapterId, group)
  }
  const filteredEntries = (detail?.entries ?? []).filter((e) =>
    [e.text, e.commentary, e.kind, ...(e.tags ?? [])]
      .join(' ')
      .toLowerCase()
      .includes(annotationQuery.trim().toLowerCase()),
  )
  const finished = new Set(relevant.flatMap((row) => row.chapters))
  const associations = new Set(
    [book.arcId, ...sessions.map((row) => row.arcId)].filter(Boolean),
  )
  const estimate = journey ? undefined : forecast(book, sessions, today)
  return (
    <>
      <article className="lib-book-detail">
        <Cover book={book} />
        <div>
          <Link to={root + '/shelf'}>Bookshelf</Link>
          <h1>{book.title}</h1>
          {book.isbn && (
            <div>
              <small>Original ISBN · {book.isbn}</small>
            </div>
          )}
          <Link
            to={
              '/atlas/second-brain/capture?source=books&id=' +
              encodeURIComponent(book.id)
            }
          >
            Capture a connected note
          </Link>
          <details className="lib-atlas-links">
            <summary>Connect this book to Atlas</summary>
            <p>
              Start a draft with this book as a source. Save it in the
              destination when ready.
            </p>
            <Link
              to={
                '/atlas/chapters/new?kind=Story&book=' +
                encodeURIComponent(book.id)
              }
            >
              Write a life story
            </Link>
            <Link
              to={'/atlas/before-30/new?book=' + encodeURIComponent(book.id)}
            >
              Create a Before 30 dream
            </Link>
          </details>
          <p>
            {[
              book.author,
              book.editions?.find((e) => e.id === journey?.editionId)?.label ??
                book.edition,
              book.category,
              book.genre,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p>
            {[
              activeJourney(book)?.kind ?? statusName(book.status),
              !journey &&
                book.completed &&
                'Finished ' +
                  formatDay(book.completed, { dateStyle: 'medium' }),
              !journey && book.rating !== undefined && book.rating + ' / 10',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {book.priority && <p>Reading priority</p>}
          {book.recommendedBy && <p>Recommended by {book.recommendedBy}</p>}
          {book.collections?.map((n) => (
            <Link
              className="lib-button"
              key={n}
              to={root + '/shelf?collection=' + encodeURIComponent(n)}
            >
              {n}
            </Link>
          ))}
          {book.tags?.length ? (
            <p className="lib-tags">{book.tags.join(' · ')}</p>
          ) : null}
          <PagePosition book={book} reads={sessions} />
          {estimate && (
            <p className="lib-muted">
              Estimated finish {formatDay(estimate, { dateStyle: 'medium' })},
              based on recent bookmark progress.
            </p>
          )}
          <div className="lib-actions">
            <button
              className="lib-button lib-primary"
              onClick={() => edit({ kind: 'session', id: book.id })}
            >
              <Plus size={16} /> Log reading
            </button>
            {!data.preferences?.readingTimer && (
              <button
                className="lib-button"
                onClick={() =>
                  edit({ kind: 'session', id: book.id, start: true })
                }
              >
                Start timer
              </button>
            )}
            <button
              className="lib-button"
              onClick={() => edit({ kind: 'book', book })}
            >
              Edit book
            </button>
          </div>
        </div>
      </article>
      <JourneyHistory
        book={book}
        db={db}
        sessions={sessions}
        arcs={data.arcs}
        today={today}
      />
      <div className="lib-room-grid">
        <Section
          title="Chapters"
          action={
            <button
              onClick={() =>
                edit({
                  kind: 'chapter',
                  book,
                  next: Math.max(0, ...chapters.map((row) => row.number)) + 1,
                })
              }
            >
              Add chapter
            </button>
          }
        >
          {chapters.length ? (
            <ol className="lib-chapters">
              {chapters.map((chapter) => (
                <li key={chapter.id}>
                  <details
                    className="lib-study"
                    tabIndex={-1}
                    id={'chapter-' + chapter.id}
                  >
                    <summary>
                      {chapter.number}. {chapter.title}
                      <small>
                        {chapter.first
                          ? 'Pages ' +
                            chapter.first +
                            '–' +
                            chapter.last +
                            ' · '
                          : ''}
                        {finished.has(chapter.id) ? 'Finished' : 'Unfinished'}
                        {' · '}
                        {byChapter.get(chapter.id)?.length ?? 0} linked{' '}
                        {byChapter.get(chapter.id)?.length === 1
                          ? 'entry'
                          : 'entries'}
                      </small>
                    </summary>
                    {chapter.summary && (
                      <>
                        <strong>Summary</strong>
                        <p>{chapter.summary}</p>
                      </>
                    )}
                    {chapter.takeaway && (
                      <>
                        <strong>Key takeaways</strong>
                        <p>{chapter.takeaway}</p>
                      </>
                    )}
                    <button
                      onClick={() =>
                        edit({
                          kind: 'passage',
                          book,
                          chapters,
                          chapterId: chapter.id,
                        })
                      }
                    >
                      Add annotation
                    </button>
                    <Link
                      className="lib-button"
                      to={
                        '/atlas/second-brain/capture?source=chapters&id=' +
                        encodeURIComponent(chapter.id)
                      }
                    >
                      Connect chapter to a note
                    </Link>
                    {byChapter.get(chapter.id)?.map((e) => (
                      <article key={e.id}>
                        <small>
                          {[
                            e.kind,
                            e.date,
                            e.page && 'p. ' + e.page,
                            book.journeys?.find((j) => j.id === e.journeyId)
                              ?.start,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                        <p>{e.text}</p>
                        <Comment entry={e} />
                        <button
                          onClick={() =>
                            edit({
                              kind: 'passage',
                              book,
                              chapters,
                              entry: e,
                            })
                          }
                        >
                          Edit annotation
                        </button>
                      </article>
                    ))}
                  </details>
                  <button
                    onClick={() =>
                      edit({
                        kind: 'chapter',
                        book,
                        chapter,
                        next: chapter.number,
                      })
                    }
                  >
                    Edit
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="lib-muted">
              Add chapters if you want to mark them as finished during a
              session.
            </p>
          )}
        </Section>
        <Section title="Reading context">
          {book.description && <p>{book.description}</p>}
          {book.notes && <p>{book.notes}</p>}
          {book.reflection && <blockquote>{book.reflection}</blockquote>}
          {associations.size > 0 && (
            <p>
              {data.arcs
                .filter((arc) => associations.has(arc.id))
                .map((arc) => arc.name)
                .join(' · ')}
            </p>
          )}
          {sessions.some((row) => !row.arcId) && (
            <p>Includes reading outside an arc.</p>
          )}
          <ProgressCurve
            book={
              journey
                ? {
                    ...book,
                    current: journey.initial,
                    total:
                      book.editions?.find((e) => e.id === journey.editionId)
                        ?.total ?? book.total,
                  }
                : book
            }
            rows={relevant}
          />
        </Section>
      </div>
      <Section
        title="Commonplace Book"
        action={
          <button onClick={() => edit({ kind: 'passage', book, chapters })}>
            Add entry
          </button>
        }
      >
        {detail?.entries.length ? (
          <>
            <input
              type="search"
              aria-label="Find annotations"
              placeholder="Find text, type or tag"
              value={annotationQuery}
              onChange={(e) => setAnnotationQuery(e.target.value)}
            />
            {!filteredEntries.length && <p>No matching entries.</p>}
            <ul className="lib-passages">
              {filteredEntries.map((entry) => (
                <li key={entry.id} id={'entry-' + entry.id} tabIndex={-1}>
                  <small>
                    {[
                      entry.kind,
                      book.journeys?.find((j) => j.id === entry.journeyId)
                        ?.kind,
                      chapters.find((chapter) => chapter.id === entry.chapterId)
                        ?.title,
                      entry.page && 'Page ' + entry.page,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                  <blockquote>{entry.text}</blockquote>
                  <Comment entry={entry} />
                  <Link
                    className="lib-button"
                    to={
                      '/atlas/second-brain/capture?source=commonplace&id=' +
                      encodeURIComponent(entry.id)
                    }
                  >
                    Connect to Second Brain
                  </Link>
                  <button
                    onClick={() =>
                      edit({ kind: 'passage', book, chapters, entry })
                    }
                  >
                    Edit entry
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="lib-muted">
            Save a passage, observation, or question from this book.
          </p>
        )}
      </Section>
      <Section title="Reading history">
        <SessionRows
          key={book.id}
          rows={sessions.slice().reverse()}
          data={data}
          edit={edit}
          remove={remove}
        />
      </Section>
      <ConnectionsPanel table="books" id={book.id} />
    </>
  )
}

function GoalProgress({ goal, data }: { goal: Goal; data: Context }) {
  const value = goalValue(goal, data.books, data.sessions)
  return (
    <div className="lib-goal">
      <strong>{goal.title}</strong>
      <span>
        {value} / {goal.target} {goal.kind === 'book' ? 'books' : goal.kind} ·{' '}
        {formatDay(goal.start, { dateStyle: 'medium' })} –{' '}
        {formatDay(goal.end, { dateStyle: 'medium' })}
      </span>
      <progress
        value={Math.min(value, goal.target)}
        max={goal.target}
        aria-label={goal.title}
      />
    </div>
  )
}

export default function Library() {
  const [demo] = useState(isDemoWorkspace)
  const db = workspace(demo)
  const data = useLiveQuery(() => readingContext(db), [db])
  const groups = useMemo(
    () => groupReading(data?.sessions ?? []),
    [data?.sessions],
  )
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])
  const [params, setParams] = useSearchParams()
  const [local, setLocal] = useState<Edit>()
  const [captureBook, loadChapters] = useState('')
  const [importing, setImporting] = useState(false)
  const [writeError, setWriteError] = useState('')
  const routeAction = params.get('action')
  const quick =
    routeAction === 'log' || routeAction === 'resume'
      ? (data?.preferences?.readingTimer?.bookId ??
        data?.books
          .filter(
            (book) => book.status === 'Reading' || Boolean(activeJourney(book)),
          )
          .sort((a, b) =>
            (groups.get(b.id)?.at(-1)?.date ?? b.start).localeCompare(
              groups.get(a.id)?.at(-1)?.date ?? a.start,
            ),
          )[0]?.id)
      : undefined
  const action: Edit | undefined =
    local ??
    (routeAction === 'add'
      ? { kind: 'book' }
      : routeAction === 'log'
        ? { kind: 'session', id: quick }
        : undefined)
  const chapterBook =
    captureBook ||
    (action?.kind === 'session' ? (action.row?.bookId ?? action.id ?? '') : '')
  const chapterData = useLiveQuery(
    async () =>
      chapterBook
        ? { id: chapterBook, ...(await bookDetails(db, chapterBook)) }
        : undefined,
    [db, chapterBook],
  )
  function close() {
    setLocal(undefined)
    loadChapters('')
    if (routeAction) setParams({}, { replace: true })
  }
  function edit(value: Edit) {
    loadChapters('')
    if (value.kind === 'session' && value.start && value.id) {
      const book = data?.books.find((b) => b.id === value.id)
      if (book) {
        setWriteError('')
        const journey = activeJourney(book)
        void startTimer(
          db,
          book.id,
          position(book, groups.get(book.id) ?? [], journey),
          journey?.id,
        )
          .then(() => window.scrollTo(0, 0))
          .catch((e) => setWriteError(String(e)))
      }
      return
    }
    setLocal(value)
  }
  function open(id: string) {
    navigate(bookPath(id))
    setLocal(undefined)
    loadChapters('')
  }
  const remove = async (row: Session) => {
    if (!window.confirm('Delete this reading session?')) return
    try {
      await removeSession(db, row.id)
      setWriteError('')
    } catch (error) {
      setWriteError(error instanceof Error ? error.message : String(error))
    }
  }
  const today = localDay(
    data?.preferences?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  )
  if (!data)
    return (
      <p className="route-loading" role="status">
        Opening the Library…
      </p>
    )
  return (
    <div className="library-world">
      <aside className="lib-rail">
        <Link className="lib-atlas" to="/atlas">
          <Compass size={19} /> Atlas
        </Link>
        <span className="lib-brand">
          <BookOpen size={22} /> Library
        </span>
        <nav aria-label="Library navigation">
          {sections.map(([label, path]) => (
            <NavLink end key={path} to={root + path}>
              {label}
            </NavLink>
          ))}
        </nav>
        <Link className="lib-winter" to="/library">
          Winter Arc reading <ArrowRight size={14} />
        </Link>
      </aside>
      <main className="lib-main">
        <div className="lib-top">
          <Link to="/library" className="lib-mobile-atlas">
            Winter Arc reading
          </Link>
          <Link to="/atlas" className="lib-mobile-atlas">
            <Compass size={18} /> Atlas
          </Link>
          {demo && <span>Demo workspace</span>}
          <button onClick={openCommandPalette}>
            <Search size={17} /> Command palette
          </button>
        </div>
        {writeError && (
          <p className="lib-error" role="alert">
            {writeError}
          </p>
        )}
        {data.preferences?.readingTimer && (
          <ReadingTimer
            key={data.preferences.readingTimer.id}
            db={db}
            timer={data.preferences.readingTimer}
            book={data.books.find(
              (b) => b.id === data.preferences?.readingTimer?.bookId,
            )}
            review={(timer) =>
              edit({ kind: 'session', id: timer.bookId, timer })
            }
            capture={async (book) =>
              edit({
                kind: 'passage',
                book,
                chapters: (await bookDetails(db, book.id)).chapters,
              })
            }
          />
        )}
        <Routes>
          <Route
            index
            element={
              routeAction === 'resume' && quick ? (
                <Navigate to={bookPath(quick)} replace />
              ) : (
                <ReadingRoom data={data} groups={groups} edit={edit} />
              )
            }
          />
          <Route
            path="shelf"
            element={
              <Bookshelf
                db={db}
                key={location.pathname}
                data={data}
                groups={groups}
                edit={edit}
              />
            }
          />
          <Route
            path="journal"
            element={<Journal data={data} edit={edit} remove={remove} />}
          />
          <Route
            path="book/:id"
            element={
              <Details
                data={data}
                groups={groups}
                db={db}
                today={today}
                edit={edit}
                remove={remove}
              />
            }
          />
          <Route
            path="analytics"
            element={
              <Suspense
                fallback={<p role="status">Opening reading analytics…</p>}
              >
                <Analytics
                  books={data.books}
                  sessions={data.sessions}
                  arcs={data.arcs}
                  today={today}
                />
              </Suspense>
            }
          />
          <Route
            path="goals"
            element={
              <>
                <header className="lib-title">
                  <div>
                    <h1>Reading Goals</h1>
                    <p>
                      Choose what you want to read and the time you want to give
                      it.
                    </p>
                  </div>
                  <button
                    className="lib-button lib-primary"
                    onClick={() => edit({ kind: 'goal' })}
                  >
                    <Plus size={16} /> Add goal
                  </button>
                </header>
                <section className="lib-goal">
                  <strong>2027 — The Year of Intellectual Expansion</strong>
                  <p>
                    30 books · 9,000 pages · 300 reading days · 15,000 minutes
                  </p>
                  {data.goals.some(
                    (goal) => goal.id === 'expansion-2027-year-books',
                  ) ? (
                    <p>
                      Plan added. Search the shelf by month to find your books.
                    </p>
                  ) : (
                    <button
                      className="lib-button lib-primary"
                      disabled={importing}
                      onClick={async () => {
                        setImporting(true)
                        setWriteError('')
                        try {
                          await importPlan(db)
                        } catch (error) {
                          setWriteError(
                            error instanceof Error
                              ? error.message
                              : String(error),
                          )
                        } finally {
                          setImporting(false)
                        }
                      }}
                    >
                      {importing ? 'Adding plan…' : 'Add 30 books and 32 goals'}
                    </button>
                  )}
                </section>
                {data.goals.length ? (
                  <ul className="lib-goal-list">
                    {data.goals.map((goal) => (
                      <li key={goal.id}>
                        <GoalProgress goal={goal} data={data} />
                        <button onClick={() => edit({ kind: 'goal', goal })}>
                          Edit goal
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="lib-empty">
                    <h2>No reading goals yet</h2>
                    <p>
                      Set a target for books, pages, or a book you want to
                      finish.
                    </p>
                  </div>
                )}
              </>
            }
          />
          <Route
            path="*"
            element={
              <div className="lib-empty">
                <h1>Page not found</h1>
                <Link to={root}>Return to the Reading Room</Link>
              </div>
            }
          />
        </Routes>
      </main>
      {action?.kind === 'book' && (
        <BookEditor
          db={db}
          book={action.book}
          today={today}
          close={close}
          open={open}
        />
      )}
      {action?.kind === 'session' && (
        <SessionEditor
          db={db}
          books={data.books}
          sessions={data.sessions}
          arcs={data.arcs}
          today={today}
          preferred={action.id}
          quick={action.quick}
          timer={action.timer}
          prior={action.row}
          chapters={chapterData?.id === chapterBook ? chapterData.chapters : []}
          loadChapters={loadChapters}
          close={close}
        />
      )}
      {action?.kind === 'chapter' && (
        <ChapterEditor
          db={db}
          book={action.book}
          chapter={action.chapter}
          next={action.next}
          close={close}
        />
      )}
      {action?.kind === 'passage' && (
        <PassageEditor
          db={db}
          book={action.book}
          chapters={action.chapters}
          entry={action.entry}
          chapterId={action.chapterId}
          today={today}
          close={close}
        />
      )}
      {action?.kind === 'goal' && (
        <GoalEditor
          db={db}
          books={data.books}
          goal={action.goal}
          today={today}
          close={close}
        />
      )}
    </div>
  )
}

function Comment({ entry }: { entry: Commonplace }) {
  return (
    <>
      {entry.commentary && (
        <p style={{ whiteSpace: 'pre-wrap' }}>{entry.commentary}</p>
      )}
      <small>{entry.tags?.map((t) => '#' + t).join(' ')}</small>
    </>
  )
}
