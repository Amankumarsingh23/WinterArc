import { lazy, Suspense } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { WorldMural } from '../../atlas/WorldMural'
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router-dom'
import { openCommandPalette } from '../../atlas/command-trigger'
import { useWorld, type World } from '../../core/practice-ui'
import {
  archive,
  coversFor,
  currentMonth,
  fromEarlierYears,
  issuePath,
  pressRoot,
  studioPath,
} from './repository'
import type { IssueCard } from '../../core/issue-card'
import { Cover } from './Cover'
import { editionLabel, periodText, purposeById } from './purposes'
import './press.css'
const Studio = lazy(() => import('./Studio'))
const Reading = lazy(() => import('./Reading'))
const Create = lazy(() => import('./Create'))
const Archive = lazy(() => import('./Archive'))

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
function Home({ db, zone, today }: World) {
  const month = currentMonth(zone)
  const cards = useLiveQuery(async () => {
    const [current, drafts, published, earlier] = await Promise.all([
      db.issueCards.where('slot').equals('month:' + month).first(),
      archive(db, { state: 'Draft' }, 0),
      archive(db, { state: 'Published', order: 'Newest period' }, 0),
      fromEarlierYears(db, today),
    ])
    const recent = published.slice(0, 4)
    return { current, drafts: drafts.slice(0, 4), recent, earlier, covers: await coversFor(db, [...recent, ...earlier]) }
  }, [db, month, today])
  const shelf = (rows: IssueCard[]) => <ul className="press-shelf">{rows.map((row) => <li key={row.id}><Cover db={db} card={row} photo={cards?.covers.get(row.id)} /></li>)}</ul>
  return (
    <>
      <header className="press-entrance">
        <div>
          <p className="press-label">Publishing house</p>
          <h1>The Atlas Press</h1>
          <p className="press-tagline">A chronicle of a life in progress.</p>
          <div className="press-actions">
            <Link className="press-primary" to={pressRoot + '/new'}>Create an edition</Link>
            <Link to={pressRoot + '/archive'}>Browse the archive</Link>
          </div>
        </div>
        <WorldMural world="press"><PressArt /></WorldMural>
      </header>
      <div className="press-home-grid">
        <section>
          <h2>On the desk</h2>
          {cards?.drafts.length ? (
            <ul className="press-list">{cards.drafts.map((row) => <li key={row.id}><Link to={studioPath(row.id)}>{row.headline}</Link><small>{editionLabel(row)} · {periodText(row)}</small></li>)}</ul>
          ) : <p>No drafts are open.</p>}
          {cards && !cards.current && <Link to={pressRoot + '/new'}>Prepare the current month</Link>}
        </section>
        <section>
          <h2>Start one</h2>
          <ul className="press-list">
            {(['daily', 'sunday', 'birthday', 'travel'] as const).map((id) => <li key={id}><Link to={pressRoot + '/new?purpose=' + id}>{purposeById(id)!.label}</Link><small>{purposeById(id)!.note}</small></li>)}
            <li><Link to={pressRoot + '/new?type=Special'}>Create a special edition</Link></li>
          </ul>
        </section>
      </div>
      {!!cards?.earlier.length && <section><h2>From earlier years</h2><p>Editions about these same days.</p>{shelf(cards.earlier)}</section>}
      <section>
        <h2>Recently published</h2>
        {cards?.recent.length ? <>{shelf(cards.recent)}<Link to={pressRoot + '/latest?print=1'}>Print latest edition</Link></> : <p>Published issues will appear here.</p>}
      </section>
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
                    Set the purpose, layout and privacy mode in each issue’s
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
