import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { DayLink } from '../../core/DayLink'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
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
import {
  useWorld,
  Form,
  Input,
  Choice,
  Area,
  Check,
  opt,
  val,
  type World,
} from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { historicalBounds, lifeKinds } from '../../core/life-schema'
import { Markdown } from '../../core/Markdown'
import { usePicture } from '../../core/attachments'
import { pictureKey } from '../../core/attachment-record'
import {
  eligiblePhotos,
  historicalLabel,
  lifeKindsRoute,
  lifePath,
  lifePeriod,
  lifeRoot,
  lifeSource,
  lifeSources,
  newLife,
  overlaps,
  saveLife,
  selectSources,
  suggestions,
  type Life,
  type LifeRef,
} from './repository'
import './life.css'

const Press = lazy(() => import('./Autobiography'))
const rooms = [
  ['', 'Home'],
  ['library', 'Chapters'],
  ['milestones', 'Milestones'],
  ['firsts', 'Firsts Collection'],
  ['stories', 'Storybook'],
  ['places', 'Places I Called Home'],
  ['cabinet', 'Cabinet of Curiosities'],
  ['almanac', 'Almanac'],
  ['press', 'Autobiography Press'],
] as const
const label = (room: string) =>
  rooms.find(([path]) => path === room)?.[1] ?? 'Life in Chapters'
const canonicalRef = (ref: LifeRef) => ref.table + ':' + ref.id

