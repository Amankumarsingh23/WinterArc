import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepsakePath } from '../keepsakes/compose'
import { mix, numbers, range } from '../keepsakes/lines'
import { Scene } from '../keepsakes/Scenes'
import type { Plates } from '../press/photos'
import { glide, houseLine, n } from './line'
import { quietWindows, type Moment, type Pane } from './model'
import { Chapter, dayText, Heaven, rolling, TheLine, type ChapterProps } from './parts'

/** Chapter 6. One house with a window for each part of the period. A lit one holds something the owner kept. */
type Props = ChapterProps & { /** What hangs in the windows. */ plates: Plates | undefined; /** What is seen on opening one. */ large: Plates | undefined; /** For a cover: every window is only a lamp, so that nothing of the contents is seen. */ lamps?: boolean }
type Box = { x: number; y: number; w: number; h: number }
const nameOf = (m: Moment) => (m.type === 'keepsake' ? { Portrait: 'A daily portrait you kept', Postcard: 'A postcard you kept', 'Then & Now': 'A comparison you kept' }[m.kind] : m.caption || 'A photograph')
const numberWords = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
/** A window opening, with a low arch or none. */
const opening = ({ x, y, w, h }: Box, arch: number) => (arch ? `M${n(x)} ${n(y + h)}V${n(y + arch)}Q${n(x + w / 2)} ${n(y - arch)} ${n(x + w)} ${n(y + arch)}V${n(y + h)}Z` : `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`)
const fit = (text: string, letters: number) => (text.length <= letters ? text : text.slice(0, Math.max(3, Math.floor(letters) - 1)).trimEnd() + '…')
const plaster = '#f0d9b6'

