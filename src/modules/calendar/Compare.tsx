import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { distance, shift } from '../../core/dates'
import { historicalBounds } from '../../core/life-schema'
import type { World } from '../../core/practice-ui'
import { LifePhoto } from '../life/Life'
import { collect, type Report } from '../press/reporting'
import { calendarRoot, project, type Event } from './projection'
import { addMonths, fullDate, monthRange, yearRange, type Range } from './dates'

export const comparisonMetrics = [
  ['literary', 'books', 'Books completed'],
  ['literary', 'pages', 'Pages read'],
  ['cinema', 'films', 'Films completed'],
  ['cinema', 'series', 'Series completed'],
  ['cinema', 'videos-watched', 'YouTube videos watched'],
  ['coding', 'solves', 'Unique identified solves'],
  ['coding', 'attempts', 'Identified attempts'],
  ['coding', 'legacy', 'Legacy aggregate practice'],
  ['intellectual', 'concepts-studied', 'Concepts studied'],
  ['intellectual', 'mastery', 'Mastery updates'],
  ['intellectual', 'study', 'Learning sessions'],
  ['photographs', 'photos', 'Eligible photographs'],
  ['vitality', 'workouts', 'Workouts'],
  ['vitality', 'sports', 'Sports sessions'],
  ['ideas', 'brain-ideas', 'Ideas captured'],
  ['ideas', 'brain-notes', 'Notes captured'],
  ['life', 'life-milestones', 'Life milestones'],
  ['life', 'life-firsts', 'First experiences'],
  ['calendar', 'days', 'Documented days'],
] as const

export function cutoff(range: Range, today: string, elapsed?: number): Range {
  const max = elapsed === undefined ? today : shift(range.from, elapsed - 1)
  return { from: range.from, to: [range.to, today, max].sort()[0] }
}
export const duration = (range: Range) =>
  Math.max(0, distance(range.from, range.to) + 1)
export function valueOf(
  data: { reports: Report[]; events: Event[] } | undefined,
  group: string,
  key: string,
) {
  if (!data) return undefined
  if (group === 'calendar')
    return (
      new Set(
        data.events
          .filter((row) => row.date.length === 10 && !row.status)
          .map((row) => row.date),
      ).size || null
    )
  const report = data.reports.find((row) => row.id === group)
  if (key === 'life-firsts')
    return report?.status === 'recorded'
      ? data.events.filter((row) => row.category === 'First experience').length
      : null
  return report?.status === 'recorded'
    ? (report.metrics.find((metric) => metric.key === key)?.value ?? null)
    : null
}

type Side = 'A' | 'B'

function Memento({ db, row }: { db: World['db']; row: Event }) {
  const excerpt = useLiveQuery(async () => {
    if (row.source.table === 'lifeEntries') {
      const entry = await db.rows('lifeEntries').get(row.source.id)
      return entry && entry.body.slice(0, 500)
    }
    return undefined
  }, [db, row.source.table, row.source.id])
  if (row.world === 'Memory Lane')
    return <LifePhoto db={db} id={row.source.id} />
  return (
    <>
      <p>
        <Link to={row.href}>{row.title}</Link> · {row.date}
      </p>
      {excerpt && <blockquote>{excerpt}</blockquote>}
    </>
  )
}

function InterviewAnswer({
  db,
  interview,
  answer,
}: {
  db: World['db']
  interview: string
  answer: string
}) {
  const item = useLiveQuery(async () => {
    if (!interview || !answer) return undefined
    const row = await db.rows('interviews').get(interview)
    return row?.kind === 'Annual'
      ? row.answers.find((entry) => entry.id === answer)
      : undefined
  }, [db, interview, answer])
  return item ? (
    <blockquote>
      <strong>{item.question}</strong>
      <p>{item.answer.slice(0, 500)}</p>
    </blockquote>
  ) : null
}

