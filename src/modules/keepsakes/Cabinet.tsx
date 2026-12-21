import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePicture } from '../../core/attachments'
import type { WinterDB } from '../../core/database'
import { keepsakeKinds, type Keepsake } from '../../core/keepsake-schema'
import type { World } from '../../core/practice-ui'
import { attachmentKey } from '../memories/repository'
import { dateText, draftPath, isHindi, keepsakePath, keepsakeRoot, periodText } from './compose'
import { useInked } from './ink'
import { browse, drafts, keptYears, pageSize, type Filters, type PhotoState } from './repository'
import { Scene } from './Scenes'

/** Kept yearbooks stand here too. They are read and drawn by their own part, which is loaded only with this page. */
const Shelf = lazy(() => import('../wrapped/Shelf'))

/** A small cover: the photograph when it may be shown, the engraving, or the date in large type. */
function Cover({ db, row, states }: { db: WinterDB; row: Keepsake; states: ReadonlyMap<string, PhotoState> }) {
  const photo = row.design === 'Engraving' || row.design === 'Lettering' ? undefined : row.leaves.flatMap((l) => l.photos)[0]
  const url = useInked(usePicture(db, photo && states.get(photo.id) === 'ready' ? attachmentKey(photo.id) : undefined, true), !!row.inked)
  const card = row.kind === 'Postcard', years = row.leaves.map((l) => l.date.slice(0, 4))
  return (
    <Link to={keepsakePath(row.id)} className={'ks-cover ks-cover-' + (card ? 'card' : 'page') + ' ks-cover-' + row.design.toLowerCase()}>
      <span className="ks-cover-art">
        {url ? <img src={url} alt="" /> : row.design === 'Engraving' || (row.kind === 'Portrait' && !photo && row.scene !== 'None') ? <Scene name={row.scene} art={row.art} figures={row.leaves[0].figures} /> : <span className="ks-cover-year" aria-hidden="true">{row.kind === 'Then & Now' ? years.join('\n') : row.date.length === 10 ? String(Number(row.date.slice(8))) : row.date.slice(0, 4) || '✉'}</span>}
      </span>
      <strong lang={isHindi(row.title) ? 'hi' : undefined}>{row.title}</strong>
      <small>{[row.kind, row.kind === 'Then & Now' ? years.join(' and ') : periodText(row.leaves[0])].filter(Boolean).join(' · ')}{row.favorite && <span role="img" aria-label="Favourite"> ★</span>}</small>
    </Link>
  )
}
export default function Cabinet({ world: { db } }: { world: World }) {
  const [filters, set] = useState<Filters>({ order: 'Newest first' }), [page, at] = useState(0)
  const books = useLiveQuery(() => db.rows('yearbooks').count(), [db])
  const found = useLiveQuery(() => browse(db, filters, page), [db, filters, page])
  const open = useLiveQuery(() => drafts(db), [db]), years = useLiveQuery(() => keptYears(db), [db])
  const filter = (patch: Filters) => { set({ ...filters, ...patch }); at(0) }
  const shelves: { name: string; rows: Keepsake[] }[] = []
  for (const row of found?.rows ?? []) {
    const name = filters.order === 'Recently kept' ? '' : row.date ? dateText(row.date.slice(0, 7)) : 'Without a date'
    if (shelves.at(-1)?.name === name) shelves.at(-1)!.rows.push(row)
    else shelves.push({ name, rows: [row] })
  }
  const filtered = !!(filters.kind || filters.year || filters.favorite || filters.query)
  return (
    <>
      <h1>The Keepsake Cabinet</h1>
      <p>Days and journeys you chose to keep, as they were when you kept them.</p>
      <div className="ks-actions">
        <Link className="ks-button ks-primary" to={keepsakeRoot + '/portrait'}>Make a portrait</Link>
        <Link className="ks-button" to={keepsakeRoot + '/postcard'}>Make a postcard</Link>
      </div>
      {!!open?.length && (
        <section className="ks-panel" aria-label="Unfinished"><h2>Unfinished</h2><ul className="ks-links">{open.map((r) => <li key={r.id}><Link to={draftPath(r.id)}>{r.title}</Link> <small>{r.kind}{r.date && ' · ' + dateText(r.date)}</small></li>)}</ul></section>
      )}
      <Suspense fallback={null}><Shelf db={db} /></Suspense>
      {(filtered || !!found?.total) && (
        <div className="ks-filters">
          <label>Search titles and places<input type="search" value={filters.query ?? ''} onChange={(e) => filter({ query: e.target.value })} /></label>
          <label>Kind<select value={filters.kind ?? ''} onChange={(e) => filter({ kind: e.target.value })}><option value="">Everything</option>{keepsakeKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Year<select value={filters.year ?? ''} onChange={(e) => filter({ year: e.target.value })}><option value="">All years</option>{years?.map((y) => <option key={y}>{y}</option>)}</select></label>
          <label>Order<select value={filters.order} onChange={(e) => filter({ order: e.target.value })}>{['Newest first', 'Oldest first', 'Recently kept'].map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="ks-check"><input type="checkbox" checked={!!filters.favorite} onChange={(e) => filter({ favorite: e.target.checked })} /> Favourites only</label>
        </div>
      )}
      {shelves.map((s, i) => <section key={s.name + i} className="ks-shelf" aria-label={s.name || 'Keepsakes'}>{s.name && <h2>{s.name}</h2>}<ul>{s.rows.map((r) => <li key={r.id}><Cover db={db} row={r} states={found!.covers} /></li>)}</ul></section>)}
      {found && !found.total && (filtered || books === 0) && (filtered ? <p>Nothing in the cabinet matches.</p> : <p className="ks-empty">The cabinet is empty. Keep a day, a photograph or a journey, whenever you want to. There is no need to do it often.</p>)}
      {!!found && found.total > pageSize && <div className="ks-actions"><button type="button" disabled={!page} onClick={() => at(page - 1)}>Previous</button><span>Page {page + 1} of {Math.ceil(found.total / pageSize)}</span><button type="button" disabled={(page + 1) * pageSize >= found.total} onClick={() => at(page + 1)}>Next</button></div>}
    </>
  )
}
