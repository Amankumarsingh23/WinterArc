import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import {
  arcStates,
  categories,
  goalKinds,
  templates,
} from '../../core/practice-schema'
import { distance } from '../../core/dates'
import {
  Artwork,
  Area,
  Check,
  Choice,
  Form,
  Frame,
  Input,
  arcsRoot,
  dsaRoot,
  num,
  opt,
  selected,
  stamp,
  useWorld,
  val,
  type World,
} from '../../core/practice-ui'
import {
  arcState,
  goalProgress,
  saveArc,
  selectPrimary,
  viewArc,
  type Arc,
} from './repository'
import { newId } from '../../core/identity'

const History = lazy(() => import('./History'))
const Ceremony = lazy(() => import('./Ceremony'))
const rooms: [string, string][] = [
  ['', 'Arc Hall'],
  ['/new', 'Create arc'],
  ['/journal', 'Journal'],
]
const href = (id: string) => arcsRoot + '/arc/' + encodeURIComponent(id)

function Hall({ arcs, db, prefs }: World) {
  const [compact, setCompact] = useState(false)
  const current = selectPrimary(arcs, prefs?.active)
  const recent = useLiveQuery(
    async () =>
      current
        ? [
            ...(await db
              .rows('journal')
              .where('[arcId+date]')
              .between([current.id, ''], [current.id, '\uffff'], true, true)
              .reverse()
              .limit(5)
              .toArray()),
            ...(await db
              .rows('activities')
              .where('[arcId+date]')
              .between([current.id, ''], [current.id, '\uffff'], true, true)
              .reverse()
              .limit(5)
              .toArray()),
          ]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 5)
        : [],
    [db, current?.id],
    [],
  )
  return (
    <>
      <header className="pw-hero">
        <div>
          <h1>Arc Hall</h1>
          <p>Keep a record of the seasons you choose to begin.</p>
          <div className="pw-actions">
            <Link className="pw-primary" to={arcsRoot + '/new'}>
              Create an arc
            </Link>
            <Link to={arcsRoot + '/journal'}>Open lifetime journal</Link>
          </div>
        </div>
        <WorldMural world="arcs"><Artwork theme={current?.theme} /></WorldMural>
      </header>
      {current && (
        <section className="pw-card">
          <h2>Current arc</h2>
          <Link to={href(current.id)}>{current.name}</Link>
          {recent.length > 0 && (
            <ul className="pw-list">
              {recent.map((row) => (
                <li key={row.id}>
                  <Link
                    to={
                      arcsRoot +
                      '/journal?arc=' +
                      encodeURIComponent(current.id)
                    }
                  >
                    {row.date} · {'mood' in row ? 'Journal entry' : 'Activity'}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!!current.milestones?.length && (
            <ul className="pw-list">
              {current.milestones.slice(-3).map((row) => (
                <li key={row.id}>
                  {row.date} · {row.title}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <button aria-pressed={compact} onClick={() => setCompact(!compact)}>
        {compact ? 'Show arc cards' : 'Use compact list'}
      </button>
      <div className={compact ? undefined : 'pw-grid'}>
        {(
          [
            ['Upcoming arcs', ['Planned', 'Paused']],
            ['Historical arcs', ['Completed', 'Archived']],
          ] as const
        ).map(([name, states]) => (
          <section className="pw-card" key={name}>
            <h2>{name}</h2>
            <ul className="pw-list">
              {arcs
                .filter((row) =>
                  (states as readonly string[]).includes(arcState(row)),
                )
                .map((arc) => (
                  <li key={arc.id}>
                    <Link to={href(arc.id)}>{arc.name}</Link>
                    <small>
                      {arcState(arc)} · {arc.start}
                      {arc.end ? ' – ' + arc.end : ''}
                    </small>
                    {arc.closing && (
                      <Link to={href(arc.id) + '/wrapped'}>Arc Wrapped</Link>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

function ArcForm({
  db,
  today,
  arcs,
  row,
  source,
}: World & { row?: Arc; source?: Arc }) {
  const navigate = useNavigate()
  // `row` follows the stored arc, but the fields below keep what they started with.
  const [opened] = useState(row?.updated)
  const [style, setStyle] = useState<Arc['theme']>(
    row?.theme ?? source?.theme ?? 'Custom',
  )
  const [goals, setGoals] = useState(
    () =>
      row?.goals ??
      source?.goals?.map((goal) => ({
        ...goal,
        id: newId(),
        progress: undefined,
        reflection: undefined,
      })) ??
      [],
  )
  const [milestones, setMilestones] = useState(row?.milestones ?? [])
  const defaultCategories = row?.categories ?? source?.categories ?? []
  return (
    <Form
      label={row ? 'Save arc' : 'Create arc'}
      action={async (f) => {
        const state = val(f, 'state') as Arc['state']
        const next: Arc = {
          ...row,
          ...stamp(row),
          name: val(f, 'name'),
          start: val(f, 'start'),
          targetEnd: opt(f, 'targetEnd'),
          end: opt(f, 'end'),
          state,
          archived: state !== 'Active',
          theme: style,
          description: opt(f, 'description'),
          intention: opt(f, 'intention'),
          categories: selected(f, 'category') as Arc['categories'],
          goals: goals.map((goal) => ({
            id: goal.id,
            label: val(f, 'goal-' + goal.id),
            kind: val(f, 'kind-' + goal.id) as typeof goal.kind,
            target: num(f, 'target-' + goal.id),
            progress: num(f, 'progress-' + goal.id),
            reflection: opt(f, 'note-' + goal.id),
          })),
          milestones: milestones.map((item) => ({
            id: item.id,
            title: val(f, 'milestone-' + item.id),
            date: val(f, 'date-' + item.id),
            editorial: f.has('show-' + item.id),
          })),
        }
        if (state === 'Completed' && !next.end)
          next.end = today >= next.start ? today : next.start
        await saveArc(db, next, state === 'Active', undefined, opened)
        navigate(href(next.id))
      }}
    >
      {!row && (
        <label>
          Starter template
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as Arc['theme'])}
          >
            {templates.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      )}
      {!row && arcs.length > 0 && (
        <details>
          <summary>Copy an arc’s structure</summary>
          <ul className="pw-list">
            {arcs.map((item) => (
              <li key={item.id}>
                <Link
                  to={arcsRoot + '/new?copy=' + encodeURIComponent(item.id)}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Input
        key={style}
        name="name"
        label="Arc name"
        value={
          row?.name ??
          (source
            ? source.name + ' copy'
            : style === 'Custom'
              ? ''
              : style + ' Arc')
        }
        required
      />
      <div className="pw-grid">
        <Input
          name="start"
          label="Start date"
          type="date"
          value={row?.start ?? today}
          required
        />
        <Input
          name="targetEnd"
          label="Target end date"
          type="date"
          value={row?.targetEnd}
        />
        <Input
          name="end"
          label="Actual closing date"
          type="date"
          value={row?.end}
        />
        <Choice
          name="state"
          label="State"
          value={row ? arcState(row) : 'Planned'}
          options={arcStates}
        />
      </div>
      {row && (
        <label>
          Arc theme
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as Arc['theme'])}
          >
            {templates.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      )}
      <Area
        name="intention"
        label="Intention"
        value={row?.intention ?? source?.intention}
      />
      <Area
        name="description"
        label="Description"
        value={row?.description ?? source?.description}
      />
      <fieldset>
        <legend>Tracking categories</legend>
        <div className="pw-grid">
          {categories.map((item) => (
            <label className="pw-check" key={item}>
              <input
                type="checkbox"
                name="category"
                value={item}
                defaultChecked={defaultCategories.includes(item)}
              />{' '}
              {item}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Goals and rituals</legend>
        {goals.map((goal) => (
          <fieldset key={goal.id}>
            <Input
              name={'goal-' + goal.id}
              label="Goal title"
              value={goal.label}
              required
            />
            <Choice
              name={'kind-' + goal.id}
              label="Progress source"
              value={goal.kind}
              options={goalKinds}
            />
            <div className="pw-grid">
              <Input
                name={'target-' + goal.id}
                label="Target"
                type="number"
                value={goal.target}
              />
              <Input
                name={'progress-' + goal.id}
                label="Manual progress for custom goals"
                type="number"
                value={goal.progress}
              />
            </div>
            <Area
              name={'note-' + goal.id}
              label="Goal reflection"
              value={goal.reflection}
            />
            <button
              type="button"
              onClick={() =>
                setGoals(goals.filter((item) => item.id !== goal.id))
              }
            >
              Remove goal
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() =>
            setGoals([...goals, { id: newId(), label: '', kind: 'Custom' }])
          }
        >
          Add goal
        </button>
      </fieldset>
      <fieldset>
        <legend>Milestones</legend>
        {milestones.map((item) => (
          <fieldset key={item.id}>
            <Input
              name={'milestone-' + item.id}
              label="Milestone"
              value={item.title}
              required
            />
            <Input
              name={'date-' + item.id}
              label="Milestone date"
              type="date"
              value={item.date}
              required
            />
            <Check
              name={'show-' + item.id}
              label="Include in editorial summaries"
              value={item.editorial}
            />
            <button
              type="button"
              onClick={() =>
                setMilestones(
                  milestones.filter((other) => other.id !== item.id),
                )
              }
            >
              Remove milestone
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() =>
            setMilestones([
              ...milestones,
              { id: newId(), title: '', date: today },
            ])
          }
        >
          Add milestone
        </button>
      </fieldset>
    </Form>
  )
}

function Detail(props: World) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'linked' | 'dates'>('linked')
  const navigate = useNavigate()
  const arc = props.arcs.find((row) => row.id === id)
  const data = useLiveQuery(async () => {
    if (!arc || params.has('edit')) return null
    const from = arc.start
    const to = arc.end ?? props.today
    if (from > to) return null
    const range = { from, to, arcId: mode === 'linked' ? arc.id : undefined }
    const { arcReport } = await import('../../core/phase-two-reporting')
    const match = (row: { arcId?: string }) =>
      mode === 'dates' || row.arcId === arc.id
    const [totals, reading, watching, learning, photos] = await Promise.all([
      arcReport(props.db, range),
      props.db
        .rows('reading')
        .where('date')
        .between(from, to, true, true)
        .reverse()
        .filter(match)
        .limit(8)
        .toArray(),
      props.db
        .rows('watch')
        .where('date')
        .between(from, to, true, true)
        .reverse()
        .filter(match)
        .limit(8)
        .toArray(),
      props.db
        .rows('learning')
        .where('date')
        .between(from, to, true, true)
        .reverse()
        .filter(match)
        .limit(8)
        .toArray(),
      props.db
        .rows('memories')
        .where('date')
        .between(from, to, true, true)
        .reverse()
        .filter(
          (row) =>
            mode === 'dates' ||
            row.arcId === arc.id ||
            row.galleryArcId === arc.id,
        )
        .limit(8)
        .toArray(),
    ])
    const [books, titles, concepts] = await Promise.all([
      props.db
        .rows('books')
        .bulkGet([...new Set(reading.map((row) => row.bookId))]),
      props.db
        .rows('media')
        .bulkGet([...new Set(watching.map((row) => row.mediaId))]),
      props.db
        .rows('skills')
        .bulkGet([...new Set(learning.map((row) => row.skillId))]),
    ])
    return { totals, books, titles, concepts, photos }
  }, [props.db, arc, mode, props.today, String(params)])
  if (!arc) return <h1>Arc</h1>
  if (params.has('edit'))
    return (
      <>
        <h1>Edit {arc.name}</h1>
        <ArcForm {...props} key={arc.id} row={arc} />
      </>
    )
  const show = (category: (typeof categories)[number]) =>
    !arc.categories?.length || arc.categories.includes(category)
  return (
    <>
      <header className="pw-hero">
        <div>
          <h1>{arc.name}</h1>
          <p>
            {arcState(arc)} · {arc.start}
            {arc.end ? ' – ' + arc.end : ''} ·{' '}
            {Math.max(0, distance(arc.start, arc.end ?? props.today) + 1)} days
          </p>
          {arc.intention && <p>{arc.intention}</p>}
          <div className="pw-actions">
            <Link to={href(arc.id) + '?edit=1'}>Edit arc</Link>
            <Link to={href(arc.id) + '/wrapped'}>Closing Ceremony</Link>
            <Link to={arcsRoot + '/journal?arc=' + encodeURIComponent(arc.id)}>
              Arc journal
            </Link>
          </div>
        </div>
        <Artwork theme={arc.theme} />
      </header>
      {arc.description && <p className="pw-text">{arc.description}</p>}
      <Form
        label="View in Winter Arc"
        action={async () => {
          await viewArc(props.db, arc.id)
          navigate('/')
        }}
      >
        <p>Open this arc’s original Winter Arc views.</p>
      </Form>
      <label>
        Activity association
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="linked">Explicitly linked to this arc</option>
          <option value="dates">All activities during these dates</option>
        </select>
      </label>
      <p>
        {mode === 'linked'
          ? 'Shows records assigned to this arc within its dates.'
          : 'Shows activity during the same dates, including records linked to other arcs or none.'}
      </p>
      {!!arc.goals?.length && (
        <section className="pw-card">
          <h2>Goals</h2>
          <ul className="pw-list">
            {arc.goals.map((goal) => (
              <li key={goal.id}>
                {goal.label}
                <small>
                  {data
                    ? (goalProgress(goal.kind, data.totals, goal.progress) ??
                      'No progress entered')
                    : '—'}
                  {goal.target ? ' / ' + goal.target : ''} · {goal.kind}
                </small>
                {goal.reflection && <p>{goal.reflection}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!arc.milestones?.length && (
        <section className="pw-card">
          <h2>Milestones</h2>
          <ul className="pw-list">
            {arc.milestones.map((item) => (
              <li key={item.id}>
                {item.date} · {item.title}
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && (
        <div className="pw-grid">
          {show('Reading') && (
            <section className="pw-card">
              <h2>Reading</h2>
              <p>
                {data.totals.pages} pages · {data.totals.books} books finished
              </p>
              <ul className="pw-list">
                {data.books.map(
                  (row) =>
                    row && (
                      <li key={row.id}>
                        <Link
                          to={
                            '/atlas/library/book/' + encodeURIComponent(row.id)
                          }
                        >
                          {row.title}
                        </Link>
                      </li>
                    ),
                )}
              </ul>
            </section>
          )}
          {show('Cinema') && (
            <section className="pw-card">
              <h2>Cinema</h2>
              <p>{data.totals.screenings} screenings</p>
              <ul className="pw-list">
                {data.titles.map(
                  (row) =>
                    row && (
                      <li key={row.id}>
                        <Link
                          to={
                            '/atlas/cinema/title/' + encodeURIComponent(row.id)
                          }
                        >
                          {row.title}
                        </Link>
                      </li>
                    ),
                )}
              </ul>
            </section>
          )}
          {show('Photographs') && (
            <section className="pw-card">
              <h2>Photographs</h2>
              <ul className="pw-list">
                {data.photos.map((row) => (
                  <li key={row.id}>
                    <Link
                      to={'/atlas/memories/photo/' + encodeURIComponent(row.id)}
                    >
                      {row.caption || row.date}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {show('Learning') && (
            <section className="pw-card">
              <h2>Learning</h2>
              <p>{data.totals.learning} study sessions</p>
              <ul className="pw-list">
                {data.concepts.map(
                  (row) =>
                    row && (
                      <li key={row.id}>
                        <Link
                          to={
                            '/atlas/skills/concepts/' +
                            encodeURIComponent(row.id)
                          }
                        >
                          {row.name}
                        </Link>
                      </li>
                    ),
                )}
              </ul>
            </section>
          )}
          {show('DSA') && (
            <section className="pw-card">
              <h2>DSA Practice</h2>
              <p>
                {data.totals.problems} identified solves · {data.totals.legacy}{' '}
                legacy aggregate
              </p>
              <Link
                to={dsaRoot + '/analytics?arc=' + encodeURIComponent(arc.id)}
              >
                Open Workshop analytics
              </Link>
            </section>
          )}
          {show('Vitality') && (
            <section className="pw-card">
              <h2>Vitality</h2>
              <p>{data.totals.vitality} workouts or sports sessions</p>
              <Link to="/atlas/vitality">Open Vitality</Link>
            </section>
          )}
          {show('Journal') && (
            <section className="pw-card">
              <h2>Journal and activities</h2>
              <p>
                {data.totals.journal} journal entries · {data.totals.activity}{' '}
                activity records
              </p>
              <Link
                to={arcsRoot + '/journal?arc=' + encodeURIComponent(arc.id)}
              >
                Open arc history
              </Link>
            </section>
          )}
        </div>
      )}
    </>
  )
}

function Create(props: World) {
  const [params] = useSearchParams()
  const source = props.arcs.find((item) => item.id === params.get('copy'))
  return (
    <>
      <h1>Create an arc</h1>
      <ArcForm key={source?.id} {...props} source={source} />
      {source && <p>Copied the structure from {source.name}.</p>}
    </>
  )
}

export default function Arcs() {
  const world = useWorld()
  return (
    <Frame
      path={arcsRoot}
      legacy={['/', 'Winter Arc Today']}
      rooms={rooms}
      demo={world.demo}
    >
      <Suspense fallback={<p role="status">Opening Arc Hall…</p>}>
        <Routes>
          <Route index element={<Hall {...world} />} />
          <Route path="new" element={<Create {...world} />} />
          <Route path="arc/:id" element={<Detail {...world} />} />
          <Route path="arc/:id/wrapped" element={<Ceremony {...world} />} />
          <Route path="journal/*" element={<History {...world} />} />
        </Routes>
      </Suspense>
    </Frame>
  )
}
