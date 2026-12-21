import { useMemo, useState } from 'react'
import { ReadingRhythm } from './ReadingRhythm'
import { monday } from './rhythm'
import { formatDay, shift } from '../../core/dates'
import type { Row } from '../../core/database'
import type { Book, Session } from './repository'
import { inPeriod, readingReport, type ReadingPeriod } from './reading-model'

function ActivityBars({
  values,
  title,
  points = 16,
}: {
  values: Map<string, number>
  title: string
  points?: number
}) {
  const rows = [...values].sort(([a], [b]) => a.localeCompare(b)).slice(-points)
  const max = Math.max(...rows.map(([, value]) => value), 1)
  return (
    <section className="lib-section">
      <h2>{title}</h2>
      {rows.length ? (
        <ol className="lib-bars">
          {rows.map(([date, pages]) => (
            <li key={date}>
              <span>{date}</span>
              <meter
                min={0}
                max={max}
                value={pages}
                aria-label={date + ': ' + pages + ' pages'}
              />
              <strong>{pages}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p>No logged activity in this period.</p>
      )}
    </section>
  )
}

function Heatmap({ days }: { days: Map<string, number> }) {
  const months = new Map<string, Map<number, number>>()
  for (const [date, pages] of days) {
    const month = date.slice(0, 7)
    const rows = months.get(month) ?? new Map<number, number>()
    rows.set(Number(date.slice(8)), pages)
    months.set(month, rows)
  }
  const recent = [...months].sort(([a], [b]) => b.localeCompare(a)).slice(0, 12)
  return (
    <section className="lib-section">
      <h2>Reading heatmap</h2>
      <p>Most recent 12 months with activity in the selected period.</p>
      {!recent.length && <p>No days logged for this period.</p>}
      <div className="lib-heat">
        {recent.map(([month, records]) => {
          const [year, number] = month.split('-').map(Number)
          const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
          return (
            <div key={month}>
              <strong>{month}</strong>
              <div className="lib-heat-days">
                {Array.from({ length: count }, (_, index) => {
                  const date = month + '-' + String(index + 1).padStart(2, '0')
                  const pages = records.get(index + 1)
                  return (
                    <span
                      key={date}
                      data-active={
                        pages === undefined
                          ? 'empty'
                          : pages >= 25
                            ? 'high'
                            : 'logged'
                      }
                      title={
                        date +
                        (pages === undefined
                          ? ' · unlogged'
                          : ' · ' + pages + ' pages')
                      }
                    />
                  )
                })}
              </div>
              <small>{records.size} days logged</small>
            </div>
          )
        })}
      </div>
      {recent.length > 0 && (
        <details>
          <summary>Daily activity as text</summary>
          <ul>
            {recent.flatMap(([month, records]) =>
              [...records]
                .sort(([a], [b]) => a - b)
                .map(([day, pages]) => (
                  <li key={month + day}>
                    {month}-{String(day).padStart(2, '0')} · {pages} pages
                  </li>
                )),
            )}
          </ul>
        </details>
      )}
    </section>
  )
}

export default function ReadingAnalytics({
  books,
  sessions,
  arcs,
  today,
}: {
  books: Book[]
  sessions: Session[]
  arcs: Row<'arcs'>[]
  today: string
}) {
  const [filter, setFilter] = useState('lifetime')
  const [bookId, setBookId] = useState('')
  const selected = useMemo(
    () => (bookId ? books.filter((b) => b.id === bookId) : books),
    [books, bookId],
  )
  const logs = useMemo(
    () => (bookId ? sessions.filter((r) => r.bookId === bookId) : sessions),
    [sessions, bookId],
  )
  const [arc, setArc] = useState('')
  const [start, setStart] = useState(today.slice(0, 4) + '-01-01')
  const [end, setEnd] = useState(today)
  const [privateNotes, setPrivateNotes] = useState(false)
  const datePeriod = useMemo<ReadingPeriod>(
    () => ({
      start:
        filter === 'week'
          ? monday(today)
          : filter === 'year'
            ? today.slice(0, 4) + '-01-01'
            : filter === 'month'
              ? today.slice(0, 7) + '-01'
              : filter === 'custom'
                ? start
                : '',
      end:
        filter === 'week' || filter === 'year' || filter === 'month'
          ? today
          : filter === 'custom'
            ? end
            : '',
      arc,
    }),
    [filter, today, start, end, arc],
  )
  const invalid =
    datePeriod.start && datePeriod.end && datePeriod.start > datePeriod.end
  const report = useMemo(
    () => readingReport(selected, logs, datePeriod, today),
    [selected, logs, datePeriod, today],
  )
  const comparison = useMemo(
    () =>
      filter === 'week'
        ? {
            current: report.minutes,
            minutes: readingReport(
              selected,
              logs,
              { start: shift(monday(today), -7), end: shift(today, -7), arc },
              today,
            ).minutes,
            label: 'Monday through ' + formatDay(today, { weekday: 'long' }),
          }
        : undefined,
    [filter, report.minutes, selected, logs, today, arc],
  )
  const format = (number?: number) =>
    number === undefined
      ? 'Unrecorded'
      : number.toLocaleString(undefined, { maximumFractionDigits: 1 })
  const favourite = [...report.completed]
    .filter((book) => book.rating !== undefined)
    .sort((a, b) => b.rating! - a.rating! || a.title.localeCompare(b.title))[0]
  const finishedJourneys = selected
    .flatMap((b) => b.journeys ?? [])
    .filter(
      (j) =>
        j.completed &&
        inPeriod(j.completed, datePeriod) &&
        (!arc || (arc === 'outside' ? !j.arcId : j.arcId === arc)),
    )
  const facts = [
    ...(selected.some((b) => b.journeys?.length)
      ? [
          ['Journeys finished', format(finishedJourneys.length)],
          [
            'Rereads finished',
            format(finishedJourneys.filter((j) => j.kind === 'Reread').length),
          ],
        ]
      : []),
    ['Books completed', format(report.completed.length)],
    [
      'Pages read',
      format(report.rows.length && !report.measured ? undefined : report.pages),
    ],
    ['Reading days', format(report.days.size)],
    [
      'Reading minutes',
      report.minutes === undefined
        ? 'Unrecorded'
        : format(report.minutes) +
          ' (' +
          report.timed +
          '/' +
          report.rows.length +
          ' sessions timed)',
    ],
    ['Pages per reading day', format(report.perReadingDay)],
    ['Pages per calendar day', format(report.perCalendarDay)],
    ['Pages per hour', format(report.pace)],
    ['Minutes per page', format(report.pace ? 60 / report.pace : undefined)],
  ]
  return (
    <>
      <header className="lib-title">
        <div>
          <h1>Reading Analytics</h1>
          <p>Reading effort, time and completions from your logged history.</p>
        </div>
      </header>
      <div className="lib-filters">
        <label>
          Period
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="lifetime">Lifetime</option>
            <option value="week">This week</option>
            <option value="year">This year</option>
            <option value="month">This month</option>
            <option value="custom">Custom dates</option>
          </select>
        </label>
        <label>
          Book
          <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">All books</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {[b.title, b.author, b.edition].filter(Boolean).join(' - ')}
              </option>
            ))}
          </select>
        </label>
        {filter === 'custom' && (
          <>
            <label>
              From
              <input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={end}
                min={start || undefined}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Arc
          <select value={arc} onChange={(e) => setArc(e.target.value)}>
            <option value="">All arcs and outside arcs</option>
            <option value="outside">Outside any arc</option>
            {arcs.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {invalid ? (
        <p className="lib-error" role="alert">
          Choose an end date on or after the start date.
        </p>
      ) : (
        <>
          <dl className="lib-facts">
            {facts.map(([label, number]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{number}</dd>
              </div>
            ))}
          </dl>
          <ReadingRhythm
            key={filter + arc + bookId + start + end}
            rows={report.rows}
            books={selected}
            comparison={comparison}
          />
          <div className="lib-room-grid">
            <ActivityBars values={report.weekly} title="Weekly pages" />
            <ActivityBars values={report.monthly} title="Monthly pages" />
            <ActivityBars
              values={report.categories}
              title="Pages by category"
            />
          </div>
          <Heatmap days={report.days} />
          <section className="lib-section">
            <h2>Completion history</h2>
            {report.completed.length ? (
              <ol className="lib-completed">
                {report.completed
                  .slice()
                  .sort((a, b) =>
                    (b.completed ?? '').localeCompare(a.completed ?? ''),
                  )
                  .map((book) => (
                    <li key={book.id}>
                      {book.title}
                      <small>
                        {book.completed
                          ? formatDay(book.completed, { dateStyle: 'medium' })
                          : 'Date unrecorded'}
                      </small>
                    </li>
                  ))}
              </ol>
            ) : (
              <p>No completed books in this period.</p>
            )}
          </section>
          <section
            className="lib-section lib-retrospective"
            aria-label="Reading retrospective"
          >
            <header>
              <h2>Reading Wrapped</h2>
              <button onClick={() => window.print()}>
                Print retrospective
              </button>
            </header>
            <article>
              <p>
                {bookId && selected[0]?.title + ' - '}
                {datePeriod.start || 'Lifetime'}
                {datePeriod.end ? ' through ' + datePeriod.end : ''}
                {arc
                  ? ' · ' +
                    (arc === 'outside'
                      ? 'Outside any arc'
                      : arcs.find((row) => row.id === arc)?.name)
                  : ''}
              </p>
              <h3>
                {report.completed.length} books finished ·{' '}
                {report.pages.toLocaleString()} pages read
              </h3>
              {favourite && (
                <p>
                  Highest rated finish · {favourite.title} ({favourite.rating}
                  /10)
                </p>
              )}
              {[...report.categories].map(([name, pages]) => (
                <p key={name}>
                  {name} · {pages.toLocaleString()} pages
                </p>
              ))}
              {privateNotes &&
                report.completed
                  .filter((book) => book.reflection)
                  .slice(0, 5)
                  .map((book) => (
                    <blockquote key={book.id}>
                      <strong>{book.title}</strong>
                      <p>{book.reflection}</p>
                    </blockquote>
                  ))}
            </article>
            <label className="lib-checkbox">
              <input
                type="checkbox"
                checked={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.checked)}
              />{' '}
              Include private completion reflections in the printed copy
            </label>
          </section>
        </>
      )}
    </>
  )
}
