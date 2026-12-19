import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useWorld, type World } from '../../core/practice-ui'
import { fullDate } from '../calendar/dates'
import { Journey } from './Journey'
import { readRetrospective } from './model'
import { readPeriod } from './period'
import { editions, isEdition } from './style'
import './wrapped.css'

export const wrappedRoot = '/atlas/wrapped'
/** Where a retrospective begins: the year that has just ended, in December the one that is ending. */
function Threshold({ world }: { world: World }) {
  const year = Number(world.today.slice(0, 4)), shown = world.today.slice(5, 7) === '12' ? year : year - 1, month = world.today.slice(0, 7)
  const near = [[String(shown === year ? year - 1 : year), 'year/' + (shown === year ? year - 1 : year)], ['This month', 'month/' + month], ['Everything so far', 'lifetime/all']]
  return (
    <main className="wr-threshold">
      <p><Link to="/atlas">Atlas</Link></p>
      <h1>Life Wrapped</h1>
      <p>A year of your life, to walk through.</p>
      <p className="wr-main"><Link to={'year/' + shown}>Open {shown}</Link></p>
      <ul>{near.map(([name, to]) => <li key={to}><Link to={to}>{name}</Link></li>)}{world.arcs.slice(0, 6).map((a) => <li key={a.id}><Link to={'arc/' + encodeURIComponent(a.id)}>{a.name}</Link></li>)}</ul>
    </main>
  )
}
function Walk({ world }: { world: World }) {
  const { kind = '', key = '' } = useParams(), [params, set] = useSearchParams(), { db, zone, today } = world
  const edition = params.get('edition'), born = params.get('born') ?? '', chosen = isEdition(edition) ? edition : 'almanac'
  const read = useLiveQuery(async () => {
    const span = await readPeriod(db, kind, key, { today, born: fullDate(born) ? born : undefined })
    return { span, r: span && (await readRetrospective(db, span, { zone, today })) }
  }, [db, kind, key, zone, today, born])
  if (!read) return <main className="wr-threshold"><p role="status">Gathering the year…</p></main>
  if (!read.r) return <main className="wr-threshold"><h1>This period cannot be opened</h1><p>{kind === 'birthday' ? 'Atlas needs your birthday for this, and never works one out.' : 'The address is not a period Atlas knows, or its record is gone.'}</p><p><Link to={wrappedRoot}>Choose another</Link></p></main>
  return (
    <Journey key={kind + key} db={db} r={read.r} edition={chosen} still={world.prefs?.animation === false}>
      <fieldset className="wr-editions"><legend>Edition</legend>{editions.map((e) => <button key={e.id} type="button" title={e.about} aria-pressed={chosen === e.id} onClick={() => set((p) => { p.set('edition', e.id); return p }, { replace: true })}>{e.name}</button>)}</fieldset>
    </Journey>
  )
}
export default function LifeWrapped() {
  const world = useWorld()
  return (
    <div className="wr">
      <Routes>
        <Route index element={<Threshold world={world} />} />
        <Route path=":kind/:key" element={<Walk world={world} />} />
        <Route path="*" element={<main className="wr-threshold"><h1>Nothing is here</h1><p><Link to={wrappedRoot}>Life Wrapped</Link></p></main>} />
      </Routes>
    </div>
  )
}
