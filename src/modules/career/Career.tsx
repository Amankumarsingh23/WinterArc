import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { useWorld } from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { collections, type Slug } from './repository'
import { CareerContext, href, layouts, useStored, type Layout } from './ui'
import './career.css'

const Records = { Collection: lazy(() => import('./Records').then((m) => ({ default: m.Collection }))), Record: lazy(() => import('./Records').then((m) => ({ default: m.Record }))) }
const Views = {
  Study: lazy(() => import('./Views').then((m) => ({ default: m.Study }))),
  Chronicle: lazy(() => import('./Views').then((m) => ({ default: m.Chronicle }))),
  Hall: lazy(() => import('./Views').then((m) => ({ default: m.Hall }))),
  Wrapped: lazy(() => import('./Views').then((m) => ({ default: m.Wrapped }))),
  TimeMachine: lazy(() => import('./Views').then((m) => ({ default: m.TimeMachine }))),
}
const Print = lazy(() => import('./Print'))

const rooms: [string, string][] = [
  ['', 'Study'], ['chronicle', 'Chronicle'], ['achievements', 'Brag Book'], ['projects', 'Portfolio'], ['hall', 'Hall'], ['experiences', 'Experiences'],
  ['credentials', 'Credentials'], ['goals', 'Goals'], ['opportunities', 'Opportunities'], ['decisions', 'Observatory'], ['reviews', 'Reviews'],
  ['resumes', 'Résumé Studio'], ['stories', 'Story Bank'], ['journal', 'Journal'], ['wrapped', 'Wrapped'], ['machine', 'Time Machine'],
]

export default function Career() {
  const world = useWorld()
  const path = useParams()['*'] || ''
  const [room, ...rest] = path.split('/')
  const [layout, setLayout] = useStored<Layout>('atlas-career-layout-' + world.demo, 'Study')
  const value = useMemo(() => ({ ...world, layout }), [world, layout])
  const entry = rest[0]
  useEffect(() => { window.scrollTo(0, 0) }, [room, entry])
  const body = (() => {
    if (room === 'print') return <Print doc={rest[0]} id={rest[1]} />
    if (room === '') return <Views.Study />
    if (room === 'chronicle') return <Views.Chronicle />
    if (room === 'hall') return <Views.Hall />
    if (room === 'wrapped') return <Views.Wrapped />
    if (room === 'machine') return <Views.TimeMachine />
    if (Object.hasOwn(collections, room)) return rest[0] ? <Records.Record slug={room as Slug} id={rest[0]} /> : <Records.Collection slug={room as Slug} />
    return <p>This room does not exist. <Link to={href()}>Return to the Career Study</Link></p>
  })()
  if (room === 'print') return <CareerContext.Provider value={value}><div className="cc cc-printing"><Suspense fallback={<p role="status">Preparing print…</p>}>{body}</Suspense></div></CareerContext.Provider>
  return (
    <CareerContext.Provider value={value}>
      <div className={'cc cc-' + layout}>
        <header className="cc-top">
          <Link to="/atlas">← Atlas</Link>
          <Link to={href()} className="cc-mark">Career Chronicle</Link>
          {world.demo && <span className="cc-demo">Demo workspace</span>}
          <span className="cc-spacer" />
          <label className="cc-layout">Layout<select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}>{layouts.map((l) => <option key={l} value={l}>{l === 'Study' ? 'The Career Study' : l === 'Archive' ? 'The Professional Archive' : 'Compact'}</option>)}</select></label>
          <button type="button" onClick={() => openCommandPalette()}>Commands</button>
        </header>
        <nav className="cc-nav" aria-label="Career Chronicle rooms">{rooms.map(([slug, label]) => <NavLink key={slug} to={href(slug)} end={!slug}>{label}</NavLink>)}</nav>
        <main className="cc-main">
          <Suspense fallback={<p className="route-loading" role="status">Opening the archive…</p>}>{body}</Suspense>
        </main>
        <footer className="cc-foot">Private to this device and its backups. Local browser storage is not encrypted. Keep employer-confidential material out.</footer>
      </div>
    </CareerContext.Provider>
  )
}
