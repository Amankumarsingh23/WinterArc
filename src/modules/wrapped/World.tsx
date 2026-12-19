import { land } from '../explorer/land'
import { mix, numbers, range } from '../keepsakes/lines'
import { glide, n } from './line'
import { figureOf } from './model'
import { amountOf, broad, Chapter, dayText, fit, lang, polar, rest, TheLine, Things, Told, type Box, type ChapterProps } from './parts'
import type { Visit } from './rooms'
import { atMost, pack, panels, titleOf, type Rect } from './walls'

/** Chapter 5. An engraved sheet map with a pin for each place, and a stamp for each of them, stuck on by hand. */
export function World({ r, t, w: view, h, ends, rendition = 'auto', title, words, page }: ChapterProps) {
  const { visits } = r.rooms, wide = view > h * 1.05, sizes = panels('world', r, view, h, page, rendition), w = sizes.reduce((a, b) => a + b, 0), shown = visits.slice(0, atMost(r, 'visits', page)), next = numbers(r.seed + 81)
  const pinned = shown.flatMap((v, i) => (v.latitude !== undefined && v.longitude !== undefined ? [{ v, i, gx: (v.longitude + 180) * 10, gy: (90 - v.latitude) * 10 }] : [])), mapped = rendition !== 'stamps' && pinned.length > 0, two = mapped && !wide, phone = !wide && !page
  const sheet: Rect = two ? { x: 0, y: 0, w: view, h } : { x: 0, y: 0, w, h }
  // Where the pins must fall: clear of the title and of the stamps.
  const clear: Rect = two ? { x: view * 0.12, y: h * 0.3, w: view * 0.76, h: h * 0.5 } : { x: w * 0.42, y: h * 0.13, w: w * 0.5, h: h * 0.4 }
  const xs = pinned.map((p) => p.gx), ys = pinned.map((p) => p.gy), box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
  // The coast is drawn at a world scale, so a single place is never shown closer than it can honestly be.
  const zoom = Math.min(clear.w / Math.max(box.w, 150), clear.h / Math.max(box.h, 110)), ox = clear.x + clear.w / 2 - (box.x + box.w / 2) * zoom, oy = clear.y + clear.h / 2 - (box.y + box.h / 2) * zoom
  const at = (gx: number, gy: number) => [ox + gx * zoom, oy + gy * zoom] as const
  const sea = t.plain ? t.ground : t.dark ? mix(t.ground, t.seasons.Winter, 0.22) : mix(t.ground, t.seasons.Winter, 0.2), ground = t.plain ? t.sheet : t.dark ? mix(t.ground, t.ink, 0.16) : mix(t.sheet, t.lamp, 0.1), id = 'wr-map-' + r.seed
  const step = [100, 50, 20, 10].find((s) => s * zoom < Math.min(sheet.w, sheet.h) * 0.36) ?? 10

  const pin = readableOn(t.line)
  const map = () => (
    <g>
      <clipPath id={id}><rect x={n(sheet.x)} y={n(sheet.y)} width={n(sheet.w)} height={n(sheet.h)} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={n(sheet.x)} y={n(sheet.y)} width={n(sheet.w)} height={n(sheet.h)} fill={sea} />
        {/* Water lines: the same coast drawn again and again, as an engraver shades a sea. */}
        <g transform={`translate(${n(ox)} ${n(oy)}) scale(${zoom.toFixed(4)})`} strokeLinejoin="round">
          {!t.plain && range(6).map((i) => 6 - i).map((i) => <g key={i}><path d={land} fill="none" stroke={mix(sea, t.ink, 0.55 - i * 0.065)} strokeWidth={n(((i * 9 + 1.6) * 2) / zoom)} /><path d={land} fill="none" stroke={sea} strokeWidth={n((i * 9 * 2) / zoom)} /></g>)}
          <path d={land} fillRule="evenodd" fill={ground} stroke={t.ink} strokeWidth={(1.4 / zoom).toFixed(3)} />
        </g>
        <path d={range(Math.ceil(3600 / step) + 1).map((i) => { const x = at(i * step, 0)[0]; return x < sheet.x || x > sheet.x + sheet.w ? '' : `M${n(x)} ${n(sheet.y)}V${n(sheet.h)}` }).join('') + range(Math.ceil(1800 / step) + 1).map((i) => { const y = at(0, i * step)[1]; return y < sheet.y || y > sheet.h ? '' : `M${n(sheet.x)} ${n(y)}H${n(sheet.x + sheet.w)}` }).join('')} stroke={t.ink} strokeWidth="0.6" opacity="0.28" strokeDasharray="2 5" />
      </g>
      {(() => {
        const cx = two ? view * 0.84 : w * 0.95, cy = two ? h * 0.85 : h * 0.14, q = Math.min(view, h) * (two ? 0.07 : 0.055)
        return <g stroke={t.ink} strokeWidth="1">{range(8).map((i) => { const a = i / 8, tip = polar(cx, cy, i % 2 ? q * 0.55 : q, a).map(n).join(' '); return <g key={i}><path d={`M${n(cx)} ${n(cy)}L${polar(cx, cy, q * 0.2, a - 1 / 16).map(n).join(' ')}L${tip}Z`} fill={t.sheet} /><path d={`M${n(cx)} ${n(cy)}L${polar(cx, cy, q * 0.2, a + 1 / 16).map(n).join(' ')}L${tip}Z`} fill={t.ink} /></g> })}<text x={n(cx)} y={n(cy - q - 5)} textAnchor="middle" stroke="none" fill={t.ink} fontSize="12" className="wr-engraved">N</text></g>
      })()}
      {labels().map(({ i, x, y, tx, ty }) => (
        <g key={i}>
          {(tx !== x || ty !== y) && <path d={`M${n(x)} ${n(y)}L${n(tx)} ${n(ty)}`} stroke={t.ink} strokeWidth="1" />}
          <circle className="wr-pin" cx={n(x)} cy={n(y)} r="3" fill={t.ink} /><circle cx={n(tx)} cy={n(ty)} r="11.5" fill={t.line} stroke={t.sheet} strokeWidth="1.6" /><text x={n(tx)} y={n(ty)} dy="0.35em" textAnchor="middle" fontSize="12" fontWeight="700" className="wr-type" fill={pin}>{i + 1}</text>
        </g>
      ))}
    </g>
  )
  /** Numbered pins. Two places close together are pulled apart and keep a short leader to the true spot. */
  function labels() {
    const marks = pinned.map(({ i, gx, gy }) => { const [x, y] = at(gx, gy); return { i, x, y, tx: x, ty: y } })
    for (let k = 0; k < 80; k++) for (let a = 0; a < marks.length; a++) for (let b = a + 1; b < marks.length; b++) {
      const p = marks[a], q = marks[b], dx = q.tx - p.tx || 0.3, dy = q.ty - p.ty || 0.2, l = Math.hypot(dx, dy)
      if (l < 26) { const push = (26 - l) / l / 2; p.tx -= dx * push; p.ty -= dy * push; q.tx += dx * push; q.ty += dy * push }
    }
    return marks
  }

  const album: Rect = two ? { x: view + (page ? view * 0.1 : 22), y: h * (page ? 0.16 : 0.13), w: w - view - (page ? view * 0.2 : 44), h: h * (page ? 0.68 : 0.72) } : mapped ? { x: w * 0.065, y: h * 0.63, w: w * 0.87, h: h * 0.265 } : wide ? { x: w * 0.4, y: h * 0.14, w: w * 0.53, h: h * 0.7 } : { x: page ? view * 0.1 : 22, y: h * (page ? 0.22 : 0.22), w: w - (page ? view * 0.2 : 44), h: h * 0.62 }
  const { boxes } = pack(shown.length, album, 0.8, phone ? 14 : 22, mapped && wide ? h * 0.2 : phone ? 150 : h * 0.26)
  const stuck = boxes.map((b): Box => ({ ...b, turn: Number(((next() - 0.5) * 6).toFixed(1)) }))
  return (
    <Chapter
      id="world" t={t} width={w} view={view} height={h} page={page} seed={r.seed + 5} grain={!mapped} words={words} className={(wide ? '' : 'wr-tall ') + (mapped ? 'wr-mapped' : '')} title={title || titleOf('world', r)} drawn={mapped ? 'The water lines, the compass and the pictures on the stamps are drawn, not recorded.' : 'The pictures on the stamps are drawn, not recorded.'}
      lead={<p>{amountOf(figureOf(r, 'explorer.places') ?? visits.length, 'visit')}, {visits.length === 1 ? 'and one stamp' : 'with a stamp for each'}.</p>}
      legend={<>
        <p>One stamp for each place you recorded as visited in these dates, in order.{mapped ? ' A numbered pin shows where it is, when you recorded a position.' : ''} No route is drawn, because none was recorded. The red line is decoration.</p>
        {mapped && visits.some((v) => v.latitude === undefined) && <p>Some places have a stamp and no pin. They have no recorded position, or you marked them as a home.</p>}
        <p>The ornament on a stamp says nothing about the place.{mapped ? ' The coast is coarse, and is meant to be looked at and not to navigate by.' : ''}</p>
        {visits.length > shown.length && <p>{rest(visits.length, shown.length, 'stamps')}</p>}
        <Told items={visits} say={(v) => `${v.title}${v.where ? ', ' + v.where : ''}, ${dayText(v.date)}`} />
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {mapped && map()}
          <TheLine t={t} d={`M0 ${n(ends.enter * h)}` + (mapped && wide ? glide(0, ends.enter * h, w * 0.1, h * 0.6, 0.6) + `H${n(w * 0.86)}` + glide(w * 0.86, h * 0.6, w, ends.leave * h, 0.6) : (two ? glide(0, ends.enter * h, view * 0.07, h * 0.905) + `H${n(view * 0.9)}` + glide(view * 0.9, h * 0.905, album.x, album.y + album.h + h * 0.025) : glide(0, ends.enter * h, album.x, album.y + album.h + h * 0.025, 0.6)) + `H${n(album.x + album.w)}` + glide(album.x + album.w, album.y + album.h + h * 0.025, w, ends.leave * h, 0.6))} />
          {shown.map((v, i) => <Stamp key={v.key} v={v} b={stuck[i]} i={i} numbered={mapped && v.latitude !== undefined} seed={r.seed + 900 + i * 53} paper={t.plain && t.dark ? mix(t.ink, t.ground, 0.06) : '#fbf5e6'} inks={t.plain && !t.dark ? ['#1b1b1b'] : [t.seasons.Winter, t.seasons.Autumn, t.seasons.Monsoon, t.seasons.Spring].map((c) => readableOnPaper(c))} shade={t.dark ? '#000000' : t.ink} long={r.span.days > 370} caps={broad(t)} />)}
        </svg>
      }
    >
      <Things page={page} label="Places" items={shown} boxes={stuck} facts={(v: Visit) => [['Where', v.where || 'Not recorded'], ['Visited', dayText(v.date)]]} />
    </Chapter>
  )
}
const readableOn = (c: string) => (parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 140 ? '#1b1b1b' : '#ffffff')
/** Season colours are chosen against the wall. On the pale paper of a stamp a light one is darkened. */
const readableOnPaper = (c: string) => (readableOn(c) === '#ffffff' ? c : mix(c, '#1b1b1b', 0.45))

