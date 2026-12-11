import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { report } from './analytics'
import { conceptUrl, root, type Context } from './ui'

export default function Analysis({
  db,
  retrospective = false,
}: Context & { retrospective?: boolean }) {
  const data = useLiveQuery(() => report(db), [db])
  const [year, setYear] = useState(false)
  const [privateNotes, include] = useState(false)
  const [periodCount, setPeriodCount] = useState(24)
  if (!data)
    return (
      <h1>{retrospective ? 'Learning retrospective' : 'Learning analytics'}</h1>
    )
  const periods = data.periods.filter(([key]) => (key.length === 4) === year)
  return (
    <>
      <h1>{retrospective ? 'Learning retrospective' : 'Learning analytics'}</h1>
      {retrospective ? (
        <div className="sku-actions sku-no-print">
          <label className="sku-check">
            <input
              type="checkbox"
              checked={privateNotes}
              onChange={(e) => include(e.target.checked)}
            />{' '}
            Include my recent private journal notes
          </label>
          <button onClick={() => window.print()}>Print retrospective</button>
        </div>
      ) : (
        <Link to={root + '/retrospective'}>Open printable retrospective</Link>
      )}
      <dl className="sku-metrics">
        <div>
          <dt>Domains explored</dt>
          <dd>{data.explored}</dd>
        </div>
        <div>
          <dt>Unique concepts studied</dt>
          <dd>{data.studied}</dd>
        </div>
        <div>
          <dt>Learning sessions</dt>
          <dd>{data.sessions}</dd>
        </div>
        <div>
          <dt>Recorded minutes</dt>
          <dd>{data.minutes}</dd>
        </div>
        <div>
          <dt>Mastery assessments</dt>
          <dd>{data.assessments}</dd>
        </div>
        <div>
          <dt>Completed reviews</dt>
          <dd>{data.reviews}</dd>
        </div>
        <div>
          <dt>Evidence items</dt>
          <dd>{data.evidence}</dd>
        </div>
      </dl>
      <p>
        {data.timed} of {data.sessions} sessions included a duration.
      </p>
      <h2>Current mastery</h2>
      <ul className="sku-list">
        {data.stages.map((row) => (
          <li key={row.value}>
            {row.value} <strong>{row.count}</strong>
          </li>
        ))}
      </ul>
      <h2>Expedition progress</h2>
      <ul className="sku-list">
        {data.expeditions.map((row) => (
          <li key={row.id}>
            <Link to={root + '/expeditions/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>
            <small>
              {row.state} · {row.done}/{row.total}
            </small>
          </li>
        ))}
      </ul>
      <h2>Learning over time</h2>
      <label className="sku-no-print">
        Period
        <select
          value={year ? 'year' : 'month'}
          onChange={(e) => {
            setYear(e.target.value === 'year')
            setPeriodCount(24)
          }}
        >
          <option value="month">Months</option>
          <option value="year">Years</option>
        </select>
      </label>
      <div className="sku-table">
        <table>
          <thead>
            <tr>
              <th>Period</th>
              <th>Sessions</th>
              <th>Recorded minutes</th>
              <th>Assessments</th>
            </tr>
          </thead>
          <tbody>
            {periods.slice(0, periodCount).map(([date, row]) => (
              <tr key={date}>
                <th scope="row">{date}</th>
                <td>{row.sessions}</td>
                <td>{row.minutes}</td>
                <td>{row.assessments}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {periods.length > periodCount && (
        <button
          className="sku-no-print"
          onClick={() => setPeriodCount(periodCount + 24)}
        >
          Show earlier periods
        </button>
      )}
      <h2>Recent mastery changes</h2>
      <ul className="sku-list">
        {data.recentTransitions.map((row) => (
          <li key={row.id}>
            <Link to={conceptUrl(row.conceptIds[0])}>
              {row.name ?? 'Concept'}
            </Link>
            <small>
              {row.date} · {row.from ? row.from + ' → ' : ''}
              {row.to}
            </small>
          </li>
        ))}
      </ul>
      {privateNotes && (
        <section>
          <h2>Private journal notes</h2>
          {data.notes.map((row) => (
            <article key={row.id}>
              <time>{row.date}</time>
              <p className="sku-text">{row.notes}</p>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
