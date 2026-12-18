import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { historicalBounds } from '../../core/life-schema'
import { shift } from '../../core/dates'
import { addMonths } from '../calendar/dates'
import { WorldMark, when } from '../discover/ui'
import type { World } from './catalogue'
import type { EvidencePacket } from './contract'

/**
 * Charts of what a packet already holds. Each shows one unit on one axis, names what a bar counts
 * and has the same numbers in a table. Nothing is scored or combined across units.
 */
const ink = '#4d4a42', line = '#d9ccb0', bar = '#2a6f97'
const number = new Intl.NumberFormat('en-IN')
function buckets(packet: EvidencePacket) {
  const { by } = packet.activity
  const size = { day: 10, month: 7, year: 4 }[by]
  const out: string[] = []
  const last = (packet.period.through ?? packet.period.to).slice(0, size)
  for (let at = packet.period.from.slice(0, size); at <= last && out.length < 1200; ) {
    out.push(at)
    at = by === 'day' ? shift(at, 1) : by === 'month' ? addMonths(at + '-01', 1).slice(0, 7) : String(Number(at) + 1)
  }
  return out
}
const monthLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', year: '2-digit' })
const dayLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const short = (bucket: string) =>
  bucket.length === 4 ? bucket : (bucket.length === 7 ? monthLabel : dayLabel).format(new Date(historicalBounds(bucket).from + 'T12:00:00Z'))

type Point = { bucket: string; value: number }
function Bars({ points, name, height = 220, max }: { points: Point[]; name: string; height?: number; max?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height} minWidth={0}>
      <BarChart data={points} margin={{ left: 0, right: 8, top: 10, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={line} />
        <XAxis dataKey="bucket" tickFormatter={short} minTickGap={24} tick={{ fill: ink, fontSize: 12 }} axisLine={{ stroke: line }} tickLine={false} />
        <YAxis width={44} allowDecimals={false} domain={[0, max ?? 'auto']} tickFormatter={(v: number) => number.format(v)} tick={{ fill: ink, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'rgba(42,111,151,.1)' }} labelFormatter={(b) => when(String(b))} formatter={(v) => [number.format(Number(v)), name]} contentStyle={{ background: '#fffdf7', border: '1px solid #8c7a5c', color: '#26323b' }} itemStyle={{ color: '#26323b' }} />
        <Bar dataKey="value" name={name} fill={bar} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}
function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="rd-data">
      <summary>View as a table</summary>
      <div tabIndex={0} role="region" aria-label={head.join(', ') + ' table'}>
        <table>
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.join('|')}>{r.map((c, i) => (i ? <td key={i}>{typeof c === 'number' ? number.format(c) : c}</td> : <th key={i} scope="row">{c}</th>))}</tr>)}</tbody>
        </table>
      </div>
    </details>
  )
}

export default function Charts({ packet }: { packet: EvidencePacket }) {
  const data = useMemo(() => {
    const all = buckets(packet)
    const known = new Set(all)
    const rows = packet.activity.rows
    const sum = (list: typeof rows, pick: (r: (typeof rows)[number]) => number) => {
      const at = new Map<string, number>()
      for (const r of list) if (known.has(r.bucket)) at.set(r.bucket, (at.get(r.bucket) ?? 0) + pick(r))
      return all.map((bucket) => ({ bucket, value: at.get(bucket) ?? 0 }))
    }
    const worlds = [...new Set(rows.map((r) => r.world))]
    const shares = worlds.map((world): [World, number] => [world, rows.filter((r) => r.world === world).reduce((s, r) => s + r.count, 0)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const timed = worlds.filter((w) => rows.some((r) => r.world === w && r.minutes)).sort()
    return {
      total: sum(rows, (r) => r.count), shares, approximate: rows.filter((r) => !known.has(r.bucket)).reduce((s, r) => s + r.count, 0),
      minutes: timed.map((world) => ({ world, points: sum(rows.filter((r) => r.world === world), (r) => r.minutes ?? 0) })),
    }
  }, [packet])
  if (!packet.activity.total) return <p className="cx-muted">There is nothing to chart in this period.</p>
  const unit = packet.activity.by
  const top = Math.max(...data.shares.map(([, n]) => n))
  const peak = Math.max(1, ...data.minutes.flatMap((m) => m.points.map((p) => p.value)))
  return (
    <div className="rd-charts">
      <figure>
        <figcaption><strong>When things happened</strong> Dated records per {unit}, all selected worlds. One book can add several: a session, a completion.</figcaption>
        <Bars points={data.total} name="Dated records" />
        {data.approximate > 0 && <p className="cx-muted">{data.approximate === 1 ? '1 record is' : data.approximate + ' records are'} known only to a month or year and not shown on the axis.</p>}
        <Table head={[unit[0].toUpperCase() + unit.slice(1), 'Dated records']} rows={data.total.filter((p) => p.value).map((p) => [when(p.bucket), p.value])} />
      </figure>
      <figure>
        <figcaption><strong>Where they are recorded</strong> Dated records by world. This shows where you keep records, not what matters most.</figcaption>
        <ul className="rd-shares">
          {data.shares.map(([world, n]) => (
            <li key={world}><WorldMark world={world} /><span className="rd-track" aria-hidden="true"><i style={{ width: (n / top) * 100 + '%' }} /></span><b>{number.format(n)}</b></li>
          ))}
        </ul>
      </figure>
      {data.minutes.length > 0 && (
        <figure className="rd-wide">
          <figcaption><strong>Recorded minutes</strong> Minutes entered per {unit}, on one shared scale. Sessions without a duration are not here.</figcaption>
          <div className="rd-multiples">
            {data.minutes.map(({ world, points }) => <div key={world}><WorldMark world={world} /><Bars points={points} name={'Minutes in ' + world} height={150} max={peak} /></div>)}
          </div>
          <Table head={[unit[0].toUpperCase() + unit.slice(1), ...data.minutes.map((m) => m.world)]}
            rows={data.minutes[0].points.map((p, i) => [when(p.bucket), ...data.minutes.map((m) => m.points[i].value)]).filter((r) => r.slice(1).some(Boolean))} />
        </figure>
      )}
    </div>
  )
}
