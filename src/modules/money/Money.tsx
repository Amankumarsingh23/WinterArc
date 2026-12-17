import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { useWorld } from '../../core/practice-ui'
import { openCommandPalette } from '../../atlas/command-trigger'
import { MoneyContext, href, useStored } from './ui'
import Treasury from './Treasury'
import './money.css'

const Ledger = lazy(() => import('./LedgerRoom'))
const Accounts = lazy(() => import('./Accounts'))
const Wealth = lazy(() => import('./Wealth'))
const Plans = lazy(() => import('./Plans'))
const Salary = lazy(() => import('./Salary'))
const Reports = lazy(() => import('./Reports'))
const Records = lazy(() => import('./Records'))
const Import = lazy(() => import('./Import'))
const Print = lazy(() => import('./Print'))

export const rooms = [
  ['', 'Treasury'], ['ledger', 'Ledger'], ['accounts', 'Accounts'], ['plans', 'Budgets'], ['goals', 'Dream Fund'], ['wealth', 'Wealth Garden'],
  ['salary', 'Salary Journey'], ['machine', 'Time Machine'], ['reports', 'Reports'], ['planner', 'Road to FI'], ['tax', 'Tax & insurance'], ['journal', 'Chronicle'],
] as const
const layouts = ['Treasury', 'Garden', 'Compact'] as const

export default function Money() {
  const world = useWorld()
  const path = useParams()['*'] || ''
  const [room, ...rest] = path.split('/')
  const [layout, setLayout] = useStored<(typeof layouts)[number]>('atlas-money-layout-' + world.demo, 'Treasury')
  // Discreet mode is device-local presentation only. It does not encrypt or lock anything.
  const [discreet, setDiscreet] = useStored<'on' | 'off'>('atlas-money-discreet-' + world.demo, 'off')
  const value = useMemo(() => ({ ...world, discreet: discreet === 'on', layout }), [world, discreet, layout])
  useEffect(() => { window.scrollTo(0, 0) }, [room])
  if (room === 'print') return <MoneyContext.Provider value={value}><Suspense fallback={<p className="route-loading">Preparing print…</p>}><Print /></Suspense></MoneyContext.Provider>
  const body = (() => {
    switch (room) {
      case '': return <Treasury />
      case 'ledger': return <Ledger id={rest[0]} />
      case 'accounts': return <Accounts id={rest[0]} />
      case 'wealth': return <Wealth />
      case 'plans': case 'goals': case 'planner': return <Plans room={room} id={rest[0]} />
      case 'salary': return <Salary id={rest[0]} />
      case 'machine': case 'reports': return <Reports room={room} />
      case 'tax': case 'journal': case 'settings': return <Records room={room} id={rest[0]} />
      case 'import': return <Import />
      default: return <p>This room does not exist. <Link to={href()}>Return to the Treasury</Link></p>
    }
  })()
  return (
    <MoneyContext.Provider value={value}>
      <div className={'mo mo-' + layout + (discreet === 'on' ? ' mo-discreet' : '')}>
        <header className="mo-top">
          <Link to="/atlas">← Atlas</Link>
          <Link to={href()} className="mo-mark">MoneyOS</Link>
          {world.demo && <span className="mo-demo">Demo workspace</span>}
          <span className="mo-spacer" />
          <button type="button" aria-pressed={discreet === 'on'} onClick={() => setDiscreet(discreet === 'on' ? 'off' : 'on')}>{discreet === 'on' ? 'Show amounts' : 'Discreet mode'}</button>
          <label className="mo-layout">Layout<select value={layout} onChange={(e) => setLayout(e.target.value as (typeof layouts)[number])}>{layouts.map((l) => <option key={l} value={l}>{l === 'Garden' ? 'Wealth Garden' : l}</option>)}</select></label>
          <button type="button" onClick={() => openCommandPalette()}>Commands</button>
        </header>
        <nav className="mo-nav" aria-label="MoneyOS rooms">
          {rooms.map(([slug, label]) => <NavLink key={slug} to={href(slug)} end={!slug}>{label}</NavLink>)}
          <NavLink to={href('import')}>Import</NavLink>
          <NavLink to={href('settings')}>Settings</NavLink>
        </nav>
        <main className="mo-main">
          <Suspense fallback={<p className="route-loading" role="status">Opening the ledger…</p>}>{body}</Suspense>
        </main>
      </div>
    </MoneyContext.Provider>
  )
}
