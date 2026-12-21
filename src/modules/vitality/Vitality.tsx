import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom'
import { Leaf, Plus } from 'lucide-react'
import { localDay, shift } from '../../core/dates'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { openCommandPalette } from '../../atlas/command-trigger'
import {
  entries,
  removeEntry,
  removeWeight,
  saveVitalitySettings,
  weights,
  type Category,
  type Entry,
  type Range,
  type Weight,
} from './repository'
import { gardenMilestones, rollingWeights } from './metrics'
import {
  categories,
  Field,
  Form,
  Header,
  Modal,
  numeric,
  root,
  rowTitle,
  summary,
  visible,
  type Context,
} from './ui'
import { liveParams } from '../../core/live-params'
import './vitality.css'

const Capture = lazy(() => import('./Capture'))
const Analysis = lazy(() => import('./Analysis'))
const Library = lazy(() => import('./Library'))
const pageSize = 24
const captureLink = (kind: Category) => '?log=' + kind

function Botanical({ days = 0 }: { days?: number }) {
  return (
    <svg className="vit-botanical" viewBox="0 0 460 270" aria-hidden="true">
      <defs>
        <linearGradient id="vitality-paper" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#e5e8d7" />
          <stop offset="1" stopColor="#c4ceb1" />
        </linearGradient>
      </defs>
      <path fill="url(#vitality-paper)" d="M0 0h460v270H0z" />
      <circle cx="350" cy="62" r="31" fill="#f4e8c4" />
      <path fill="#a4b69a" d="M0 168Q107 96 239 171T460 127V270H0z" />
      <path fill="#839f82" d="M0 193q88-21 168 10t292-24v91H0z" />
      <path
        fill="#efdfc6"
        d="M153 270q5-22 84-65 33-15 122-25-89 20-110 42-29 34-21 48z"
      />
      {[38, 97, 318, 388, 429].map((x, i) => (
        <g
          key={x}
          transform={'translate(' + x + ' ' + (207 + (i % 2) * 12) + ')'}
        >
          <path
            stroke="#344e41"
            strokeWidth="2"
            fill="none"
            d="M0 0q10-48 6-105m-3 65q-9-29-24-41m23 54q12-23 31-32m-30 8q-10-24-17-30m20 13q13-25 23-28"
          />
          <path
            fill={i % 2 ? '#547158' : '#687f5f'}
            d="M-21-81q3-20 21 13-22-4-21-13m54 22q2-18-28 10 23 0 28-10m-47-22q-3-11 13 11-16 1-13-11m43-15q-6-13-19 19 18-10 19-19m-23-9q9-24 14-20 6 11-14 20"
          />
        </g>
      ))}
      {days >= 1 && (
        <path
          fill="#627d60"
          d="M125 217q13-29 26-35 1 10-12 25 26-10 24 4-6 12-38 6z"
        />
      )}
      {days >= 7 && (
        <path
          stroke="#654d3c"
          strokeWidth="5"
          d="M267 194h43m-39 0v12m35-12v12m-39-19h43"
        />
      )}
      {days >= 30 && (
        <g fill="#aa8dba">
          <circle cx="66" cy="222" r="7" />
          <circle cx="82" cy="228" r="5" />
          <circle cx="371" cy="231" r="7" />
          <circle cx="390" cy="227" r="6" />
        </g>
      )}
    </svg>
  )
}
function Home({ db, prefs }: Context) {
  const [params] = useSearchParams()
  const journal = params.get('composition') === 'journal'
  const data = useLiveQuery(async () => {
    const [body, timeline, goals, draft] = await Promise.all([
      visible(prefs, 'weight') ? weights(db, {}, 5) : Promise.resolve([]),
      db
        .rows('vitalityEntries')
        .orderBy('date')
        .reverse()
        .filter((row) => visible(prefs, row.kind))
        .limit(8)
        .toArray(),
      db
        .rows('vitalityLibrary')
        .where('kind')
        .equals('goal')
        .filter((row) => !row.archived)
        .limit(6)
        .toArray(),
      visible(prefs, 'workout')
        ? db
            .rows('vitalityEntries')
            .where('[kind+date]')
            .between(['workout', '0000'], ['workout', '9999'], true, true)
            .reverse()
            .filter((row) => row.kind === 'workout' && row.draft)
            .first()
        : Promise.resolve(undefined),
    ])
    const latest = [...body, ...timeline]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.updated.localeCompare(a.updated),
      )
      .slice(0, 8)
    return { latest, goals, draft }
  }, [db, prefs])
  const recent = (
    <section className="vit-section">
      <h2>Recent records</h2>
      {data?.latest.length ? (
        <ul className="vit-timeline">
          {data.latest.map((row) => (
            <li key={row.id}>
              <time>{row.date}</time>
              <Link
                to={
                  '?edit=' +
                  encodeURIComponent(row.id) +
                  '&log=' +
                  ('kg' in row ? 'weight' : row.kind)
                }
              >
                {rowTitle(row)}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No records yet. Choose a category when you want to begin.</p>
      )}
    </section>
  )
  return (
    <>
      {journal && recent}
      <div className={'vit-hero' + (journal ? ' vit-journal-study' : '')}>
        <div>
          <span className="vit-kicker">
            {journal ? 'The Wellness Journal' : 'The Garden'}
          </span>
          <h1>Vitality</h1>
          <p>A place to keep the wellbeing records you choose.</p>
          <div className="vit-actions">
            {categories
              .filter(
                (item) =>
                  visible(prefs, item.id) &&
                  ['weight', 'workout'].includes(item.id),
              )
              .map((item) => (
                <Link
                  className="vit-primary"
                  to={captureLink(item.id)}
                  key={item.id}
                >
                  {item.action}
                </Link>
              ))}
          </div>
          {data?.draft && (
            <Link
              className="vit-resume"
              to={'?log=workout&edit=' + encodeURIComponent(data.draft.id)}
            >
              Resume {rowTitle(data.draft)}
            </Link>
          )}
        </div>
        <WorldMural world="body"><Botanical /></WorldMural>
      </div>
      <section className="vit-section">
        <h2>Quick capture</h2>
        <div className="vit-actions">
          {categories
            .filter(
              (row) =>
                visible(prefs, row.id) &&
                row.id !== 'weight' &&
                row.id !== 'workout',
            )
            .map((row) => (
              <Link to={captureLink(row.id)} key={row.id}>
                <Plus size={16} />
                {row.action}
              </Link>
            ))}
        </div>
      </section>
      {!journal && recent}
      <section className="vit-section">
        <div className="vit-heading">
          <h2>Your goals</h2>
          <Link to={root + '/library?kind=goal'}>Manage goals</Link>
        </div>
        {prefs?.target !== undefined && visible(prefs, 'weight') && (
          <p>Personal weight target · {prefs.target} kg</p>
        )}
        {data?.goals.map((goal) => (
          <p key={goal.id}>
            {goal.title}
            {goal.details ? ' · ' + goal.details : ''}
          </p>
        ))}
        {!data?.goals.length && prefs?.target === undefined && (
          <p>No goals recorded.</p>
        )}
      </section>
    </>
  )
}

function Records({ db, arcs, prefs, kind }: Context & { kind: Category }) {
  const [range, setRange] = useState<Range>({})
  const [offset, setOffset] = useState(0)
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const data = useLiveQuery(
    async (): Promise<(Entry | Weight)[]> =>
      kind === 'weight'
        ? weights(db, range, pageSize + 1, offset)
        : entries(db, range, kind, pageSize + 1, offset),
    [db, range, kind, offset],
    [],
  )
  const category = categories.find((row) => row.id === kind)!
  const library = { workout: 'exercise', sport: 'sport', meal: 'meal' } as const
  const destination =
    kind === 'workout' || kind === 'sport' || kind === 'meal'
      ? library[kind]
      : undefined
  const participation = useLiveQuery(async () => {
    if (kind !== 'sport') return undefined
    const table = db.rows('vitalityEntries')
    const rows = table
      .where('[kind+date]')
      .between(
        ['sport', range.from || '0000'],
        ['sport', range.to || '9999'],
        true,
        true,
      )
      .filter(
        (row) =>
          !range.arc ||
          (range.arc === 'outside' ? !row.arcId : row.arcId === range.arc),
      )
    const [sessions, first] = await Promise.all([rows.count(), rows.first()])
    return { sessions, first: first?.date }
  }, [db, range, kind])
  const body = useLiveQuery(async () => {
    if (kind !== 'weight') return undefined
    const latest = (await weights(db, range, 1))[0]
    if (!latest) return undefined
    const month = shift(latest.date, -29)
    const from = range.from && range.from > month ? range.from : month
    return rollingWeights(
      await weights(db, { ...range, from, to: latest.date }, Infinity),
    ).at(-1)
  }, [db, range, kind])
  function filter(key: keyof Range, value: string) {
    setOffset(0)
    setRange({ ...range, [key]: value || undefined })
  }
  return (
    <>
      <Header title={category.title}>
        <Link className="vit-primary" to={captureLink(kind)}>
          {category.action}
        </Link>
        {destination && (
          <Link to={root + '/library?kind=' + destination}>
            {kind === 'workout'
              ? 'Exercises and routines'
              : kind === 'meal'
                ? 'Meal templates and recipes'
                : 'Sport catalogue'}
          </Link>
        )}
        <Link to={root + '/analytics?kind=' + kind}>Trends</Link>
      </Header>
      {kind === 'weight' && (
        <>
          {body && (
            <dl className="vit-facts">
              <div>
                <dt>Latest recorded day</dt>
                <dd>{body.kg.toFixed(1)} kg</dd>
              </div>
              <div>
                <dt>Seven-day average</dt>
                <dd>{body.seven.toFixed(1)} kg</dd>
              </div>
              <div>
                <dt>Thirty-day average</dt>
                <dd>{body.thirty.toFixed(1)} kg</dd>
              </div>
            </dl>
          )}
          {prefs?.target !== undefined && (
            <p>Personal target · {prefs.target} kg</p>
          )}
          <Link to={root + '/settings'}>Edit personal target</Link>
        </>
      )}
      {participation && (
        <p>
          {participation.sessions} documented sessions in this view.
          {participation.first &&
            ' First recorded day · ' + participation.first}
        </p>
      )}
      <div className="vit-fields">
        <label>
          From
          <input
            type="date"
            onChange={(event) => filter('from', event.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            onChange={(event) => filter('to', event.target.value)}
          />
        </label>
        <label>
          Arc
          <select onChange={(event) => filter('arc', event.target.value)}>
            <option value="">All arcs</option>
            <option value="outside">Outside an arc</option>
            {arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!data.length && <p className="vit-muted">No records in this view.</p>}
      <div className="vit-records">
        {data.slice(0, pageSize).map((row) => (
          <article key={row.id}>
            <time>{row.date}</time>
            <div>
              <h2>{rowTitle(row)}</h2>
              <p>
                {[
                  summary(row),
                  arcs.find((arc) => arc.id === row.arcId)?.name ??
                    'Outside an arc',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {row.notes && (
                <details>
                  <summary>Private notes</summary>
                  <p className="vit-prose">{row.notes}</p>
                </details>
              )}
              {'kind' in row &&
                row.kind === 'workout' &&
                row.exercises.length > 0 && (
                  <details>
                    <summary>Exercises and sets</summary>
                    <ul>
                      {row.exercises.map((exercise, index) => (
                        <li key={index}>
                          {exercise.name} ·{' '}
                          {exercise.sets
                            .map(
                              (set) =>
                                set.reps +
                                ' reps' +
                                (set.kg === undefined
                                  ? ''
                                  : ' at ' + set.kg + ' kg'),
                            )
                            .join(', ') || 'No sets logged'}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
            </div>
            <div className="vit-actions">
              <Link to={'?log=' + kind + '&edit=' + encodeURIComponent(row.id)}>
                {'kind' in row && row.kind === 'workout' && row.draft
                  ? 'Resume'
                  : 'Edit'}
              </Link>
              {confirm === row.id ? (
                <>
                  <button
                    onClick={async () => {
                      try {
                        await ('kg' in row
                          ? removeWeight(db, row.id)
                          : removeEntry(db, row.id))
                        setConfirm('')
                      } catch {
                        setError('Could not delete the record.')
                      }
                    }}
                  >
                    Confirm deletion
                  </button>
                  <button onClick={() => setConfirm('')}>Keep record</button>
                </>
              ) : (
                <button onClick={() => setConfirm(row.id)}>Delete</button>
              )}
            </div>
          </article>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="vit-actions">
        {offset > 0 && (
          <button onClick={() => setOffset(offset - pageSize)}>
            Newer records
          </button>
        )}
        {data.length > pageSize && (
          <button onClick={() => setOffset(offset + pageSize)}>
            Older records
          </button>
        )}
      </div>
    </>
  )
}
function Settings({ db, prefs }: Context) {
  const [saved, setSaved] = useState(false)
  return (
    <>
      <Header title="Vitality preferences" />
      <Form
        key={prefs?.updated ?? 'new'}
        label="Save Vitality preferences"
        submit={async (data) => {
          await saveVitalitySettings(db, {
            target: numeric(data, 'target'),
            vitalityHidden: categories
              .filter((item) => !data.has(item.id))
              .map((item) => item.id),
            vitalityNutrition: data.has('nutrition'),
          })
          setSaved(true)
        }}
      >
        <Field
          name="target"
          label="Optional personal weight target (kg)"
          type="number"
          min={0.01}
          initial={prefs?.target}
        />
        <h2>Tracking categories</h2>
        {categories.map((item) => (
          <label className="vit-check" key={item.id}>
            <input
              type="checkbox"
              name={item.id}
              defaultChecked={visible(prefs, item.id)}
            />
            {item.title}
          </label>
        ))}
        <label className="vit-check">
          <input
            type="checkbox"
            name="nutrition"
            defaultChecked={prefs?.vitalityNutrition}
          />
          Show optional manual nutrition fields
        </label>
      </Form>
      {saved && <p role="status">Preferences saved.</p>}
    </>
  )
}
function Garden({ db }: Context) {
  const milestone = useLiveQuery(async () => {
    const days = new Map<string, Pick<Entry, 'date' | 'kind'>>()
    await db.rows('vitalityEntries').each((row) => {
      if (row.kind !== 'workout' || !row.draft) days.set(row.date, row)
    })
    return gardenMilestones([...days.values()])
  }, [db])
  return (
    <>
      <Header title="Vitality Garden" />
      <div className="vit-garden">
        <Botanical days={milestone?.days ?? 0} />
        <div>
          <h2>Documented days</h2>
          <p>{milestone?.days ?? 0} days recorded in Vitality.</p>
          <ul>
            <li>
              {milestone?.planting
                ? 'Seedlings planted'
                : 'Seedlings appear after your first documented day.'}
            </li>
            <li>
              {milestone?.bench
                ? 'Garden bench placed'
                : 'A bench appears after seven documented days.'}
            </li>
            <li>
              {milestone?.blossoms
                ? 'Garden in bloom'
                : 'Blossoms appear after thirty documented days.'}
            </li>
          </ul>
          <p>
            These milestones reflect participation. The garden stays with you
            between entries.
          </p>
        </div>
      </div>
    </>
  )
}
function CaptureRoute(props: Context) {
  const [params, setParams] = useSearchParams()
  const kind = categories.find((item) => item.id === params.get('log'))
  const id = params.get('edit')
  const db = props.db
  const record = useLiveQuery(
    async () => ({
      weight:
        kind?.id === 'weight' && id
          ? await db.rows('weight').get(id)
          : undefined,
      row:
        kind?.id !== 'weight' && id
          ? await db.rows('vitalityEntries').get(id)
          : undefined,
    }),
    [db, id, kind?.id],
  )
  if (!kind || !record) return null
  const close = () => {
    const next = liveParams()
    ;['log', 'edit', 'template'].forEach((key) => next.delete(key))
    setParams(next, { replace: true })
  }
  return (
    <Modal title={id ? 'Edit record' : kind.action} close={close}>
      {id && !record.weight && record.row?.kind !== kind.id ? (
        <p>Record unavailable.</p>
      ) : (
        <Suspense fallback={<p role="status">Opening editor…</p>}>
          <Capture
            key={id ?? kind.id}
            {...props}
            kind={kind.id}
            {...record}
            template={params.get('template') ?? undefined}
            done={close}
          />
        </Suspense>
      )}
    </Modal>
  )
}
export default function Vitality() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const settings = useLiveQuery(
    async () => ({
      prefs: await db.rows('settings').get('preferences'),
      arcs: await db.rows('arcs').orderBy('start').reverse().toArray(),
    }),
    [db],
  )
  const props: Context = {
    db,
    prefs: settings?.prefs,
    arcs: settings?.arcs ?? [],
    today: localDay(
      settings?.prefs?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
  }
  return (
    <div className="vit-shell">
      <header className="vit-nav">
        <div className="vit-actions">
          <Link to="/atlas">
            <Leaf size={18} /> Atlas
          </Link>
          <Link to="/body">Winter Arc Body</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label="Vitality navigation">
          <NavLink end to={root}>
            Garden home
          </NavLink>
          {categories
            .filter((item) => visible(props.prefs, item.id))
            .map((item) => (
              <NavLink key={item.id} to={root + '/' + item.route}>
                {item.title}
              </NavLink>
            ))}
          <NavLink to={root + '/garden'}>Garden</NavLink>
          <NavLink to={root + '/analytics'}>Analytics</NavLink>
          <NavLink to={root + '/wrapped'}>Retrospective</NavLink>
          <NavLink to={root + '/settings'}>Preferences</NavLink>
        </nav>
      </header>
      <main className="vit-main">
        {demo && (
          <p role="status">
            Demo workspace · <Link to="/">Exit demo in Winter Arc</Link>
          </p>
        )}
        <Suspense fallback={<p role="status">Opening Vitality…</p>}>
          <Routes>
            <Route index element={<Home {...props} />} />
            {categories.map((item) => (
              <Route
                key={item.id}
                path={item.route}
                element={<Records key={item.id} {...props} kind={item.id} />}
              />
            ))}
            <Route path="garden" element={<Garden {...props} />} />
            <Route path="settings" element={<Settings {...props} />} />
            <Route
              path="analytics"
              element={<Analysis key="analytics" {...props} />}
            />
            <Route
              path="wrapped"
              element={<Analysis key="wrapped" {...props} wrapped />}
            />
            <Route path="library" element={<Library {...props} />} />
            <Route path="*" element={<Header title="Page unavailable" />} />
          </Routes>
        </Suspense>
        <CaptureRoute {...props} />
      </main>
    </div>
  )
}
