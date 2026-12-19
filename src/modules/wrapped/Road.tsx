import { Link } from 'react-router-dom'
import { mix, numbers, range } from '../keepsakes/lines'
import { isHindi } from '../keepsakes/compose'
import { readable } from './style'
import { plot } from './walls'
import { moonOn, seasonOf } from '../keepsakes/subjects'
import { heightAt, n, roadLine } from './line'
import { quietRoad, type LandmarkKind } from './model'
import { Chapter, dayText, Heaven, Moon, rest, SeasonMark, TheLine, type ChapterProps } from './parts'
import type { Season } from './style'

/** Chapter 8. A long folding panorama. The road passes through the period and has one landmark for each record. */
export const landmarkNames: Record<LandmarkKind, string> = {
  'arc-began': 'An arc began', 'arc-ended': 'An arc ended', 'arc-milestone': 'Arc milestone', milestone: 'Milestone', first: 'A first', dream: 'A dream fulfilled', 'chapter-began': 'A chapter began', 'chapter-ended': 'A chapter ended',
}
export const whenText = (d: string) => (d.length === 10 ? dayText(d, 'long', false) : d.length === 7 ? new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(d + '-01T12:00:00Z')) : d)

/** How high each landmark stands, so that its words rest just above it. */
const tall: Record<LandmarkKind, number> = { 'arc-began': 100, 'arc-ended': 96, 'arc-milestone': 64, milestone: 70, first: 100, dream: 108, 'chapter-began': 76, 'chapter-ended': 76 }

