import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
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
import { Clapperboard, Film, Plus, Ticket as TicketIcon } from 'lucide-react'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { localDay } from '../../core/dates'
import {
  resumeLabel,
  videoCategories,
  youtubeId,
  youtubeUrl,
} from '../../core/youtube'
import { stampRow } from '../../core/identity'
import { matchesSearch } from '../../core/search'
import { openCommandPalette } from '../../atlas/command-trigger'
import type { Row, WinterDB } from '../../core/database'
import { ScreeningForm, TitleForm } from './Forms'
import {
  diary,
  isSeries,
  lobby,
  mediaTypes,
  removeScreening,
  saveTitle,
  statuses,
  type Screening,
  type Title,
} from './repository'
import { filterQueue, seriesProgress, tickets } from './screenings'
import './cinema.css'

export const root = '/atlas/cinema'
const SmartImport = lazy(() => import('./SmartImport'))
const Analytics = lazy(() => import('./Analytics'))
export type CinemaProps = {
  db: WinterDB
  today: string
  arcs: Row<'arcs'>[]
  active?: string
}
const titlePath = (id: string) => root + '/title/' + encodeURIComponent(id)
const defaultPageSize = 24

export function Poster({ title }: { title: Title }) {
  return title.image ? (
    <img className="cin-poster" src={title.image} loading="lazy" alt="" />
  ) : (
    <div
      className="cin-poster cin-placeholder"
      style={{
        backgroundColor: ['#572939', '#37524a', '#494052', '#573c2d'][
          title.title.charCodeAt(0) % 4
        ],
      }}
      aria-hidden="true"
    >
      <Film size={24} />
      <span>{title.title}</span>
    </div>
  )
}
function Cards({
  rows,
  compact = false,
}: {
  rows: Title[]
  compact?: boolean
}) {
  if (!rows.length) return <p className="cin-muted">No titles here yet.</p>
  return (
    <div className={compact ? 'cin-cards cin-list' : 'cin-cards'}>
      {rows.map((title) => (
        <Link key={title.id} to={titlePath(title.id)} className="cin-card">
          <Poster title={title} />
          <strong>{title.title}</strong>
          <small>
            {[title.year, title.type, title.favorite ? 'Favourite' : '']
              .filter(Boolean)
              .join(' · ')}
          </small>
        </Link>
      ))}
    </div>
  )
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cin-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}
function More({
  visible,
  total,
  next,
}: {
  visible: number
  total: number
  next: () => void
}) {
  return visible < total && <button onClick={next}>Show more</button>
}
function Marquee() {
  return (
    <svg className="cin-marquee-art" viewBox="0 0 400 240" aria-hidden="true">
      <path fill="#301e29" d="M0 0h400v240H0z" />
      <path fill="#572939" d="M0 0h85L65 150 0 205zm400 0h-85l20 150 65 55z" />
      <path
        fill="none"
        stroke="#ad8058"
        strokeWidth="2"
        d="M12 12h376v216H12zm10 10h356v196H22zM100 61h200l22 23v78l-22 20H100l-22-20V84z"
      />
      <path
        fill="#e8c781"
        d="m200 46 9 37 38 10-38 10-9 35-10-35-36-10 36-10z"
      />
      <path
        stroke="#e8c781"
        strokeWidth="3"
        d="M120 151h160m-133 10h106M112 76l23 17m153-17-23 17M115 124l21-13m148 13-20-13"
      />
      {[40, 65, 90, 115, 140, 165, 190, 215, 240, 265, 290, 315, 340, 365].map(
        (x) => (
          <circle key={x} cx={x} cy="202" r="2" fill="#e8c781" />
        ),
      )}
    </svg>
  )
}
function Lobby({ db }: CinemaProps) {
  const [params] = useSearchParams()
  const data = useLiveQuery(() => lobby(db), [db])
  const projection = params.get('composition') === 'projection'
  const study = params.get('composition') === 'marquee'
  const recent = [
    ...new Map(
      data?.titles.flatMap((title) => (title ? [[title.id, title]] : [])),
    ).values(),
  ].slice(0, 6)
  const completed = [
    ...new Map(
      [
        ...(data?.completed ?? []),
        ...(data?.cycleTitles ?? []).filter((title) => title !== undefined),
      ].map((title) => [title.id, title]),
    ).values(),
  ]
  const ticketRows = tickets(completed, data?.cycles ?? []).slice(0, 3)
  const following = data?.watching[0]
  const marquee = (
    <section className={'cin-marquee' + (study ? ' cin-marquee-study' : '')}>
      <div>
        <span className="cin-kicker">Atlas picture house</span>
        <h1>Cinema Club</h1>
          <Link to="/settings/studio?dataset=media">Import / Export</Link>
        {following && (
          <p>
            Now showing <strong>{following.title}</strong>
          </p>
        )}
        <div className="cin-actions">
          <Link className="cin-primary" to="?action=log">
            <Clapperboard size={17} /> Log viewing
          </Link>
          {following ? (
            <Link to={titlePath(following.id)}>Resume watching</Link>
          ) : (
            <Link to="?action=add">
              <Plus size={16} /> Add title
            </Link>
          )}
        </div>
      </div>
      <WorldMural world="cinema"><Marquee /></WorldMural>
    </section>
  )
  const recentSection = (
    <Section title="Recently watched">
      <Cards rows={recent} />
    </Section>
  )
  return (
    <>
      {projection ? (
        <div className="cin-projection">
          {recentSection}
          {marquee}
        </div>
      ) : (
        marquee
      )}
      <div className="cin-splits">
        <Section title="Currently watching">
          <Cards rows={data?.watching ?? []} compact />
        </Section>
        <Section title="Watchlist">
          <Cards rows={data?.queue ?? []} compact />
          <Link to={root + '/watchlist'}>Next screening</Link>
        </Section>
      </div>
      {!projection && recentSection}
      <Section title="Recently completed">
        <Cards
          rows={[
            ...new Map(
              ticketRows.map((ticket) => [ticket.title.id, ticket.title]),
            ).values(),
          ]}
        />
      </Section>
      <Section title="Personal reviews">
        {data?.reviewed.map((title) => (
          <article className="cin-note" key={title.id}>
            <Link to={titlePath(title.id)}>{title.title}</Link>
            <p>
              {title.spoilers
                ? 'Spoiler review · open title to reveal'
                : title.review?.slice(0, 150)}
            </p>
          </article>
        ))}
      </Section>
      <Section title="Recent tickets">
        {ticketRows.map((ticket) => (
          <Ticket key={ticket.id} ticket={ticket} />
        ))}
      </Section>
    </>
  )
}

