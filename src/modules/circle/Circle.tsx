import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { useWorld } from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { collections, reconcileShared, type Slug } from './repository'
import { CircleContext, href, layouts, useStored, type Layout } from './ui'
import './circle.css'

const People = {
  List: lazy(() => import('./People').then((m) => ({ default: m.List }))),
  Profile: lazy(() => import('./People').then((m) => ({ default: m.Profile }))),
  Edit: lazy(() => import('./People').then((m) => ({ default: m.Edit }))),
  Duplicates: lazy(() => import('./People').then((m) => ({ default: m.Duplicates }))),
}
const Records = { Collection: lazy(() => import('./Records').then((m) => ({ default: m.Collection }))), Record: lazy(() => import('./Records').then((m) => ({ default: m.Record }))) }
const view = (name: 'Living' | 'Tree' | 'Constellation' | 'Occasions' | 'Letters' | 'Reunion' | 'Wrapped') => lazy(() => import('./Views').then((m) => ({ default: m[name] })))
const Views = { Living: view('Living'), Tree: view('Tree'), Constellation: view('Constellation'), Occasions: view('Occasions'), Letters: view('Letters'), Reunion: view('Reunion'), Wrapped: view('Wrapped') }
const Print = lazy(() => import('./Print'))

const rooms: [string, string][] = [
  ['', 'Living Room'], ['people', 'People'], ['constellation', 'Constellation'], ['tree', 'Family Tree'], ['occasions', 'Occasions'],
  ['moments', 'Our history'], ['gratitude', 'Gratitude'], ['heritage', 'Heritage'], ['intentions', 'For them'], ['gifts', 'Gift Cabinet'],
  ['letters', 'Correspondence'], ['reunion', 'Reunion'], ['wrapped', 'Wrapped'], ['groups', 'Groups'],
]
const layoutName: Record<Layout, string> = { 'Living Room': 'The Living Room', Constellation: 'The Constellation', Compact: 'Compact' }

export default function Circle() {
  const world = useWorld()
  const path = useParams()['*'] || ''
  const [room, ...rest] = path.split('/')
  const [layout, setLayout] = useStored<Layout>('atlas-circle-layout-' + world.demo, 'Living Room')
  const value = useMemo(() => ({ ...world, layout }), [world, layout])
  const entry = rest[0]
  useEffect(() => { window.scrollTo(0, 0) }, [room, entry])
  // Shared experiences follow corrections made to their original records (Phase 6B).
  useEffect(() => { void reconcileShared(world.db).catch(() => undefined) }, [world.db])
  const body = (() => {
    if (room === 'print') return <Print doc={rest[0]} id={rest[1]} />
    if (room === '') return <Views.Living />
    if (room === 'people') return !rest[0] ? <People.List /> : rest[0] === 'new' ? <People.Edit id="new" /> : rest[1] === 'edit' ? <People.Edit id={rest[0]} /> : <People.Profile id={rest[0]} />
    if (room === 'duplicates') return <People.Duplicates />
    if (room === 'tree') return <Views.Tree />
    if (room === 'constellation') return <Views.Constellation />
    if (room === 'occasions' && !rest[0]) return <Views.Occasions />
    if (room === 'letters') return <Views.Letters />
    if (room === 'reunion') return <Views.Reunion />
    if (room === 'wrapped') return <Views.Wrapped />
    if (Object.hasOwn(collections, room) && room !== 'people') return rest[0] ? <Records.Record slug={room as Slug} id={rest[0]} /> : <Records.Collection slug={room as Slug} />
    return <p>This room does not exist. <Link to={href()}>Return to the Living Room</Link></p>
  })()
  if (room === 'print') return <CircleContext.Provider value={value}><div className="ic ic-printing"><Suspense fallback={<p role="status">Preparing print…</p>}>{body}</Suspense></div></CircleContext.Provider>
  return (
    <CircleContext.Provider value={value}>
      <div className={'ic ic-dir-' + layout.split(' ')[0].toLowerCase()}>
        <header className="ic-top">
          <Link to="/atlas">← Atlas</Link>
          <Link to={href()} className="ic-mark">Inner Circle</Link>
          {world.demo && <span className="ic-demo">Demo workspace</span>}
          <span className="ic-spacer" />
          <label className="ic-layout">Layout<select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}>{layouts.map((l) => <option key={l} value={l}>{layoutName[l]}</option>)}</select></label>
          <button type="button" onClick={() => openCommandPalette()}>Commands</button>
        </header>
        <nav className="ic-nav" aria-label="Inner Circle rooms">{rooms.map(([slug, label]) => <NavLink key={slug} to={href(slug)} end={!slug}>{label}</NavLink>)}</nav>
        <main className="ic-main">
          <Suspense fallback={<p className="route-loading" role="status">Opening the room…</p>}>{body}</Suspense>
        </main>
        <footer className="ic-foot">Private to this device and its backups. Local browser storage is not encrypted, and complete Atlas backups include these records. Nothing here is ever sent to anyone.</footer>
      </div>
    </CircleContext.Provider>
  )
}