/** A perforated stamp with a turned rosette, no two alike. */
function Stamp({ v, b, i, numbered, seed, paper, inks, shade, long, caps }: { caps: number;  v: Visit; b: Box; i: number; numbered: boolean; seed: number; paper: string; inks: string[]; shade: string; long: boolean }) {
  const next = numbers(seed), ink = inks[Math.floor(next() * inks.length)], teeth = 11, q = b.w / (teeth * 2 + 1), down = Math.round(b.h / (q * 2)), dq = b.h / (down * 2 + 1), bite = q * 0.72, fs = Math.max(8.5, Math.min(15, b.w * 0.105))
  const side = (count: number, step: string, arc: string) => step + range(count).map(() => arc + step).join('')
  const outline = `M0 0${side(teeth, `h${n(q)}`, `a${n(bite)} ${n(bite)} 0 0 0 ${n(q)} 0`)}${side(down, `v${n(dq)}`, `a${n(bite)} ${n(bite)} 0 0 0 0 ${n(dq)}`)}${side(teeth, `h${n(-q)}`, `a${n(bite)} ${n(bite)} 0 0 0 ${n(-q)} 0`)}${side(down, `v${n(-dq)}`, `a${n(bite)} ${n(bite)} 0 0 0 0 ${n(-dq)}`)}Z`
  const cx = b.w / 2, cy = b.h * 0.42, big = b.w * 0.3, lobes = 5 + Math.floor(next() * 8), deep = 0.16 + next() * 0.3, turns = 2 + Math.floor(next() * 3)
  // A guilloche, as it is turned on a lathe for banknotes.
  const rosette = (f: number, twist: number) => range(121).map((k) => (k ? 'L' : 'M') + polar(cx, cy, big * f * (1 - deep + deep * Math.cos((k / 120) * Math.PI * 2 * lobes)), k / 120 + twist).map((x) => x.toFixed(1)).join(' ')).join('') + 'Z'
  return (
    <g transform={`rotate(${b.turn ?? 0} ${n(b.x + b.w / 2)} ${n(b.y + b.h / 2)}) translate(${n(b.x)} ${n(b.y)})`}>
      <path d={outline} fill={shade} opacity="0.28" transform="translate(2.5 3.5)" /><path d={outline} fill={paper} stroke={shade} strokeOpacity="0.35" strokeWidth="0.7" />
      <rect x={n(b.w * 0.085)} y={n(b.h * 0.07)} width={n(b.w * 0.83)} height={n(b.h * 0.86)} fill="none" stroke={ink} strokeWidth="1.3" />
      <g fill="none" stroke={ink} strokeWidth={b.w > 90 ? 0.9 : 0.7}>{range(turns * 3).map((k) => <path key={k} d={rosette(1.06 - k * (0.9 / (turns * 3)), (k * 0.5) / lobes / turns)} />)}</g>
      <rect x={n(b.w * 0.085)} y={n(b.h * 0.725)} width={n(b.w * 0.83)} height={n(b.h * 0.205)} fill={ink} />
      <text x={n(cx)} y={n(b.h * 0.725 + fs * 1.1)} textAnchor="middle" lang={lang(v.title)} fontSize={n(fs)} className="wr-display" fill="#fbf5e6">{fit(v.title, (b.w * 0.8) / (fs * 0.52 * caps))}</text>
      <text x={n(cx)} y={n(b.h * 0.725 + fs * 2.1)} textAnchor="middle" fontSize={n(Math.max(8, fs * 0.76))} className="wr-type" fill="#fbf5e6">{dayText(v.date, 'short', long)}</text>
      {numbered && <text x={n(b.w * 0.13)} y={n(b.h * 0.07 + fs * 1.15)} fontSize={n(fs * 1.05)} fontWeight="700" className="wr-type" fill={ink}>{i + 1}</text>}
    </g>
  )
}
