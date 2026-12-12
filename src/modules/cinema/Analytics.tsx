import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { stampRow } from '../../core/identity'
import { Ticket, type CinemaProps } from './Cinema'
import { SubmitForm } from './Forms'
import { diary, isSeries, saveAward, type Title } from './repository'
import { aggregateScreenings, tickets } from './screenings'
import type { Row } from '../../core/database'

function distribution(
  rows: Title[],
  classify: (title: Title) => string | undefined,
) {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = classify(row) || 'Unrecorded'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
function Breakdown({ name, rows }: { name: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((row) => row[1]))
  return (
    <section className="cin-section">
      <h2>{name}</h2>
      {rows.length ? (
        <ul className="cin-bars">
          {rows.slice(0, 16).map(([key, count]) => (
            <li key={key}>
              <span>{key}</span>
              <meter value={count} min={0} max={max} aria-label={key} />
              <strong>{count}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cin-muted">No records in this range.</p>
      )}
    </section>
  )
}
function Awards({ db, today }: CinemaProps) {
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [editing, edit] = useState<Row<'cinemaAwards'>>()
  const [error, setError] = useState('')
  const titles = useLiveQuery(
    () => db.rows('media').orderBy('title').toArray(),
    [db],
    [],
  )
  const awards = useLiveQuery(
    () => db.rows('cinemaAwards').where('year').equals(year).toArray(),
    [db, year],
    [],
  )
  return (
    <>
      <header className="cin-heading">
        <h1>My Film Awards</h1>
      </header>
      <label>
        Year
        <input
          type="number"
          min="1900"
          max="9999"
          value={year}
          onChange={(event) => {
            setYear(Number(event.target.value))
            edit(undefined)
          }}
        />
      </label>
      <section className="cin-section">
        <h2>{editing ? 'Edit award' : 'Add a personal award'}</h2>
        <SubmitForm
          key={editing?.id ?? year}
          label="Save award"
          save={async (data) => {
            await saveAward(db, {
              ...stampRow(editing?.id, editing?.created),
              year,
              category: String(data.get('category')).trim(),
              mediaId: String(data.get('mediaId') || '') || undefined,
              reflection:
                String(data.get('reflection') || '').trim() || undefined,
            })
            edit(undefined)
            if (!editing)
              (
                document.getElementById(
                  'award-title',
                ) as HTMLInputElement | null
              )?.form?.reset()
          }}
        >
          <label>
            Category
            <input
              id="award-title"
              name="category"
              required
              defaultValue={editing?.category}
              placeholder="Movie of the year"
            />
          </label>
          <label>
            Title
            <select name="mediaId" defaultValue={editing?.mediaId ?? ''}>
              <option value="">Reflection only</option>
              {titles.map((title) => (
                <option key={title.id} value={title.id}>
                  {title.title} {title.year}
                </option>
              ))}
            </select>
          </label>
          <label>
            Private reflection
            <textarea name="reflection" defaultValue={editing?.reflection} />
          </label>
        </SubmitForm>
      </section>
      {awards.map((award) => (
        <article className="cin-note" key={award.id}>
          <h2>{award.category}</h2>
          <p>{titles.find((title) => title.id === award.mediaId)?.title}</p>
          <p>{award.reflection}</p>
          <div className="cin-actions">
            <button onClick={() => edit(award)}>Edit award</button>
            <button
              onClick={async () => {
                try {
                  await db.rows('cinemaAwards').delete(award.id)
                  if (editing?.id === award.id) edit(undefined)
                } catch {
                  setError('Could not delete award.')
                }
              }}
            >
              Delete award
            </button>
          </div>
        </article>
      ))}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
export default function Analytics(
  props: CinemaProps & { mode: 'analytics' | 'awards' | 'wrapped' },
) {
  if (props.mode === 'awards') return <Awards {...props} />
  return <Report {...props} wrapped={props.mode === 'wrapped'} />
}
function Report({
  db,
  today,
  arcs,
  wrapped,
}: CinemaProps & { wrapped: boolean }) {
  const [range, setRange] = useState(wrapped ? 'year' : 'lifetime')
  const [year, setYear] = useState(today.slice(0, 4))
  const [month, setMonth] = useState(today.slice(0, 7))
  const [customFrom, setFrom] = useState('')
  const [customTo, setTo] = useState('')
  const [arc, setArc] = useState('')
  const [privateNotes, includeNotes] = useState(false)
  const from =
    range === 'year'
      ? year + '-01-01'
      : range === 'month'
        ? month + '-01'
        : range === 'custom'
          ? customFrom
          : ''
  const to =
    range === 'year'
      ? year + '-12-31'
      : range === 'month'
        ? month + '-31'
        : range === 'custom'
          ? customTo
          : ''
  const data = useLiveQuery(async () => {
    const [titles, sessions, awards] = await Promise.all([
      db.rows('media').toArray(),
      diary(db, { from, to, arc }, Infinity),
      wrapped ? db.rows('cinemaAwards').toArray() : Promise.resolve([]),
    ])
    return { titles, sessions, awards }
  }, [db, from, to, arc, wrapped])
  const measured = useMemo(
    () => aggregateScreenings(data?.sessions ?? []),
    [data],
  )
  const completed = useMemo(
    () =>
      tickets(data?.titles ?? [], data?.sessions ?? []).filter(
        (ticket) =>
          (!from || ticket.date >= from) &&
          (!to || ticket.date <= to) &&
          (!arc || ticket.arc === arc),
      ),
    [data, from, to, arc],
  )
  const names = new Set(completed.map((row) => row.title.id))
  const used =
    data?.titles.filter(
      (title) => measured.titles.has(title.id) || names.has(title.id),
    ) ?? []
  const years =
    data?.awards.filter(
      (award) =>
        (!from || award.year >= Number(from.slice(0, 4))) &&
        (!to || award.year <= Number(to.slice(0, 4))) &&
        (!arc ||
          (award.mediaId && used.some((title) => title.id === award.mediaId))),
    ) ?? []
  const top = used
    .filter((title) => title.rating !== undefined)
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title),
    )
    .slice(0, 5)
  const stats = [
    ['Unique titles', used.length],
    [
      'Movies completed',
      used.filter((row) => names.has(row.id) && row.type === 'Movie').length,
    ],
    [
      'Series completed',
      used.filter((row) => names.has(row.id) && isSeries(row)).length,
    ],
    [
      'YouTube videos watched',
      used.filter((row) => row.type === 'YouTube Video').length,
    ],
    [
      'YouTube videos completed',
      used.filter((row) => names.has(row.id) && row.type === 'YouTube Video')
        .length,
    ],
    ['Completed cycles', completed.length],
    ['Completed rewatches', completed.filter((row) => row.rewatch).length],
    ['Viewing days', measured.days],
    ['Identified episodes', measured.episodes],
    ['Count-only episodes', measured.unassignedEpisodes],
    [
      'Recorded minutes',
      (data?.sessions.length ?? 0) > measured.unknown
        ? measured.minutes
        : 'Unavailable',
    ],
    ['Screenings without duration', measured.unknown],
    [
      'Longest recorded day',
      measured.longest === undefined
        ? 'Unavailable'
        : measured.longest + ' min',
    ],
  ]
  return (
    <div className={wrapped ? 'cin-wrapped' : ''}>
      <header className="cin-heading">
        <h1>{wrapped ? 'Cinema Wrapped' : 'Cinema Analytics'}</h1>
        {wrapped && (
          <button onClick={() => window.print()}>Print retrospective</button>
        )}
      </header>
      <div className="cin-filters">
        <label>
          Date range
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="lifetime">Lifetime</option>
            <option value="year">Year</option>
            <option value="month">Month</option>
            <option value="custom">Custom range</option>
          </select>
        </label>
        {range === 'year' && (
          <label>
            Year
            <input
              type="number"
              min="1900"
              max="9999"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
        )}
        {range === 'month' && (
          <label>
            Month
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
        )}
        {range === 'custom' && (
          <>
            <label>
              From
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={customTo}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Arc
          <select value={arc} onChange={(e) => setArc(e.target.value)}>
            <option value="">All arcs</option>
            {arcs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {wrapped && (
          <label className="cin-check">
            <input
              type="checkbox"
              checked={privateNotes}
              onChange={(e) => includeNotes(e.target.checked)}
            />
            Include private reviews and reflections
          </label>
        )}
      </div>
      <dl className="cin-stats">
        {stats.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="cin-splits">
        <Breakdown
          name="Genres"
          rows={distribution(used, (title) => title.genre)}
        />
        <Breakdown
          name="Media types"
          rows={distribution(used, (title) => title.type)}
        />
        {!wrapped && (
          <>
            <Breakdown
              name="Languages"
              rows={distribution(used, (title) => title.language)}
            />
            <Breakdown
              name="Release decades"
              rows={distribution(used, (title) =>
                title.year ? Math.floor(title.year / 10) * 10 + 's' : undefined,
              )}
            />
            <Breakdown
              name="Ratings"
              rows={distribution(used, (title) => title.rating?.toString())}
            />
            <Breakdown
              name="Favourite creators"
              rows={distribution(
                used.filter(
                  (title) => title.favorite || (title.rating ?? 0) >= 8,
                ),
                (title) => title.creator,
              )}
            />
            <Breakdown
              name="Monthly viewing minutes"
              rows={[...measured.periods].sort().slice(-16)}
            />
            <Breakdown
              name="Yearly viewing minutes"
              rows={[...measured.years].sort()}
            />
          </>
        )}
      </div>
      {wrapped && (
        <>
          <section className="cin-section">
            <h2>Highest rated</h2>
            {top.map((row) => (
              <article key={row.id}>
                <h3>
                  {row.title} · {row.rating}/10
                </h3>
                {privateNotes && (
                  <p>
                    {[row.review, row.reflection].filter(Boolean).join(' · ')}
                  </p>
                )}
              </article>
            ))}
          </section>
          <section className="cin-section">
            <h2>Personal awards</h2>
            {years.map((row) => (
              <article key={row.id}>
                <h3>{row.category}</h3>
                <p>
                  {
                    data?.titles.find((title) => title.id === row.mediaId)
                      ?.title
                  }
                </p>
                {privateNotes && <p>{row.reflection}</p>}
              </article>
            ))}
          </section>
          <section className="cin-section">
            <h2>Ticket collage</h2>
            {completed.slice(0, 24).map((row) => (
              <Ticket ticket={row} key={row.id} />
            ))}
          </section>
        </>
      )}
    </div>
  )
}
