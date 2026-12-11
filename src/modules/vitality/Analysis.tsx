import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { shift } from '../../core/dates'
import { entries, weights, type Entry, type Range } from './repository'
import {
  clockLabel,
  clockWindow,
  rollingWeights,
  sleepMinutes,
  workoutTotals,
} from './metrics'
import {
  categories,
  Header,
  rowTitle,
  summary,
  visible,
  type Context,
} from './ui'

type Point = { date: string; value: number }
function Plot({
  title,
  points,
  unit,
}: {
  title: string
  points: Point[]
  unit: string
}) {
  if (!points.length)
    return (
      <section className="vit-section">
        <h2>{title}</h2>
        <p>No recorded values in this range.</p>
      </section>
    )
  const max = Math.max(...points.map((row) => row.value))
  const min = Math.min(...points.map((row) => row.value))
  const start = Date.parse(points[0].date),
    end = Date.parse(points.at(-1)!.date)
  const visible =
    points.length > 600
      ? points.filter(
          (_, index) =>
            index % Math.ceil(points.length / 600) === 0 ||
            index === points.length - 1,
        )
      : points
  return (
    <section className="vit-section">
      <h2>{title}</h2>
      <p className="vit-muted">
        Recorded dates · {min.toFixed(1)}–{max.toFixed(1)} {unit}
      </p>
      <svg
        className="vit-chart"
        viewBox="0 0 640 170"
        role="img"
        aria-label={title + ' across ' + points.length + ' recorded points'}
      >
        {[20, 65, 110, 155].map((y) => (
          <line key={y} x1="16" x2="624" y1={y} y2={y} stroke="#b6bda7" />
        ))}
        {visible.map((row, index) => (
          <circle
            key={index}
            cx={
              start === end
                ? 320
                : 16 + (608 * (Date.parse(row.date) - start)) / (end - start)
            }
            cy={
              max === min ? 84 : 155 - (135 * (row.value - min)) / (max - min)
            }
            r="3"
            fill="#4a694f"
          >
            <title>
              {row.date} · {row.value.toFixed(1)} {unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="vit-chart-axis">
        <time>{points[0].date}</time>
        <time>{points.at(-1)!.date}</time>
      </div>
      {visible.length !== points.length && (
        <p>Showing sampled points. The summary includes all recorded values.</p>
      )}
    </section>
  )
}
function periodStart(date: string, period: 'week' | 'month') {
  if (period === 'month') return date.slice(0, 7) + '-01'
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay()
  return shift(date, -((weekday + 6) % 7))
}
function aggregate(points: Point[], period: 'week' | 'month', average = false) {
  const groups = new Map<string, { total: number; count: number }>()
  for (const point of points) {
    const date = periodStart(point.date, period)
    const bucket = groups.get(date) ?? { total: 0, count: 0 }
    bucket.total += point.value
    bucket.count++
    groups.set(date, bucket)
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, row]) => ({
      date,
      value: average ? row.total / row.count : row.total,
    }))
}
export default function Analysis({
  db,
  arcs,
  today,
  prefs,
  wrapped = false,
}: Context & { wrapped?: boolean }) {
  const [params] = useSearchParams()
  const [range, setRange] = useState<Range>(
    wrapped
      ? { from: today.slice(0, 4) + '-01-01', to: today.slice(0, 4) + '-12-31' }
      : {},
  )
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [privateDetails, include] = useState(false)
  const [kind, setKind] = useState(params.get('kind') ?? 'all')
  const [exercise, setExercise] = useState(params.get('exercise') ?? '')
  const show = (name: string) =>
    (kind === 'all' || kind === name) &&
    visible(prefs, name as Entry['kind'] | 'weight')
  const data = useLiveQuery(async () => {
    const category = categories.find((item) => item.id === kind)?.id
    return {
      body:
        visible(prefs, 'weight') && (!category || category === 'weight')
          ? await weights(db, range, Infinity)
          : [],
      entries:
        category === 'weight'
          ? []
          : (await entries(db, range, category, Infinity)).filter((row) =>
              visible(prefs, row.kind),
            ),
    }
  }, [db, range, kind, prefs])
  const weight = useMemo(() => rollingWeights(data?.body ?? []), [data])
  const rows = data?.entries ?? []
  const workouts = rows
    .filter((row) => row.kind === 'workout')
    .filter((row) => !row.draft)
  const sports = rows.filter((row) => row.kind === 'sport')
  const sleeps = rows.filter((row) => row.kind === 'sleep')
  const recentNights = sleeps.filter((row) => !row.nap).slice(0, 14)
  const bedtimeWindow = clockWindow(recentNights, 'start')
  const wakeWindow = clockWindow(recentNights, 'end')
  const meals = rows.filter((row) => row.kind === 'meal')
  const hydration = rows.filter((row) => row.kind === 'water')
  const journal = rows.filter((row) => row.kind === 'checkin')
  const measurements = rows.filter((row) => row.kind === 'body')
  const exerciseChoices = [
    ...new Map(
      workouts.flatMap((row) =>
        row.exercises.map(
          (item) => [item.exerciseId ?? item.name, item.name] as const,
        ),
      ),
    ).entries(),
  ]
  const selectedExercise = exercise || exerciseChoices[0]?.[0]
  const progression = workouts
    .flatMap((row) => {
      const loads = row.exercises
        .filter((item) => (item.exerciseId ?? item.name) === selectedExercise)
        .flatMap((item) => item.sets)
        .flatMap((set) => (set.kg === undefined ? [] : [set.kg]))
      return loads.length ? [{ date: row.date, value: Math.max(...loads) }] : []
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  const sportCounts = new Map<string, number>()
  for (const row of sports)
    sportCounts.set(row.title, (sportCounts.get(row.title) ?? 0) + 1)
  const pounds = weight.map((row) => ({ date: row.date, value: row.kg }))
  return (
    <article className={wrapped ? 'vit-wrapped' : ''}>
      <Header title={wrapped ? 'Vitality Retrospective' : 'Vitality Analytics'}>
        {wrapped && (
          <button onClick={() => window.print()}>Print retrospective</button>
        )}
      </Header>
      <div className="vit-fields vit-no-print">
        <label>
          From
          <input
            type="date"
            value={range.from ?? ''}
            onChange={(event) =>
              setRange({ ...range, from: event.target.value || undefined })
            }
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={range.to ?? ''}
            onChange={(event) =>
              setRange({ ...range, to: event.target.value || undefined })
            }
          />
        </label>
        <label>
          Arc
          <select
            value={range.arc ?? ''}
            onChange={(event) =>
              setRange({ ...range, arc: event.target.value || undefined })
            }
          >
            <option value="">All arcs</option>
            <option value="outside">Outside an arc</option>
            {arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Grouping
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value as typeof period)}
          >
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
          </select>
        </label>
        {!wrapped && (
          <label>
            Category
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories
                .filter((item) => visible(prefs, item.id))
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        {wrapped && (
          <label className="vit-check">
            <input
              type="checkbox"
              checked={privateDetails}
              onChange={(event) => include(event.target.checked)}
            />
            Include weight, body measurements and private reflections
          </label>
        )}
      </div>
      <p>{[range.from, range.to].filter(Boolean).join(' to ') || 'Lifetime'}</p>
      <dl className="vit-facts">
        {show('workout') && (
          <div>
            <dt>Completed workouts</dt>
            <dd>{workouts.length}</dd>
          </div>
        )}
        {show('sport') && (
          <div>
            <dt>Sports sessions</dt>
            <dd>{sports.length}</dd>
          </div>
        )}
        {show('sleep') && (
          <div>
            <dt>Sleep records</dt>
            <dd>{sleeps.length}</dd>
          </div>
        )}
        {show('meal') && (
          <div>
            <dt>Meals logged</dt>
            <dd>{meals.length}</dd>
          </div>
        )}
        {show('water') && (
          <div>
            <dt>Water entries</dt>
            <dd>{hydration.length}</dd>
          </div>
        )}
        {show('checkin') && (
          <div>
            <dt>Check-ins</dt>
            <dd>{journal.length}</dd>
          </div>
        )}
      </dl>
      {show('weight') && (!wrapped || privateDetails) && (
        <>
          <p>
            {data?.body.length ?? 0} measurements across {weight.length} dates.
            All-arc points average measurements from the same date. Rolling
            averages use recorded measurements only.
          </p>
          <Plot title="Weight by recorded day" points={pounds} unit="kg" />
          <Plot
            title="Seven-day rolling average"
            points={weight.map((row) => ({ date: row.date, value: row.seven }))}
            unit="kg"
          />
          <Plot
            title="Thirty-day rolling average"
            points={weight.map((row) => ({
              date: row.date,
              value: row.thirty,
            }))}
            unit="kg"
          />
          <Plot
            title={
              period === 'week'
                ? 'Weekly average weight'
                : 'Monthly average weight'
            }
            points={aggregate(
              (data?.body ?? []).map((row) => ({
                date: row.date,
                value: row.kg,
              })),
              period,
              true,
            )}
            unit="kg"
          />
        </>
      )}
      {show('body') && (!wrapped || privateDetails) && (
        <section className="vit-section">
          <h2>Body measurements</h2>
          {[...new Set(measurements.map((row) => row.measurement))].map(
            (name) => (
              <Plot
                key={name}
                title={name}
                points={measurements
                  .filter((row) => row.measurement === name)
                  .map((row) => ({ date: row.date, value: row.centimetres }))
                  .sort((a, b) => a.date.localeCompare(b.date))}
                unit="cm"
              />
            ),
          )}
          {!measurements.length && <p>No body measurements in this range.</p>}
        </section>
      )}
      {show('workout') && (
        <>
          <Plot
            title="Workout repetitions"
            points={aggregate(
              workouts
                .map((row) => ({
                  date: row.date,
                  value: workoutTotals(row).reps,
                }))
                .filter((row) => row.value > 0),
              period,
            )}
            unit="reps"
          />
          <Plot
            title="Recorded training volume"
            points={aggregate(
              workouts.flatMap((row) => {
                const volume = workoutTotals(row).volume
                return volume === undefined
                  ? []
                  : [{ date: row.date, value: volume }]
              }),
              period,
            )}
            unit="kg × reps"
          />
          {!wrapped && (
            <>
              <label>
                Exercise progression
                <select
                  value={selectedExercise ?? ''}
                  onChange={(event) => setExercise(event.target.value)}
                >
                  <option value="">Choose exercise</option>
                  {exerciseChoices.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              {progression.length > 0 && (
                <p>
                  Highest logged resistance for this exercise and range ·{' '}
                  {Math.max(...progression.map((row) => row.value))} kg
                </p>
              )}
              <Plot
                title="Highest set resistance per session"
                points={progression}
                unit="kg"
              />
            </>
          )}
        </>
      )}
      {show('sport') && (
        <>
          <Plot
            title="Sports participation"
            points={aggregate(
              sports.map((row) => ({ date: row.date, value: 1 })),
              period,
            )}
            unit="sessions"
          />
          <Plot
            title="Recorded sports duration"
            points={aggregate(
              sports.flatMap((row) =>
                row.minutes === undefined
                  ? []
                  : [{ date: row.date, value: row.minutes }],
              ),
              period,
            )}
            unit="min"
          />
          {!wrapped && (
            <section className="vit-section">
              <h2>Activities recorded</h2>
              {[...sportCounts]
                .sort((a, b) => b[1] - a[1])
                .map(([name, count]) => (
                  <p key={name}>
                    {name} · {count} sessions
                  </p>
                ))}
            </section>
          )}
        </>
      )}
      {show('sleep') && (
        <>
          <Plot
            title="Average recorded sleep duration"
            points={aggregate(
              sleeps.map((row) => ({
                date: row.date,
                value: sleepMinutes(row),
              })),
              period,
              true,
            )}
            unit="min"
          />
          {!wrapped && (
            <section className="vit-section">
              <h2>Recent bedtime and wake-up times</h2>
              {bedtimeWindow !== undefined && wakeWindow !== undefined && (
                <p>
                  Shortest clock-time windows across these {recentNights.length}{' '}
                  records · Bedtime {bedtimeWindow} min · Wake-up {wakeWindow}{' '}
                  min.
                </p>
              )}
              {recentNights.map((row) => (
                <p key={row.id}>
                  {row.date} · {clockLabel(row.start, row.zone)} –{' '}
                  {clockLabel(row.end, row.zone)} · {row.zone}
                </p>
              ))}
            </section>
          )}
        </>
      )}
      {show('meal') &&
        prefs?.vitalityNutrition &&
        !wrapped &&
        (['calories', 'protein', 'carbohydrate', 'fat'] as const).map(
          (metric) => (
            <Plot
              key={metric}
              title={'Manually recorded ' + metric}
              points={aggregate(
                meals.flatMap((row) =>
                  row[metric] === undefined
                    ? []
                    : [{ date: row.date, value: row[metric] }],
                ),
                period,
              )}
              unit={metric === 'calories' ? 'kcal' : 'g'}
            />
          ),
        )}
      {show('water') && (
        <Plot
          title="Recorded water intake"
          points={aggregate(
            hydration.map((row) => ({ date: row.date, value: row.ml })),
            period,
          )}
          unit="mL"
        />
      )}
      {show('checkin') && (!wrapped || privateDetails) && (
        <section className="vit-section">
          <h2>Wellbeing history</h2>
          {journal.slice(0, 30).map((row) => (
            <article key={row.id}>
              <time>{row.date}</time>
              <p>{summary(row) || rowTitle(row)}</p>
              {row.notes && <p className="vit-prose">{row.notes}</p>}
            </article>
          ))}
          {!journal.length && <p>No check-ins in this range.</p>}
        </section>
      )}
    </article>
  )
}