export function LifePhoto({
  db,
  id,
  thumb = false,
}: {
  db: World['db']
  id: string
  thumb?: boolean
}) {
  const eligible = useLiveQuery(
    async () => ((await eligiblePhotos(db, [id])).has(id) ? id : undefined),
    [db, id],
  )
  const src = usePicture(
    db,
    eligible === id ? pictureKey('memory', id) : undefined,
    thumb,
  )
  const caption = useLiveQuery(
    async () =>
      eligible === id
        ? (await db.rows('memories').get(id))?.caption
        : undefined,
    [db, id, eligible],
  )
  return src ? (
    <figure className="life-photo">
      <img src={src} alt={caption || 'Selected photograph'} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  ) : eligible === undefined ? (
    <p className="life-photo-unavailable">Photograph unavailable</p>
  ) : null
}
function LifeCard({ row }: { row: Life }) {
  return (
    <li>
      <Link to={lifePath(row.id)}>{row.title}</Link>
      <small>
        {lifePeriod(row)}
        {row.favorite ? ' / Favourite' : ''}
      </small>
      {row.subtitle && <p>{row.subtitle}</p>}
    </li>
  )
}
function Home({ db }: World) {
  const [params, set] = useSearchParams()
  const chronicle = params.has('chronicle')
  const rows = useLiveQuery(
    () =>
      db
        .rows('lifeEntries')
        .where('[kind+order]')
        .between(
          ['Chapter', 0],
          ['Chapter', Number.MAX_SAFE_INTEGER],
          true,
          true,
        )
        .limit(12)
        .toArray(),
    [db],
    [],
  )
  const featured = chronicle
    ? [...rows].sort((a, b) =>
        (a.start ?? '9999').localeCompare(b.start ?? '9999'),
      )
    : rows
  return (
    <>
      <header className={'life-cover' + (chronicle ? ' chronicle' : '')}>
        <div>
          <p className="life-kicker">Life in Chapters</p>
          <h1>{chronicle ? 'The Chronicle' : 'The Autobiography'}</h1>
          <p>Every life is a book. Yours is still being written.</p>
          <div className="life-actions">
            <Link to={lifeRoot + '/new?kind=Chapter'}>Create a chapter</Link>
            <Link to={lifeRoot + '/library'}>Browse chapters</Link>
            <button onClick={() => set(chronicle ? {} : { chronicle: '1' })}>
              {chronicle ? 'Show the autobiography' : 'Show the chronicle'}
            </button>
          </div>
        </div>
        {!chronicle && (
          <WorldMural world="life"><svg viewBox="0 0 390 245" aria-hidden="true">
            <rect
              x="35"
              y="32"
              width="320"
              height="192"
              rx="8"
              fill="#514132"
            />
            <path
              d="M48 46c53-10 105-10 147 12v147c-48-20-101-17-146-8zm294 0c-53-10-105-10-147 12v147c48-20 101-17 146-8z"
              fill="#f0e7d6"
              stroke="#a28b69"
              strokeWidth="3"
            />
            <path
              d="M70 77h100m-100 16h95m-95 16h100m-100 35h80m64-62h98m-98 17h82m-82 17h99m-99 42h94"
              stroke="#a28b69"
              strokeWidth="2"
            />
            <path d="M195 58v133l12-10 13 10V56" fill="#854d43" />
            <path
              d="M53 207c60-12 103-9 142 6 39-15 82-18 142-6"
              fill="none"
              stroke="#a28b69"
              strokeWidth="2"
            />
          </svg></WorldMural>
        )}
      </header>
      <h2>{chronicle ? 'Chronicle entries' : 'The story so far'}</h2>
      {featured.length ? (
        <ol className={chronicle ? 'life-list chronicle' : 'life-shelf'}>
          {featured.map((row) => (
            <LifeCard row={row} key={row.id} />
          ))}
        </ol>
      ) : (
        <p>Your chapters will appear here.</p>
      )}
      <div className="life-actions">
        {[
          'milestones',
          'firsts',
          'stories',
          'places',
          'cabinet',
          'almanac',
        ].map((room) => (
          <Link to={lifeRoot + '/' + room} key={room}>
            {label(room)}
          </Link>
        ))}
      </div>
    </>
  )
}
function Listing({
  db,
  room,
  kind,
}: {
  db: World['db']
  room: string
  kind: Life['kind']
}) {
  const [count, setCount] = useState(24)
  const [term, setTerm] = useState('')
  const rows = useLiveQuery(
    () => {
      const results =
        kind === 'Chapter'
          ? db
              .rows('lifeEntries')
              .where('[kind+order]')
              .between(
                ['Chapter', 0],
                ['Chapter', Number.MAX_SAFE_INTEGER],
                true,
                true,
              )
          : db.rows('lifeEntries').where('kind').equals(kind).reverse()
      return results
        .filter(
          (row) =>
            (room !== 'firsts' || row.first) &&
            (!term.trim() ||
              (row.title + ' ' + row.tags.join(' ') + ' ' + (row.theme ?? ''))
                .toLowerCase()
                .includes(term.trim().toLowerCase())),
        )
        .limit(count + 1)
        .toArray()
    },
    [db, kind, room, count, term],
    [],
  )
  return (
    <>
      <h1>{label(room)}</h1>
      <div className="life-actions">
        <Link
          to={
            lifeRoot +
            '/new?kind=' +
            kind +
            (room === 'firsts' ? '&first=1' : '')
          }
        >
          {room === 'firsts'
            ? 'Record a first experience'
            : 'Add ' + kind.toLowerCase()}
        </Link>
        <label>
          Find {kind.toLowerCase()}
          <input
            type="search"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              setCount(24)
            }}
          />
        </label>
      </div>
      {rows.length ? (
        <ol className="life-list">
          {rows.slice(0, count).map((row) => (
            <LifeCard key={row.id} row={row} />
          ))}
        </ol>
      ) : (
        <p>No matching entries.</p>
      )}
      {rows.length > count && (
        <button onClick={() => setCount(count + 24)}>Load more</button>
      )}
    </>
  )
}