export function Compare({ db, today, zone, arcs }: World) {
  const [a, setA] = useState(monthRange(addMonths(today, -12)))
  const [b, setB] = useState(monthRange(today))
  const [ranges, generate] = useState<[Range, Range]>()
  const [align, setAlign] = useState(false)
  const [metrics, setMetrics] = useState<string[]>(
    comparisonMetrics.map((item) => item[1]),
  )
  const [include, setInclude] = useState(false)
  const [picks, setPicks] = useState<Record<Side, string>>({ A: '', B: '' })
  const [reflection, reflect] = useState('')
  const [interview, setInterview] = useState('')
  const [answer, setAnswer] = useState('')
  const [problem, setProblem] = useState('')
  const chapters = useLiveQuery(
    () => db.rows('lifeEntries').where('kind').equals('Chapter').toArray(),
    [db],
    [],
  )
  const apply = (left: Range, right: Range) => {
    setA(left)
    setB(right)
  }
  const data = useLiveQuery(async () => {
    if (!ranges) return undefined
    return Promise.all(
      ranges.map(async (range) => {
        const [reports, events] = await Promise.all([
          collect(db, range, zone, undefined, undefined, ['literary', 'cinema', 'coding', 'intellectual', 'photographs', 'vitality', 'ideas', 'life']),
          project({ db, range, zone }),
        ])
        return { reports, events }
      }),
    )
  }, [db, zone, ranges])
  const interviews = useLiveQuery(
    async () => {
      if (!ranges) return []
      const dates = await Promise.all(
        ranges.map((range) =>
          range.from <= range.to
            ? db
                .rows('interviews')
                .where('date')
                .between(range.from, range.to, true, true)
                .filter((row) => row.kind === 'Annual')
                .limit(30)
                .toArray()
            : [],
        ),
      )
      return [
        ...new Map(
          dates.flat().map((row) => [row.id, { id: row.id, date: row.date }]),
        ).values(),
      ]
    },
    [db, ranges],
    [],
  )
  const questions = useLiveQuery(
    async () => {
      if (!interview || !interviews.some((row) => row.id === interview))
        return []
      const record = await db.rows('interviews').get(interview)
      return (
        record?.answers.map((row) => ({
          id: row.id,
          question: row.question,
        })) ?? []
      )
    },
    [db, interview, interviews],
    [],
  )
  function prepare() {
    if (
      ![a, b].every(
        (range) =>
          fullDate(range.from) &&
          fullDate(range.to) &&
          range.from <= range.to &&
          duration(range) <= 3660,
      )
    ) {
      setProblem('Choose two valid ranges of up to ten years each.')
      return
    }
    setProblem('')
    const elapsed = Math.min(
      duration(cutoff(a, today)),
      duration(cutoff(b, today)),
    )
    generate([
      cutoff(a, today, align ? elapsed : undefined),
      cutoff(b, today, align ? elapsed : undefined),
    ])
    setPicks({ A: '', B: '' })
    setInterview('')
    setAnswer('')
    setInclude(false)
  }
  return (
    <section className="cal-panel">
      <div className="cal-control">
        <p className="cal-kicker">Two periods, one life</p>
        <h1>Parallel Lives</h1>
        <p>
          Compare what you recorded in two periods. Current periods stop at
          today.
        </p>
        <div className="cal-actions">
          <button
            onClick={() =>
              apply(monthRange(addMonths(today, -1)), monthRange(today))
            }
          >
            Previous month
          </button>
          <button
            onClick={() =>
              apply(monthRange(addMonths(today, -12)), monthRange(today))
            }
          >
            Same month last year
          </button>
          <button
            onClick={() =>
              apply(yearRange(addMonths(today, -12)), yearRange(today))
            }
          >
            Compare calendar years
          </button>
          <label>
            Beginning and end of an arc
            <select
              value=""
              onChange={(e) => {
                const arc = arcs.find((row) => row.id === e.target.value)
                if (arc)
                  apply(
                    {
                      from: arc.start,
                      to: [shift(arc.start, 29), arc.end ?? today].sort()[0],
                    },
                    {
                      from: [arc.start, shift(arc.end ?? today, -29)]
                        .sort()
                        .at(-1)!,
                      to: arc.end ?? today,
                    },
                  )
              }}
            >
              <option value="">Select an arc</option>
              {arcs.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="cal-pairs">
          {(
            [
              ['A', a, setA],
              ['B', b, setB],
            ] as const
          ).map(([side, range, set]) => (
            <fieldset key={side}>
              <legend>Period {side}</legend>
              <label>
                From {side}
                <input
                  type="date"
                  value={range.from}
                  onChange={(e) => set({ ...range, from: e.target.value })}
                />
              </label>
              <label>
                Through {side}
                <input
                  type="date"
                  value={range.to}
                  onChange={(e) => set({ ...range, to: e.target.value })}
                />
              </label>
              <label>
                Life chapter {side}
                <select
                  value=""
                  onChange={(e) => {
                    const chapter = chapters.find(
                      (row) => row.id === e.target.value,
                    )
                    if (chapter?.start)
                      set({
                        from: historicalBounds(chapter.start).from,
                        to: chapter.end
                          ? historicalBounds(chapter.end).to
                          : today,
                      })
                  }}
                >
                  <option value="">Choose a dated chapter</option>
                  {chapters
                    .filter((row) => row.start)
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.title}
                      </option>
                    ))}
                </select>
              </label>
            </fieldset>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={align}
            onChange={(e) => setAlign(e.target.checked)}
          />{' '}
          Align the elapsed portions
        </label>
        <details>
          <summary>Choose metrics</summary>
          <div className="cal-actions">
            {comparisonMetrics.map(([group, key, label]) => (
              <label key={group + key}>
                <input
                  type="checkbox"
                  checked={metrics.includes(key)}
                  onChange={(e) =>
                    setMetrics(
                      e.target.checked
                        ? [...metrics, key]
                        : metrics.filter((item) => item !== key),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </details>
        <button onClick={prepare}>Generate comparison</button>
        {problem && <p role="alert">{problem}</p>}
      </div>
      {ranges && !data && <p role="status">Comparing the selected periods…</p>}
      {ranges && data && (
        <>
          <div className="cal-control cal-pairs">
            {(['A', 'B'] as const).map((side, i) => (
              <label key={side}>
                Choose a memento for period {side}
                <select
                  value={picks[side]}
                  onChange={(e) =>
                    setPicks({ ...picks, [side]: e.target.value })
                  }
                >
                  <option value="">None</option>
                  {data[i].events
                    .filter((row) =>
                      [
                        'Memory Lane',
                        'Life in Chapters',
                        'Library',
                        'Cinema',
                      ].includes(row.world),
                    )
                    .slice(0, 120)
                    .map((row) => (
                      <option key={row.key} value={row.key}>
                        {row.date} · {row.title} · {row.source.id.slice(-5)}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <label>
              Personal observation
              <textarea
                value={reflection}
                onChange={(e) => reflect(e.target.value)}
              />
            </label>
            {!!interviews.length && (
              <label>
                Choose an annual interview
                <select
                  value={interview}
                  onChange={(e) => {
                    setInterview(e.target.value)
                    setAnswer('')
                  }}
                >
                  <option value="">No interview</option>
                  {interviews.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.date}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!!questions.length && (
              <label>
                Choose one interview answer
                <select
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                >
                  <option value="">No answer</option>
                  {questions.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.question}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => setInclude(e.target.checked)}
              />{' '}
              Include selected mementos and my observation in print
            </label>
            <button
              onClick={async () => {
                await document.fonts.ready
                await Promise.all(
                  Array.from(
                    document.querySelectorAll<HTMLImageElement>(
                      '.cal-print img',
                    ),
                    (image) => image.decode().catch(() => {}),
                  ),
                )
                window.print()
              }}
            >
              Print comparison
            </button>
          </div>
          <article className="cal-print">
            <h2>Parallel Lives comparison</h2>
            <div className="cal-pairs">
              {ranges.map((range, i) => (
                <div key={i}>
                  <h3>Period {i === 0 ? 'A' : 'B'}</h3>
                  <p>
                    {duration(range)
                      ? range.from + ' to ' + range.to
                      : 'No elapsed dates'}{' '}
                    · {duration(range)} days
                  </p>
                </div>
              ))}
            </div>
            <p>
              Periods end at the activity cutoff above. A missing value
              indicates insufficient records.
            </p>
            <table>
              <thead>
                <tr>
                  <th scope="col">Recorded measure</th>
                  <th scope="col">Period A</th>
                  <th scope="col">Period B</th>
                </tr>
              </thead>
              <tbody>
                {comparisonMetrics
                  .filter(([, key]) => metrics.includes(key))
                  .map(([group, key, label]) => (
                    <tr key={group + key}>
                      <th scope="row">{label}</th>
                      {data.map((side, index) => (
                        <td key={index}>
                          {valueOf(side, group, key) ?? 'Undocumented'}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
            {include && (
              <div className="cal-pairs">
                {(['A', 'B'] as const).map((side, i) => {
                  const row = data[i].events.find(
                    (event) => event.key === picks[side],
                  )
                  if (!row) return null
                  return (
                    <div key={side}>
                      <h3>{side === 'A' ? 'Then' : 'Now'}</h3>
                      <Memento db={db} row={row} />
                    </div>
                  )
                })}
                {reflection && <p>{reflection}</p>}
                {answer && interviews.some((row) => row.id === interview) && (
                  <InterviewAnswer
                    db={db}
                    interview={interview}
                    answer={answer}
                  />
                )}
              </div>
            )}
          </article>
          <Link
            className="cal-control"
            to={
              calendarRoot +
              '/postcard?date=' +
              (duration(ranges[0]) ? ranges[0].from : today)
            }
          >
            Create a postcard for the earlier period
          </Link>
        </>
      )}
    </section>
  )
}
