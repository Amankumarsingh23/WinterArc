import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import { formatDay, type series } from './model'

type Metric = Exclude<keyof ReturnType<typeof series>[number], 'day'>
const colors = ['#79B8A9', '#C4B6EE', '#F2C078']
export default function Chart({
  points,
  metrics,
  mode = 'bar',
  title,
}: {
  points: ReturnType<typeof series>
  metrics: [Metric, string][]
  mode?: 'bar' | 'line' | 'area'
  title: string
}) {
  const Display =
    mode === 'bar' ? BarChart : mode === 'line' ? LineChart : AreaChart
  const count = points.filter((point) =>
    metrics.some(([key]) => point[key] !== null),
  ).length
  return (
    <section className="panel chart">
      <h3>{title}</h3>
      {count === 0 ? (
        <p className="empty">No records in this range.</p>
      ) : (
        <>
          <div className="legend">
            {metrics.map(([key, label], i) => (
              <span key={key}>
                <i style={{ background: colors[i] }} />
                {label}
              </span>
            ))}
          </div>
          <div
            className="chart-size"
            role="img"
            aria-label={title + '. ' + count + ' days with values.'}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <Display
                data={points}
                margin={{ left: 0, right: 10, top: 12, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--line)"
                  strokeDasharray="3 5"
                />
                <XAxis
                  dataKey="day"
                  tickFormatter={(d) => formatDay(d)}
                  minTickGap={20}
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={38}
                  domain={
                    metrics[0]?.[0] === 'kg'
                      ? ['dataMin - 1', 'dataMax + 1']
                      : [0, 'auto']
                  }
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(d) => formatDay(String(d))}
                  contentStyle={{
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    color: 'var(--text)',
                  }}
                  itemStyle={{ color: 'var(--text)' }}
                  formatter={(value) =>
                    typeof value === 'number' ? Number(value.toFixed(2)) : value
                  }
                />
                {metrics.map(([key, label], i) =>
                  mode === 'bar' ? (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={label}
                      fill={colors[i]}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={false}
                    />
                  ) : mode === 'area' ? (
                    <Area
                      key={key}
                      dataKey={key}
                      name={label}
                      stroke={colors[i]}
                      fill={colors[i]}
                      fillOpacity={0.14}
                      isAnimationActive={false}
                    />
                  ) : (
                    <Line
                      key={key}
                      dataKey={key}
                      name={label}
                      stroke={colors[i]}
                      strokeWidth={2}
                      dot={{ r: 2 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  ),
                )}
              </Display>
            </ResponsiveContainer>
          </div>
          <details className="chart-data">
            <summary>View chart data</summary>
            <div>
              {points
                .filter((p) => metrics.some(([k]) => p[k] !== null))
                .map((p) => (
                  <p key={p.day}>
                    {formatDay(p.day)} ·{' '}
                    {metrics
                      .map(
                        ([k, label]) =>
                          label +
                          ' ' +
                          (p[k] === null ? '—' : Number(p[k]!.toFixed(2))),
                      )
                      .join(' · ')}
                  </p>
                ))}
            </div>
          </details>
        </>
      )}
    </section>
  )
}
