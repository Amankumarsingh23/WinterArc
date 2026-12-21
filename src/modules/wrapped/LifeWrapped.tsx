import { lazy, Suspense } from 'react'
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-400-italic.css'
import { useWorld, type World } from '../../core/practice-ui'
import { Journey } from './Journey'
import { blankChoices, choicesOf } from './content'
import { NoPeriod, Stopping, useLive } from './live'
import { periodPath, wrappedRoot } from './paths'
import { editions, isEdition, styleOf } from './style'
import { Threshold } from './Threshold'
import './wrapped.css'

/** The studio, the books and the Almanac are separate downloads. Somebody who only walks never needs them. */
const Studio = lazy(() => import('./Studio'))
const KeptBook = lazy(() => import('./KeptBook').then((m) => ({ default: m.KeptBook }))), KeptWalk = lazy(() => import('./KeptBook').then((m) => ({ default: m.KeptWalk }))), ShareBook = lazy(() => import('./KeptBook').then((m) => ({ default: m.ShareBook })))
const Almanac = lazy(() => import('./Almanac').then((m) => ({ default: m.Almanac }))), Compare = lazy(() => import('./Almanac').then((m) => ({ default: m.Compare })))

function Walk({ world }: { world: World }) {
  const { kind = '', key = '' } = useParams(), [params, set] = useSearchParams(), born = params.get('born') ?? '', asked = params.get('edition'), live = useLive(world, kind, key, born)
  if (live.state === 'reading') return <Stopping live={live} />
  if (live.state === 'none') return <NoPeriod kind={kind} />
  const { r, draft } = live, choices = draft ? choicesOf(draft) : blankChoices(r, styleOf('almanac')), seen = isEdition(asked) ? { ...choices, style: { ...choices.style, ...(asked !== choices.style.edition && styleOf(asked)) } } : choices
  const studio = periodPath('studio', kind, key, born)
  return (
    <Journey key={kind + key} db={world.db} r={r} choices={seen} still={world.prefs?.animation === false} back={{ to: wrappedRoot, name: 'Life Wrapped' }}
      invitation={<><p>Nothing is written here yet. This page is yours.</p><p><Link to={studio + '#words'}>Write the letter</Link></p></>}>
      <label><span className="wr-hidden">Edition</span><select value={seen.style.edition} onChange={(e) => set((p) => { p.set('edition', e.target.value); return p }, { replace: true })}>{editions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <Link to={periodPath('almanac', kind, key, born)}>Figures</Link><Link to={studio}>Make it yours</Link>
    </Journey>
  )
}
export default function LifeWrapped() {
  const world = useWorld()
  return (
    <div className="wr">
      <Suspense fallback={<main className="wr-threshold"><p role="status">Opening…</p></main>}>
        <Routes>
          <Route index element={<Threshold world={world} />} />
          <Route path="studio/:kind/:key" element={<Studio world={world} />} />
          <Route path="draft/:id" element={<Studio world={world} />} />
          <Route path="almanac/:kind/:key" element={<Almanac world={world} />} />
          <Route path="compare/:kind/:key" element={<Compare world={world} />} />
          <Route path="book/:id" element={<KeptBook world={world} />} />
          <Route path="book/:id/walk" element={<KeptWalk world={world} />} />
          <Route path="share/:id" element={<ShareBook world={world} />} />
          <Route path=":kind/:key" element={<Walk world={world} />} />
          <Route path="*" element={<main className="wr-threshold"><h1>Nothing is here</h1><p><Link to={wrappedRoot}>Life Wrapped</Link></p></main>} />
        </Routes>
      </Suspense>
    </div>
  )
}
