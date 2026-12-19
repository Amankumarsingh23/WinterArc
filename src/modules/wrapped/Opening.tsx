import { distance, shift } from '../../core/dates'
import { mix, numbers, range } from '../keepsakes/lines'
import { seasonOf } from '../keepsakes/subjects'
import { n, wheelLine } from './line'
import { moonsOf, quietWheel, raysOf, type Ray, type Retrospective } from './model'
import { at, Chapter, dayText, Moon, polar, SeasonMark, TheLine, type ChapterProps } from './parts'
import type { Season } from './style'

/** Chapter 1. An astronomical instrument: one ray for each day, the moon as it was, and the five seasons. */
const steps = 5
/** The seasons of a period, one after another. */
export function runs({ span }: Pick<Retrospective, 'span'>) {
  const out: { season: Season; from: string; to: string }[] = []
  for (let i = 0; i < span.days; i++) {
    const date = shift(span.from, i), season = seasonOf(date), last = out.at(-1)
    if (last?.season === season) last.to = date
    else out.push({ season, from: date, to: date })
  }
  return out
}

export function Opening({ r, t, w, h, ends, title, words, page }: ChapterProps) {
  const { span } = r, { unit, rays } = raysOf(r), wide = w > h * 1.05, plain = t.plain, quiet = quietWheel(r)
  const R = plain ? Math.min(h * 0.375, w * (wide ? 0.3 : 0.41)) : Math.min(h * 0.435, w * (wide ? 0.31 : 0.46))
  const x = wide ? (plain ? w * 0.56 : w - R - w * 0.065) : w / 2, y = wide ? h * 0.475 : plain ? h * 0.52 : h * 0.57
  const one = 1 / span.days, turn = (date: string) => distance(span.from, date) * one
  const start = (v: Ray) => turn(v.from < span.from ? span.from : v.from), middle = (v: Ray) => (start(v) + turn(v.to > span.to ? span.to : v.to) + one) / 2
  // The line runs around the rim in the Almanac, and around the empty heart of the wheel in the Exhibition.
  const inner = plain ? R * 0.56 : R * 0.27, outer = plain ? R : R * 0.715, reach = (v: number) => inner + (outer - inner) * (0.12 + 0.88 * (Math.min(v, steps) / steps))
  const seasons = new Map<Season, string>()
  let still = '', coming = ''
  for (const ray of rays) {
    const a = middle(ray), from = at(polar(x, y, inner + R * 0.014, a))
    if (ray.ahead) coming += `M${from}L${at(polar(x, y, inner + R * 0.025, a))}`
    else if (!ray.worlds) still += `M${from}L${at(polar(x, y, inner + R * 0.045, a))}`
    else { const s = seasonOf(ray.from); seasons.set(s, (seasons.get(s) ?? '') + `M${from}L${at(polar(x, y, reach(ray.worlds), a))}`) }
  }
  const pen = Math.max(0.9, Math.min(plain ? 3.4 : 5, ((Math.PI * 2 * inner) / rays.length) * 0.62)), short = span.days <= 400
  const moons = short ? moonsOf(span.from, span.to) : []
  // With few recorded days there is room to name them.
  const named = quiet && unit === 'day' ? rays.filter((v) => v.worlds).reduce<Ray[]>((list, v) => (!list.length || turn(v.from) - turn(list.at(-1)!.from) > 0.017 ? [...list, v] : list), []) : []
  const year = /^\d{4}$/.test(title || span.title)

  /** Almanac: an engraved dial with a scale of days, the months, the moons and a band for each season. */
  const instrument = () => {
    const next = numbers(r.seed), points = [8, 12, 16][Math.floor(next() * 3)], petals = 24 + Math.floor(next() * 5) * 4, tiny = R < 230, marks = Math.min(96, Math.max(24, Math.round(R / 3.8)))
    const ring = (f: number, width = 1) => <circle key={f} cx={n(x)} cy={n(y)} r={n(R * f)} fill="none" stroke={t.ink} strokeWidth={width} />
    const band = (from: number, to: number, a: number, b: number) => { const big = b - a > 0.5 ? 1 : 0; return `M${at(polar(x, y, R * to, a))}A${n(R * to)} ${n(R * to)} 0 ${big} 1 ${at(polar(x, y, R * to, b))}L${at(polar(x, y, R * from, b))}A${n(R * from)} ${n(R * from)} 0 ${big} 0 ${at(polar(x, y, R * from, a))}Z` }
    const monthName = (label: string) => label.replace(/^The month from \d+ /, '').split(' ')[0]
    return (
      <g>
        <circle cx={n(x)} cy={n(y)} r={n(R)} fill={t.sheet} />
        <path d={rays.map((v) => `M${at(polar(x, y, R * 0.985, start(v)))}L${at(polar(x, y, R * (v.from.endsWith('-01') ? 0.945 : 0.968), start(v)))}`).join('')} stroke={t.ink} strokeWidth={tiny ? 0.45 : 0.8} />
        {ring(0.94)}{ring(0.865)}{ring(0.805, 1.6)}{ring(0.735, 1.6)}
        {span.parts.map((p, i) => {
          const a = turn(p.from), mid = (a + turn(p.to) + one) / 2, under = mid > 0.25 && mid < 0.75
          const text = span.parts.length > 16 ? (i % 5 ? '' : p.short) : span.partName !== 'month' ? p.short : tiny ? p.short.slice(0, 1) : monthName(p.label)
          return (
            <g key={p.key}>
              <path d={`M${at(polar(x, y, R * 0.94, a))}L${at(polar(x, y, R * 0.865, a))}`} stroke={t.ink} />
              <text transform={`translate(${at(polar(x, y, R * 0.902, mid))}) rotate(${n(mid * 360 + (under ? 180 : 0))})`} dy="0.35em" textAnchor="middle" fontSize={n(R * (tiny ? 0.072 : 0.042))} letterSpacing={tiny ? 0 : n(R * 0.006)} fill={t.ink} className="wr-engraved">{text}</text>
            </g>
          )
        })}
        {moons.map((m) => { const [mx, my] = polar(x, y, R * 0.835, turn(m.date) + one / 2); return <Moon key={m.date} x={mx} y={my} r={R * (m.phase === 4 ? 0.0235 : 0.0165)} phase={m.phase} lit={m.phase === 4 ? t.lamp : t.sheet} dim={t.ink} edge={t.ink} /> })}
        {short && runs(r).map((v) => <path key={v.from} d={band(0.742, 0.798, turn(v.from), turn(v.to) + one - 0.0005)} fill={mix(t.sheet, t.seasons[v.season], 0.3)} />)}
        {short && range(marks).map((i) => { const a = (i + 0.5) / marks, season = seasonOf(shift(span.from, Math.floor(a * span.days))); return <g key={i} transform={`translate(${at(polar(x, y, R * 0.77, a))}) rotate(${n(a * 360)})`}><SeasonMark season={season} s={R * 0.0135} colour={mix(t.seasons[season], t.ink, 0.15)} /></g> })}
        {range(steps).map((i) => <circle key={i} cx={n(x)} cy={n(y)} r={n(reach(i + 1))} fill="none" stroke={t.faint} strokeWidth="0.9" strokeDasharray={i === steps - 1 ? undefined : '1.5 4'} />)}
        {ring(0.252, 1.4)}{ring(0.236, 0.7)}
        <path d={range(petals).map((i) => `M${at(polar(x, y, R * 0.152, i / petals))}L${at(polar(x, y, R * 0.226, i / petals))}`).join('')} stroke={t.ink} strokeWidth="0.9" />
        {range(points).map((i) => {
          const a = i / points, half = 0.5 / points, tip = at(polar(x, y, R * (i % 2 ? 0.135 : 0.215), a)), side = (s: number) => `M${n(x)} ${n(y)}L${at(polar(x, y, R * 0.075, a + half * s))}L${tip}Z`
          return <g key={i} stroke={t.ink} strokeWidth="0.9" strokeLinejoin="round"><path d={side(-1)} fill={t.sheet} /><path d={side(1)} fill={i % 2 ? t.lamp : t.ink} /></g>
        })}
        <circle cx={n(x)} cy={n(y)} r={n(R * 0.036)} fill={t.lamp} stroke={t.ink} />
      </g>
    )
  }
  /** Exhibition: nothing but the days, around an empty centre. */
  const halo = () => (
    <g>
      {span.parts.length <= 16 && span.parts.map((p) => { const [px, py] = polar(x, y, inner * 0.87, (turn(p.from) + turn(p.to) + one) / 2); return <text key={p.key} x={n(px)} y={n(py)} dy="0.35em" textAnchor="middle" fontSize={n(Math.max(11, R * 0.036))} fill={t.quiet}>{span.partName === 'month' && span.parts.length === 12 ? p.short.slice(0, 1) : p.short}</text> })}
      {moons.filter((m) => m.phase === 4).map((m) => { const [mx, my] = polar(x, y, R * 1.075, turn(m.date) + one / 2); return <circle key={m.date} cx={n(mx)} cy={n(my)} r={n(Math.max(3, R * 0.016))} fill="none" stroke={t.ink} strokeWidth="1.2" /> })}
    </g>
  )
  /** The hand of the instrument stops at the last day counted. */
  const hand = () => {
    const a = turn(span.through!) + one / 2, from = plain ? inner : R * 0.04
    return <g><path d={`M${at(polar(x, y, from, a))}L${at(polar(x, y, R * 1.03, a))}`} stroke={t.ink} strokeWidth={plain ? 1.2 : 2.2} />{!plain && <path d={`M${at(polar(x, y, R * 1.06, a))}L${at(polar(x, y, R * 0.94, a - 0.008))}L${at(polar(x, y, R * 0.94, a + 0.008))}Z`} fill={t.ink} />}</g>
  }

  return (
    <Chapter
      id="opening" t={t} width={w} view={w} page={page} words={words} height={h} seed={r.seed + 1} className={(wide ? '' : 'wr-tall ') + (year ? 'wr-figured' : '')} title={title || span.title}
      lead={<>
        {span.kind !== 'custom' && <p>{year ? span.dates.replace(/ \d{4}$/, '') : span.dates}</p>}
        {span.state === 'unfinished' && <p>Not over yet. Drawn up to {dayText(span.through!, 'long', false)}.</p>}
        {span.state === 'future' && <p>This has not begun, so there is nothing to show.</p>}
      </>}
      legend={<>
        <p>{unit === 'day' ? 'One ray for each day' : 'One ray for each month'}, clockwise from the top. A ray reaches one ring further for each part of life with something written down {unit === 'day' ? 'that day' : 'in that month'}, up to five. A short mark means nothing was recorded. That is not evidence that nothing happened.</p>
        {!!moons.length && <p>The moons are the real ones, to the nearest day or so.{plain ? ' Only full moons are drawn.' : ''}</p>}
        <p>{plain ? '' : 'The colours follow the five seasons of the Indian year, by month. The star is decoration. '}The red line is decoration.</p>
        {span.through && <p>Something is recorded on {r.days.length.toLocaleString('en-IN')} of {(distance(span.from, span.through) + 1).toLocaleString('en-IN')} days.</p>}
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {plain ? halo() : instrument()}
          <g className="wr-rays" fill="none" strokeLinecap="round">
            <path d={still} stroke={mix(t.ground, t.ink, 0.42)} strokeWidth={Math.min(plain ? 1.2 : 0.8, pen)} /><path d={coming} stroke={t.faint} strokeWidth={Math.min(1.2, pen)} />
            {[...seasons].map(([s, d]) => <path key={s} d={d} stroke={plain ? t.ink : t.seasons[s]} strokeWidth={n(pen)} />)}
          </g>
          {named.map((v) => {
            const a = middle(v), flip = a > 0.5
            return <text key={v.from} transform={`translate(${at(polar(x, y, reach(v.worlds) + R * 0.03, a))}) rotate(${n(a * 360 - 90 + (flip ? 180 : 0))})`} dy="0.34em" textAnchor={flip ? 'end' : 'start'} fontSize={n(Math.max(8.5, R * 0.036))} fill={t.ink} className="wr-hand">{dayText(v.from, 'short', false)}</text>
          })}
          {span.state === 'unfinished' && hand()}
          <TheLine t={t} d={wheelLine({ w, h }, ends, { x, y, r: plain ? inner : R })} />
        </svg>
      }
    />
  )
}