function Archive({ db, queue = false }: { db: WinterDB; queue?: boolean }) {
  const [params] = useSearchParams()
  const [query, search] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [videoCategory, setVideoCategory] = useState('')
  const [genre, setGenre] = useState('')
  const [language, setLanguage] = useState('')
  const [mood, setMood] = useState('')
  const [time, setTime] = useState('')
  const [compact, setCompact] = useState(false)
  const [visible, setVisible] = useState(defaultPageSize)
  const [chosen, choose] = useState('')
  const searching = Boolean(query.trim())
  const bounded = !queue && !searching && !type && !status && !videoCategory
  const rows = useLiveQuery(
    () =>
      queue
        ? db.rows('media').where('status').equals('Watchlist').toArray()
        : bounded
          ? db
              .rows('media')
              .orderBy('title')
              .limit(visible + 1)
              .toArray()
          : type
            ? db.rows('media').where('type').equals(type).sortBy('title')
            : status
              ? db.rows('media').where('status').equals(status).sortBy('title')
              : db.rows('media').orderBy('title').toArray(),
    [db, queue, type, status, bounded, visible],
    [],
  )
  const filtered = (
    queue
      ? filterQueue(rows, { type, genre, language, mood, time: Number(time) })
      : rows.filter(
          (row) =>
            (!type || row.type === type) && (!status || row.status === status),
        )
  ).filter(
    (row) =>
      (!videoCategory || row.videoCategory === videoCategory) &&
      matchesSearch(query, [
        row.title,
        row.creator ?? '',
        row.genre ?? '',
        row.tags?.join(' ') ?? '',
      ]),
  )
  const pick =
    filtered.find((row) => row.id === chosen) ??
    (params.has('choose') ? filtered[0] : undefined)
  return (
    <>
      <header className="cin-heading">
        <h1>{queue ? 'Next Screening' : 'Film Archive'}</h1>
        <Link className="cin-primary" to="?action=add">
          Add title
        </Link>
      </header>
      <div className="cin-filters">
        <label>
          Search titles
          <input
            value={query}
            onChange={(event) => {
              search(event.target.value)
              setVisible(defaultPageSize)
            }}
            autoFocus={params.has('find')}
          />
        </label>
        <label>
          Media type
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">All media</option>
            {mediaTypes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Video category
          <select
            value={videoCategory}
            onChange={(event) => setVideoCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {videoCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        {queue ? (
          <>
            <label>
              Genre
              <input
                value={genre}
                onChange={(event) => setGenre(event.target.value)}
              />
            </label>
            <label>
              Language
              <input
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
              />
            </label>
            <label>
              Mood tag
              <input
                value={mood}
                onChange={(event) => setMood(event.target.value)}
              />
            </label>
            <label>
              Minutes available
              <input
                min="0"
                type="number"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </label>
          </>
        ) : (
          <label>
            Status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="cin-actions">
        <button onClick={() => setCompact(!compact)}>
          {compact ? 'Poster wall' : 'Compact list'}
        </button>
        {queue && (
          <button
            disabled={!filtered.length}
            onClick={() => choose(filtered[0].id)}
          >
            Choose next screening
          </button>
        )}
      </div>
      {pick && (
        <p role="status">
          Next screening <Link to={titlePath(pick.id)}>{pick.title}</Link>
        </p>
      )}
      <Cards rows={filtered.slice(0, visible)} compact={compact} />
      <More
        visible={visible}
        total={filtered.length}
        next={() => setVisible(visible + defaultPageSize)}
      />
    </>
  )
}

function ScreeningRows({
  rows,
  titles,
  arcs,
  db,
}: {
  rows: Screening[]
  titles: Map<string, Title>
  arcs: Row<'arcs'>[]
  db: WinterDB
}) {
  const [deleting, setDeleting] = useState<string>()
  const [error, setError] = useState('')
  return (
    <div className="cin-filmstrip">
      {!rows.length && <p className="cin-muted">No screenings in this view.</p>}
      {rows.map((row) => (
        <article key={row.id} className="cin-screening">
          <time dateTime={row.date}>{row.date}</time>
          <div>
            <Link to={titlePath(row.mediaId)}>
              {titles.get(row.mediaId)?.title ?? 'Title unavailable'}
            </Link>
            <p>
              {[
                row.minutes === undefined
                  ? 'Duration unavailable'
                  : row.minutes + ' min',
                row.arcId
                  ? arcs.find((arc) => arc.id === row.arcId)?.name
                  : 'Outside an arc',
                row.rewatch && 'Rewatch',
                row.outcome === 'completed' && 'Completed cycle',
                row.outcome === 'season' && 'Season completed',
                row.outcome === 'partial' && 'Partial',
                titles.get(row.mediaId)?.rating !== undefined &&
                  titles.get(row.mediaId)?.rating + '/10',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {row.notes &&
              (row.spoilers ? (
                <details>
                  <summary>Reveal spoiler notes</summary>
                  <p>{row.notes}</p>
                </details>
              ) : (
                <p>{row.notes}</p>
              ))}
          </div>
          <div className="cin-actions">
            <Link to={'?screening=' + encodeURIComponent(row.id)}>Edit</Link>
            {deleting === row.id ? (
              <>
                <button
                  onClick={async () => {
                    try {
                      await removeScreening(db, row.id)
                      setDeleting(undefined)
                    } catch {
                      setError('Could not remove screening.')
                    }
                  }}
                >
                  Confirm deletion
                </button>
                <button onClick={() => setDeleting(undefined)}>Cancel</button>
              </>
            ) : (
              <button onClick={() => setDeleting(row.id)}>Delete</button>
            )}
          </div>
        </article>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

function Diary(props: CinemaProps) {
  const { db, arcs } = props
  const [visible, setVisible] = useState(defaultPageSize)
  const [arc, setArc] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('')
  const data = useLiveQuery(async () => {
    const ids = type
      ? new Set(await db.rows('media').where('type').equals(type).primaryKeys())
      : undefined
    const rows = await diary(db, { arc, from, to }, visible + 1, ids)
    const titles = await db
      .rows('media')
      .bulkGet([...new Set(rows.map((row) => row.mediaId))])
    return { rows, titles }
  }, [db, arc, from, to, type, visible])
  return (
    <>
      <header className="cin-heading">
        <h1>Screening Diary</h1>
        <Link className="cin-primary" to="?action=log">
          Log viewing
        </Link>
      </header>
      <div className="cin-filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <label>
          Arc
          <select value={arc} onChange={(event) => setArc(event.target.value)}>
            <option value="">All arcs</option>
            {arcs.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Media type
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">All media</option>
            {mediaTypes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <ScreeningRows
        {...props}
        rows={data?.rows.slice(0, visible) ?? []}
        titles={
          new Map(
            data?.titles.flatMap((title) => (title ? [[title.id, title]] : [])),
          )
        }
      />
      <More
        visible={visible}
        total={data?.rows.length ?? 0}
        next={() => setVisible(visible + defaultPageSize)}
      />
    </>
  )
}

export function Ticket({
  ticket,
}: {
  ticket: ReturnType<typeof tickets>[number]
}) {
  return (
    <article className="cin-ticket">
      <TicketIcon aria-hidden="true" />
      <div>
        <span className="cin-kicker">
          Cinema Club · {ticket.rewatch ? 'Rewatch' : 'Screening'}
        </span>
        <h3>{ticket.title.title}</h3>
        <p>
          {[
            ticket.date,
            ticket.title.year,
            ticket.title.type,
            ticket.title.genre,
            ticket.title.rating === undefined
              ? ''
              : ticket.title.rating + '/10',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <Link
        to={root + '/tickets?ticket=' + encodeURIComponent(ticket.id)}
        aria-label={'View ticket for ' + ticket.title.title}
      >
        Stub
      </Link>
    </article>
  )
}
function TicketCollection({ db }: CinemaProps) {
  const [params] = useSearchParams()
  const [visible, setVisible] = useState(defaultPageSize)
  const [error, setError] = useState('')
  const rows = useLiveQuery(
    async () =>
      tickets(
        await db.rows('media').toArray(),
        await db
          .rows('watch')
          .where('[outcome+date]')
          .between(['completed', '0000'], ['completed', '9999'], true, true)
          .toArray(),
      ),
    [db],
    [],
  )
  const id = params.get('ticket')
  const selected = id ? rows.filter((row) => row.id === id) : rows
  return (
    <>
      <header className="cin-heading">
        <h1>{id ? 'Screening Ticket' : 'Ticket Collection'}</h1>
        <button onClick={() => window.print()}>
          Print {id ? 'ticket' : 'ticket sheet'}
        </button>
      </header>
      {id && <Link to={root + '/tickets'}>Back to ticket collection</Link>}
      {id && selected[0] && (
        <div className="cin-actions">
          <button
            onClick={async () => {
              try {
                await (await import('./ticket-image')).exportTicket(selected[0])
              } catch {
                setError('Could not export this ticket.')
              }
            }}
          >
            Download ticket PNG
          </button>
          <small>{id}</small>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!selected.length && (
        <p className="cin-muted">
          {id
            ? 'This ticket no longer has a completion record.'
            : 'Complete a viewing cycle to collect your first ticket.'}
        </p>
      )}
      {selected.slice(0, visible).map((ticket) => (
        <Ticket key={ticket.id} ticket={ticket} />
      ))}
      <More
        visible={visible}
        total={selected.length}
        next={() => setVisible(visible + defaultPageSize)}
      />
    </>
  )
}

function Detail(props: CinemaProps) {
  const { db, arcs } = props
  const { id = '' } = useParams()
  const data = useLiveQuery(
    async () => ({
      title: await db.rows('media').get(id),
      rows: await db
        .rows('watch')
        .where('[mediaId+date]')
        .between([id, '0000'], [id, '9999'], true, true)
        .reverse()
        .toArray(),
    }),
    [db, id],
  )
  const [visible, setVisible] = useState(defaultPageSize)
  const [error, setError] = useState('')
  if (!data) return <p role="status">Opening title…</p>
  if (!data.title) return <h1>Title unavailable</h1>
  const { title, rows } = data
  const progress = seriesProgress(title, rows)
  const stubs = tickets([title], rows)
  const notes = [
    title.review,
    title.reflection,
    title.characters,
    title.scenes,
    title.quote,
  ].filter(Boolean)
  async function update(status: Title['status']) {
    try {
      await saveTitle(db, {
        ...title,
        ...stampRow(title.id, title.created),
        status,
      })
    } catch {
      setError('Could not update the title.')
    }
  }
  return (
    <>
      <header className="cin-detail">
        <Poster title={title} />
        <div>
          <span className="cin-kicker">
            {title.type} {title.year}
          </span>
          <h1>{title.title}</h1>
          <Link to={'/atlas/second-brain/capture?source=media&id=' + encodeURIComponent(title.id)}>Capture a connected note</Link>
          <p>
            {[
              title.genre,
              title.language,
              title.country,
              title.creator,
              title.runtime && title.runtime + ' min',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p>
            {title.status === 'Archived' ||
            title.status === 'Dropped' ||
            title.status === 'Paused'
              ? title.status
              : stubs.length
                ? 'Completed'
                : title.status === 'Watchlist'
                  ? 'Want to watch'
                  : title.status}
            {title.favorite ? ' · Favourite' : ''}
            {title.rating !== undefined ? ' · ' + title.rating + '/10' : ''}
          </p>
          <div className="cin-actions">
            <Link
              className="cin-primary"
              to={'?action=log&title=' + encodeURIComponent(id)}
            >
              Log viewing
            </Link>
            <Link to={'?edit=' + encodeURIComponent(id)}>Edit title</Link>
            {title.status === 'Watchlist' && (
              <button onClick={() => void update('Watching')}>
                Start watching
              </button>
            )}
            {title.status !== 'Archived' && (
              <button onClick={() => void update('Archived')}>
                Archive title
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {title.type === 'YouTube Video' ? (
            <YouTubeDetails db={db} title={title} rows={rows} />
          ) : (
            title.reference && (
              <a href={title.reference} rel="noreferrer" target="_blank">
                External reference
              </a>
            )
          )}
        </div>
      </header>
      {isSeries(title) && (
        <Section title="Series progress">
          <p>
            {progress.watched.size} identified episodes · {progress.aggregate}{' '}
            count-only episodes
            {title.total ? ' · ' + title.total + ' planned' : ''}
          </p>
          {progress.position ? (
            <p>Manual position {progress.position}</p>
          ) : (
            progress.latest && (
              <p>Latest identified viewing {progress.latest}</p>
            )
          )}
          {progress.seasons.size > 0 && (
            <p>
              Completed seasons{' '}
              {[...progress.seasons].sort((a, b) => a - b).join(', ')}
            </p>
          )}
          {Object.keys(title.seasonTotals ?? {}).length > 0 && (
            <p>
              {Object.entries(title.seasonTotals ?? {})
                .map(
                  ([season, number]) =>
                    'Season ' + season + ' · ' + number + ' episodes',
                )
                .join(' / ')}
            </p>
          )}
          <p>{[...progress.watched].slice(0, 30).join(', ')}</p>
        </Section>
      )}
      <Section title="Personal review">
        {notes.length === 0 ? (
          <p className="cin-muted">No personal notes yet.</p>
        ) : title.spoilers ? (
          <details>
            <summary>Reveal spoiler notes</summary>
            {notes.map((note, index) => (
              <p key={index}>{note}</p>
            ))}
          </details>
        ) : (
          notes.map((note, index) => <p key={index}>{note}</p>)
        )}
      </Section>
      <Section title="Viewing history">
        <p>
          {stubs.length} completed cycles ·{' '}
          {stubs.filter((row) => row.rewatch).length} completed rewatches
        </p>
        <p>
          {arcs
            .filter(
              (arc) =>
                arc.id === title.arcId ||
                rows.some((row) => row.arcId === arc.id),
            )
            .map(({ name }) => name)
            .join(' · ')}
        </p>
        <ScreeningRows
          {...props}
          rows={rows.slice(0, visible)}
          titles={new Map([[title.id, title]])}
        />
        <More
          visible={visible}
          total={rows.length}
          next={() => setVisible(visible + defaultPageSize)}
        />
      </Section>
      <Section title="Tickets">
        {stubs.slice(0, visible).map((ticket) => (
          <Ticket key={ticket.id} ticket={ticket} />
        ))}
      </Section>
      <ConnectionsPanel table="media" id={id} />
    </>
  )
}

function YouTubeDetails({
  db,
  title,
  rows,
}: {
  db: WinterDB
  title: Title
  rows: Screening[]
}) {
  const linked = useLiveQuery(
    async () => {
      const [concepts, expeditions] = await Promise.all([
        db.rows('skills').bulkGet(title.conceptIds ?? []),
        db.rows('expeditions').bulkGet(title.expeditionIds ?? []),
      ])
      return [
        ...concepts.flatMap((row) =>
          row ? [{ id: row.id, title: row.name, path: 'concepts' }] : [],
        ),
        ...expeditions.flatMap((row) =>
          row ? [{ id: row.id, title: row.title, path: 'expeditions' }] : [],
        ),
      ]
    },
    [db, title.conceptIds, title.expeditionIds],
    [],
  )
  const id = youtubeId(title.reference)
  const position = title.resumeSeconds
  const duration =
    title.videoDurationSeconds ??
    (title.runtime ? title.runtime * 60 : undefined)
  const recorded = rows.flatMap((row) =>
    row.minutes === undefined ? [] : [row.minutes],
  )
  return (
    <div className="cin-video-detail">
      {title.videoCategory && <p>{title.videoCategory}</p>}
      {title.videoReleaseDate && (
        <p>
          Released <time>{title.videoReleaseDate}</time>
        </p>
      )}
      {id && (
        <div className="cin-actions">
          <a href={youtubeUrl(id)} rel="noreferrer" target="_blank">
            Open on YouTube
          </a>
          {position !== undefined && (
            <a href={youtubeUrl(id, position)} rel="noreferrer" target="_blank">
              Resume at {resumeLabel(position)}
            </a>
          )}
        </div>
      )}
      {position !== undefined && (
        <p>
          Recorded position {resumeLabel(position)}
          {duration ? ' of ' + resumeLabel(duration) : ''}
        </p>
      )}
      {position !== undefined && duration && (
        <progress
          aria-label="Recorded viewing progress"
          value={Math.min(position, duration)}
          max={duration}
        />
      )}
      {recorded.length > 0 && (
        <p>
          Logged viewing time {recorded.reduce((sum, value) => sum + value, 0)}{' '}
          minutes
        </p>
      )}
      {title.takeaways && (
        <>
          <h2>Key takeaways</h2>
          <p className="cin-takeaways">{title.takeaways}</p>
        </>
      )}
      {!!linked.length && (
        <ul aria-label="Learning references">
          {linked.map((row) => (
            <li key={row.path + row.id}>
              <Link
                to={
                  '/atlas/skills/' + row.path + '/' + encodeURIComponent(row.id)
                }
              >
                {row.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AddTitle({
  db,
  today,
  done,
}: {
  db: WinterDB
  today: string
  done: (id: string) => void
}) {
  const [prefill, setPrefill] = useState<Partial<Title>>()
  const [version, revision] = useState(0)
  return (
    <>
      <Suspense fallback={<p role="status">Opening the link importer?</p>}>
        <SmartImport
          db={db}
          done={done}
          edit={(draft) => {
            setPrefill(draft)
            revision((value) => value + 1)
          }}
        />
      </Suspense>
      <h3>{prefill ? 'Review title details' : 'Enter title manually'}</h3>
      <TitleForm
        key={version}
        db={db}
        today={today}
        done={done}
        prefill={prefill}
      />
    </>
  )
}

function Editor(props: CinemaProps) {
  const { db } = props
  const [params, update] = useSearchParams()
  const navigate = useNavigate()
  const action = params.get('action')
  const editing = params.get('edit')
  const screening = params.get('screening')
  const wantsLog = action === 'log' || Boolean(screening)
  const data = useLiveQuery(
    async () => ({
      titles: wantsLog ? await db.rows('media').orderBy('title').toArray() : [],
      title: editing ? await db.rows('media').get(editing) : undefined,
      screening: screening ? await db.rows('watch').get(screening) : undefined,
      resume:
        action === 'resume'
          ? await db.rows('media').where('status').equals('Watching').first()
          : undefined,
    }),
    [db, wantsLog, action, editing, screening],
  )
  const close = () => update({}, { replace: true })
  if (
    !data ||
    (!wantsLog && !editing && action !== 'add' && action !== 'resume')
  )
    return null
  return (
    <CinemaDialog
      label={
        wantsLog
          ? 'Log viewing'
          : action === 'resume'
            ? 'Resume watching'
            : 'Title editor'
      }
      close={close}
    >
      <div className="cin-editor-body">
        <header className="cin-heading">
          <h2>
            {wantsLog
              ? 'Log viewing'
              : action === 'resume'
                ? 'Resume watching'
                : editing
                  ? 'Edit title'
                  : 'Add a title'}
          </h2>
          <button onClick={close}>Close</button>
        </header>
        {action === 'resume' ? (
          data.resume ? (
            <Link to={titlePath(data.resume.id)}>{data.resume.title}</Link>
          ) : (
            <p>Choose a title from Next Screening to start watching.</p>
          )
        ) : wantsLog ? (
          data.titles.length ? (
            <ScreeningForm
              key={screening ?? params.get('title') ?? 'new'}
              {...props}
              row={data.screening}
              titles={data.titles}
              titleId={params.get('title') ?? undefined}
              done={close}
            />
          ) : (
            <Link to="?action=add">Add a title to start logging</Link>
          )
        ) : editing && !data.title ? (
          <p>Title unavailable.</p>
        ) : action === 'add' && !editing ? (
          <AddTitle
            db={db}
            today={props.today}
            done={(id) => navigate(titlePath(id), { replace: true })}
          />
        ) : (
          <TitleForm
            key={editing ?? 'new'}
            db={db}
            row={data.title}
            today={props.today}
            done={(id) => navigate(titlePath(id), { replace: true })}
          />
        )}
      </div>
    </CinemaDialog>
  )
}

function CinemaDialog({
  label,
  close,
  children,
}: {
  label: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="cin-editor"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      {children}
    </dialog>
  )
}

const navigation = [
  ['Lobby', ''],
  ['Film Archive', 'archive'],
  ['Screening Diary', 'diary'],
  ['Next Screening', 'watchlist'],
  ['Tickets', 'tickets'],
  ['Analytics', 'analytics'],
  ['Awards', 'awards'],
  ['Wrapped', 'wrapped'],
]
export default function Cinema() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const context = useLiveQuery(
    async () => ({
      prefs: await db.rows('settings').get('preferences'),
      arcs: await db.rows('arcs').orderBy('start').reverse().toArray(),
    }),
    [db],
  )
  const props = {
    db,
    today: localDay(
      context?.prefs?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
    arcs: context?.arcs ?? [],
    active: context?.prefs?.active,
  }
  return (
    <div className="cin-shell">
      <header className="cin-nav">
        <div>
          <Link to="/atlas">Atlas</Link>
          <Link to="/">Winter Arc Today</Link>
          <Link to="/cinema">Winter Arc Cinema</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label="Cinema Club navigation">
          {navigation.map(([label, path]) => (
            <NavLink end key={path} to={root + (path ? '/' + path : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="cin-main">
        {demo && (
          <p className="cin-demo" role="status">
            Demo workspace · <Link to="/">Exit demo in Winter Arc</Link>
          </p>
        )}
        <Suspense fallback={<p role="status">Opening Cinema Club…</p>}>
          <Routes>
            <Route index element={<Lobby {...props} />} />
            <Route path="archive" element={<Archive db={db} />} />
            <Route path="diary" element={<Diary {...props} />} />
            <Route
              path="watchlist"
              element={<Archive key="watchlist" db={db} queue />}
            />
            <Route path="title/:id" element={<Detail {...props} />} />
            <Route path="tickets" element={<TicketCollection {...props} />} />
            <Route
              path="analytics"
              element={<Analytics {...props} mode="analytics" />}
            />
            <Route
              path="awards"
              element={<Analytics {...props} mode="awards" />}
            />
            <Route
              path="wrapped"
              element={<Analytics {...props} mode="wrapped" />}
            />
            <Route path="*" element={<h1>Screen unavailable</h1>} />
          </Routes>
        </Suspense>
        <Editor {...props} />
      </main>
    </div>
  )
}
