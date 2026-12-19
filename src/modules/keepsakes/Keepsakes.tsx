import { Link, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { openCommandPalette } from '../../atlas/command-trigger'
import { useWorld, type World } from '../../core/practice-ui'
import { fullDate } from '../calendar/dates'
import Cabinet from './Cabinet'
import { blank, compositionOf, keepsakePath, keepsakeRoot } from './compose'
import { Kept, Share } from './Kept'
import { sourceKinds } from './material'
import { Remember, ThenNow } from './Rooms'
import { Studio } from './Studio'
import './keepsakes.css'

function NewPortrait({ world }: { world: World }) {
  const [params] = useSearchParams(), asked = params.get('date') ?? ''
  return <Studio world={world} opening={{ c: blank('Portrait', { type: 'day' }, [fullDate(asked) ? asked : world.today]), touched: false }} />
}
/** `?date=2026-12-14` for a day, or `?from=journey&id=…` for a record. */
function NewPostcard({ world }: { world: World }) {
  const [params] = useSearchParams()
  const asked = params.get('date') ?? '', kind = sourceKinds.find((k) => k.type === params.get('from')) ?? sourceKinds[0], id = params.get('id')
  const source = { type: kind.type, ...(kind.table && { table: kind.table }), ...(kind.table && id && { id }) }
  return <Studio world={world} opening={{ c: blank('Postcard', source, [kind.type === 'day' ? (fullDate(asked) ? asked : world.today) : '']), touched: false }} />
}
function NewComparison({ world }: { world: World }) {
  const [params] = useSearchParams(), days = [params.get('then') ?? '', params.get('now') ?? '']
  if (!days.every(fullDate) || days[0] >= days[1]) return <ThenNow world={world} />
  return <Studio world={world} opening={{ c: blank('Then & Now', { type: 'day' }, days), touched: false }} />
}
function Draft({ world }: { world: World }) {
  const { id = '' } = useParams()
  const row = useLiveQuery(async () => (await world.db.rows('keepsakes').get(id)) ?? null, [world.db, id])
  if (row === undefined) return <p role="status">Opening draft…</p>
  if (!row) return <><h1>This draft is not here</h1><Link to={keepsakeRoot}>Open the cabinet</Link></>
  if (row.state === 'Kept') return <><h1>{row.title}</h1><p>This one is kept, so it can no longer be edited. You can make a revised copy of it.</p><Link to={keepsakePath(id)}>Open it</Link></>
  // The studio takes the draft once and follows the records itself, so its own saving does not reopen it.
  return <Studio world={world} opening={{ c: compositionOf(row), touched: true, at: { id: row.id, updated: row.updated }, revises: row.revises }} />
}
export default function Keepsakes() {
  const world = useWorld(), at = useLocation()
  // An address typed by hand has no key of its own, so the address counts as well.
  const key = at.key + at.pathname + at.search
  const read = useLiveQuery(async () => ({ prefs: await world.db.rows('settings').get('preferences') }), [world.db])
  return (
    <div className="ks" data-theme={world.prefs?.theme === 'Light' ? 'light' : 'dark'}>
      <header className="ks-bar">
        <Link to="/atlas">Atlas</Link>
        <nav aria-label="Keepsakes">
          <NavLink to={keepsakeRoot} end>Cabinet</NavLink>
          <NavLink to={keepsakeRoot + '/portrait'}>Portrait</NavLink>
          <NavLink to={keepsakeRoot + '/postcard'}>Postcard</NavLink>
          <NavLink to={keepsakeRoot + '/then-and-now'}>Then &amp; Now</NavLink>
          <NavLink to={keepsakeRoot + '/remember'}>A day worth remembering</NavLink>
        </nav>
        <button type="button" onClick={openCommandPalette}>Command palette</button>
      </header>
      <main>
        {world.demo && <p className="ks-demo">Demo workspace</p>}
        {read && (!read.prefs || world.prefs) ? (
          <Routes>
            <Route index element={<Cabinet world={world} />} />
            <Route path="portrait" element={<NewPortrait key={key} world={world} />} />
            <Route path="postcard" element={<NewPostcard key={key} world={world} />} />
            <Route path="comparison" element={<NewComparison key={key} world={world} />} />
            <Route path="then-and-now" element={<ThenNow world={world} />} />
            <Route path="remember" element={<Remember world={world} />} />
            <Route path="draft/:id" element={<Draft key={key} world={world} />} />
            <Route path="item/:id" element={<Kept key={key} world={world} />} />
            <Route path="share/:id" element={<Share key={key} world={world} />} />
            <Route path="*" element={<><h1>Nothing is here</h1><Link to={keepsakeRoot}>Open the cabinet</Link></>} />
          </Routes>
        ) : <p role="status">Opening your keepsakes…</p>}
      </main>
    </div>
  )
}
