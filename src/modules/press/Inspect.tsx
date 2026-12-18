import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { metricForPress } from '../evidence/catalogue'
import { drill, drillPage, type Evidence } from '../evidence/drill'
import type { Edition } from './reporting'

/** The records one figure counted, read by the Evidence Layer. Nothing here is printed or exported. */
export default function Inspect({ db, row, metric, label }: { db: WinterDB; row: Edition; metric: string; label: string }) {
  const [found, set] = useState<Evidence>()
  const [page, at] = useState(0)
  const [error, fail] = useState('')
  const definition = metricForPress(metric)
  // Money keeps its own records in its own world, and shows them there.
  if (!definition || definition.privacy === 'sensitive') return null
  const load = async (next: number) => {
    fail('')
    try {
      const through = row.reportedThrough && row.reportedThrough < row.period.to ? row.reportedThrough : row.period.to
      set(await drill(db, definition.id, { from: row.period.from, to: through }, row.zone, { scope: 'local' }, next))
      at(next)
    } catch {
      fail('These records could not be read.')
    }
  }
  return (
    <div className="st-inspect">
      <button type="button" aria-expanded={!!found} onClick={() => (found ? set(undefined) : void load(0))} aria-label={(found ? 'Hide' : 'See') + ' the records behind ' + label}>{found ? 'Hide records' : 'See records'}</button>
      {error && <span role="alert">{error}</span>}
      {found && (
        <div>
          <p className="st-note">{definition.meaning} {found.total} {found.total === 1 ? 'record' : 'records'} now{found.missing ? ', ' + found.missing + ' without this measurement' : ''}.</p>
          <ul>{found.items.map((r, i) => <li key={i}>{r.record.href ? <Link to={r.record.href}>{r.parent?.title ?? r.record.title}</Link> : (r.parent?.title ?? r.record.title)}{r.date && ' · ' + r.date}{r.amount !== undefined && ' · ' + r.amount}{r.missing && ' · not measured'}</li>)}</ul>
          {found.total > drillPage && <p><button type="button" disabled={!page} onClick={() => void load(page - 1)}>Newer</button> <button type="button" disabled={(page + 1) * drillPage >= found.total} onClick={() => void load(page + 1)}>Older</button></p>}
        </div>
      )}
    </div>
  )
}