export function Road({ r, t, w: view, h, ends, title, words, page }: ChapterProps) {
  const plain = t.plain, calm = quietRoad(r), wide = view > h * 1.05, { width: w, parts, marks } = plot(r, view, calm, page), next = numbers(r.seed + 8), all = r.stretches.flatMap((s) => s.landmarks), id = 'wr-road-' + t.edition
  const card = plain ? t.sheet : t.ground, ink = plain ? t.onSheet : t.ink, pale = t.dark && plain && ink !== '#1b1b1b', last = r.span.through ?? r.span.to
  const top = plain ? h * (wide ? 0.22 : 0.26) : 0, floor = plain ? h * (wide ? 0.7 : 0.7) : h
  const base = plain ? h * (wide ? 0.56 : 0.58) : h * (wide ? 0.68 : 0.7), swing = h * (plain ? 0.025 : 0.05)
  const bends = Math.max(3, Math.round(w / Math.min(520, view * 0.8)))
  const points = [{ x: 0, y: ends.enter * h }, ...range(bends - 1).map((i) => ({ x: (w * (i + 1)) / bends, y: base + (i % 2 ? 1 : -1) * swing * (0.55 + next() * 0.45) })), { x: w, y: ends.leave * h }]
  const road = (x: number) => heightAt(points, Math.max(0, Math.min(w, x))), size = h * (plain ? (wide ? 0.105 : 0.08) : wide ? 0.125 : 0.1)
  // One run of the same season after another, each a little over its neighbour.
  const runs = parts.reduce<{ a: number; b: number; season: Season }[]>((list, p) => { const z = list.at(-1); if (z?.season === p.season) { z.b = p.x + p.w; return list } return [...list, { a: p.x, b: p.x + p.w, season: p.season }] }, [])
  if (runs.length) { runs[0].a = -60; runs[runs.length - 1].b = w + 60 }
  const tint = (s: Season) => (plain ? card : mix({ Winter: '#9fb4c4', Spring: '#8d7f8f', Summer: '#a98a55', Monsoon: '#3f7a6c', Autumn: '#a65f3c' }[s], t.ground, t.dark ? 0.34 : 0.5))
  const sample = (a: number, b: number, y: (x: number) => number, step = 16) => range(Math.ceil((b - a) / step) + 1).map((i) => { const x = Math.min(b, a + i * step); return (i ? 'L' : 'M') + n(x) + ' ' + n(y(x)) }).join('')
  const ease = (v: number) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c) }

  /** The hills of one season, which rise out of the plain and go down into it again. */
  const hills = (far: boolean) => runs.map(({ a, b, season }, k) => {
    const wave = far ? 300 : 190, high = h * (plain ? (far ? 0.13 : 0.07) : far ? 0.2 : 0.11), from = a - 110, to = b + 110, p = k * 1.7 + (r.seed % 7)
    const y = (x: number) => road(x) - size * 0.1 - high * (0.62 + 0.38 * Math.sin(x / wave + p)) * ease((x - from) / 260) * ease((to - x) / 260)
    const fill = plain ? card : mix(tint(season), t.ground, far ? 0.42 : 0.12), line = plain ? ink : mix(fill, t.ink, 0.36)
    return (
      <g key={k + '' + far}>
        <path d={sample(from, to, y) + `L${n(to)} ${n(floor)}L${n(from)} ${n(floor)}Z`} fill={fill} />
        {range(plain ? 4 : far ? 8 : 7).map((i) => <path key={i} d={sample(from + 60 + ((i * 53) % 130), to - 60 - ((i * 97) % 160), (x) => y(x) + 8 + i * (plain ? 9 : 10))} fill="none" stroke={line} strokeWidth={n(Math.max(0.5, 1.5 - i * 0.14))} strokeDasharray={i % 2 ? `${70 + i * 30} 9 ${30 + i * 12} 6` : undefined} opacity={plain ? 0.5 : 0.75} />)}
        <path d={sample(from, to, y)} fill="none" stroke={line} strokeWidth={plain ? 1.1 : 2} />
      </g>
    )
  })
  /** One tree, as that season leaves it. Crowns are ruled, not filled with a gradient. */
  const tree = (x: number, y: number, s: number, season: Season, key: string) => {
    const leaf = plain ? card : { Winter: '#c9d6dd', Spring: '#d9939a', Summer: '#8c8a4a', Monsoon: '#4f9077', Autumn: '#d0743c' }[season], dark = plain ? ink : '#0e1621', bare = season === 'Winter'
    const q = 30, rule = range(8).map((k) => { const dy = -q + (k + 1) * 6.6, half = Math.sqrt(Math.max(0, q * q - dy * dy)); return `M${n(-half * (0.2 + ((k * 3) % 4) * 0.14))} ${n(-74 + dy)}H${n(half * 0.95)}` }).join('')
    return (
      <g key={key} transform={`translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})`} strokeLinecap="round" strokeLinejoin="round">
        <path d={bare ? 'M0 0V-58M0 -40L-18 -70M0 -48L17 -80M-11 -58L-25 -62M10 -67L22 -66M0 -58L-5 -92M-3 -76L-13 -88' : 'M0 0V-60M0 -34L-13 -52M0 -40L12 -56'} stroke={dark} strokeWidth="3.6" fill="none" />
        {!bare && (season === 'Summer' ? <path d="M0 -60Q-34 -84 -42 -56Q-22 -70 0 -60Q-20 -100 -36 -96Q-12 -86 0 -60Q6 -104 26 -104Q8 -84 0 -60Q30 -92 44 -68Q22 -74 0 -60Z" fill={leaf} stroke={dark} strokeWidth="1.6" /> : <><circle cy="-74" r={q} fill={leaf} stroke={dark} strokeWidth="1.8" /><path d={rule} stroke={dark} strokeWidth="1.5" opacity="0.7" /></>)}
        {bare && !plain && <path d="M-18 -71l4 5M17 -81l-3 6M-5 -93l1 7" stroke="#f2e8d3" strokeWidth="4" />}
      </g>
    )
  }
  const woods = runs.flatMap(({ a, b, season }, k) => range(Math.max(1, Math.round((b - a) / (calm ? 420 : 250)))).flatMap((i, _, all) => {
    const x = Math.max(a, 0) + ((Math.min(b, w) - Math.max(a, 0)) * (i + 0.2 + next() * 0.6)) / all.length, group = 1 + Math.floor(next() * 3)
    return range(group).map((g) => { const at = x + g * h * 0.05, s = (h / 800) * (plain ? 0.62 : 1) * (0.85 + next() * 0.5); return marks.some((m, j) => Math.abs(m.x - at) < (plain || j % 2 ? size * 0.62 : 100 + 34 * s)) ? null : tree(at, road(at) - size * 0.06, s, season, k + '-' + i + '-' + g) })
  }))
  /** Keeps the words clear: the title at the start, and what is written over each landmark. */
  const free = (x: number, y: number) => !(x < view * (wide ? 0.4 : 1) && y < h * (wide ? 0.36 : 0.24)) && !marks.some((m) => Math.abs(m.x - x) < 112 && y > road(m.x) - size - h * 0.27 && y < road(m.x))
  const weather = runs.map(({ a, b, season }, k) => {
    const from = Math.max(0, a), width = Math.min(w, b) - from, many = Math.round(width / (plain ? 34 : season === 'Monsoon' ? 11 : 22)), spot = () => ({ x: from + next() * width, y: (plain ? top : h * 0.16) + next() * (plain ? h * 0.2 : h * 0.5) })
    if (season === 'Monsoon') return <path key={k} d={range(many).map(() => { const p = spot(); if (!plain && !free(p.x, p.y)) return ''; const l = h * (plain ? 0.02 : 0.03 + next() * 0.025); return `M${n(p.x)} ${n(p.y)}l${n(-l * 0.24)} ${n(l)}` }).join('')} stroke={plain ? ink : '#9fc0c4'} strokeWidth={plain ? 0.8 : 1.3} opacity={plain ? 0.5 : 0.6} strokeLinecap="round" />
    if (season === 'Summer') return null
    return <g key={k} opacity="0.85">{range(Math.round(many * 0.6)).map((i) => { const p = spot(); return !plain && !free(p.x, p.y) ? null : <g key={i} transform={`translate(${n(p.x)} ${n(p.y)}) rotate(${Math.round(next() * 360)})`}>{season === 'Winter' ? <circle r={n(1 + next() * 1.8)} fill={plain ? 'none' : '#f2e8d3'} stroke={plain ? ink : 'none'} strokeWidth="0.7" /> : <SeasonMark season={season} s={plain ? 2.6 : 3.6} colour={plain ? ink : season === 'Spring' ? '#e7a9ac' : '#d98a4e'} />}</g> })}</g>
  })

  /* The panorama is one sheet of paper, folded. */
  const folds = Math.max(3, Math.round(w / Math.min(560, view * 0.75))), zig = plain ? 0 : h * 0.018, fold = (i: number) => (w * i) / folds
  const edge = (y: number, way: number) => range(folds + 1).map((i) => `L${n(fold(i))} ${n(y + (i % 2 ? way * zig : 0))}`)
  const sheet = `M0 ${n(top)}` + edge(plain ? top : h * 0.028, 1).join('') + edge(plain ? floor : h * 0.972, -1).reverse().join('') + 'Z'

  return (
    <Chapter
      id="road" t={t} width={w} view={view} page={page} words={words} height={h} grain={false} seed={r.seed + 1} className={(calm ? 'wr-sparse ' : '') + (wide ? '' : 'wr-tall')} title={title || 'The Chapters I Lived'} drawn="The land, the trees and the weather are drawn, not recorded."
      lead={<><p>{marks.length ? (calm ? 'An open road, with a few places to stop.' : 'The road goes on to the right. Something stands wherever you marked a moment.') : 'An open road. No milestone was written down this time, and the walk is yours.'}</p>
        {!!r.undated.length && <p>Also, at a time not recorded more exactly: {r.undated.map((l) => l.title).join('; ')}.</p>}</>}
      legend={<>
        <p>One landmark stands for each milestone, arc, life chapter and fulfilled dream, in the {r.span.partName} it was recorded in. A {r.span.partName} with more of them takes more road. The shape says what kind of record it is. The size says nothing.</p>
        <p>The hills, trees, weather and folds are decoration and follow the seasons by month. The moon is as it was on {dayText(last)}.</p>
        {r.span.arcId && <p>A landmark with a pennant belongs to this arc. The others happened during it.</p>}
        {all.length > marks.length && <p>{rest(all.length, marks.length, 'landmarks')}</p>}<ul>{all.map((l) => <li key={l.key}>{whenText(l.date)}: {l.title} ({landmarkNames[l.kind].toLowerCase()})</li>)}</ul>
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <clipPath id={id}><path d={sheet} /></clipPath>
          {!plain && <rect width={w} height={h} fill={t.dark ? mix(t.ground, '#000000', 0.45) : t.sheet} />}
          <g clipPath={`url(#${id})`}>
            <rect y={n(top)} width={w} height={n(floor - top)} fill={card} />
            {!plain && <Heaven t={t} w={w} h={h * 0.6} seed={r.seed} ruled={range(Math.floor((h * 0.6) / 8)).map((i) => { const f = i / ((h * 0.6) / 8); return <path key={i} d={`M0 ${i * 8 + 5}H${w}`} stroke={t.faint} strokeWidth={n(0.5 + 2 * f)} strokeDasharray={i % 2 ? `${210 + ((i * 37) % 140)} 8 ${80 + ((i * 23) % 70)} 5` : undefined} opacity="0.55" /> })} />}
            {!plain && t.dark && <g fill={t.ink}>{range(Math.round(w / 15)).map((i) => { const x = next() * w, y = h * 0.05 + next() * next() * h * 0.42; return free(x, y) && <circle key={i} cx={n(x)} cy={n(y)} r={n(0.7 + (i % 5) * 0.35)} /> })}</g>}
            {!plain && <Moon x={wide ? w - view * 0.2 : w - view * 0.28} y={h * 0.2} r={h * 0.062} phase={moonOn(last)} lit={t.lamp} dim={mix(t.ground, t.ink, 0.13)} edge={mix(t.lamp, t.ground, 0.3)} />}
            {hills(true)}{hills(false)}{woods}
            {/* The fields in front of the road. */}
            {runs.map(({ a, b, season }, k) => {
              const from = Math.max(0, a - 230), to = Math.min(w, b + 240), y = (x: number) => road(x) + (k ? (1 - ease((x - from) / 420)) * h * 0.5 : 0), fill = plain ? card : mix(tint(season), t.ground, 0.05)
              return (
                <g key={k}>
                  <path d={sample(from, to, y) + `L${n(to)} ${n(floor)}L${n(from)} ${n(floor)}Z`} fill={fill} />
                  {range(plain ? 5 : Math.floor((h * 0.3) / 13)).map((i) => <path key={i} d={sample(from + (k ? 210 : 0) + i * 9 + ((i * 61) % 90), to, (x) => y(x) + 14 + i * 13 * (1 + i * 0.05))} fill="none" stroke={plain ? ink : mix(fill, i % 2 ? t.ink : '#0c121b', 0.34)} strokeWidth={plain ? 0.6 : 1.5} strokeDasharray={i % 3 ? `${60 + i * 22} ${8 + i * 3} ${24 + i * 9} 7` : undefined} opacity={plain ? 0.45 : 0.75} />)}
                </g>
              )
            })}
            {weather}
            {marks.map(({ l, x }, i) => <g key={l.key} className="wr-landmark" style={{ transformOrigin: `${n(x)}px ${n(road(x))}px` }}><Mark kind={l.kind} x={x} y={road(x)} s={size / 100} ink={plain ? ink : '#0e1621'} body={plain ? (pale ? mix(card, ink, 0.16) : '#ffffff') : t.dark ? t.ink : t.sheet} warm={plain ? card : [t.lamp, '#d0743c', '#6fa596'][(i + r.seed) % 3]} pennant={!!r.span.arcId && l.belongs} /></g>)}
            {!plain && range(folds).map((i) => i % 2 ? <path key={i} d={`M${n(fold(i))} 0H${n(fold(i + 1))}V${h}H${n(fold(i))}Z`} fill="#060a10" opacity="0.17" /> : null)}
            {range(folds - 1).map((i) => <path key={i} d={`M${n(fold(i + 1))} ${n(top)}V${n(floor)}`} stroke={plain ? ink : i % 2 ? '#f2e8d3' : '#060a10'} strokeWidth={plain ? 0.5 : 1} opacity={plain ? 0.35 : 0.3} />)}
          </g>
          {parts.map((p, i) => {
            const part = r.stretches[i].part, y = plain ? floor + 22 : h * 0.925
            return <g key={part.key}><path d={plain ? `M${n(p.x)} ${n(floor)}v10` : `M${n(p.x)} ${n(h * 0.885)}v${n(h * 0.05)}`} stroke={plain ? t.quiet : t.ink} strokeWidth="1" opacity="0.7" /><text x={n(p.x + (plain ? 0 : 12))} y={n(y)} fontSize={plain ? 12 : wide ? 15 : 13} fontWeight={plain ? 600 : undefined} letterSpacing={plain ? 0 : '0.1em'} className={plain ? undefined : 'wr-engraved'} fill={t.ink} stroke={plain ? undefined : mix(tint(p.season), t.dark ? '#0c121b' : '#ffffff', 0.35)} strokeWidth={plain ? undefined : 3} paintOrder="stroke">{part.short}</text></g>
          })}
          <TheLine t={plain ? { ...t, line: readable(t.tuned || t.edition !== 'exhibition' ? t.line : '#e0371f', [card, t.ground], 3) } : t} d={roadLine(points)} width={plain ? 3.4 : 5} />
        </svg>
      }
    >
      <ol className="wr-marks">
        {marks.map(({ l, x }, i) => {
          const y = road(x) - (size * tall[l.kind]) / 100 - 8, high = !plain && i % 2 ? h * 0.12 : 0
          return (
            <li key={l.key} style={plain ? { left: x, top: floor + 44 } : { left: x, bottom: h - y + high, '--stem': high + 'px' } as React.CSSProperties} data-high={high ? true : undefined}>
              <Sign to={page ? undefined : l.href}><small>{whenText(l.date)}</small><strong lang={isHindi(l.title) ? 'hi' : undefined}>{l.title}</strong><em>{landmarkNames[l.kind]}{r.span.arcId && !l.belongs ? ', during this arc' : ''}</em></Sign>
            </li>
          )
        })}
      </ol>
    </Chapter>
  )
}

