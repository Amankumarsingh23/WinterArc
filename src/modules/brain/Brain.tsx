import { useEffect, useRef, useState, type FormEvent } from 'react'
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
  Area,
  Check,
  Choice,
  Form,
  Input,
  opt,
  useWorld,
  val,
  type World,
} from '../../core/practice-ui'
import {
  brainKinds,
  brainRef,
  ideaStates,
  sourceUrl,
} from '../../core/brain-schema'
import { stampRow } from '../../core/identity'
import {
  entryPath,
  download,
  importNotes,
  newEntry,
  parseNotes,
  refKey,
  resolveSource,
  root,
  saveEntry,
  sourceLabel,
  targets,
  titleOf,
  type Entry,
  type Ref,
} from './repository'
import './brain.css'

const rooms = [
  ['', 'Study'],
  ['capture', 'Capture'],
  ['inbox', 'Inbox'],
  ['archive', 'Knowledge Archive'],
  ['commonplace', 'Commonplace Book'],
  ['ideas', 'Idea Incubator'],
  ['decisions', 'Decision Observatory'],
  ['wisdom', 'Book of Wisdom'],
  ['collections', 'Collections'],
  ['transfer', 'Import and export'],
] as const
const ideaFields = [
  ['origin', 'Origin or inspiration'],
  ['opportunity', 'Problem or opportunity'],
  ['assumptions', 'Assumptions'],
  ['evidence', 'Evidence'],
  ['experiment', 'Proposed experiment'],
  ['next', 'Next action'],
  ['reflection', 'Personal reflection'],
] as const
const decisionFields = [
  ['context', 'Context'],
  ['options', 'Options considered'],
  ['information', 'Known information'],
  ['assumptions', 'Assumptions'],
  ['uncertainties', 'Uncertainties'],
  ['expected', 'Expected outcomes'],
  ['chosen', 'Chosen option'],
  ['reasoning', 'Reasoning'],
] as const
const kinds = {
  commonplace: 'Quotation',
  ideas: 'Idea',
  decisions: 'Decision',
  wisdom: 'Lesson',
} as const
const searchMatch = (str: string, query: string) =>
  str.toLowerCase().includes(query.trim().toLowerCase())
const caption = (kind: string) =>
  kind === 'Quotation' ? 'Quotation' : kind === 'Lesson' ? 'Principle' : 'Text'

