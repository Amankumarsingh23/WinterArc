import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { openCommandPalette } from '../../atlas/command-trigger'
import { editionTypes, formats } from '../../core/press-schema'
import {
  Choice,
  Form,
  Input,
  opt,
  useWorld,
  val,
  type World,
} from '../../core/practice-ui'
import {
  archive,
  createDraft,
  currentMonth,
  issuePath,
  monthPeriod,
  pageSize,
  pressRoot,
  studioPath,
} from './repository'
import './press.css'
const Studio = lazy(() => import('./Studio'))
const Reading = lazy(() => import('./Reading'))

export function PressArt({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 480 235" aria-hidden="true">
      <rect
        x="19"
        y="22"
        width="442"
        height="191"
        fill="#e6d7b8"
        stroke="#a88b5c"
      />
      <path
        d="M55 186h370M78 175h324M95 162h290v-31H95zm32-40h225v-48H127zM103 65h271l-34-19H137z"
        fill="none"
        stroke="#773f3b"
        strokeWidth="3"
      />
      <path
        d="M159 78v40m41-40v40m41-40v40m41-40v40m41-40v40m-177 42v-25m41 25v-25m41 25v-25m41 25v-25m41 25v-25m41 25v-25"
        fill="none"
        stroke="#786c59"
        strokeWidth="3"
      />
      <path
        d="M69 39h21m-10-10v20m337 130h20m-10-10v20M48 195h384"
        stroke="#a88b5c"
      />
      <circle cx="241" cy="52" r="7" fill="#773f3b" />
    </svg>
  )
}
function Home({ db, zone }: World) {
  const month = currentMonth(zone)
  const cards = useLiveQuery(async () => {
    const [current, drafts, published, special] = await Promise.all([
      db.issueCards
        .where('slot')
        .equals('month:' + month)
        .first(),
      archive(db, { state: 'Draft' }, 0),
      archive(db, { state: 'Published' }, 0),
      archive(db, { kind: 'Special' }, 0),
    ])
    return {
      current: current
        ? { id: current.id, state: current.state, number: current.number }
        : undefined,
      drafts,
      published,
      special,
    }
  }, [db, month])
  return (
    <>
      <header className="press-entrance">
        <div>
          <p className="press-label">Publishing house</p>
          <h1>The Atlas Press</h1>
          <p className="press-tagline">A chronicle of a life in progress.</p>
          <div className="press-actions">
            <Link className="press-primary" to={pressRoot + '/new'}>
              Create an edition
            </Link>
            <Link to={pressRoot + '/archive'}>Browse the archive</Link>
          </div>
        </div>
        <WorldMural world="press"><PressArt /></WorldMural>
      </header>
      <div className="press-home-grid">
        <section>
          <h2>On the desk</h2>
          <p>
            <time>{month}</time> · Monthly edition in progress
          </p>
          {cards?.current ? (
            <Link
              to={
                cards.current.state === 'Draft'
                  ? studioPath(cards.current.id)
                  : issuePath(cards.current.id)
              }
            >
              Open {cards.current.number}
            </Link>
          ) : (
            <Link to={pressRoot + '/new'}>Prepare the current month</Link>
          )}
          {cards?.drafts[0] && (
            <p>
              <Link to={studioPath(cards.drafts[0].id)}>
                Continue latest draft
              </Link>
            </p>
          )}
        </section>
        <section>
          <h2>Recently published</h2>
          {cards?.published.length ? (
            <ul className="press-list">
              {cards.published.slice(0, 5).map((row) => (
                <li key={row.id}>
                  <Link to={issuePath(row.id)}>{row.headline}</Link>
                  <small>{row.number}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Published issues will appear here.</p>
          )}
          <Link to={pressRoot + '/latest?print=1'}>Print latest edition</Link>
        </section>
        <section>
          <h2>Special editions</h2>
          {cards?.special.length ? (
            <ul className="press-list">
              {cards.special.slice(0, 4).map((row) => (
                <li key={row.id}>
                  <Link
                    to={
                      row.state === 'Draft'
                        ? studioPath(row.id)
                        : issuePath(row.id)
                    }
                  >
                    {row.headline}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <Link to={pressRoot + '/new?type=Special'}>
            Create a special edition
          </Link>
        </section>
      </div>
    </>
  )
}
function Create({ db, zone, arcs }: World) {
  const [params] = useSearchParams()
  const [kind, set] = useState<(typeof editionTypes)[number]>(
    params.get('type') === 'Special' ? 'Special' : 'Monthly',
  )
  const navigate = useNavigate()
  const month = currentMonth(zone)
  return (
    <>
      <h1>Prepare an edition</h1>
      <Form
        label="Create draft"
        action={async (f) => {
          const period =
            kind === 'Monthly'
              ? monthPeriod(val(f, 'month'))
              : kind === 'Annual'
                ? {
                    from: val(f, 'year') + '-01-01',
                    to: val(f, 'year') + '-12-31',
                  }
                : { from: val(f, 'from'), to: val(f, 'to') }
          const row = await createDraft(
            db,
            kind,
            { ...period, arcId: opt(f, 'arc') },
            zone,
            opt(f, 'headline') ??
              (kind === 'Special'
                ? 'A special edition'
                : kind === 'Annual'
                  ? 'The year in review'
                  : kind === 'Custom'
                    ? 'From the archive'
                    : 'A month in review'),
            val(f, 'format') as (typeof formats)[number],
          )
          navigate(studioPath(row.id))
        }}
      >
        <label>
          Edition type
          <select
            value={kind}
            onChange={(e) => set(e.target.value as typeof kind)}
          >
            {editionTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        {kind === 'Monthly' ? (
          <Input
            name="month"
            type="month"
            label="Reporting month"
            value={month}
            required
          />
        ) : kind === 'Annual' ? (
          <Input
            name="year"
            label="Reporting year"
            value={month.slice(0, 4)}
            required
          />
        ) : (
          <div className="press-actions">
            <Input
              type="date"
              name="from"
              label="From"
              value={month + '-01'}
              required
            />
            <Input
              type="date"
              name="to"
              label="Through"
              value={monthPeriod(month).to}
              required
            />
          </div>
        )}
        <Input
          name="headline"
          label="Working headline"
          required={kind === 'Special'}
        />
        <Choice
          name="arc"
          label="Arc association"
          options={[
            { id: '', label: 'All activity in the period' },
            ...arcs.map((row) => ({ id: row.id, label: row.name })),
          ]}
        />
        <Choice
          name="format"
          label="Edition format"
          value="Classic"
          options={formats}
        />
      </Form>
    </>
  )
}
function Archive({ db }: World) {
  const [filters, set] = useState<{
    year?: string
    kind?: string
    state?: string
    query?: string
  }>({})
  const [page, at] = useState(0)
  const [shelf, show] = useState(true)
  const rows = useLiveQuery(
    () => archive(db, filters, page),
    [db, filters, page],
    [],
  )
  function filter(key: keyof typeof filters, value: string) {
    set({ ...filters, [key]: value })
    at(0)
  }
  return (
    <>
      <h1>Publication archive</h1>
      <div className="press-filters">
        <label>
          Search headlines
          <input
            type="search"
            value={filters.query ?? ''}
            onChange={(e) => filter('query', e.target.value)}
          />
        </label>
        <label>
          Year
          <input
            value={filters.year ?? ''}
            onChange={(e) => filter('year', e.target.value)}
          />
        </label>
        <label>
          Edition type
          <select
            value={filters.kind ?? ''}
            onChange={(e) => filter('kind', e.target.value)}
          >
            <option value="">All editions</option>
            {editionTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          State
          <select
            value={filters.state ?? ''}
            onChange={(e) => filter('state', e.target.value)}
          >
            <option value="">All states</option>
            <option>Draft</option>
            <option>Published</option>
            <option>Archived</option>
          </select>
        </label>
      </div>
      <button aria-pressed={!shelf} onClick={() => show(!shelf)}>
        {shelf ? 'Use compact list' : 'Show issue shelves'}
      </button>
      {rows.length ? (
        <ul className={shelf ? 'press-shelf' : 'press-list'}>
          {rows.slice(0, pageSize).map((row) => (
            <li key={row.id}>
              {shelf && <span className="press-label">The Aman Times</span>}
              <Link
                to={
                  row.state === 'Draft' ? studioPath(row.id) : issuePath(row.id)
                }
              >
                {row.headline}
              </Link>
              <small>
                {row.number} · {row.state} · {row.from}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching editions.</p>
      )}
      <div className="press-actions">
        <button disabled={!page} onClick={() => at(page - 1)}>
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button disabled={rows.length <= pageSize} onClick={() => at(page + 1)}>
          Next
        </button>
      </div>
    </>
  )
}
function Jump({ db, latest = false }: World & { latest?: boolean }) {
  const rows = useLiveQuery(
    () => archive(db, { state: latest ? 'Published' : 'Draft' }, 0),
    [db, latest],
  )
  return !rows ? (
    <p role="status">Opening edition…</p>
  ) : (
    <Navigate
      replace
      to={
        rows[0]
          ? latest
            ? issuePath(rows[0].id) + '/print'
            : studioPath(rows[0].id)
          : pressRoot + (latest ? '/archive' : '/new')
      }
    />
  )
}
function IssueRoute(props: World & { studio?: boolean; print?: boolean }) {
  const { id } = useParams()
  const row = useLiveQuery(
    async () =>
      id ? ((await props.db.rows('pressEditions').get(id)) ?? null) : null,
    [props.db, id],
  )
  if (row === undefined) return <p role="status">Opening edition…</p>
  if (!row)
    return (
      <>
        <h1>Edition unavailable</h1>
        <Link to={pressRoot + '/archive'}>Return to the archive</Link>
      </>
    )
  return props.studio ? (
    <Studio key={row.id} {...props} row={row} />
  ) : (
    <Reading key={row.id} {...props} row={row} print={props.print} />
  )
}
export default function Press() {
  const world = useWorld()
  return (
    <div className="press">
      <header className="press-nav">
        <Link to="/atlas">Atlas</Link>
        <nav aria-label="The Atlas Press">
          <NavLink to={pressRoot} end>
            Press
          </NavLink>
          <NavLink to={pressRoot + '/new'}>New edition</NavLink>
          <NavLink to={pressRoot + '/archive'}>Archive</NavLink>
          <NavLink to={pressRoot + '/preferences'}>
            Editorial preferences
          </NavLink>
        </nav>
        <button onClick={openCommandPalette}>Command palette</button>
      </header>
      <main>
        {world.demo && <p>Demo workspace</p>}
        <Suspense fallback={<p role="status">Opening The Atlas Press…</p>}>
          <Routes>
            <Route index element={<Home {...world} />} />
            <Route path="new" element={<Create {...world} />} />
            <Route path="archive" element={<Archive {...world} />} />
            <Route path="continue" element={<Jump {...world} />} />
            <Route path="latest" element={<Jump {...world} latest />} />
            <Route
              path="studio/:id"
              element={<IssueRoute {...world} studio />}
            />
            <Route path="issue/:id" element={<IssueRoute {...world} />} />
            <Route
              path="issue/:id/print"
              element={<IssueRoute {...world} print />}
            />
            <Route
              path="preferences"
              element={
                <>
                  <h1>Editorial preferences</h1>
                  <p>
                    Set the format, design and privacy mode in each issue’s
                    studio. Print exports use A4 unless you select another paper
                    size in the preview.
                  </p>
                  <p>
                    Drafts and editions are stored in this workspace and belong
                    to your private full backup.
                  </p>
                  <Link to="/settings">Open workspace backups</Link>
                </>
              }
            />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
