import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-400-italic.css'
import { useWorld, type World } from '../../core/practice-ui'
import { fullDate } from '../calendar/dates'
import { Journey } from './Journey'
import { blankChoices, choicesOf } from './content'
import { readRetrospective } from './model'
import { periodPath, wrappedRoot } from './paths'
import { readPeriod } from './period'
import { draftOf } from './repository'
import { editions, isEdition, styleOf } from './style'
import './wrapped.css'

export function NoPeriod({ kind }: { kind: string }) {
  return <main className="wr-threshold"><h1>This period cannot be opened</h1><p>{kind === 'birthday' ? 'Atlas needs your birthday for this, and never works one out.' : 'The address is not a period Atlas knows, or its record is gone.'}</p><p><Link to={wrappedRoot}>Choose another</Link></p></main>
}
/** A live retrospective: the records as they are now, with the choices of the owner's draft for this period if there is one. */
export function useLive({ db, zone, today }: World, kind: string, key: string, born: string) {
  return useLiveQuery(async () => {
    const [span, draft] = await Promise.all([readPeriod(db, kind, key, { today, born: fullDate(born) ? born : undefined }), draftOf(db, kind, key)])
    return { draft, r: span && (await readRetrospective(db, span, { zone, today, drawer: draft?.drawer })) }
  }, [db, kind, key, zone, today, born])
}
function Walk({ world }: { world: World }) {
  const { kind = '', key = '' } = useParams(), [params, set] = useSearchParams(), born = params.get('born') ?? '', asked = params.get('edition')
  const read = useLive(world, kind, key, born)
  if (!read) return <main className="wr-threshold"><p role="status">Gathering the year…</p></main>
  if (!read.r) return <NoPeriod kind={kind} />
  const choices = read.draft ? choicesOf(read.draft) : blankChoices(read.r, styleOf('almanac')), seen = isEdition(asked) ? { ...choices, style: { ...choices.style, ...(asked !== choices.style.edition && styleOf(asked)) } } : choices
  const studio = periodPath('studio', kind, key, born)
  return (
    <Journey key={kind + key} db={world.db} r={read.r} choices={seen} still={world.prefs?.animation === false} back={{ to: wrappedRoot, name: 'Life Wrapped' }}
      invitation={<><p>Nothing is written here yet. This page is yours.</p><p><Link to={studio + '#words'}>Write the letter</Link></p></>}>
      <label><span className="wr-hidden">Edition</span><select value={seen.style.edition} onChange={(e) => set((p) => { p.set('edition', e.target.value); return p }, { replace: true })}>{editions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <Link to={periodPath('almanac', kind, key, born)}>Figures</Link><Link to={studio}>Make it yours</Link>
    </Journey>
  )
}
/** Where a retrospective begins: the year that has just ended, in December the one that is ending. */
function Threshold({ world }: { world: World }) {
  const year = Number(world.today.slice(0, 4)), shown = world.today.slice(5, 7) === '12' ? year : year - 1
  return (
    <main className="wr-threshold">
      <p><Link to="/atlas">Atlas</Link></p>
      <h1>Life Wrapped</h1>
      <p className="wr-main"><Link to={'year/' + shown}>Open {shown}</Link></p>
    </main>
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
