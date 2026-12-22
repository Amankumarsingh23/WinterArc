import { useEffect, useRef, useMemo, useState } from 'react'
import type { Book, Session } from './repository'
import { periods, rhythm, speed, weekdays, type Summary } from './rhythm'

function time(m?: number) {
  if (m === undefined) return '—'
  const s = Math.round(m * 60)
  if (s < 60) return s + 's'
  return [
    s >= 3600 ? Math.floor(s / 3600) + 'h' : '',
    (Math.floor(s / 60) % 60) + 'm',
    s % 60 ? (s % 60) + 's' : '',
  ]
    .filter(Boolean)
    .join(' ')
}
const hour = (h: number) => String(h).padStart(2, '0') + ':00'

function Pace({
  title,
  entries,
  caption,
}: {
  title: string
  entries: [string, Summary][]
  caption: string
}) {
  const max = Math.max(1, ...entries.map(([, b]) => speed(b) ?? 0))
  return (
    <section className="lib-section lib-pace">
      <h2>{title}</h2>
      <p>{caption}</p>
      {entries.map(([name, b], i) => {
        const rate = speed(b)
        return (
          <div key={i} className="lib-speed-row">
            <strong>{name}</strong>
            <span>
              {rate === undefined ? '—' : rate.toFixed(1) + ' pages/h'}
            </span>
            <meter
              aria-label={name + ' pages per hour'}
              min={0}
              max={max}
              value={rate ?? 0}
            />
            <small>
              {b.timed ? time(b.minutes) : 'No time logged'} · {b.eligible}{' '}
              {b.eligible === 1 ? 'session' : 'sessions'} with pace
            </small>
          </div>
        )
      })}
      {!entries.length && <p>Log time and pages to compare pace.</p>}
    </section>
  )
}

