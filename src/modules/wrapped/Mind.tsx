import { mix, numbers, range } from '../keepsakes/lines'
import { glide, houseLine, n } from './line'
import { figureOf } from './model'
import { amountOf, broad, Chapter, dayText, fit, lang, lines, polar, rest, TheLine, Things, Told, type Box, type ChapterProps } from './parts'
import type { Book, Star } from './rooms'
import { contrast, type Tones } from './style'
import { atMost, pack, panels, titleOf, type Rect } from './walls'

/** Chapter 2. A linocut: one spine for each finished book. Then a star chart: one star for each concept studied. */
const standard = 300
const on = (fill: string, t: Tones) => [t.sheet, t.ink, '#f6ead2', '#1b1b1b'].reduce((a, b) => (contrast(b, fill) > contrast(a, fill) ? b : a))

export function Mind({ r, t, w: view, h, ends, rendition = 'auto', title, words, page }: ChapterProps) {
  const { books, stars } = r.rooms, wide = view > h * 1.05, sizes = panels('mind', r, view, h, page, rendition), w = sizes.reduce((a, b) => a + b, 0)
  const first = books.length ? sizes[0] : 0, shown = books.slice(0, atMost(r, 'books', page)), sky = chart(stars, atMost(r, 'stars', page), r.seed)
  const block = t.plain ? t.sheet : t.dark ? mix(t.ground, '#000000', 0.5) : mix(t.ink, t.ground, 0.07), carve = t.plain ? t.ink : mix(block, t.ground, 0.8)
  const inks = [t.seasons.Autumn, t.sheet, t.seasons.Monsoon, t.lamp, t.seasons.Winter, t.seasons.Spring]
  const area: Rect = wide ? { x: view * 0.37, y: h * 0.1, w: first - view * 0.44, h: h * 0.74 } : page ? { x: view * 0.1, y: h * 0.25, w: first - view * 0.2, h: h * 0.63 } : { x: 22, y: h * 0.235, w: first - 44, h: h * 0.6 }
  const out = (stars.length ? 0.8 : ends.leave) * h
  const set = rendition === 'stack' ? piles() : rendition === 'covers' ? spread() : shelves()

  /** Spines in rows. Thickness follows the recorded pages, between a thin and a thick limit. */
  function shelves() {
    const count = shown.length, calm = count <= (wide ? 9 : 5), box = calm ? { ...area, y: area.y + area.h * (wide ? 0.16 : 0.04), h: area.h * (wide ? 0.72 : page ? 0.62 : 0.82) } : area, most = Math.max(2, Math.floor(area.h / 105))
    const bulk = shown.reduce((a, b) => a + Math.max(17, Math.min(96, 14 + (b.pages ?? standard) * 0.1)), 0), room = (r: number) => ((box.w - 52) * 0.92 * r) / ((bulk * box.h) / r / 250 + 2 * count)
    // The fewest shelves on which the books stand at about their right thickness.
    const rows = calm ? 1 : (range(most).map((i) => i + 1).slice(1).find((r) => room(r) >= 0.9) ?? most), rh = box.h / rows, pad = Math.min(26, box.w * 0.05), s = rh / 250, next = numbers(r.seed + 21)
    const thick = shown.map((b) => Math.max(17, Math.min(96, 14 + (b.pages ?? standard) * 0.1)) * s), sum = thick.reduce((a, b) => a + b + 2, 0), each = (box.w - pad * 2) * 0.92, k = Math.min(calm ? 1.5 : 1.25, (each * rows) / sum)
    const floor = (i: number) => box.y + rh * (i + 1) - rh * 0.09, at = range(rows).map(() => box.x + pad)
    let gone = 0
    const boxes = shown.map((_, i): Box => {
      const bw = thick[i] * k, row = Math.min(rows - 1, Math.floor((gone + bw / 2) / Math.max(1, (sum * k) / rows))), bh = rh * (0.6 + next() * 0.22), x = at[row]
      gone += bw + 2
      at[row] += bw + 2
      return { x, y: floor(row) - bh, w: bw, h: bh }
    })
    const art = (
      <>
        <Block box={box} fill={block} carve={carve} plain={t.plain} seed={r.seed} rows={rows} />
        {boxes.map((b, i) => <Spine key={shown[i].key} book={shown[i]} b={b} fill={t.plain ? (i % 5 === r.seed % 5 ? t.ink : t.ground) : inks[(i * 5 + Math.floor(i / 6) + r.seed) % inks.length]} t={t} edge={t.plain ? t.ink : block} kind={(i * 7 + r.seed) % 4} />)}
        {/* A plant keeps the rest of a short shelf company. */}
        {range(rows).map((i) => box.x + box.w - at[i] > box.w * 0.3 && <Plant key={i} x={box.x + box.w - pad - rh * 0.22} y={floor(i)} s={rh / 250} ink={carve} pot={t.plain ? t.ground : inks[(r.seed + i) % 4]} />)}
      </>
    )
    return { art, boxes, line: houseLine({ w: first, h }, { enter: ends.enter, leave: out / h }, { left: box.x - 5, right: box.x + box.w + 5, sills: range(rows).map((i) => floor(i) + 2.5), ground: box.y + box.h + 9, bend: 8 }) }
  }
  /** The same books lying down, so that every title can be read without turning the head. */
  function piles() {
    const each = wide ? 9 : 8, count = Math.ceil(shown.length / each), next = numbers(r.seed + 22), cw = area.w / Math.max(count, wide ? 2 : 1), bh = Math.min(area.h / (each + 0.6), h * 0.085), base = area.y + area.h * 0.97
    const boxes = shown.map((_, i): Box => { const bw = cw * (0.62 + next() * 0.26), y = base - bh * ((i % each) + 1); return { x: area.x + Math.floor(i / each) * cw + (cw - bw) * (0.3 + next() * 0.4) * (count > 1 ? 1 : 0.5), y, w: bw, h: bh - 2 } })
    const art = boxes.map((b, i) => {
      const fill = t.plain ? (i % 5 === 2 ? t.ink : t.sheet) : inks[(i * 5 + r.seed) % inks.length], ink = on(fill, t), fs = Math.max(10, Math.min(21, b.h * 0.42))
      return <g key={shown[i].key}><path d={`M${n(b.x)} ${n(b.y)}H${n(b.x + b.w)}V${n(b.y + b.h)}H${n(b.x)}Z`} fill={fill} stroke={t.plain ? t.ink : block} strokeWidth={t.plain ? 1 : 2.4} /><path d={`M${n(b.x + 9)} ${n(b.y)}v${n(b.h)}M${n(b.x + b.w - 9)} ${n(b.y)}v${n(b.h)}`} stroke={ink} strokeWidth="1.6" opacity="0.7" /><text x={n(b.x + 20)} y={n(b.y + b.h / 2 + fs * 0.35)} fontSize={n(fs)} className="wr-hand" fill={ink}>{fit(shown[i].title, (b.w - 40) / (fs * 0.49))}</text></g>
    })
    return { art, boxes, line: `M0 ${n(ends.enter * h)}${glide(0, ends.enter * h, area.x - 10, base + 2)}H${n(area.x + area.w)}${glide(area.x + area.w, base + 2, first, out)}` }
  }
  /** Front covers with a cut ornament. None of them is the real cover, and the legend says so. */
  function spread() {
    const { boxes } = pack(shown.length, area, 0.68, 18, h * 0.3), next = numbers(r.seed + 23)
    const art = boxes.map((b, i) => {
      const fill = t.plain ? t.sheet : inks[(i * 5 + r.seed) % inks.length], ink = on(fill, t), fs = Math.max(9.5, b.w * 0.105), title = lines(shown[i].title, b.w / (fs * 0.56 * broad(t)), 4), cy = b.y + b.h * 0.68, q = b.w * 0.23, petals = 5 + Math.floor(next() * 6), long = 0.55 + next() * 0.4
      return (
        <g key={shown[i].key}>
          <rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} fill={fill} stroke={t.plain ? t.ink : block} strokeWidth={t.plain ? 1 : 2.4} />
          {title.map((l, j) => <text key={j} x={n(b.x + b.w * 0.1)} y={n(b.y + b.h * 0.13 + j * fs * 1.2)} fontSize={n(fs)} fill={ink} className="wr-display">{l}</text>)}
          <path d={range(petals).map((p) => { const a = p / petals, spot = (f: number, d: number) => polar(b.x + b.w / 2, cy, q * f, a + d).map(n).join(' '); return `M${n(b.x + b.w / 2)} ${n(cy)}Q${spot(long, -0.07)} ${spot(1.3, 0)}Q${spot(long, 0.07)} ${n(b.x + b.w / 2)} ${n(cy)}` }).join('')} fill="none" stroke={ink} strokeWidth="1.8" />
        </g>
      )
    })
    const y = Math.max(...boxes.map((b) => b.y + b.h)) + 14
    return { art, boxes: boxes as Box[], line: `M0 ${n(ends.enter * h)}${glide(0, ends.enter * h, area.x, y)}H${n(area.x + area.w)}${glide(area.x + area.w, y, first, out)}` }
  }

  const R = Math.min(h * (wide ? 0.43 : 0.4), view * (wide ? 0.4 : page ? 0.4 : 0.46)), cx = first + view * (wide ? (books.length ? 0.54 : 0.64) : 0.5), cy = h * (wide ? 0.49 : books.length ? 0.5 : 0.56)
  const bare = t.plain && !t.dark, disc = bare ? t.sheet : t.dark ? mix(t.ground, '#000000', 0.42) : mix(mix(t.ink, '#17212f', 0.6), '#17212f', 0.4), glow = bare ? t.ink : '#f6ead2', scale = R / 100, fs = Math.max(11.5, R * 0.034)
  const marks = sky.stars.map((s) => ({ ...s, px: cx + s.x * scale, py: cy + s.y * scale, q: (2.1 + Math.min(5.2, Math.sqrt(s.star.sessions) * 1.05)) * scale }))
  const where = new Map(marks.map((m) => [m.star.key, m])), ties = marks.flatMap((m) => m.star.joined.flatMap((k) => { const o = where.get(k); return o ? [[m, o] as const] : [] }))
  const heads = sky.domains.map((d) => { const size = Math.max(12, R * 0.04), text = fit(d.name, 22), x = cx + d.x * scale, y = cy + d.y * scale, long = [...text].length * size * 0.78; return { name: d.name, text, size, x, y, box: { x: x - long / 2, y: y - size, w: long, h: size * 1.3 } } })
  const labels = label(marks, fs, { cx, cy, R }, heads.map((d) => d.box), ties)
  const line = books.length ? set.line : `M0 ${n(ends.enter * h)}`, from = books.length ? out : ends.enter * h
  const chartLine = stars.length ? glide(first, from, cx, cy + R + 7) + glide(cx, cy + R + 7, w, ends.leave * h) : ''
  const count = figureOf(r, 'library.books-completed') ?? books.length, studied = figureOf(r, 'skills.concepts') ?? stars.length, unmeasured = books.filter((b) => b.pages === undefined).length
  const partly = [rest(books.length, shown.length, 'books'), rest(stars.length, sky.stars.length, 'stars')].filter(Boolean)
  return (
    <Chapter
      id="mind" t={t} width={w} view={view} height={h} page={page} seed={r.seed + 2} words={words} className={wide ? '' : 'wr-tall'} title={title || titleOf('mind', r)} drawn={books.length ? 'The colours, heights and ornaments of the books are drawn, not recorded.' : 'The places of the stars are drawn, not recorded.'}
      lead={<p>{books.length ? `${amountOf(count, 'book')} finished${stars.length ? ', and ' + amountOf(studied, 'idea') + ' studied' : ''}.` : `${amountOf(studied, 'idea')} studied.`}{page ? '' : books.length ? ' Take one from the shelf.' : ' Each is a star.'}</p>}
      legend={<>
        {!!books.length && <p>One spine for each book finished in these dates. A thicker spine has more recorded pages. Colour and height mean nothing.{unmeasured ? ` ${amountOf(unmeasured, 'book')} without a page count ${unmeasured === 1 ? 'has' : 'have'} the standard thickness and an open band.` : ''} A finished book is not a claim about what stayed with you.</p>}
        {!!stars.length && <p>One star for each concept with a study session in these dates. A larger star had more sessions. A line is a relation you recorded between two concepts. The distance between stars means nothing, and neither does a star without a line.</p>}
        {partly.map((p) => <p key={p}>{p}</p>)}
        <Told items={books} say={(b) => `${b.title}, ${b.author}, finished on ${dayText(b.date)}${b.pages ? ', ' + amountOf(b.pages, 'page') : ', pages not recorded'}`} />
        <Told items={stars} say={(s) => `${s.title} (${s.domain}): ${amountOf(s.sessions, 'session')}`} />
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {!!books.length && set.art}
          {!!stars.length && <>
            <circle cx={n(cx)} cy={n(cy)} r={n(R)} fill={disc} stroke={t.ink} strokeWidth="1.4" />
            <g fill="none" stroke={glow} strokeWidth="0.7" opacity="0.32">
              {[0.28, 0.52, 0.76].map((f) => <circle key={f} cx={n(cx)} cy={n(cy)} r={n(R * f)} strokeDasharray="1 5" />)}
              <path d={range(12).map((i) => `M${polar(cx, cy, R * 0.1, i / 12).map(n).join(' ')}L${polar(cx, cy, R * 0.955, i / 12).map(n).join(' ')}`).join('')} />
            </g>
            <path d={range(180).map((i) => `M${polar(cx, cy, R * 0.955, i / 180).map(n).join(' ')}L${polar(cx, cy, R * (i % 15 ? 0.975 : 0.99), i / 180).map(n).join(' ')}`).join('')} stroke={glow} strokeWidth="0.9" opacity="0.6" />
            {marks.flatMap((m) => m.star.joined.map((k) => { const o = where.get(k); if (!o) return null; const l = Math.hypot(o.px - m.px, o.py - m.py) || 1, a = (m.q + 3) / l, b = 1 - (o.q + 3) / l; return <path key={m.star.key + k} className="wr-joined" d={`M${n(m.px + (o.px - m.px) * a)} ${n(m.py + (o.py - m.py) * a)}L${n(m.px + (o.px - m.px) * b)} ${n(m.py + (o.py - m.py) * b)}`} stroke={bare ? t.line : t.lamp} strokeWidth="1.5" /> }))}
            {marks.map((m, i) => <path key={m.star.key} className="wr-star" d={burst(m.px, m.py, m.q, i % 2 ? 8 : 6)} fill={bare ? t.ink : i % 3 ? '#f6ead2' : t.lamp} />)}
            {heads.map((d) => <text key={d.name} x={n(d.x)} y={n(d.y)} textAnchor="middle" fontSize={n(d.size)} letterSpacing="0.16em" className="wr-engraved" fill={glow} stroke={disc} strokeWidth="4" paintOrder="stroke">{d.text}</text>)}
            {labels.map((l) => <text key={l.key} x={n(l.x)} y={n(l.y)} textAnchor={l.anchor} fontSize={n(fs)} fill={glow} className="wr-hand" stroke={disc} strokeWidth="3" paintOrder="stroke">{l.text}</text>)}
          </>}
          <TheLine t={t} d={line + chartLine} />
        </svg>
      }
    >
      {!!stars.length && !!books.length && <h3 className="wr-second" style={{ left: first + (wide ? view * 0.05 : page ? view * 0.1 : 22) }}>The Constellation of Knowledge<small>{amountOf(stars.length, 'concept')} studied</small></h3>}
      <Things page={page} label="The books" items={shown} boxes={books.length ? set.boxes : []} facts={(b: Book) => [['By', b.author], ['Finished', dayText(b.date)], ['Pages', b.pages ? b.pages.toLocaleString('en-IN') : 'Not recorded'], b.rating !== undefined && ['Your rating', String(b.rating)]]} />
      <Things page={page} label="The concepts" items={marks.map((m) => m.star)} boxes={marks.map((m) => { const q = Math.max(13, m.q); return { x: m.px - q, y: m.py - q, w: q * 2, h: q * 2 } })} facts={(s: Star) => [['Domain', s.domain], ['Study sessions', s.sessions.toLocaleString('en-IN')], ['Recorded relations here', stars.filter((o) => s.joined.includes(o.key) || o.joined.includes(s.key)).map((o) => o.title).join(', ') || 'None']]} />
    </Chapter>
  )
}

