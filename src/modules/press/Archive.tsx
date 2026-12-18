import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import { Cover } from './Cover'
import { editionLabel, purposes } from './purposes'
import { archive, coversFor, issuePath, orders, pageSize, studioPath, type ArchiveFilters } from './repository'

export default function Archive({ db }: World) {
  const [filters, set] = useState<ArchiveFilters>({ order: 'Newest period' })
  const [page, at] = useState(0)
  const [shelf, show] = useState(true)
  const found = useLiveQuery(async () => {
    const rows = await archive(db, filters, page)
    return { rows, covers: await coversFor(db, rows.slice(0, pageSize)) }
  }, [db, filters, page])
  const rows = found?.rows ?? []
  const filter = (patch: ArchiveFilters) => { set({ ...filters, ...patch }); at(0) }
  const dated = filters.order !== 'Recently changed'
  // A shelf for each year, in the order of the list.
  const shelves = rows.slice(0, pageSize).reduce<{ year: string; rows: typeof rows }[]>((all, row) => {
    const year = dated ? row.year : ''
    const last = all[all.length - 1]
    if (last?.year === year) last.rows.push(row)
    else all.push({ year, rows: [row] })
    return all
  }, [])
  return (
    <>
      <h1>Publication archive</h1>
      <div className="press-filters">
        <label>Search headlines<input type="search" value={filters.query ?? ''} onChange={(e) => filter({ query: e.target.value })} /></label>
        <label>Purpose
          <select value={filters.purpose ?? ''} onChange={(e) => filter({ purpose: e.target.value })}>
            <option value="">All editions</option>
            {purposes.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            <option value="special">Special Edition</option>
          </select>
        </label>
        <label>Year<input inputMode="numeric" value={filters.year ?? ''} onChange={(e) => filter({ year: e.target.value })} /></label>
        <label>State
          <select value={filters.state ?? ''} onChange={(e) => filter({ state: e.target.value })}>
            <option value="">All states</option><option>Draft</option><option>Published</option><option>Archived</option>
          </select>
        </label>
        <label>Order<select value={filters.order} onChange={(e) => filter({ order: e.target.value as ArchiveFilters['order'] })}>{orders.map((o) => <option key={o}>{o}</option>)}</select></label>
      </div>
      <div className="press-actions">
        <label className="pw-check"><input type="checkbox" checked={!!filters.favorite} onChange={(e) => filter({ favorite: e.target.checked })} />Favourites only</label>
        <button type="button" aria-pressed={!shelf} onClick={() => show(!shelf)}>{shelf ? 'Use compact list' : 'Show issue shelves'}</button>
      </div>
      {shelves.map((s, i) => (
        <section key={s.year + i} aria-label={s.year ? 'Editions of ' + s.year : 'Editions'}>
          {s.year && <h2 className="press-year">{s.year}</h2>}
          {shelf ? (
            <ul className="press-shelf">{s.rows.map((row) => <li key={row.id}><Cover db={db} card={row} photo={found?.covers.get(row.id)} /></li>)}</ul>
          ) : (
            <ul className="press-list">
              {s.rows.map((row) => <li key={row.id}><Link to={row.state === 'Draft' ? studioPath(row.id) : issuePath(row.id)}>{row.headline}</Link><small>{[editionLabel(row), row.number, row.state, row.favorite && 'Favourite'].filter(Boolean).join(' · ')}</small></li>)}
            </ul>
          )}
        </section>
      ))}
      {found && !rows.length && <p>No matching editions.</p>}
      <div className="press-actions">
        <button type="button" disabled={!page} onClick={() => at(page - 1)}>Previous</button>
        <span>Page {page + 1}</span>
        <button type="button" disabled={rows.length <= pageSize} onClick={() => at(page + 1)}>Next</button>
      </div>
    </>
  )
}
