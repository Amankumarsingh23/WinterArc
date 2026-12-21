import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Route, Routes } from 'react-router-dom'
import {
  Artwork,
  Frame,
  arcsRoot,
  dsaRoot,
  useWorld,
  type World,
} from '../../core/practice-ui'
const Bank = lazy(() => import('./Practice').then((m) => ({ default: m.Bank })))
const Problem = lazy(() =>
  import('./Practice').then((m) => ({ default: m.ProblemEditor })),
)
const Sessions = lazy(() =>
  import('./Practice').then((m) => ({ default: m.Sessions })),
)
const Attempt = lazy(() =>
  import('./Practice').then((m) => ({ default: m.AttemptEditor })),
)
const Plans = lazy(() => import('./Plans'))
const Analysis = lazy(() => import('./Analysis'))
const Import = lazy(() => import('./Import'))
const rooms: [string, string][] = [
  ['', 'Workshop'],
  ['/problems', 'Problem Bank'],
  ['/history', 'Attempts'],
  ['/patterns', 'Patterns'],
  ['/roadmaps', 'Roadmaps'],
  ['/revision', 'Revision Room'],
  ['/contests', 'Contests'],
  ['/analytics', 'Analytics'],
  ['/import', 'Import'],
]
function Home({ db }: World) {
  const data = useLiveQuery(async () => {
    const [history, problems, active] = await Promise.all([
      db.rows('attempts').orderBy('date').reverse().limit(6).toArray(),
      db.rows('problems').orderBy('updated').reverse().limit(6).toArray(),
      db
        .rows('practiceRoadmaps')
        .where('state')
        .equals('Active')
        .limit(4)
        .toArray(),
    ])
    const historyProblems = new Map(
      (
        await db.rows('problems').bulkGet(history.map((row) => row.problemId))
      ).flatMap((row) => (row ? [[row.id, row.title]] : [])),
    )
    return { history, problems, active, historyProblems }
  }, [db])
  return (
    <>
      <header className="pw-hero">
        <div>
          <h1>Algorithm Workshop</h1>
          <p>
            Keep a practice history, collect patterns, and revisit the problems
            that taught you something.
          </p>
          <div className="pw-actions">
          <Link to="/settings/studio?dataset=problems">Import / Export</Link>
            <Link className="pw-primary" to={dsaRoot + '/attempt/new'}>
              Log an attempt
            </Link>
            <Link to={dsaRoot + '/problem/new'}>Add a problem</Link>
          </div>
        </div>
        <WorldMural world="dsa"><Artwork workshop /></WorldMural>
      </header>
      <div className="pw-grid">
        <section className="pw-card">
          <h2>Recent practice</h2>
          <ul className="pw-list">
            {data?.history.map((row) => (
              <li key={row.id}>
                <Link to={dsaRoot + '/attempt/' + encodeURIComponent(row.id)}>
                  {data.historyProblems.get(row.problemId) ?? 'Problem'} ·{' '}
                  {row.outcome}
                </Link>
                <small>{row.date}</small>
              </li>
            ))}
          </ul>
          <Link to={dsaRoot + '/history'}>View practice history</Link>
        </section>
        <section className="pw-card">
          <h2>Recent problems</h2>
          <ul className="pw-list">
            {data?.problems.map((row) => (
              <li key={row.id}>
                <Link to={dsaRoot + '/problem/' + encodeURIComponent(row.id)}>
                  {row.title}
                </Link>
                <small>{row.platform}</small>
              </li>
            ))}
          </ul>
          <Link to={dsaRoot + '/problems'}>Browse the Problem Bank</Link>
        </section>
        <section className="pw-card">
          <h2>Active roadmaps</h2>
          <ul className="pw-list">
            {data?.active.map((row) => (
              <li key={row.id}>
                <Link to={dsaRoot + '/roadmaps/' + encodeURIComponent(row.id)}>
                  {row.title}
                </Link>
                <small>
                  {row.items.filter((item) => item.done).length} of{' '}
                  {row.items.length} checkpoints complete
                </small>
              </li>
            ))}
          </ul>
          <Link to={dsaRoot + '/roadmaps'}>Browse roadmaps</Link>
        </section>
      </div>
      <div className="pw-actions">
        <Link to={arcsRoot}>Open Arc Hall</Link>
        <Link to="/dsa">Winter Arc DSA history</Link>
      </div>
    </>
  )
}
export default function Workshop() {
  const world = useWorld()
  return (
    <Frame
      path={dsaRoot}
      legacy={['/dsa', 'Winter Arc DSA']}
      rooms={rooms}
      demo={world.demo}
    >
      <Suspense fallback={<p role="status">Opening the Workshop…</p>}>
        <Routes>
          <Route index element={<Home {...world} />} />
          <Route path="problems" element={<Bank {...world} />} />
          <Route path="revision" element={<Bank {...world} revision />} />
          <Route path="problem/:id" element={<Problem {...world} />} />
          <Route path="history" element={<Sessions {...world} />} />
          <Route path="attempt/:id" element={<Attempt {...world} />} />
          <Route
            path="patterns/*"
            element={<Plans {...world} kind="patterns" />}
          />
          <Route
            path="roadmaps/*"
            element={<Plans {...world} kind="practiceRoadmaps" />}
          />
          <Route
            path="contests/*"
            element={<Plans {...world} kind="practiceContests" />}
          />
          <Route path="analytics" element={<Analysis {...world} />} />
          <Route path="wrapped" element={<Analysis {...world} wrapped />} />
          <Route path="import" element={<Import {...world} />} />
        </Routes>
      </Suspense>
    </Frame>
  )
}