const emptyRefs: LifeRef[] = []
function Editor({
  db,
  initial,
  photos = emptyRefs,
  chapter,
}: {
  db: World['db']
  initial: Life
  photos?: LifeRef[]
  chapter?: string
}) {
  const navigate = useNavigate()
  const period = initial.kind === 'Chapter' || initial.kind === 'Place'
  const [body, setBody] = useState(initial.body)
  const [autosaved, status] = useState('')
  const pending = useRef(initial.body)
  const current = useRef(initial)
  const queue = useRef(Promise.resolve())
  const flush = useRef(() => {
    const run = () =>
      pending.current === current.current.body
        ? Promise.resolve()
        : saveLife(
            db,
            { ...current.current, body: pending.current },
            true,
          ).then((row) => {
            current.current = row
          })
    const task = queue.current.then(run, run)
    queue.current = task.catch(() => {})
    return task
  })
  const editing = !!initial.title
  useEffect(() => {
    if (
      !editing ||
      initial.kind !== 'Story' ||
      pending.current === current.current.body
    )
      return
    const timer = setTimeout(
      () =>
        void flush
          .current()
          .then(() => status('Story saved locally'))
          .catch((error) => status(error.message)),
      400,
    )
    return () => clearTimeout(timer)
  }, [body, editing, initial.kind])
  useEffect(() => {
    const persist = flush.current
    const warn = (event: BeforeUnloadEvent) => {
      if (
        editing &&
        initial.kind === 'Story' &&
        pending.current !== current.current.body
      ) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (editing && initial.kind === 'Story') void persist().catch(() => {})
    }
  }, [editing, initial.kind])
  const chapters = useLiveQuery(
    () =>
      db
        .rows('lifeEntries')
        .where('kind')
        .equals('Chapter')
        .filter((row) => row.id !== initial.id)
        .toArray(),
    [db, initial.id],
    [],
  )
  const covers = useLiveQuery(
    async () =>
      Promise.all(
        photos.map(async (ref) => ({
          id: ref.id,
          label: (await lifeSource(db, ref))?.label,
        })),
      ),
    [db, photos],
    [],
  )
  return (
    <Form
      label={editing ? 'Save changes' : 'Create ' + initial.kind.toLowerCase()}
      action={async (data) => {
        await queue.current
        const start = opt(data, 'start'),
          end = opt(data, 'end')
        const updated = await saveLife(
          db,
          {
            ...current.current,
            title: val(data, 'title'),
            subtitle: opt(data, 'subtitle'),
            body: val(data, 'body'),
            closing: opt(data, 'closing'),
            start,
            end,
            acquired: opt(data, 'acquired'),
            ongoing: period && data.has('ongoing'),
            first: initial.kind === 'Milestone' && data.has('first'),
            favorite: data.has('favorite'),
            featured: data.has('featured'),
            order: Number(val(data, 'order') || 0),
            theme: opt(data, 'theme'),
            category: opt(data, 'category'),
            location: opt(data, 'location'),
            map: opt(data, 'map'),
            cover: opt(data, 'cover'),
            chapters: [
              ...new Set([
                ...data.getAll('chapter').map(String),
                ...(chapter ? [chapter] : []),
              ]),
            ],
            tags: [
              ...new Set(
                val(data, 'tags')
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              ),
            ],
          },
          editing,
        )
        current.current = updated
        pending.current = updated.body
        navigate(lifePath(updated.id), { replace: true })
      }}
    >
      <Input name="title" label="Title" value={initial.title} required />
      {period && (
        <Input name="subtitle" label="Subtitle" value={initial.subtitle} />
      )}
      <div className="life-grid">
        <Input
          name="start"
          label={
            period
              ? 'Beginning (year, month or day)'
              : initial.kind === 'Object'
                ? 'Approximate origin'
                : 'Occurrence (year, month or day)'
          }
          value={initial.start}
        />
        {period && (
          <Input
            name="end"
            label="Ending (year, month or day)"
            value={initial.end}
          />
        )}
        {initial.kind === 'Object' && (
          <Input
            name="acquired"
            label="Discovered or acquired (year, month or day)"
            value={initial.acquired}
          />
        )}
        {period && (
          <Check name="ongoing" label="Ongoing" value={initial.ongoing} />
        )}
        <Input name="theme" label="Theme or collection" value={initial.theme} />
        <Input name="category" label="Category" value={initial.category} />
        <Input
          name="tags"
          label="Tags, comma separated"
          value={initial.tags.join(', ')}
        />
        <Input
          name="order"
          type="number"
          label="Display order"
          value={initial.order}
        />
        {initial.kind !== 'Chapter' && (
          <Input name="location" label="Location" value={initial.location} />
        )}
        {initial.kind === 'Place' && (
          <Input
            name="map"
            type="url"
            label="Optional map link"
            value={initial.map}
          />
        )}
      </div>
      {initial.kind === 'Story' ? (
        <label>
          Story
          <textarea
            name="body"
            value={body}
            rows={12}
            maxLength={200000}
            onChange={(e) => {
              pending.current = e.target.value
              setBody(e.target.value)
              status(editing ? 'Saving story...' : '')
            }}
          />
        </label>
      ) : (
        <Area
          name="body"
          label={
            initial.kind === 'Chapter'
              ? 'Opening reflection'
              : 'Personal story or description'
          }
          value={initial.body}
        />
      )}
      {autosaved && <p role="status">{autosaved}</p>}
      {initial.kind === 'Chapter' && (
        <Area
          name="closing"
          label="Closing reflection"
          value={initial.closing}
        />
      )}
      {initial.kind === 'Milestone' && (
        <Check
          name="first"
          label="This was a first experience"
          value={initial.first}
        />
      )}
      <Check name="favorite" label="Favourite" value={initial.favorite} />
      {initial.kind !== 'Chapter' && (
        <Check
          name="featured"
          label="Feature in related chapters"
          value={initial.featured}
        />
      )}
      {!!covers.length && (
        <Choice
          name="cover"
          label="Cover photograph"
          value={initial.cover ?? ''}
          options={[
            { id: '', label: 'No cover' },
            ...covers
              .filter((item) => !!item.label)
              .map((item) => ({ id: item.id, label: item.label! })),
          ]}
        />
      )}
      {!!chapters.length && (
        <fieldset>
          <legend>Related chapters</legend>
          {chapters.map((item) => (
            <label key={item.id}>
              <input
                type="checkbox"
                name="chapter"
                value={item.id}
                defaultChecked={
                  initial.chapters.includes(item.id) || item.id === chapter
                }
              />
              {item.title}
            </label>
          ))}
        </fieldset>
      )}
    </Form>
  )
}
function New({ db }: World) {
  const [params] = useSearchParams()
  const bookId = params.get('book')
  const book = useLiveQuery(async () => bookId ? (await db.rows('books').get(bookId)) ?? null : null,[db,bookId])
  const kind =
    lifeKinds.find((kind) => kind === params.get('kind')) ?? 'Chapter'
  const [initial] = useState(() => ({
    ...newLife(kind),
    start: params.get('date') || undefined,
    first: kind === 'Milestone' && params.has('first'),
  }))
  return (
    <>
      <h1>Add {kind.toLowerCase()}</h1>
      {book && <p>Linked Library source: {book.title}</p>}
      {bookId && book===null && <p>Book unavailable. This draft has no Library link.</p>}
      {(!bookId || book!==undefined) && <Editor
        db={db}
        initial={book ? {...initial,refs:[{table:'books',id:book.id}]} : initial}
        chapter={params.get('chapter') || undefined}
      />}
    </>
  )
}