const Sign = ({ to, children }: { to?: string; children: React.ReactNode }) => (to ? <Link to={to}>{children}</Link> : <span className="wr-sign">{children}</span>)

/** One drawing for each kind of record, a hundred units high. */
function Mark({ kind, x, y, s, ink, body, warm, pennant }: { kind: LandmarkKind; x: number; y: number; s: number; ink: string; body: string; warm: string; pennant: boolean }) {
  const shapes: Record<LandmarkKind, React.ReactNode> = {
    // A tent with its flag: the start of an expedition.
    'arc-began': <><path d="M-44 0L0 -62L44 0Z" fill={warm} /><path d="M0 -62L-13 0H13Z" fill={ink} /><path d="M-30 -20L0 -62M30 -20L0 -62M0 -62V-100" fill="none" /><path d="M0 -100L26 -91L0 -82Z" fill={body} /></>,
    // An arch to walk through.
    'arc-ended': <><path d="M-42 0V-84H42V0H24V-40A24 24 0 0 0 -24 -40V0Z" fill={body} /><path d="M-50 -84H50V-96H-50Z" fill={warm} /><path d="M-42 -68H42M-34 0V-40M34 0V-40" fill="none" strokeWidth="1.4" /></>,
    // A milestone by the road.
    'arc-milestone': <><path d="M-20 0V-44A20 20 0 0 1 20 -44V0Z" fill={body} /><path d="M-20 -42A20 20 0 0 1 20 -42Z" fill={warm} /><path d="M-11 -27H11M-11 -18H11M-7 -9H7" fill="none" strokeWidth="1.6" /></>,
    // A cairn, one stone for another.
    milestone: <><path d="M-34 0Q-40 -22 -8 -23Q36 -24 34 0Z" fill={body} /><path d="M-25 -22Q-28 -42 -2 -42Q27 -42 25 -22Z" fill={warm} /><path d="M-17 -41Q-18 -58 1 -58Q18 -58 17 -41Z" fill={body} /><path d="M-9 -57Q-9 -70 2 -70Q11 -69 10 -57Z" fill={warm} /></>,
    // A lighthouse.
    first: <><path d="M-19 0L-12 -70H12L19 0Z" fill={body} /><path d="M-17 -18L-15 -38H15L17 -18ZM-13.5 -55L-12 -70H12L13.5 -55Z" fill={warm} /><path d="M-10 -70V-86H10V-70Z" fill={warm} /><path d="M-14 -86H14L0 -100Z" fill={body} /><path d="M18 -80L44 -88M18 -76L46 -74M-18 -80L-44 -88M-18 -76L-46 -74" stroke={warm} strokeWidth="2.6" /></>,
    // A small pavilion on its steps, with a kite over it.
    dream: <><path d="M-46 0V-9H46V0ZM-38 -9V-17H38V-9Z" fill={body} /><path d="M-30 -17V-52H-23V-17ZM-4 -17V-52H4V-17ZM23 -17V-52H30V-17Z" fill={body} /><path d="M-40 -52H40V-60H-40Z" fill={body} /><path d="M-32 -60Q-30 -90 0 -96Q30 -90 32 -60Z" fill={warm} /><path d="M0 -96V-108" fill="none" /></>,
    // A gate, open and then closed.
    'chapter-began': <><path d="M-38 0V-62H-28V0ZM28 0V-62H38V0Z" fill={warm} /><path d="M-28 -8L-52 -2V-46L-28 -52ZM28 -8L52 -2V-46L28 -52Z" fill={body} /><path d="M-33 -62V-70M33 -62V-70" fill="none" strokeWidth="6" /></>,
    'chapter-ended': <><path d="M-38 0V-62H-28V0ZM28 0V-62H38V0Z" fill={warm} /><path d="M-28 -4V-50Q0 -34 28 -50V-4Z" fill={body} /><path d="M0 -4V-42M-14 -4V-45M14 -4V-45M-28 -18H28" fill="none" strokeWidth="1.6" /><path d="M-33 -62V-70M33 -62V-70" fill="none" strokeWidth="6" /></>,
  }
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${s.toFixed(3)})`} stroke={ink} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      {shapes[kind]}
      {pennant && <path d="M48 0V-58L70 -50L48 -42" fill={warm} />}
    </g>
  )
}