/** The printed block, with the marks a gouge leaves around its edge. */
function Block({ box, fill, carve, plain, seed, rows }: { box: Rect; fill: string; carve: string; plain: boolean; seed: number; rows: number }) {
  const next = numbers(seed + 31), { x, y, w, h } = box
  if (plain) return <path d={`M${n(x)} ${n(y)}V${n(y + h + 9)}M${n(x + w)} ${n(y)}V${n(y + h + 9)}`} stroke={carve} strokeWidth="1.1" />
  const jag = (a: number, b: number, across: boolean, at: number) => { const k = Math.max(3, Math.round(Math.abs(b - a) / 34)); return range(k).map((i) => { const p = a + ((b - a) * (i + 1)) / k, q = i === k - 1 ? at : at + (next() - 0.5) * 5; return across ? `L${n(p)} ${n(q)}` : `L${n(q)} ${n(p)}` }).join('') }
  const outline = `M${n(x - 12)} ${n(y - 10)}${jag(x - 12, x + w + 12, true, y - 10)}${jag(y - 10, y + h + 16, false, x + w + 12)}${jag(x + w + 12, x - 12, true, y + h + 16)}${jag(y + h + 16, y - 10, false, x - 12)}Z`
  const rh = h / rows, gouges = range(Math.round((w * rows) / 13)).map((i) => { const row = i % rows, gx = x + next() * (w - 26), gy = y + row * rh + 5 + next() * rh * 0.2, l = 9 + next() * 22; return `M${n(gx)} ${n(gy)}q${n(l / 2)} ${n((next() - 0.5) * 5)} ${n(l)} ${n((next() - 0.5) * 3)}` })
  const sides = range(Math.round(h / 8)).flatMap((i) => [[x - 8, 1], [x + w + 8, -1]].map(([sx, way]) => { const l = 5 + next() * 12; return `M${n(sx)} ${n(y + i * 8)}l${n(l * way)} ${n((next() - 0.5) * 3)}` }))
  return <g><path d={outline} fill={fill} /><path d={gouges.join('') + sides.join('')} stroke={carve} strokeWidth="1.9" strokeLinecap="round" fill="none" opacity="0.85" />{range(rows).map((i) => <path key={i} d={`M${n(x - 4)} ${n(y + rh * (i + 1) - rh * 0.09 + 8)}H${n(x + w + 4)}`} stroke={carve} strokeWidth="2.2" opacity="0.8" />)}</g>
}
function Spine({ book, b, fill, t, edge, kind }: { book: Book; b: Box; fill: string; t: Tones; edge: string; kind: number }) {
  const ink = on(fill, t), fs = Math.min(24, b.w * 0.5, b.h * 0.1), each = 0.52 * broad(t), two = b.w > 36 && book.title.length > (b.h * 0.74) / (fs * each), size = two ? Math.min(fs, b.w * 0.33) : fs, text = size < 8 ? [] : two ? lines(book.title, (b.h * 0.74) / (size * each), 2) : [fit(book.title, (b.h * 0.74) / (size * each))]
  const band = (f: number) => `M${n(b.x + 2)} ${n(b.y + b.h * f)}h${n(b.w - 4)}`
  return (
    <g>
      <path d={`M${n(b.x)} ${n(b.y + b.h)}V${n(b.y + 3)}q${n(b.w / 2)} -5 ${n(b.w)} 0V${n(b.y + b.h)}Z`} fill={fill} stroke={edge} strokeWidth={t.plain ? 1 : 1.6} />
      <path d={kind === 0 ? band(0.07) + band(0.095) + band(0.9) + band(0.925) : kind === 1 ? band(0.06) + band(0.94) : kind === 2 ? band(0.08) + band(0.88) + band(0.905) + band(0.93) : band(0.05) + band(0.9)} stroke={ink} strokeWidth={b.w < 14 ? 1 : 2} />
      {/* An open band: the page count was not recorded. */}
      {book.pages === undefined && <path d={`M${n(b.x + b.w * 0.22)} ${n(b.y + b.h * 0.935)}h${n(b.w * 0.56)}v${n(b.h * 0.036)}h${n(-b.w * 0.56)}z`} fill="none" stroke={ink} strokeWidth="1.2" strokeDasharray="2 2" />}
      {text.map((l, i) => <text key={i} lang={lang(l)} transform={`translate(${n(b.x + b.w / 2 + (text.length - 1) * size * 0.6 - i * size * 1.2)} ${n(b.y + b.h * 0.125)}) rotate(90)`} dy="0.34em" fontSize={n(size)} fill={ink} className="wr-display">{l}</text>)}
    </g>
  )
}
const Plant = ({ x, y, s, ink, pot }: { x: number; y: number; s: number; ink: string; pot: string }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})`} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
    {[[-42, -118, -12], [40, -128, 12], [-18, -150, -5], [20, -158, 5], [-56, -84, -18], [56, -88, 18]].map(([tx, ty, bend]) => <path key={tx} d={`M0 -38Q${bend} -86 ${tx} ${ty}Q${tx * 0.95} -70 0 -38Z`} fill="none" />)}
    <path d="M-26 -40H26L19 0H-19Z" fill={pot} /><path d="M-30 -40H30V-49H-30Z" fill={pot} />
  </g>
)
const burst = (x: number, y: number, q: number, points: number) => range(points * 2).map((i) => (i ? 'L' : 'M') + polar(x, y, i % 2 ? q * 0.4 : q, i / (points * 2)).map(n).join(' ')).join('') + 'Z'

/** Where each star stands, on a disc of radius 100. Concepts of one domain stand together, and none touches another. */
function chart(all: readonly Star[], limit: number, seed: number) {
  const stars = [...all].sort((a, b) => b.sessions - a.sessions || a.key.localeCompare(b.key)).slice(0, limit).sort((a, b) => a.domain.localeCompare(b.domain) || b.sessions - a.sessions || a.key.localeCompare(b.key))
  const names = [...new Set(stars.map((s) => s.domain))], next = numbers(seed + 71), spin = next()
  const homes = names.map((name, i) => { const [x, y] = names.length === 1 ? [0, 0] : polar(0, 0, 52 - (names.length > 5 && i % 2 ? 22 : 0), spin + i / names.length); return { name, x, y } })
  const places = stars.map((star) => { const home = homes.find((d) => d.name === star.domain)!, [x, y] = polar(home.x, home.y, 6 + next() * 20, next()); return { star, x, y, home } })
  const apart = Math.min(24, 130 / Math.sqrt(Math.max(1, stars.length)))
  for (let turn = 0; turn < 240; turn++) {
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
      const a = places[i], b = places[j], dx = b.x - a.x || 0.01, dy = b.y - a.y, l = Math.hypot(dx, dy), least = a.home === b.home ? apart : apart * 1.35
      if (l < least) { const push = ((least - l) / l) * 0.4; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push }
    }
    for (const p of places) { p.x += (p.home.x - p.x) * 0.015; p.y += (p.home.y - p.y) * 0.015; const l = Math.hypot(p.x, p.y); if (l > 84) { p.x *= 84 / l; p.y *= 84 / l } }
  }
  // Each name goes above its own stars.
  const domains = homes.map(({ name }) => { const own = places.filter((p) => p.home.name === name); return { name, x: Math.max(-58, Math.min(58, own.reduce((s, p) => s + p.x, 0) / own.length)), y: Math.max(-86, Math.min(...own.map((p) => p.y)) - 9) } })
  return { stars: places.map(({ star, x, y }) => ({ star, x, y })), domains }
}
/** A name beside its star wherever there is room. The ones that find none are in the list and under the pointer. */
type Mark = { star: Star; px: number; py: number; q: number }
function label(marks: Mark[], fs: number, disc: { cx: number; cy: number; R: number }, heads: readonly Rect[], ties: readonly (readonly [Mark, Mark])[]) {
  const taken: Rect[] = [...heads, ...marks.map((m) => ({ x: m.px - m.q, y: m.py - m.q, w: m.q * 2, h: m.q * 2 }))], out: { key: string; x: number; y: number; anchor: 'start' | 'end' | 'middle'; text: string }[] = []
  const lined = ties.flatMap(([a, b]) => { const many = Math.max(2, Math.ceil(Math.hypot(b.px - a.px, b.py - a.py) / 7)); return range(many - 1).map((i): Rect => ({ x: a.px + ((b.px - a.px) * (i + 1)) / many - 1, y: a.py + ((b.py - a.py) * (i + 1)) / many - 1, w: 2, h: 2 })) })
  const order = [...marks].sort((a, b) => b.star.sessions - a.star.sessions || a.star.key.localeCompare(b.star.key)), placed = new Set<string>()
  // First clear of every relation, and then, for those that found no room, over one.
  for (const clear of [true, false]) for (const m of order) {
    if (placed.has(m.star.key)) continue
    const text = fit(m.star.title, 24), long = [...text].length * fs * 0.5
    for (const [anchor, dx, dy] of [['start', m.q + 5, fs * 0.34], ['end', -m.q - 5, fs * 0.34], ['middle', 0, m.q + fs], ['middle', 0, -m.q - fs * 0.4]] as const) {
      const x = m.px + dx, y = m.py + dy, box = { x: anchor === 'start' ? x : anchor === 'end' ? x - long : x - long / 2, y: y - fs, w: long, h: fs * 1.25 }
      const inside = [box.x, box.x + long].every((c) => Math.hypot(c - disc.cx, y - disc.cy) < disc.R * 0.95)
      if (!inside || (clear ? [...taken, ...lined] : taken).some((o) => box.x < o.x + o.w + 2 && o.x < box.x + box.w + 2 && box.y < o.y + o.h && o.y < box.y + box.h)) continue
      taken.push(box)
      placed.add(m.star.key)
      out.push({ key: m.star.key, x, y, anchor, text })
      break
    }
  }
  return out
}