function Inline({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
        .map((part, index) => {
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
          if (link && sourceUrl.safeParse(link[2]).success)
            return (
              <a key={index} href={link[2]} target="_blank" rel="noreferrer">
                {link[1]}
              </a>
            )
          if (part.startsWith('**') && part.endsWith('**'))
            return <strong key={index}>{part.slice(2, -2)}</strong>
          if (part.startsWith('`') && part.endsWith('`'))
            return <code key={index}>{part.slice(1, -1)}</code>
          return part
        })}
    </>
  )
}
function Markdown({ text }: { text: string }) {
  return (
    <div className="brain-prose">
      {text.split(/(```[^\n]*\n[\s\S]*?\n```)/g).map((block, i) => {
        if (block.startsWith('```') && block.endsWith('```'))
          return <pre key={i}>{block.slice(block.indexOf('\n') + 1, -3)}</pre>
        return block
          .split(/\r?\n\s*\r?\n/)
          .filter(Boolean)
          .map((line, j) => {
            if (/^#{1,6} /.test(line))
              return (
                <h3 key={i + ':' + j}>
                  <Inline text={line.replace(/^#+ /, '')} />
                </h3>
              )
            if (line.startsWith('> '))
              return (
                <blockquote key={i + ':' + j}>
                  <Inline text={line.replace(/^> /gm, '')} />
                </blockquote>
              )
            return (
              <p key={i + ':' + j}>
                <Inline text={line} />
              </p>
            )
          })
      })}
    </div>
  )
}
function Entries({ rows }: { rows: Entry[] }) {
  return rows.length ? (
    <ul className="brain-list">
      {rows.map((row) => (
        <li key={row.id}>
          <Link to={entryPath(row.id)}>{titleOf(row)}</Link>
          <small>
            {row.kind} · {row.date || row.created.slice(0, 10)}
            {row.ideaState ? ' · ' + row.ideaState : ''}
          </small>
        </li>
      ))}
    </ul>
  ) : (
    <p>No matching entries.</p>
  )
}
function Study({ db, today }: World) {
  const [params, set] = useSearchParams()
  const compact = params.has('index')
  const desks = useLiveQuery(async () => {
    const rows = () => db.rows('brainEntries').orderBy('updated').reverse()
    const [recent, favorites, ideas, collections, due, questions, older] =
      await Promise.all([
        rows()
          .filter((row) => !row.archived && !row.inbox)
          .limit(5)
          .toArray(),
        rows()
          .filter((row) => row.favorite && !row.archived)
          .limit(5)
          .toArray(),
        db
          .rows('brainEntries')
          .where('kind')
          .equals('Idea')
          .filter((row) => !row.archived && row.ideaState !== 'Archived')
          .reverse()
          .limit(4)
          .toArray(),
        db
          .rows('brainCollections')
          .orderBy('updated')
          .reverse()
          .limit(5)
          .toArray(),
        db
          .rows('brainEntries')
          .where('review')
          .belowOrEqual(today)
          .filter((row) => !row.archived && !row.excluded)
          .limit(4)
          .toArray(),
        db
          .rows('brainEntries')
          .where('kind')
          .anyOf('Question', 'Quotation', 'Idea')
          .filter(
            (row) =>
              !row.archived &&
              !row.excluded &&
              (row.kind === 'Question' ||
                row.favorite ||
                row.ideaState === 'Paused'),
          )
          .limit(4)
          .toArray(),
        db
          .rows('brainEntries')
          .where('created')
          .below(new Date(Date.now() - 31536000000).toISOString())
          .reverse()
          .filter((row) => !row.archived && !row.excluded)
          .limit(3)
          .toArray(),
      ])
    return {
      recent,
      favorites,
      ideas,
      collections,
      resurfaced: [
        ...new Map(
          [...due, ...questions, ...older].map((row) => [row.id, row]),
        ).values(),
      ],
    }
  }, [db, today])
  return (
    <>
      <header className={'brain-hero' + (compact ? ' compact' : '')}>
        <div>
          <h1>{compact ? 'The Index' : 'The Study'}</h1>
          <p>Ideas worth keeping.</p>
          <div className="brain-actions">
            <Link to={root + '/capture'}>Capture a thought</Link>
            <Link to={root + '/archive'}>Find a note</Link>
            <button
              type="button"
              onClick={() => set(compact ? {} : { index: '1' })}
            >
              {compact ? 'Show illustrated study' : 'Use compact index'}
            </button>
          </div>
        </div>
        {!compact && (
          <svg viewBox="0 0 360 201" aria-hidden="true">
            <rect
              x="15"
              y="26"
              width="330"
              height="149"
              rx="4"
              fill="#4c4034"
            />
            <path d="M27 89h306M27 155h306" stroke="#bc9a62" strokeWidth="3" />
            <path
              d="M51 86V43h16v43m6 0V51h22v35m8 0V39h28v47m37 68v-46h18v46m6 0v-33h25v33m27 0v-53h19v53"
              stroke="#e3d0a7"
              strokeWidth="3"
              fill="#778568"
            />
            <path d="M246 52h58v28h-58zM37 110h105v38H37z" fill="#f1e9d9" />
            <path
              d="M260 62h31m-31 6h24m-208 55h28"
              stroke="#35434b"
              strokeWidth="2"
            />
            <circle cx="90" cy="162" r="4" fill="#bc9a62" />
          </svg>
        )}
      </header>
      <div className="brain-grid">
        <section>
          <h2>Recent notes</h2>
          <Entries rows={desks?.recent ?? []} />
        </section>
        <section>
          <h2>Favourites</h2>
          <Entries rows={desks?.favorites ?? []} />
        </section>
        <section>
          <h2>Research collections</h2>
          <ul>
            {desks?.collections.map((row) => (
              <li key={row.id}>
                <Link
                  to={
                    root + '/archive?collection=' + encodeURIComponent(row.id)
                  }
                >
                  {row.title}
                </Link>
                {row.favorite ? ' · Favourite' : ''}
              </li>
            ))}
          </ul>
          <Link to={root + '/collections'}>Manage collections</Link>
        </section>
        <section>
          <h2>Idea Incubator</h2>
          <Entries rows={desks?.ideas ?? []} />
        </section>
        {!!desks?.resurfaced.length && (
          <section>
            <h2>Rediscover</h2>
            <Entries rows={desks.resurfaced} />
          </section>
        )}
      </div>
    </>
  )
}

function Capture({ db }: World) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const preset =
    brainKinds.find((kind) => kind.toLowerCase() === params.get('kind')) ??
    'Note'
  const [saved, setSaved] = useState('')
  const ref = brainRef.safeParse({
    table: params.get('source'),
    id: params.get('id'),
  })
  return (
    <>
      <h1>Capture a thought</h1>
      <Form
        label="Save to inbox"
        action={async (f) => {
          const kind = val(f, 'kind') as Entry['kind']
          const body = val(f, 'body')
          const row = {
            ...newEntry(kind, body),
            refs:
              ref.success && (await resolveSource(db, ref.data))
                ? [ref.data]
                : [],
            url: opt(f, 'url'),
            ideaState: kind === 'Idea' ? ('Captured' as const) : undefined,
          }
          const next = await saveEntry(db, row)
          setSaved(next.id)
          if (kind === 'Decision') navigate(entryPath(next.id))
        }}
      >
        <Area name="body" label="Thought or Markdown" />
        <Choice name="kind" label="Type" value={preset} options={brainKinds} />
        <Input name="url" label="Source URL" type="url" />
      </Form>
      {saved && (
        <p>
          <Link to={entryPath(saved)}>Open captured item</Link> ?{' '}
          <Link to={root + '/inbox'}>Open inbox</Link>
        </p>
      )}
    </>
  )
}

function Archive({
  db,
  room,
}: World & { room: keyof typeof kinds | 'archive' | 'inbox' }) {
  const [params] = useSearchParams()
  const [query, search] = useState('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState('updated')
  const [archive, setArchive] = useState(false)
  const [favorite, setFavorite] = useState(false)
  const [limit, more] = useState(24)
  const kind = room in kinds ? kinds[room as keyof typeof kinds] : undefined
  const collection = params.get('collection')
  const named = useLiveQuery(
    () =>
      collection ? db.rows('brainCollections').get(collection) : undefined,
    [db, collection],
  )
  const notes = useLiveQuery(
    async () => {
      const table = db.rows('brainEntries')
      const rows = collection
        ? table.where('collections').equals(collection)
        : kind
          ? table.where('kind').equals(kind)
          : tag.trim()
            ? table.where('tags').equals(tag.trim())
            : table.orderBy(sort)
      const filter = rows.filter(
        (row) =>
          row.archived === archive &&
          (room !== 'inbox' || row.inbox) &&
          (!favorite || row.favorite) &&
          (!tag.trim() || row.tags.includes(tag.trim())) &&
          searchMatch(
            titleOf(row) + ' ' + row.body + ' ' + row.tags.join(' '),
            query,
          ),
      )
      return kind || collection || tag.trim()
        ? (await filter.sortBy(sort)).reverse().slice(0, limit + 1)
        : filter
            .reverse()
            .limit(limit + 1)
            .toArray()
    },
    [db, collection, kind, room, archive, favorite, tag, sort, query, limit],
    [],
  )
  const legacy = useLiveQuery(
    async () => {
      if (room !== 'commonplace') return []
      const chosen = await db
        .rows('commonplace')
        .orderBy('date')
        .reverse()
        .filter((row) => searchMatch(row.text, query))
        .limit(limit)
        .toArray()
      const books = await db
        .rows('books')
        .bulkGet(chosen.map((row) => row.bookId))
      return chosen.map((row, i) => ({ row, book: books[i] }))
    },
    [db, room, query, limit],
    [],
  )
  const heading =
    named?.title ??
    rooms.find(([id]) => id === room)?.[1] ??
    'Knowledge Archive'
  return (
    <>
      <header className="brain-top">
        <h1>{heading}</h1>
        <div className="brain-actions">
          <Link
            to={root + '/capture' + (kind ? '?kind=' + kind.toLowerCase() : '')}
          >
            Add {kind?.toLowerCase() ?? 'an entry'}
          </Link>
          {(room === 'wisdom' || room === 'commonplace') && (
            <Link to={root + '/anthology?room=' + room}>Read and print</Link>
          )}
        </div>
      </header>
      <div className="brain-actions brain-filters">
        <label>
          Search entries
          <input
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              more(24)
            }}
          />
        </label>
        <label>
          Tag
          <input value={tag} onChange={(e) => setTag(e.target.value)} />
        </label>
        <label>
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="updated">Recently edited</option>
            <option value="created">Recently created</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={archive}
            onChange={(e) => setArchive(e.target.checked)}
          />
          Archived entries
        </label>
        <label>
          <input
            type="checkbox"
            checked={favorite}
            onChange={(e) => setFavorite(e.target.checked)}
          />
          Favourites only
        </label>
      </div>
      <Entries rows={notes.slice(0, limit)} />
      {room === 'commonplace' && !archive && !favorite && !tag && (
        <section>
          <h2>From Lifetime Library</h2>
          {legacy.map(({ row, book }) => (
            <article key={row.id} className="brain-legacy">
              <small>
                {row.kind} · {row.date}
                {row.page ? ' · Page ' + row.page : ''}
              </small>
              <blockquote>{row.text}</blockquote>
              <Link
                to={'/atlas/library/book/' + encodeURIComponent(row.bookId)}
              >
                {book?.title ?? 'Open Library source'}
              </Link>
            </article>
          ))}
        </section>
      )}
      {(notes.length > limit || legacy.length >= limit) && (
        <button onClick={() => more(limit + 24)}>Load more</button>
      )}
    </>
  )
}

function ReferencePicker({
  db,
  row,
  onChange,
}: {
  db: World['db']
  row: Entry
  onChange: (refs: Ref[]) => void
}) {
  const [table, setTable] = useState<Ref['table']>('brainEntries')
  const [query, setQuery] = useState('')
  const choices = useLiveQuery(
    () =>
      query.trim()
        ? db
            .rows(table)
            .filter(
              (x) =>
                x.id !== row.id &&
                (table !== 'pressEditions' ||
                  ('published' in x && !!x.published)) &&
                !row.refs.some(
                  (ref) => ref.table === table && ref.id === x.id,
                ) &&
                searchMatch(sourceLabel(x), query),
            )
            .limit(12)
            .toArray()
        : [],
    [db, table, query, row.id, row.refs],
    [],
  )
  return (
    <>
      <label>
        Source type
        <select
          value={table}
          onChange={(e) => {
            setTable(e.target.value as Ref['table'])
            setQuery('')
          }}
        >
          {Object.entries(targets).map(([key, value]) => (
            <option key={key} value={key}>
              {value.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Find source
        <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <ul className="brain-list">
        {choices.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                onChange([...row.refs, { table, id: item.id }])
                setQuery('')
              }}
            >
              Link {sourceLabel(item)}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Note({ db, arcs, today }: World) {
  const { id = '' } = useParams()
  const stored = useLiveQuery(
    async () => (await db.rows('brainEntries').get(id)) ?? null,
    [db, id],
  )
  if (stored === undefined || (stored && stored.id !== id))
    return <p role="status">Opening note…</p>
  return stored ? (
    <NoteDesk key={id} db={db} row={stored} arcs={arcs} today={today} />
  ) : (
    <>
      <h1>Note unavailable</h1>
      <Link to={root + '/archive'}>Knowledge Archive</Link>
    </>
  )
}

function NoteDesk({
  db,
  row,
  arcs,
  today,
}: {
  db: World['db']
  row: Entry
  arcs: World['arcs']
  today: string
}) {
  const [body, setBody] = useState(row.body)
  const [title, setTitle] = useState(row.title)
  const [mode, read] = useState(true)
  const [status, setStatus] = useState('')
  const saved = useRef(row)
  const pending = useRef({ title, body })
  const running = useRef<Promise<void>>(Promise.resolve())
  const dirty = useRef(false)
  const navigate = useNavigate()
  const collections = useLiveQuery(
    () => db.rows('brainCollections').orderBy('title').toArray(),
    [db],
    [],
  )
  const references: Record<
    string,
    Awaited<ReturnType<typeof resolveSource>>
  > = useLiveQuery(
    async () =>
      Object.fromEntries(
        await Promise.all(
          row.refs.map(
            async (ref) => [refKey(ref), await resolveSource(db, ref)] as const,
          ),
        ),
      ),
    [db, row.refs],
    {},
  )
  const backlinks = useLiveQuery(
    () =>
      db
        .rows('brainEntries')
        .filter((other) =>
          other.refs.some(
            (ref) => ref.table === 'brainEntries' && ref.id === row.id,
          ),
        )
        .limit(24)
        .toArray(),
    [db, row.id],
    [],
  )
  function write(patch: Partial<Entry> = {}) {
    const change = () =>
      saveEntry(
        db,
        { ...saved.current, ...pending.current, ...patch },
        true,
      ).then((next) => {
        saved.current = next
        dirty.current =
          pending.current.title !== next.title ||
          pending.current.body !== next.body
      })
    const result = running.current.then(change, change)
    running.current = result.catch(() => {})
    return result
  }
  const flush = useRef(write)
  useEffect(() => {
    const persist = flush.current
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (dirty.current) void persist().catch(() => {})
    }
  }, [])
  useEffect(() => {
    if (!dirty.current) return
    const timer = setTimeout(() => {
      void flush
        .current()
        .then(() => setStatus('Saved locally'))
        .catch((error) => setStatus(error.message))
    }, 400)
    return () => clearTimeout(timer)
  }, [body, title])
  const update = (text: string, key: 'title' | 'body') => {
    pending.current = { ...pending.current, [key]: text }
    dirty.current = true
    setStatus('Saving…')
    if (key === 'title') setTitle(text)
    else setBody(text)
  }
  const decision = row.kind === 'Decision'
  const idea = row.kind === 'Idea'
  return (
    <>
      <header className="brain-top">
        <h1>{title || titleOf(row)}</h1>
        <div className="brain-actions">
          <button onClick={() => read(!mode)}>
            {mode ? 'Edit note' : 'Read note'}
          </button>
          <button
            onClick={() =>
              void write({ favorite: !row.favorite }).catch((error) =>
                setStatus(error.message),
              )
            }
          >
            {row.favorite ? 'Remove favourite' : 'Make favourite'}
          </button>
        </div>
      </header>
      <p className="brain-meta">
        {row.kind} · {row.date || row.created.slice(0, 10)}
        {row.inbox ? ' · Inbox' : ''}
      </p>
      {mode ? (
        <div className="brain-paper">
          <Markdown text={body} />
          {row.commentary && (
            <>
              <h2>Personal commentary</h2>
              <Markdown text={row.commentary} />
            </>
          )}
          {row.attribution && (
            <p>
              {row.attribution}
              {row.locator ? ' · ' + row.locator : ''}
            </p>
          )}
          {row.url && (
            <a href={row.url} target="_blank" rel="noreferrer">
              Open original source
            </a>
          )}
        </div>
      ) : (
        <div className="brain-editor">
          <label>
            Title
            <input
              value={title}
              onChange={(e) => update(e.target.value, 'title')}
              maxLength={240}
            />
          </label>
          <label>
            {caption(row.kind)}
            <textarea
              value={body}
              onChange={(e) => update(e.target.value, 'body')}
              rows={12}
              maxLength={200000}
            />
          </label>
          <span role="status">{status}</span>
          <Form
            label="Save details"
            action={async (f) => {
              const original =
                decision && !row.decision
                  ? (Object.fromEntries(
                      decisionFields.map(([key]) => [key, val(f, key)]),
                    ) as Entry['decision'])
                  : row.decision
              const fields = idea
                ? Object.fromEntries(
                    ideaFields.map(([key]) => [key, opt(f, key)]),
                  )
                : {}
              await write({
                ...fields,
                kind: row.decision
                  ? row.kind
                  : (val(f, 'kind') as Entry['kind']),
                decision: original,
                date: opt(f, 'date'),
                arcId: opt(f, 'arc'),
                tags: [
                  ...new Set(
                    val(f, 'tags')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  ),
                ],
                collections: f.getAll('collections').map(String),
                inbox: f.has('inbox'),
                archived: f.has('archived'),
                excluded: f.has('excluded'),
                url: opt(f, 'url'),
                sourceType: opt(f, 'sourceType'),
                attribution: opt(f, 'attribution'),
                locator: opt(f, 'locator'),
                commentary: opt(f, 'commentary'),
                review: opt(f, 'review'),
                ideaState: opt(f, 'ideaState') as Entry['ideaState'],
              })
            }}
          >
            <div className="brain-grid">
              {!row.decision && (
                <Choice
                  name="kind"
                  label="Entry type"
                  value={row.kind}
                  options={brainKinds}
                />
              )}
              <Input
                type="date"
                name="date"
                label="Occurrence date"
                value={row.date}
              />
              <Input
                name="tags"
                label="Tags, comma separated"
                value={row.tags.join(', ')}
              />
              <Choice
                name="arc"
                label="Arc"
                value={row.arcId ?? ''}
                options={[
                  { id: '', label: 'No arc' },
                  ...arcs.map((arc) => ({ id: arc.id, label: arc.name })),
                ]}
              />
              <Input name="url" label="Source URL" type="url" value={row.url} />
              <Choice
                name="sourceType"
                label="Source kind"
                value={row.sourceType ?? ''}
                options={[
                  { id: '', label: 'Unspecified' },
                  'Book',
                  'Movie',
                  'YouTube video',
                  'Article',
                  'Podcast',
                  'Conversation',
                  'Original observation',
                  'Other',
                ]}
              />
              <Input
                name="attribution"
                label="Attribution or associated experience"
                value={row.attribution}
              />
              <Input
                name="locator"
                label="Page or timestamp"
                value={row.locator}
              />
              <Input
                name="review"
                label="Review date"
                type="date"
                value={row.review}
              />
            </div>
            <Area
              name="commentary"
              label="Personal commentary"
              value={row.commentary}
            />
            {idea && (
              <fieldset>
                <legend>Idea development</legend>
                <Choice
                  name="ideaState"
                  label="State"
                  value={row.ideaState ?? 'Captured'}
                  options={ideaStates}
                />
                {ideaFields.map(([key, label]) => (
                  <Area key={key} name={key} label={label} value={row[key]} />
                ))}
              </fieldset>
            )}
            {decision && !row.decision && (
              <fieldset>
                <legend>Original decision</legend>
                {decisionFields.map(([key, label]) => (
                  <Area key={key} name={key} label={label} />
                ))}
              </fieldset>
            )}
            {!!collections.length && (
              <fieldset>
                <legend>Collections</legend>
                {collections.map((c) => (
                  <label key={c.id}>
                    <input
                      type="checkbox"
                      name="collections"
                      value={c.id}
                      defaultChecked={row.collections.includes(c.id)}
                    />
                    {c.title}
                  </label>
                ))}
              </fieldset>
            )}
            <Check name="inbox" label="Keep in inbox" value={row.inbox} />
            <Check name="archived" label="Archive entry" value={row.archived} />
            <Check
              name="excluded"
              label="Exclude from resurfacing"
              value={row.excluded}
            />
          </Form>
        </div>
      )}
      {status && mode && <p role="status">{status}</p>}
      {decision && row.decision && (
        <section className="brain-paper">
          <h2>Original decision</h2>
          {decisionFields.map(
            ([key, label]) =>
              row.decision?.[key] && (
                <div key={key}>
                  <h3>{label}</h3>
                  <Markdown text={row.decision[key]} />
                </div>
              ),
          )}
          <h2>Outcome and reviews</h2>
          {row.reviews?.map((item, i) => (
            <article key={i}>
              <time>{item.at.slice(0, 10)}</time>
              <Markdown text={item.outcome} />
              <Markdown text={item.reflection} />
            </article>
          ))}
          <Form
            label="Add review"
            action={async (f) => {
              if (!val(f, 'outcome') && !val(f, 'reflection'))
                throw Error('Enter an outcome or reflection.')
              await write({
                reviews: [
                  ...(row.reviews ?? []),
                  {
                    at: new Date().toISOString(),
                    outcome: val(f, 'outcome'),
                    reflection: val(f, 'reflection'),
                  },
                ],
              })
            }}
          >
            <Area name="outcome" label="Actual outcome" />
            <Area name="reflection" label="Later reflection" />
          </Form>
        </section>
      )}
      {idea && mode && (
        <section>
          <h2>Idea development</h2>
          {ideaFields.map(
            ([key, label]) =>
              row[key] && (
                <div key={key}>
                  <h3>{label}</h3>
                  <Markdown text={row[key]!} />
                </div>
              ),
          )}
        </section>
      )}
      <section>
        <h2>Connected sources</h2>
        <ul className="brain-list">
          {row.refs.map((ref) => (
            <li key={refKey(ref)}>
              {references[refKey(ref)] ? (
                <Link to={references[refKey(ref)]!.path}>
                  {references[refKey(ref)]!.label}
                </Link>
              ) : (
                <span>Source unavailable · {targets[ref.table].label}</span>
              )}{' '}
              <button
                onClick={() =>
                  void write({
                    refs: row.refs.filter(
                      (item) => refKey(item) !== refKey(ref),
                    ),
                  }).catch((error) => setStatus(error.message))
                }
              >
                Unlink
              </button>
            </li>
          ))}
        </ul>
        <details>
          <summary>Add a source or related note</summary>
          <ReferencePicker
            db={db}
            row={row}
            onChange={(refs) =>
              void write({ refs }).catch((error) => setStatus(error.message))
            }
          />
        </details>
      </section>
      {!!backlinks.length && (
        <section>
          <h2>Referenced by</h2>
          <Entries rows={backlinks} />
        </section>
      )}
      <details>
        <summary>Manage entry</summary>
        <button
          onClick={() => download('atlas-note.md', body, 'text/markdown')}
        >
          Export Markdown
        </button>
        <Form
          label="Delete this entry"
          action={async (f) => {
            if (!f.has('confirm')) throw Error('Confirm deletion.')
            await running.current
            dirty.current = false
            await db.rows('brainEntries').delete(row.id)
            navigate(root + '/archive')
          }}
        >
          <Check name="confirm" label="Confirm permanent deletion" />
        </Form>
      </details>
      <span className="brain-meta">Workspace date {today}</span>
    </>
  )
}

function Collections({ db }: World) {
  const rows = useLiveQuery(
    () => db.rows('brainCollections').orderBy('title').toArray(),
    [db],
    [],
  )
  return (
    <>
      <h1>Research collections</h1>
      <Form
        label="Create collection"
        action={async (f) => {
          const title = val(f, 'title')
          if (!title) throw Error('Enter a collection title.')
          await db.rows('brainCollections').add({
            ...stampRow(),
            title,
            description: val(f, 'description'),
            favorite: false,
            order: [],
          })
        }}
      >
        <Input name="title" label="Collection title" required />
        <Area name="description" label="Description" />
      </Form>
      {rows.map((row) => (
        <section key={row.id}>
          <h2>
            <Link
              to={root + '/archive?collection=' + encodeURIComponent(row.id)}
            >
              {row.title}
            </Link>
          </h2>
          <p>{row.description}</p>
          <div className="brain-actions">
            <button
              onClick={() =>
                void db
                  .rows('brainCollections')
                  .update(row.id, { favorite: !row.favorite })
              }
            >
              {row.favorite ? 'Remove favourite' : 'Make favourite'}
            </button>
            <Link
              to={root + '/anthology?collection=' + encodeURIComponent(row.id)}
            >
              Read and print collection
            </Link>
            <button
              onClick={async () => {
                const entries = await db
                  .rows('brainEntries')
                  .where('collections')
                  .equals(row.id)
                  .toArray()
                download(
                  'atlas-collection.json',
                  JSON.stringify(
                    { format: 'atlas-notes-v1', entries, collections: [row] },
                    null,
                    2,
                  ),
                  'application/json',
                )
              }}
            >
              Export collection
            </button>
          </div>
          <CollectionOrder db={db} collection={row} />
        </section>
      ))}
    </>
  )
}
function CollectionOrder({
  db,
  collection,
}: {
  db: World['db']
  collection: { id: string; order: string[] }
}) {
  const rows = useLiveQuery(
    () =>
      db
        .rows('brainEntries')
        .where('collections')
        .equals(collection.id)
        .toArray(),
    [db, collection.id],
    [],
  )
  const ids = [
    ...new Set([...collection.order, ...rows.map((row) => row.id)]),
  ].filter((id) => rows.some((row) => row.id === id))
  return (
    <details>
      <summary>Arrange entries</summary>
      <ol>
        {ids.map((id, i) => (
          <li key={id}>
            {titleOf(rows.find((r) => r.id === id)!)}{' '}
            <button
              disabled={!i}
              onClick={() => {
                const order = [...ids]
                ;[order[i - 1], order[i]] = [order[i], order[i - 1]]
                void db
                  .rows('brainCollections')
                  .update(collection.id, { order })
              }}
            >
              Move earlier
            </button>
          </li>
        ))}
      </ol>
    </details>
  )
}
function Anthology({ db }: World) {
  const [params] = useSearchParams()
  const collection = params.get('collection')
  const commonplace = params.get('room') === 'commonplace'
  const data = useLiveQuery(async () => {
    const desk = collection
      ? await db.rows('brainCollections').get(collection)
      : undefined
    const rows = await (
      collection
        ? db.rows('brainEntries').where('collections').equals(collection)
        : db
            .rows('brainEntries')
            .where('kind')
            .equals(commonplace ? 'Quotation' : 'Lesson')
    )
      .filter((row) => !row.archived)
      .toArray()
    const earlier =
      commonplace && !collection
        ? await db.rows('commonplace').orderBy('date').toArray()
        : []
    const books = await db
      .rows('books')
      .bulkGet(earlier.map((row) => row.bookId))
    return {
      desk,
      rows: rows.sort(
        (a, b) =>
          (desk?.order.includes(a.id) ? desk.order.indexOf(a.id) : 9999) -
            (desk?.order.includes(b.id) ? desk.order.indexOf(b.id) : 9999) ||
          a.created.localeCompare(b.created),
      ),
      earlier: earlier.map((row, i) => ({
        ...row,
        attribution: books[i]?.title,
      })),
    }
  }, [db, collection, commonplace])
  const chapters = new Map<string, Entry[]>()
  for (const row of data?.rows ?? []) {
    const theme = collection || commonplace ? '' : row.tags[0] || 'General'
    chapters.set(theme, [...(chapters.get(theme) ?? []), row])
  }
  return (
    <article className="brain-anthology">
      <h1>
        {data?.desk?.title ??
          (commonplace ? 'Commonplace Book' : 'Personal Book of Wisdom')}
      </h1>
      <button className="brain-no-print" onClick={() => window.print()}>
        Print or save PDF
      </button>
      {[...chapters].map(([theme, entries]) => (
        <section key={theme} className="brain-chapter">
          {theme && <h2>{theme}</h2>}
          {entries.map((row) => (
            <section key={row.id}>
              <small>
                {row.kind === 'Quotation'
                  ? 'Attributed quotation'
                  : row.date || row.created.slice(0, 10)}
              </small>
              <h3>{titleOf(row)}</h3>
              {(row.title || titleOf(row) !== row.body) && (
                <Markdown text={row.body} />
              )}
              {row.attribution && (
                <p>
                  {row.attribution}
                  {row.locator ? ' / ' + row.locator : ''}
                </p>
              )}
              {row.commentary && <Markdown text={row.commentary} />}
            </section>
          ))}
        </section>
      ))}
      {data?.earlier.map((row) => (
        <section key={row.id}>
          <small>Lifetime Library · {row.kind}</small>
          <blockquote>{row.text}</blockquote>
          <p>
            {row.attribution}
            {row.page ? ' · Page ' + row.page : ''}
          </p>
        </section>
      ))}
    </article>
  )
}

function Transfer({ db }: World) {
  const [preview, prepare] = useState<ReturnType<typeof parseNotes>>()
  const [error, setError] = useState('')
  async function review(event: FormEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    prepare(undefined)
    setError('')
    try {
      if (file.size > 25000000) throw Error('Choose a file under 25 MB.')
      const text = await file.text()
      prepare(
        file.name.toLowerCase().endsWith('.json')
          ? parseNotes(text)
          : {
              format: 'atlas-notes-v1',
              entries: [
                {
                  ...newEntry('Note', text),
                  title: file.name.replace(/\.[^.]+$/, ''),
                  attribution: file.name,
                  sourceType: 'Imported file',
                },
              ],
              collections: [],
            },
      )
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not read the file.',
      )
    }
  }
  return (
    <>
      <h1>Import and export notes</h1>
      <p>Portable note files contain private writing.</p>
      <label>
        Choose a text, Markdown or Atlas notes JSON file
        <input
          type="file"
          accept=".txt,.md,.json"
          onChange={(event) => void review(event)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <section>
          <h2>Import preview</h2>
          <p>
            {preview.entries.length} entries · {preview.collections.length}{' '}
            collections. Existing IDs are skipped.
          </p>
          <ul>
            {preview.entries.slice(0, 8).map((row, i) => (
              <li key={i}>{titleOf(row)}</li>
            ))}
          </ul>
          <Form
            label="Import reviewed entries"
            action={async () => {
              await importNotes(db, preview)
              prepare(undefined)
            }}
          >
            <p>References retain their original identifiers.</p>
          </Form>
        </section>
      )}
      <button
        onClick={async () => {
          const [entries, collections] = await Promise.all([
            db.rows('brainEntries').toArray(),
            db.rows('brainCollections').toArray(),
          ])
          download(
            'atlas-notes.json',
            JSON.stringify(
              { format: 'atlas-notes-v1', entries, collections },
              null,
              2,
            ),
            'application/json',
          )
        }}
      >
        Export notes JSON
      </button>{' '}
      <Link to="/settings">Complete workspace backup</Link>
    </>
  )
}
export default function Brain() {
  const world = useWorld()
  return (
    <div className="brain">
      <header className="brain-nav">
        <Link to="/atlas">Atlas</Link>
        <strong>Second Brain</strong>
        <button onClick={openCommandPalette}>Command palette</button>
        <nav aria-label="Second Brain">
          {rooms.map(([path, label]) => (
            <NavLink
              end={!path}
              to={root + (path ? '/' + path : '')}
              key={path}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="brain-main">
        {world.demo && <p>Demo workspace</p>}
        <Routes>
          <Route index element={<Study {...world} />} />
          <Route path="capture" element={<Capture {...world} />} />
          <Route path="note/:id" element={<Note {...world} />} />
          <Route path="collections" element={<Collections {...world} />} />
          <Route path="transfer" element={<Transfer {...world} />} />
          <Route path="anthology" element={<Anthology {...world} />} />
          {(
            [
              'archive',
              'inbox',
              'commonplace',
              'ideas',
              'decisions',
              'wisdom',
            ] as const
          ).map((room) => (
            <Route
              key={room}
              path={room}
              element={<Archive key={room} {...world} room={room} />}
            />
          ))}
        </Routes>
      </main>
    </div>
  )
}