function ReferenceDesk({ db, row }: { db: World['db']; row: Life }) {
  const [table, setTable] = useState<LifeRef['table']>('memories')
  const [query, search] = useState('')
  const [automatic, show] = useState(false)
  const [problem, setProblem] = useState('')
  const options = useLiveQuery(
    () => selectSources(db, table, query),
    [db, table, query],
    [],
  )
  const refs =
    useLiveQuery(
      async () =>
        Object.fromEntries(
          await Promise.all(
            row.refs.map(
              async (ref) =>
                [canonicalRef(ref), await lifeSource(db, ref)] as const,
            ),
          ),
        ),
      [db, row.refs],
    ) ?? {}
  const suggested = useLiveQuery(
    async () => {
      if (!automatic || !row.start || !row.end) return []
      return Promise.all(
        (
          await suggestions(
            db,
            historicalBounds(row.start).from,
            historicalBounds(row.end).to,
          )
        ).map(async (ref) => ({ ref, info: await lifeSource(db, ref) })),
      )
    },
    [db, row.start, row.end, automatic],
    [],
  )
  async function change(values: LifeRef[]) {
    try {
      await saveLife(
        db,
        {
          ...row,
          refs: values,
          cover: values.some(
            (ref) => ref.table === 'memories' && ref.id === row.cover,
          )
            ? row.cover
            : undefined,
        },
        true,
      )
      setProblem('')
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : 'Could not save references.',
      )
    }
  }
  const selected = (ref: LifeRef) =>
    row.refs.some((existing) => canonicalRef(existing) === canonicalRef(ref))
  return (
    <section className="life-paper life-no-print">
      <h2>Curated sources</h2>
      <ul className="life-list">
        {row.refs.map((ref, i) => (
          <li key={canonicalRef(ref)}>
            {refs[canonicalRef(ref)] ? (
              <Link to={refs[canonicalRef(ref)]!.path}>
                {refs[canonicalRef(ref)]!.label}
              </Link>
            ) : (
              <span>Source unavailable</span>
            )}
            <div className="life-actions">
              <button
                onClick={() =>
                  void change(
                    row.refs.filter(
                      (item) => canonicalRef(item) !== canonicalRef(ref),
                    ),
                  )
                }
              >
                Remove source
              </button>
              <button
                disabled={!i}
                onClick={() => {
                  const values = [...row.refs]
                  ;[values[i - 1], values[i]] = [values[i], values[i - 1]]
                  void change(values)
                }}
              >
                Move source earlier
              </button>
            </div>
          </li>
        ))}
      </ul>
      <details>
        <summary>Choose a source</summary>
        <label>
          Source type
          <select
            value={table}
            onChange={(e) => {
              setTable(e.target.value as LifeRef['table'])
              search('')
            }}
          >
            {Object.entries(lifeSources).map(([key, source]) => (
              <option key={key} value={key}>
                {source.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Find source
          <input
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={
              ['letters', 'journal', 'reading', 'watch', 'attempts'].includes(
                table,
              )
                ? 'Search by date'
                : 'Search by title or caption'
            }
          />
        </label>
        <ul className="life-list">
          {options
            .filter(
              (item) => item.id !== row.id && !selected({ table, id: item.id }),
            )
            .map((item) => (
              <li key={item.id}>
                <button
                  onClick={() =>
                    void change([...row.refs, { table, id: item.id }])
                  }
                >
                  Select {item.label}
                </button>
              </li>
            ))}
        </ul>
      </details>
      {row.kind === 'Chapter' && row.start && row.end && (
        <div>
          <button onClick={() => show(!automatic)}>
            {automatic
              ? 'Hide suggestions'
              : 'Suggest items within chapter dates'}
          </button>
          {automatic && (
            <ul className="life-list">
              {suggested
                .filter((item) => item.info && !selected(item.ref))
                .map(({ ref, info }) => (
                  <li key={canonicalRef(ref)}>
                    <button onClick={() => void change([...row.refs, ref])}>
                      Select suggested {info!.label}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
      {problem && <p role="alert">{problem}</p>}
    </section>
  )
}

function Detail({ db }: World) {
  const { id = '' } = useParams()
  const row = useLiveQuery(
    async () => (await db.rows('lifeEntries').get(id)) ?? null,
    [db, id],
  )
  if (row === undefined || (row && row.id !== id))
    return <p role="status">Opening entry...</p>
  if (!row) return <h1>Entry unavailable</h1>
  return <DetailPage db={db} row={row} key={id} />
}
function DetailPage({ db, row }: { db: World['db']; row: Life }) {
  const [params, update] = useSearchParams()
  const navigate = useNavigate()
  const editing = params.has('edit')
  const postcard = params.has('postcard') && row.first
  const photos = row.refs.filter((ref) => ref.table === 'memories')
  const photoId = row.cover ?? photos[0]?.id
  const related = useLiveQuery(
    async () => {
      if (row.kind === 'Chapter')
        return (
          await db
            .rows('lifeEntries')
            .where('chapters')
            .equals(row.id)
            .toArray()
        ).sort(
          (a, b) =>
            Number(b.featured) - Number(a.featured) || a.order - b.order,
        )
      return (await db.rows('lifeEntries').bulkGet(row.chapters)).filter(
        (item) => item !== undefined,
      )
    },
    [db, row.id, row.kind, row.chapters],
    [],
  )
  if (editing)
    return (
      <>
        <h1>Edit {row.title}</h1>
        <Link to={lifePath(row.id)}>Return to reading</Link>
        <Editor db={db} initial={row} photos={photos} />
      </>
    )
  if (postcard)
    return (
      <article className="life-postcard">
        <button className="life-no-print" onClick={() => window.print()}>
          Print or save postcard
        </button>
        {photoId && <LifePhoto db={db} id={photoId} />}
        <p className="life-kicker">The Firsts Collection</p>
        <h1>{row.title}</h1>
        <p>
          {lifePeriod(row)}
          {row.location ? ' / ' + row.location : ''}
        </p>
        <Markdown text={row.body} />
      </article>
    )
  return (
    <>
      <header className="life-detail">
        <p className="life-kicker">
          {row.first ? 'First experience' : row.kind}
        </p>
        <h1>{row.title}</h1>
        <p>
          {lifePeriod(row)}
          {row.favorite ? ' / Favourite' : ''}
        </p>
        {row.subtitle && <p>{row.subtitle}</p>}
        <div className="life-actions life-no-print">
          <button onClick={() => update({ edit: '1' })}>
            Edit {row.kind.toLowerCase()}
          </button>
          {row.kind !== 'Chapter' && <DayLink date={row.start} />}
          <Link
            to={
              '/atlas/keepsakes/postcard?from=' +
              (row.kind === 'Chapter' ? 'chapter' : 'milestone') +
              '&id=' +
              encodeURIComponent(row.id)
            }
          >
            Make a keepsake
          </Link>
          {row.first && (
            <Link to={lifePath(row.id) + '?postcard=1'}>
              Commemorative postcard
            </Link>
          )}
          {row.kind === 'Chapter' && (
            <>
              <Link
                to={
                  lifeRoot +
                  '/new?kind=Story&chapter=' +
                  encodeURIComponent(row.id)
                }
              >
                Write a story
              </Link>
              <Link
                to={lifeRoot + '/almanac?chapter=' + encodeURIComponent(row.id)}
              >
                Chapter almanac
              </Link>
            </>
          )}
        </div>
      </header>
      {row.cover && <LifePhoto db={db} id={row.cover} />}
      {row.body && (
        <section className="life-paper">
          <p className="life-kicker">
            {row.kind === 'Chapter'
              ? 'Opening reflection'
              : 'Personal recollection'}
          </p>
          <Markdown text={row.body} />
        </section>
      )}
      {(row.location ||
        row.map ||
        row.acquired ||
        row.theme ||
        row.category ||
        row.tags.length > 0) && (
        <section className="life-paper">
          <h2>Details</h2>
          {row.location && <p>{row.location}</p>}
          {row.acquired && <p>Acquired {historicalLabel(row.acquired)}</p>}
          {row.map && (
            <a href={row.map} target="_blank" rel="noreferrer">
              Open saved map link
            </a>
          )}
          <p>
            {[row.theme, row.category, ...row.tags].filter(Boolean).join(' / ')}
          </p>
        </section>
      )}
      {!!related.length && (
        <section>
          <h2>
            {row.kind === 'Chapter'
              ? 'Stories, milestones and mementos'
              : 'Related chapters'}
          </h2>
          <ul className="life-list">
            {related.map((item) => (
              <LifeCard key={item.id} row={item} />
            ))}
          </ul>
        </section>
      )}
      {photos.some((ref) => ref.id !== row.cover) && (
        <div className="life-grid">
          {photos
            .filter((ref) => ref.id !== row.cover)
            .slice(0, 12)
            .map((ref) => (
              <LifePhoto key={ref.id} db={db} id={ref.id} thumb />
            ))}
        </div>
      )}
      <ReferenceDesk db={db} row={row} />
      {row.closing && (
        <section className="life-paper">
          <h2>Closing reflection</h2>
          <Markdown text={row.closing} />
        </section>
      )}
      {!editing && <ConnectionsPanel table="lifeEntries" id={row.id} editable />}
      <details className="life-no-print">
        <summary>Manage entry</summary>
        <Form
          label="Delete this entry"
          action={async (data) => {
            if (!data.has('confirm')) throw Error('Confirm deletion.')
            await db.rows('lifeEntries').delete(row.id)
            navigate(lifeRoot + '/' + lifeKindsRoute[row.kind])
          }}
        >
          <p>
            Related stories, milestones and original sources remain in their own
            collections.
          </p>
          <Check name="confirm" label="Confirm deletion" />
        </Form>
      </details>
    </>
  )
}

function Almanac({ db, zone, today }: World) {
  const [params] = useSearchParams()
  const [year, setYear] = useState(() => params.get('year') || today.slice(0, 4))
  const chapters = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Chapter').toArray(),
    [db],
    [],
  )
  const [chapter, select] = useState(params.get('chapter') ?? '')
  const period = chapters.find((row) => row.id === chapter)
  const [range, load] = useState<{ from: string; to: string }>()
  const report = useLiveQuery(async () => {
    if (!range) return undefined
    const { collect } = await import('../press/reporting')
    const { from, to } = range
    const [candidates, endOnly] = await Promise.all([
      db.rows('lifeEntries').where('beginDay').belowOrEqual(to).toArray(),
      db
        .rows('lifeEntries')
        .where('endDay')
        .aboveOrEqual(from)
        .filter((row) => !row.start)
        .toArray(),
    ])
    const relevant = [...candidates, ...endOnly].filter((row) =>
      overlaps(row, from, to),
    )
    const issues = await db.issueCards
      .where('state')
      .equals('Published')
      .filter((row) => row.from <= to && row.to >= from)
      .limit(24)
      .toArray()
    const reports = await collect(db, range, zone, undefined, today, ['literary', 'cinema', 'coding', 'intellectual', 'photographs'])
    return { relevant, issues, reports }
  }, [db, zone, range, today])
  return (
    <>
      <h1>Personal Almanac</h1>
      <form
        className="life-actions"
        onSubmit={(event) => {
          event.preventDefault()
          if (period) {
            if (!period.start) return
            load({
              from: historicalBounds(period.start).from,
              to: period.end ? historicalBounds(period.end).to : today,
            })
          } else if (/^[1-9][0-9]{3}$/.test(year))
            load({ from: year + '-01-01', to: year + '-12-31' })
        }}
      >
        <label>
          Year
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            inputMode="numeric"
            pattern="[1-9][0-9]{3}"
            required={!chapter}
          />
        </label>
        <label>
          Chapter
          <select value={chapter} onChange={(e) => select(e.target.value)}>
            <option value="">Calendar year</option>
            {chapters.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <button>Generate almanac</button>
      </form>
      {period && !period.start && (
        <p>This chapter needs a recorded beginning for an activity summary.</p>
      )}
      {range && (
        <p>
          {range.from} to {range.to} / Recorded activity and curated history
        </p>
      )}
      {range && !report && <p role="status">Preparing almanac...</p>}
      {report && (
        <>
          <h2>Chapters and recorded history</h2>
          <ul className="life-list">
            {report.relevant
              .filter(
                (row) =>
                  row.kind === 'Chapter' ||
                  row.kind === 'Place' ||
                  row.featured,
              )
              .slice(0, 40)
              .map((row) => (
                <LifeCard key={row.id} row={row} />
              ))}
          </ul>
          {!!report.issues.length && (
            <section>
              <h2>Published issues</h2>
              <ul>
                {report.issues.map((issue) => (
                  <li key={issue.id}>
                    <Link
                      to={'/atlas/press/issue/' + encodeURIComponent(issue.id)}
                    >
                      {issue.headline}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="life-grid">
            {report.reports
              .filter((r) =>
                [
                  'literary',
                  'cinema',
                  'coding',
                  'intellectual',
                  'photographs',
                ].includes(r.id),
              )
              .map((r) => (
                <section key={r.id}>
                  <h2>{r.title}</h2>
                  {r.status !== 'recorded' ? (
                    <p>
                      {r.status === 'empty'
                        ? 'No recorded information for this period.'
                        : 'Figures unavailable.'}
                    </p>
                  ) : (
                    <dl>
                      {r.metrics
                        .filter((m) =>
                          [
                            'books',
                            'films',
                            'titles',
                            'videos-watched',
                            'solves',
                            'legacy',
                            'study',
                            'study-time',
                            'photos',
                          ].includes(m.key),
                        )
                        .map((m) => (
                          <div key={m.key}>
                            <dt>{m.label}</dt>
                            <dd>{m.value ?? 'Unrecorded'}</dd>
                          </div>
                        ))}
                    </dl>
                  )}
                </section>
              ))}
          </div>
        </>
      )}
    </>
  )
}

export default function LifeWorld() {
  const world = useWorld()
  return (
    <div className="life">
      <header className="life-nav life-no-print">
        <Link to="/atlas">Atlas</Link>
        <strong>Life in Chapters</strong>
        <button onClick={openCommandPalette}>Command palette</button>
        <nav aria-label="Life in Chapters">
          {rooms.map(([path, heading]) => (
            <NavLink
              to={lifeRoot + (path ? '/' + path : '')}
              end={!path}
              key={path}
            >
              {heading}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="life-main">
        {world.demo && <p className="life-no-print">Demo workspace</p>}
        <Suspense fallback={<p role="status">Opening life history...</p>}>
          <Routes>
            <Route index element={<Home {...world} />} />
            <Route path="new" element={<New {...world} />} />
            <Route path="entry/:id" element={<Detail {...world} />} />
            <Route path="almanac" element={<Almanac {...world} />} />
            <Route path="press" element={<Press {...world} />} />
            {Object.entries(lifeKindsRoute).map(([kind, room]) => (
              <Route
                key={room}
                path={room}
                element={
                  <Listing
                    key={room}
                    db={world.db}
                    room={room}
                    kind={kind as Life['kind']}
                  />
                }
              />
            ))}
            <Route
              path="firsts"
              element={<Listing db={world.db} room="firsts" kind="Milestone" />}
            />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