export function Windows({ r, t, w, h, ends, title, words, page, plates, large, lamps }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), [open, show] = useState<Pane>()
  const plain = t.plain, total = r.panes.length, lit = r.panes.filter((p) => p.moment), quiet = quietWindows(r) && !lamps, wide = w > h * 1.05, unit = r.span.partName
  const layout = quiet ? apart() : plain ? facade() : house()
  const moment = open?.moment, picture = moment && large?.get(moment.id)

  function inside(pane: Pane, box: Box, arch: number) {
    const m = pane.moment!, id = 'wr-w-' + pane.part.key, place = { x: n(box.x), y: n(box.y), width: n(box.w), height: n(box.h) }, url = m.type === 'photograph' && !lamps ? plates?.get(m.id)?.url : undefined
    return (
      <>
        <clipPath id={id}><path d={opening(box, arch)} /></clipPath>
        <g clipPath={`url(#${id})`}>
          <rect {...place} fill={t.lamp} />
          {url && <image href={url} {...place} preserveAspectRatio="xMidYMid slice" />}
          {m.type === 'keepsake' && !lamps && <svg {...place} viewBox="300 0 840 820" preserveAspectRatio="xMidYMid slice"><Scene name={m.scene === 'None' ? 'Hills' : m.scene} art={m.art} /></svg>}
        </g>
      </>
    )
  }
  function windowAt(pane: Pane, box: Box, s: number, wood: string, far: boolean) {
    const arch = box.h * 0.12, pen = Math.max(0.7, 1.5 * Math.min(1, s)), leaf = box.w * 0.29, slats = far ? 5 : 11, m = 5 * s
    const bright = mix(wood, '#f6ead2', 0.42), slat = (i: number) => box.y + arch + ((box.h - arch) * (i + 0.8)) / (slats + 0.6)
    const louvre = (x0: number, x1: number, dip: number) => range(slats).map((i) => `M${n(x0 + (x1 - x0) * 0.14)} ${n(slat(i) + dip * 0.14)}L${n(x0 + (x1 - x0) * 0.86)} ${n(slat(i) + dip * 0.86)}`).join('')
    const trim = <path d={opening({ x: box.x - m, y: box.y - m, w: box.w + 2 * m, h: box.h + m }, arch)} fill={pane.state === 'open' ? t.lamp : mix(plaster, '#ffffff', 0.35)} stroke={t.ink} strokeWidth={pen} />
    if (pane.state === 'ahead') return <g key={pane.part.key}>{trim}<path d={opening(box, arch)} fill={mix(plaster, t.ink, 0.3)} stroke={t.ink} strokeWidth={pen} strokeDasharray="4 4" /></g>
    const mid = box.x + box.w / 2
    if (pane.state === 'closed') return <g key={pane.part.key}>{trim}<path d={opening(box, arch)} fill={wood} stroke={t.ink} strokeWidth={pen} /><path d={louvre(box.x, mid, 0) + louvre(mid, box.x + box.w, 0)} stroke={bright} strokeWidth={n(Math.max(0.6, 2 * s))} /><path d={`M${n(mid)} ${n(box.y)}V${n(box.y + box.h)}`} stroke={t.ink} strokeWidth={pen} /></g>
    const dip = box.h * 0.05
    const shutter = (side: -1 | 1) => {
      const x0 = side < 0 ? box.x - m : box.x + box.w + m, x1 = x0 + side * leaf
      return (
        <g className={'wr-shutter ' + (side < 0 ? 'wr-left' : 'wr-right')} style={{ transformOrigin: `${n(x0)}px ${n(box.y)}px` }}>
          <path d={`M${n(x0)} ${n(box.y + arch)}L${n(x1)} ${n(box.y + arch + dip)}V${n(box.y + box.h + dip)}L${n(x0)} ${n(box.y + box.h)}Z`} fill={wood} stroke={t.ink} strokeWidth={pen} strokeLinejoin="round" />
          <path d={louvre(x0, x1, dip)} stroke={bright} strokeWidth={n(Math.max(0.6, 1.8 * s))} />
        </g>
      )
    }
    return (
      <g key={pane.part.key}>
        {trim}
        {far ? <path d={opening(box, arch)} fill={t.lamp} /> : inside(pane, box, arch)}
        {!far && <path d={range(5).map((i) => `M${n(box.x + i * s)} ${n(box.y + box.h + (5 + i * 4) * s)}H${n(box.x + box.w - i * s)}`).join('')} stroke={t.lamp} strokeWidth={n(2 * s)} opacity="0.8" />}
        <path d={opening(box, arch)} fill="none" stroke={t.ink} strokeWidth={n(pen * 1.8)} />
        {shutter(-1)}{shutter(1)}
      </g>
    )
  }

  /** A sky ruled in lines that thicken towards the top, as an engraver darkens it. */
  function sky(horizon: number) {
    // The graver leaves the plate clean behind the title.
    const clear = wide ? (quiet ? { x: w * 0.52, y: h * 0.27 } : { x: w * 0.315, y: h * 0.42 }) : { x: w, y: h * 0.145 }
    const next = numbers(r.seed), x = w * (wide ? 0.15 + next() * 0.12 : 0.2 + next() * 0.5), y = horizon * 0.95, q = Math.min(w, h) * 0.11, rows = Math.floor(horizon / 7), fire = mix(t.lamp, '#f2683c', 0.25)
    return (
      <>
        <circle cx={n(x)} cy={n(y)} r={n(q)} fill={fire} />
        <path d={range(40).map((i) => { const a = (i / 40) * Math.PI * 2, c = Math.cos(a) * q, s = Math.sin(a) * q, long = i % 2 ? 1.5 : 1.85; return `M${n(x + c * 1.14)} ${n(y + s * 1.14)}L${n(x + c * long)} ${n(y + s * long)}` }).join('')} stroke={fire} strokeWidth="2.4" strokeLinecap="round" />
        <Heaven t={t} w={w} h={horizon} seed={r.seed} sun={{ x, y }} ruled={range(rows).map((i) => { const f = i / rows; const y0 = i * 7 + 4, ragged = y0 > (wide ? h * 0.05 : 0) && y0 < clear.y; if (ragged && !wide) return null; return <path key={i} d={`M${ragged ? n(clear.x + ((i * 53) % 47) - (y0 / clear.y) * w * 0.02) : 0} ${y0}H${n(w)}` + (ragged ? `M0 ${y0}H${n(w * 0.045 - ((i * 31) % 29))}` : '')} stroke={mix(t.ruled, t.faint, Math.min(1, f * 1.3))} strokeWidth={n(0.35 + 3.1 * (1 - f) ** 2.2)} strokeDasharray={i % 3 === 1 ? `${170 + ((i * 47) % 160)} 5 ${60 + ((i * 31) % 90)} 7` : undefined} opacity="0.8" /> })} />
      </>
    )
  }
  function land(y: number) {
    const phase = numbers(r.seed + 3)() * 6, earth = t.earth
    return (
      <>
        {([[0.72, 0.05, 210, phase, t.far], [0.78, 0.035, 150, phase + 2, t.near]] as const).map(([b, high, wave, q, c]) => (
          <g key={c}><path d={rolling(w, b * h, high * h, wave, q) + `V${n(h)}H0Z`} fill={c} /><path d={range(9).map((i) => rolling(w, b * h + 7 + i * 7, high * h, wave, q)).join('')} fill="none" stroke={t.ink} strokeWidth="0.8" opacity="0.35" /></g>
        ))}
        <rect y={n(y)} width={w} height={n(h - y)} fill={earth} />
        <path d={range(Math.ceil((h - y) / 6)).map((i) => `M${(i * 61) % 40} ${n(y + 5 + i * 6)}H${n(w - ((i * 43) % 50))}`).join('')} stroke={mix(earth, t.ground, 0.4)} strokeWidth="0.9" strokeDasharray="90 8 34 12" />
      </>
    )
  }
  /** A tree made of ruled lines inside its outline. */
  function tree(x: number, y: number, s: number, tall: boolean) {
    const crowns = tall ? [[0, -210, 78], [-52, -150, 58], [50, -146, 62]] : [[0, -120, 58], [40, -84, 44]]
    return (
      <g transform={`translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})`} strokeLinecap="round">
        <path d="M-5 0q4 -60 0 -120M3 0q-2 -60 4 -120M0 -70l-40 -50M2 -60l38 -50" stroke={t.ink} strokeWidth="5" fill="none" />
        {crowns.map(([cx, cy, q], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={q} fill="#4d5a3c" stroke={t.ink} strokeWidth="2" />
            <path d={range(Math.floor((q * 2) / 7) - 1).map((k) => { const dy = -q + 7 * (k + 1), half = Math.sqrt(q * q - dy * dy); return `M${n(cx - half * (0.1 + ((k * 7) % 5) * 0.08))} ${n(cy + dy)}H${n(cx + half * 0.94)}` }).join('')} stroke={t.ink} strokeWidth="1.8" opacity="0.62" />
          </g>
        ))}
      </g>
    )
  }

  /** Almanac: an old town house at dusk, drawn with a graver. `far` puts a small one in the distance. */
  function house(far?: { x: number; y: number; width: number }) {
    const storeys = Math.min(3, Math.ceil(total / 8) + 1), cols = total <= 4 ? total : wide ? Math.ceil(total / storeys) : Math.max(3, Math.ceil(total / 5)), rows = Math.ceil(total / cols)
    const room = far ? far.width : w * (wide ? 0.6 : 0.86), ground = far ? far.y : h * 0.9
    // Room at the corners for the dressed stones, clear of the shutters.
    const side = far ? 0 : 0.13, across = cols + side * 2
    const ch = far ? (room / cols) * 0.96 : Math.min((h * (wide ? 0.585 : 0.55)) / rows, (room / across) * (wide ? 0.94 : 1.26)), cw = far ? room / cols : Math.min(ch * 1.12, room / across)
    const width = cw * across, left = far ? far.x : wide ? w - width - w * 0.09 : (w - width) / 2, right = left + width, plinth = ch * (far ? 0.5 : wide ? 0.46 : 0.34), bottom = ground - plinth, top = bottom - ch * rows, s = ch / 180, thin = Math.max(0.6, s)
    const next = numbers(r.seed + 6), paint = { wall: mix(plaster, '#b8593a', 0.1 + next() * 0.28), wood: ['#2f5d5a', '#7c3a2c', '#3d5a41', '#31506b'][Math.floor(next() * 4)] }
    // In the Exhibition even the far house is only drawn.
    const wall = plain ? t.ground : paint.wall, wood = plain ? mix(t.ground, t.ink, 0.16) : paint.wood, roof = plain ? t.ground : mix('#9c4a2f', t.ink, 0.12), shade = mix(wall, t.ink, 0.36), pale = plain ? t.sheet : mix(wall, '#ffffff', 0.32)
    const boxes = r.panes.map((_, i): Box => ({ x: left + cw * (side + (i % cols)) + cw * 0.225, y: top + ch * Math.floor(i / cols) + ch * 0.12, w: cw * 0.55, h: ch * 0.63 }))
    const sills = range(rows).map((i) => top + ch * i + ch * 0.79), ridge = top - ch * 0.62, over = cw * 0.13, hip = width * 0.11, door = { x: left + width * (next() < 0.5 ? 0.3 : 0.62), w: cw * 0.36 }, gap = 5 * Math.max(0.7, s)
    const tiles = range(6).map((row) => { const f = (row + 1) / 6, a = left + hip - (hip + over) * f, b = right - hip + (hip + over) * f, step = Math.max(5, 15 * s); return `M${n(a)} ${n(ridge + (top - ridge) * f)}` + `q${n(step / 2)} ${n(step / 2)} ${n(step)} 0`.repeat(Math.floor((b - a) / step)) }).join('')
    const art = (
      <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {!far && sky(h * 0.72)}{!far && land(ground)}
        <g strokeLinejoin="round" stroke={t.ink}>
          {[0.2, 0.74].map((f, i) => (
            <g key={f} transform={`translate(${n(left + width * f)} ${n(ridge + 4 * s)}) scale(${s.toFixed(2)})`} strokeWidth="1.8">
              <path d="M0 0v-58h34v58z" fill={mix(wall, t.ink, 0.15)} /><path d="M-5 -58h44v-10h-44z" fill={roof} />{!i && wide && <path d="M17 -72q-18 -26 0 -46t0 -50" fill="none" opacity="0.6" strokeLinecap="round" />}
            </g>
          ))}
          <path d={`M${n(left)} ${n(top)}H${n(right)}V${n(ground)}H${n(left)}Z`} fill={wall} strokeWidth={n(2 * thin)} />
          {/* The side away from the last light is ruled closer. */}
          <path d={range(Math.floor((ground - top) / gap)).map((i) => `M${n(right - width * (0.028 + ((i * 37) % 23) * 0.0022))} ${n(top + i * gap)}H${n(right)}`).join('')} stroke={shade} strokeWidth="0.9" />
          <path d={`M${n(left + hip)} ${n(ridge)}H${n(right - hip)}L${n(right + over)} ${n(top)}H${n(left - over)}Z`} fill={roof} strokeWidth={n(2 * thin)} /><path d={tiles} fill="none" stroke={mix(roof, t.ink, 0.55)} strokeWidth={n(Math.max(0.5, 1.1 * s))} />
          <path d={`M${n(left - over)} ${n(top)}H${n(right + over)}v${n(9 * s)}H${n(left - over)}Z`} fill={pale} strokeWidth="1.3" />
          {!far && <>
            {/* Brackets under the eaves, dressed stones at the corners, and a band between the storeys. */}
            {range(cols * 4 + 1).map((i) => <path key={i} d={`M${n(left + (width * i) / (cols * 4) - 3 * s)} ${n(top + 9 * s)}h${n(6 * s)}v${n(7 * s)}q${n(-3 * s)} ${n(6 * s)} ${n(-6 * s)} 0z`} fill={pale} strokeWidth="1" />)}
            {[0, 1].map((end) => range(Math.floor((bottom - top) / (17 * s))).map((i) => { const q = (i % 2 ? 17 : 26) * s, y0 = top + (i + 0.2) * 17 * s + 8 * s; return y0 + 15 * s > bottom ? null : <path key={end + '' + i} d={`M${n(end ? right - q : left)} ${n(y0)}h${n(q)}v${n(15 * s)}h${n(-q)}z`} fill={pale} strokeWidth="0.9" /> }))}
            <path d={`M${n(door.x - 12 * s)} ${n(ground)}v${n(-5 * s)}h${n(door.w + 24 * s)}v${n(5 * s)}z`} fill={pale} strokeWidth="1.2" />
            <g strokeWidth="1.4"><path d={`M${n(door.x + door.w + 22 * s)} ${n(bottom + plinth * 0.2)}v${n(9 * s)}`} /><path d={`M${n(door.x + door.w + 15 * s)} ${n(bottom + plinth * 0.2 + 9 * s)}h${n(14 * s)}l${n(-3 * s)} ${n(19 * s)}h${n(-8 * s)}z`} fill={t.lamp} /></g>
          </>}
          <path d={`M${n(left)} ${n(bottom)}H${n(right)}V${n(ground)}H${n(left)}Z`} fill={plain ? wall : mix(wall, t.ink, 0.2)} strokeWidth="1.3" /><path d={range(3).map((i) => `M${n(left)} ${n(bottom + (plinth * (i + 1)) / 4)}H${n(right)}`).join('')} stroke={shade} strokeWidth="0.9" />
          <path d={`M${n(door.x)} ${n(ground)}V${n(bottom + plinth * 0.3)}q${n(door.w / 2)} ${n(-plinth * 0.36)} ${n(door.w)} 0V${n(ground)}Z`} fill={wood} strokeWidth="1.5" /><path d={`M${n(door.x + door.w / 2)} ${n(ground)}V${n(bottom + plinth * 0.13)}M${n(door.x + door.w * 0.42)} ${n(ground - plinth * 0.4)}v${n(plinth * 0.12)}`} strokeWidth="1.5" />
        </g>
        {r.panes.map((p, i) => windowAt(p, boxes[i], s, wood, !!far))}
        {!far && r.panes.map((p, i) => <text key={p.part.key} x={n(boxes[i].x + boxes[i].w / 2)} y={n(sills[Math.floor(i / cols)] + ch * 0.125)} textAnchor="middle" fontSize={n(Math.max(wide ? 11.5 : 12, Math.min(15, ch * 0.075)))} letterSpacing="0.08em" className="wr-engraved" fill={t.ink}>{p.part.short}</text>)}
        {!far && wide && tree(left - cw * 0.45, ground, s * 1.05, true)}{!far && wide && tree(Math.min(w - 24, right + cw * 0.3), ground, s * 0.8, false)}
        <TheLine t={t} d={houseLine({ w, h }, ends, { left: left - 5 * s, right: right + 5 * s, sills, ground: ground - 1, bend: Math.max(3, 9 * s) })} />
      </svg>
    )
    return { art, boxes }
  }

  /** Exhibition: a long house in hairlines, and the photographs as large as the wall allows. */
  function facade() {
    const cols = total <= 4 ? total : wide ? Math.ceil(total / Math.min(2, Math.ceil(total / 8))) : Math.max(3, Math.ceil(total / 5)), rows = Math.ceil(total / cols)
    const left = w * (wide ? 0.06 : 0.05), right = w - left, gap = w * (wide ? 0.014 : 0.02), cw = (right - left - gap * (cols + 1)) / cols, roof = h * (wide ? 0.2 : 0.23), ground = h * 0.9, ch = (ground - 10 - roof) / rows, label = wide ? 46 : 22, tall = Math.min(ch - label - gap, cw * 1.62)
    const boxes = r.panes.map((_, i): Box => ({ x: left + gap + (i % cols) * (cw + gap), y: roof + gap + Math.floor(i / cols) * ch + (ch - label - gap - tall) / 2, w: cw, h: tall }))
    const sills = range(rows).map((i) => boxes[i * cols].y + tall + 5)
    const art = (
      <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <path d={`M${n(left)} ${n(ground)}V${n(roof)}M${n(right)} ${n(ground)}V${n(roof)}M${n(left - 14)} ${n(roof)}H${n(right + 14)}L${n(right - w * 0.1)} ${n(roof - h * 0.045)}H${n(left + w * 0.1)}ZM${n(right - w * 0.2)} ${n(roof - h * 0.045)}v${n(-h * 0.04)}h${n(h * 0.03)}v${n(h * 0.04)}`} stroke={t.ink} strokeWidth="1.1" fill="none" />
        {r.panes.map((p, i) => {
          const b = boxes[i], y = sills[Math.floor(i / cols)], frame = opening(b, 0)
          return (
            <g key={p.part.key}>
              {p.moment ? inside(p, b, 0) : <path d={frame} fill={p.state === 'closed' ? t.sheet : 'none'} />}
              {p.state === 'closed' && <path d={range(Math.floor(b.h / 8) - 1).map((k) => `M${n(b.x + 6)} ${n(b.y + 8 * (k + 1))}H${n(b.x + b.w - 6)}`).join('') + `M${n(b.x + b.w / 2)} ${n(b.y)}v${n(b.h)}`} stroke={mix(t.ground, t.ink, 0.34)} strokeWidth="0.8" />}
              <path d={frame} fill="none" stroke={t.ink} strokeWidth="1.1" strokeDasharray={p.state === 'ahead' ? '3 5' : undefined} />
              <text x={n(b.x)} y={n(y + (wide ? 18 : 13))} fontSize={wide ? 12.5 : 11.5} fontWeight="600" fill={t.ink}>{p.part.short}</text>
              {wide && !lamps && p.moment?.caption && <text x={n(b.x)} y={n(y + 34)} fontSize="12" fill={t.quiet}>{fit(p.moment.caption, b.w / 5.9)}</text>}
            </g>
          )
        })}
        <TheLine t={t} d={houseLine({ w, h }, ends, { left, right, sills, ground, bend: 8 })} />
      </svg>
    )
    return { art, boxes }
  }

  /** Few pictures: each is given the wall, and the house stands far off with its few lamps lit. */
  function apart() {
    const ground = h * (wide ? 0.86 : 0.9), width = Math.min(w * (wide ? 0.2 : 0.42), h * 0.36), x = w - width - w * 0.1, distant = house({ x, y: ground, width })
    const area = wide ? { x: w * 0.07, y: h * 0.33, w: x - w * 0.15, h: h * 0.42 } : { x: w * 0.09, y: h * 0.215, w: w * 0.82, h: h * 0.22 }, gap = Math.max(34, area.w * 0.05)
    const each = Math.min((area.w - gap * Math.max(0, lit.length - 1)) / Math.max(1, lit.length), area.h * (plain ? 1.5 : 0.8)), arch = plain ? 0 : area.h * 0.1, boxes = [...distant.boxes]
    const frames = lit.map((pane, i) => { const index = r.panes.indexOf(pane), to = distant.boxes[index], b: Box = { x: area.x + i * (each + gap), y: area.y, w: each, h: area.h }; boxes[index] = b; return { pane, b, to } })
    const art = (
      <>
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {!plain && <>{sky(h * 0.72)}{land(ground)}</>}
          {/* From each picture to its own lamp in the far house. */}
          {frames.map(({ pane, b, to }, i) => { const x0 = b.x + b.w / 2, y0 = b.y + b.h + 50 + (lit.length - i) * 9, x1 = wide ? frames[frames.length - 1].b.x + each + 16 : x0; return <path key={pane.part.key} d={`M${n(x0)} ${n(b.y + b.h + 40)}V${n(y0)}H${n(x1)}` + glide(x1, y0, to.x, to.y + to.h / 2, 0.62)} fill="none" stroke={plain ? t.ink : t.lamp} strokeWidth="1.6" strokeDasharray="0.1 6" strokeLinecap="round" /> })}
        </svg>
        {distant.art}
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {frames.map(({ pane, b }) => (
            <g key={pane.part.key}>
              <path d={opening({ x: b.x - 9, y: b.y - 9, w: b.w + 18, h: b.h + 18 }, arch)} fill={plain ? t.sheet : t.lamp} stroke={t.ink} strokeWidth={plain ? 1 : 2} />{inside(pane, b, arch)}<path d={opening(b, arch)} fill="none" stroke={t.ink} strokeWidth={plain ? 1 : 1.6} />
              <text x={n(b.x + (plain ? 0 : b.w / 2))} y={n(b.y + b.h + 29)} textAnchor={plain ? 'start' : 'middle'} fontSize={wide ? 16 : 12} fill={wide && !plain ? t.onEarth : t.ink} className={plain ? undefined : 'wr-hand'}>{pane.part.label.replace(/ \d{4}$/, '')}</text>
            </g>
          ))}
        </svg>
      </>
    )
    return { art, boxes }
  }

  const some = lit.length === total ? 'All of them are' : (numberWords[lit.length] ?? String(lit.length)) + (lit.length === 1 ? ' is' : ' are')
  return (
    <Chapter
      id="moments" t={t} width={w} view={w} page={page} words={words} height={h} grain={false} seed={r.seed + 1} className={(quiet ? 'wr-sparse ' : '') + (wide ? '' : 'wr-tall')} title={title || 'The Moments I Kept'} drawn="The house, the sky and the trees are drawn, not recorded."
      lead={<p>One house, with a window for each {unit}. {lit.length ? some + ' lit. Open one to look inside.' : 'Nothing was chosen this time, and the house is quiet.'}</p>}
      legend={<>
        <p>A lit window holds one photograph or keepsake from that {unit}. Atlas suggests favourites first, then pictures you gave a caption, then the earliest. It does not suggest hidden photographs or those connected to somebody.</p>
        <p>Closed shutters mean nothing was chosen for that {unit}.{r.panes.some((p) => p.state === 'ahead') ? ' Bare frames are still to come.' : ''} The house, its colours, the light and the trees are decoration.</p>
        <ul>{r.panes.map((p) => <li key={p.part.key}>{p.part.label}: {p.moment ? nameOf(p.moment) + ', ' + dayText(p.moment.date) : p.state === 'ahead' ? 'still to come' : 'nothing chosen'}</li>)}</ul>
      </>}
      art={layout.art}
    >
      <div className="wr-panes">
        {!page && r.panes.map((p, i) => p.moment && <button key={p.part.key} type="button" style={{ left: layout.boxes[i].x, top: layout.boxes[i].y, width: layout.boxes[i].w, height: layout.boxes[i].h }} onClick={() => { show(p); dialog.current?.showModal() }} aria-label={`${p.part.label}: ${nameOf(p.moment)}. Open it`} />)}
      </div>
      <dialog ref={dialog} className="wr-inside" aria-label={open?.part.label} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        {open && moment && (
          <div>
            {moment.type === 'keepsake' ? <div className="wr-kept"><Scene name={moment.scene === 'None' ? 'Hills' : moment.scene} art={moment.art} /></div> : picture ? <img src={picture.url} alt={moment.caption || 'Photograph of ' + dayText(moment.date)} /> : <p>This photograph cannot be shown.</p>}
            <h3>{nameOf(moment)}</h3>
            <p>{dayText(moment.date)}</p>
            <p className="wr-why">{moment.reason}{open.others ? ` ${open.others === 1 ? 'One other' : open.others.toLocaleString('en-IN') + ' others'} could take its place.` : ''}</p>
            <p className="wr-inside-links"><Link to={moment.type === 'photograph' ? '/atlas/memories/photo/' + encodeURIComponent(moment.id) : keepsakePath(moment.id)}>Open the record</Link><button type="button" onClick={() => dialog.current?.close()}>Close</button></p>
          </div>
        )}
      </dialog>
    </Chapter>
  )
}
