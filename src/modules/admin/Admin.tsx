import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { useWorld } from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { collections, type Slug } from './repository'
import { AdminContext, href, layouts, useStored, type Layout } from './ui'
import './admin.css'

const Office = lazy(() => import('./Office'))
const Records = { Collection: lazy(() => import('./Records').then((m) => ({ default: m.Collection }))), Record: lazy(() => import('./Records').then((m) => ({ default: m.Record }))) }
type ViewName = 'Observatory' | 'Desk' | 'RunView' | 'Machine' | 'Wrapped' | 'Audits' | 'AuditView' | 'Search'
const view = <N extends ViewName>(name: N) => lazy(async () => ({ default: (await import('./Views'))[name] as typeof import('./Views')[N] }))
const Views = { Observatory: view('Observatory'), Desk: view('Desk'), RunView: view('RunView'), Machine: view('Machine'), Wrapped: view('Wrapped'), Audits: view('Audits'), AuditView: view('AuditView'), Search: view('Search') }
const Print = lazy(() => import('./Print'))

export const rooms: [string, string][] = [
  ['', 'Steward’s Office'], ['inbox', 'Inbox'], ['documents', 'Documents'], ['observatory', 'Renewals'], ['cases', 'Cases'], ['appointments', 'Appointments'],
  ['household', 'Household'], ['service', 'Maintenance'], ['warranties', 'Warranties'], ['housing', 'Housing'], ['memberships', 'Memberships'],
  ['desk', 'Transition Desk'], ['checklists', 'Checklists'], ['handbook', 'Handbook'], ['emergency', 'Emergency'], ['audits', 'Annual audit'],
  ['machine', 'Time Machine'], ['wrapped', 'Wrapped'], ['search', 'Search'],
]

export default function Admin() {
  const world = useWorld()
  const path = useParams()['*'] || ''
  const [room, ...rest] = path.split('/')
  const [layout, setLayout] = useStored<Layout>('atlas-admin-layout-' + world.demo, 'Steward’s Office')
  const value = useMemo(() => ({ ...world, layout }), [world, layout])
  const entry = rest[0]
  useEffect(() => { window.scrollTo(0, 0) }, [room, entry])
  const body = (() => {
    if (room === 'print') return <Print doc={rest[0]} id={rest[1]} />
    if (room === '') return <Office />
    if (room === 'observatory') return <Views.Observatory />
    if (room === 'desk') return <Views.Desk />
    if (room === 'runs' && rest[0] && rest[0] !== 'new') return <Views.RunView id={rest[0]} />
    if (room === 'runs' && !rest[0]) return <Views.Desk />
    if (room === 'audits') return rest[0] ? <Views.AuditView id={rest[0]} /> : <Views.Audits />
    if (room === 'machine') return <Views.Machine />
    if (room === 'wrapped') return <Views.Wrapped />
    if (room === 'search') return <Views.Search />
    if (Object.hasOwn(collections, room) && room !== 'runs') return rest[0] ? <Records.Record slug={room as Slug} id={rest[0]} /> : <Records.Collection slug={room as Slug} />
    return <p>This room does not exist. <Link to={href()}>Return to the Steward’s Office</Link></p>
  })()
  if (room === 'print') return <AdminContext.Provider value={value}><div className="la la-printing"><Suspense fallback={<p role="status">Preparing print…</p>}>{body}</Suspense></div></AdminContext.Provider>
  const dir = layout === 'Life Almanac' ? 'almanac' : layout === 'Compact' ? 'compact' : 'office'
  return (
    <AdminContext.Provider value={value}>
      <div className={'la la-dir-' + dir}>
        <header className="la-top">
          <Link to="/atlas">← Atlas</Link>
          <Link to={href()} className="la-mark">Life Admin</Link>
          {world.demo && <span className="la-demo">Demo workspace</span>}
          <span className="la-spacer" />
          <label className="la-layout">Layout<select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}>{layouts.map((l) => <option key={l} value={l}>{l === 'Compact' ? 'Compact' : 'The ' + l}</option>)}</select></label>
          <button type="button" onClick={() => openCommandPalette()}>Commands</button>
        </header>
        <nav className="la-nav" aria-label="Life Admin rooms">{rooms.map(([slug, l]) => <NavLink key={slug} to={href(slug)} end={!slug}>{l}</NavLink>)}</nav>
        <main className="la-main">
          <Suspense fallback={<p className="route-loading" role="status">Opening the drawer…</p>}>{body}</Suspense>
        </main>
        <footer className="la-foot">A catalogue of where things are, not a vault. Local browser storage is not encrypted, masking is not encryption, and complete Atlas backups include these records. Keep passwords, codes and full document numbers elsewhere. Atlas never contacts anyone or submits anything for you.</footer>
      </div>
    </AdminContext.Provider>
  )
}