export function ReadingRhythm({
  rows,
  books,
  comparison,
}: {
  rows: Session[]
  books: Book[]
  comparison?: { minutes?: number; current?: number; label: string }
}) {
  const [early, setEarly] = useState(false)
  const [selection, setSelection] = useState<number>()
  const boundary = early ? 4 : 0
  const stats = useMemo(() => rhythm(rows, boundary), [rows, boundary])
  const names = new Map(
    books.map((b) => [b.id, b.title + (b.edition ? ' · ' + b.edition : '')]),
  )
  const cells = stats.grid.flat()
  const max = Math.max(...cells)
  const peak = cells.indexOf(max)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = scroller.current
    if (!node) return
    const center = () => {
      const cell = node.querySelector('button[aria-pressed="true"]')
      if (cell)
        node.scrollLeft +=
          cell.getBoundingClientRect().left -
          node.getBoundingClientRect().left -
          node.clientWidth / 2
    }
    const observer = new ResizeObserver(center)
    observer.observe(node)
    return () => observer.disconnect()
  }, [peak, boundary, max])
  const chosen =
    selection !== undefined && cells[selection] > 0 ? selection : peak
  const label = (index: number) =>
    weekdays[Math.floor(index / 24)] +
    ' ' +
    hour(index % 24) +
    ' – ' +
    hour((index + 1) % 24) +
    ' · ' +
    time(cells[index])
  const hours = Array.from({ length: 24 }, (_, i) => (i + boundary) % 24)
  const weeks = [...stats.weeks]
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 8)
  const byBook: [string, Summary][] = [...stats.books]
    .sort((a, b) => b[1].minutes - a[1].minutes)
    .slice(0, 8)
    .map(([id, b]) => [names.get(id) ?? 'Unknown book', b])
  return (
    <>
      <section className="lib-section lib-rhythm" aria-label="Reading rhythm">
        <header>
          <h2>Reading rhythm</h2>
          {max > 0 && (
            <label className="lib-checkbox">
              <input
                type="checkbox"
                checked={early}
                onChange={(e) => {
                  setEarly(e.target.checked)
                  setSelection(undefined)
                }}
              />
              Start the grid at 4 AM
            </label>
          )}
        </header>
        {comparison && (
          <p>
            {comparison.label} ·{' '}
            {comparison.current === undefined
              ? 'No time logged'
              : time(comparison.current)}{' '}
            this week &middot;{' '}
            {comparison.minutes === undefined
              ? 'No time logged'
              : time(comparison.minutes)}{' '}
            last week
            {comparison.minutes !== undefined &&
            comparison.current !== undefined &&
            comparison.current !== comparison.minutes
              ? ' · ' +
                time(Math.abs(comparison.current - comparison.minutes)) +
                (comparison.current > comparison.minutes ? ' more' : ' less')
              : ''}
          </p>
        )}
        <dl className="lib-facts">
          <div>
            <dt>Timed reading</dt>
            <dd>{rows.some((r) => r.timing) ? time(stats.measured) : '—'}</dd>
          </div>
          <div>
            <dt>Manual time</dt>
            <dd>
              {rows.some((r) => !r.timing && r.minutes !== undefined)
                ? time(stats.manual)
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Median session</dt>
            <dd>{time(stats.median)}</dd>
          </div>
          <div>
            <dt>Longest unpaused stretch</dt>
            <dd>{time(stats.longest || undefined)}</dd>
          </div>
        </dl>
        {max > 0 ? (
          <>
            <p>
              {stats.mapped} of {rows.length} sessions mapped by local hour.
              Darker green means more active time. Select a filled hour to
              inspect it.
            </p>
            <div
              ref={scroller}
              className="lib-hour-scroll"
              tabIndex={0}
              role="region"
              aria-label="Active time by weekday and hour"
            >
              <div className="lib-hour-grid">
                <span className="lib-hour-corner" />
                {hours.map((h) => (
                  <small key={h}>
                    {h % 3 === 0 ? hour(h).slice(0, 2) : ''}
                  </small>
                ))}
                {stats.grid.map((day, d) => (
                  <div className="lib-hour-day" key={d}>
                    <small>{weekdays[d]}</small>
                    {hours.map((h) => {
                      const i = d * 24 + h
                      return day[h] ? (
                        <button
                          key={h}
                          aria-label={label(i)}
                          title={label(i)}
                          aria-pressed={chosen === i}
                          onClick={() => setSelection(i)}
                          style={{
                            backgroundColor:
                              'rgba(36,70,47,' +
                              (0.24 + (0.76 * day[h]) / max) +
                              ')',
                          }}
                        />
                      ) : (
                        <span key={h} />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
            <p aria-live="polite">
              <strong>{chosen === peak ? 'Peak hour' : 'Selected hour'}</strong>{' '}
              · {label(chosen)}
            </p>
            <details>
              <summary>Daily totals and hours</summary>
              {stats.grid.map((day, d) => (
                <p key={d}>
                  <strong>
                    {weekdays[d]} · {time(day.reduce((a, b) => a + b, 0))}
                  </strong>{' '}
                  {hours
                    .filter((h) => day[h])
                    .map((h) => hour(h) + ' ' + time(day[h]))
                    .join(' · ')}
                </p>
              ))}
            </details>
          </>
        ) : (
          <p>
            Start a timer in the Reading Room to see your active hours. Manual
            logs stay in your totals.
          </p>
        )}
        {stats.oversized > 0 && (
          <p>
            Sessions over seven active days are omitted from hourly detail.
            Check their durations in Journal.
          </p>
        )}
        {stats.corrected > 0 && (
          <p>
            {stats.corrected} adjusted sessions excluded from the grid and
            longest stretch because the exact breaks are unknown.
          </p>
        )}
        <small>
          Filters use the session start date. Pace uses total pages divided by
          hours for sessions with both recorded.
        </small>
      </section>
      {stats.median !== undefined && (
        <div className="lib-room-grid">
          <Pace
            title="Weekly pace"
            entries={weeks}
            caption="Up to eight recent weeks with time logged, starting Monday."
          />
          <Pace
            title="Pace by book"
            entries={byBook}
            caption="Up to eight books with the most reading time."
          />
          {stats.bands.some((b) => b.timed > 0) && (
            <Pace
              title="Pace by start time"
              entries={stats.bands.map((b, i) => [
                periods[i] +
                  [' · 06–12', ' · 12–17', ' · 17–21', ' · 21–06'][i],
                b,
              ])}
              caption={
                stats.fastest
                  ? 'Fastest among periods with at least three sessions each — ' +
                    stats.fastest
                  : 'Comparisons need three sessions with pace in at least two periods.'
              }
            />
          )}
        </div>
      )}
    </>
  )
}
