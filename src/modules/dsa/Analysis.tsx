import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { practiceReport } from '../../core/phase-two-reporting'
import { dsaRoot, type World } from '../../core/practice-ui'

export default function Analysis({
  db,
  today,
  zone,
  arcs,
  wrapped = false,
}: World & { wrapped?: boolean }) {
  const [params] = useSearchParams()
  const [period, setPeriod] = useState(params.get('period') ?? 'Lifetime')
  const [from, setFrom] = useState(
    params.get('from') ?? today.slice(0, 7) + '-01',
  )
  const [to, setTo] = useState(params.get('to') ?? today)
  const [arc, setArc] = useState(params.get('arc') ?? '')
  const [privateText, include] = useState(false)
  const start =
    period === 'Custom'
      ? from
      : period === 'Month'
        ? today.slice(0, 7) + '-01'
        : period === 'Year'
          ? today.slice(0, 4) + '-01'
          : '0000-01-01'
  const end = period === 'Custom' ? to : '9999-12-31'
  const results = useLiveQuery(
    () =>
      start <= end
        ? practiceReport(db, { from: start, to: end, arcId: arc || undefined }, zone)
        : undefined,
    [db, start, end, arc, zone],
  )
  const patterns = useLiveQuery(() => db.rows('patterns').toArray(), [db], [])
  const notes = useLiveQuery(
    async () => {
      if (!privateText || start > end) return []
      const rows = await db
        .rows('attempts')
        .where('date')
        .between(start, end, true, true)
        .reverse()
        .filter(
          (row) =>
            (!arc || row.arcId === arc) &&
            Boolean(row.approach || row.mistakes || row.revisionNotes),
        )
        .limit(20)
        .toArray()
      return rows
    },
    [db, privateText, start, end, arc],
    [],
  )
  return (
    <>
      <h1>{wrapped ? 'Coding Wrapped' : 'Practice analytics'}</h1>
      <div className="pw-grid pw-no-print">
        <label>
          Period
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            {['Lifetime', 'Month', 'Year', 'Custom'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Arc
          <select value={arc} onChange={(e) => setArc(e.target.value)}>
            <option value="">All associations</option>
            {arcs.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        {period === 'Custom' && (
          <>
            <label>
              From date
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              To date
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      {wrapped ? (
        <div className="pw-actions pw-no-print">
          <label className="pw-check">
            <input
              type="checkbox"
              checked={privateText}
              onChange={(e) => include(e.target.checked)}
            />{' '}
            Include selected-period private attempt notes
          </label>
          <button onClick={() => window.print()}>Print Coding Wrapped</button>
        </div>
      ) : (
        <Link
          to={
            dsaRoot +
            '/wrapped?' +
            new URLSearchParams({ period, from, to, arc }).toString()
          }
        >
          Open Coding Wrapped
        </Link>
      )}
      {results && (
        <>
          <dl className="pw-grid">
            {[
              ['Unique identified solves', results.unique],
              ['Newly solved', results.newlySolved],
              ['Total identified attempts', results.attempts],
              ['Re-solves', results.resolves],
              ['Upsolved', results.upsolved],
              ['Revisions', results.revisions],
              ['Legacy aggregate problems', results.legacyAggregate],
              ['Legacy named entries', results.legacyDetailed],
              ['Recorded minutes', results.minutes ?? 'Unspecified'],
            ].map(([label, value]) => (
              <div className="pw-card" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h2>Problems by pattern</h2>
          <p>One solved problem can belong to several patterns.</p>
          <ul className="pw-list">
            {Object.entries(results.patterns).map(([id, value]) => (
              <li key={id}>
                {patterns.find((row) => row.id === id)?.title ?? 'Pattern'} ·{' '}
                {value}
              </li>
            ))}
          </ul>
          <h2>Problems by difficulty</h2>
          <ul className="pw-list">
            {Object.entries(results.difficulty).map(([label, value]) => (
              <li key={label}>
                {label} · {value}
              </li>
            ))}
          </ul>
          <h2>Contest participation and ratings</h2>
          <p>{results.contests.length} participated contests</p>
          <ul className="pw-list">
            {Object.entries(results.bestRatings).map(([platform, rating]) => (
              <li key={platform}>
                {platform} best recorded rating: {rating}
              </li>
            ))}
          </ul>
          <ul className="pw-list">
            {results.contests.map((row) => (
              <li key={row.id}>
                <Link to={dsaRoot + '/contests/' + encodeURIComponent(row.id)}>
                  {row.date.slice(0, 10)} · {row.platform}
                </Link>
                <small>
                  {row.rank ? 'Rank ' + row.rank + ' · ' : ''}
                  {row.before ?? '—'} → {row.after ?? '—'}
                </small>
              </li>
            ))}
          </ul>
          <h2>Roadmap progress</h2>
          <ul className="pw-list">
            {results.roadmaps.map((row) => (
              <li key={row.id}>
                <Link to={dsaRoot + '/roadmaps/' + encodeURIComponent(row.id)}>
                  {row.title}
                </Link>{' '}
                · {row.done}/{row.total} checkpoints
              </li>
            ))}
          </ul>
        </>
      )}
      {privateText && (
        <section>
          <h2>Private attempt notes</h2>
          {notes.map((row) => (
            <article key={row.id}>
              <time>{row.date}</time>
              <p className="pw-text">
                {[row.approach, row.mistakes, row.revisionNotes]
                  .filter(Boolean)
                  .join('\n')}
              </p>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
