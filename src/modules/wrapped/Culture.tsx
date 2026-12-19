import { mix, numbers, range } from '../keepsakes/lines'
import { glide, n } from './line'
import { figureOf } from './model'
import { amountOf, broad, Chapter, dayText, fit, lang, lines, rest, TheLine, Things, Told, type Box, type ChapterProps } from './parts'
import type { Film } from './rooms'
import { contrast } from './style'
import { atMost, pack, panels, titleOf, type Rect } from './walls'

/** Chapter 3. A cinema front in flat printed colours, and one ticket stub for each title seen. */
export function Culture({ r, t, w: view, h, ends, rendition = 'auto', title, words, page }: ChapterProps) {
  const { films } = r.rooms, wide = view > h * 1.05, [w] = panels('culture', r, view, h, page, rendition), shown = films.slice(0, atMost(r, 'films', page)), next = numbers(r.seed + 51)
  const front = rendition === 'auto', phone = !wide && !page, left = wide ? view * 0.065 : page ? view * 0.1 : 22
  // The front stands at the right of the first window, and the stubs are pinned below it along the whole wall.
  const face: Rect = wide ? { x: view * 0.4, y: h * 0.1, w: view * 0.53, h: h * 0.47 } : { x: left + (page ? 60 : 26), y: h * (page ? 0.2 : 0.215), w: view - left * 2 - (page ? 60 : 26), h: h * (page ? 0.36 : 0.31) }
  const under = front ? face.y + face.h + h * 0.045 : h * (wide ? 0.36 : page ? 0.22 : 0.23)
  const field: Rect = { x: left, y: under, w: w - left * 2, h: h * (phone ? 0.895 : 0.885) - under }
  const posters = rendition === 'posters', few = shown.length <= (wide ? 6 : 3), bare = t.plain && !t.dark
  const { boxes } = pack(shown.length, field, posters ? 0.68 : 1.72, posters ? 22 : phone ? 12 : 20, posters ? h * 0.32 : few ? (wide ? 250 : shown.length < 3 ? 300 : 210) : wide ? 190 : 170)
  const placed = boxes.map((b): Box => ({ ...b, y: b.y + (posters || phone ? 0 : (next() - 0.5) * 12), turn: posters ? 0 : Number(((next() - 0.5) * (phone ? 4 : 7)).toFixed(1)) }))
  const night = bare ? t.sheet : t.dark ? mix(t.ground, '#000000', 0.45) : mix(t.ink, t.line, 0.16), hot = bare ? t.sheet : t.line, board = '#fbf3df', letter = '#1b1b1b', edge = bare ? t.ink : night
  const named = [...films].sort((a, b) => Number(b.favourite) - Number(a.favourite) || a.date.localeCompare(b.date) || a.key.localeCompare(b.key)).slice(0, 4), seen = figureOf(r, 'cinema.titles') ?? films.length
  const stock = [t.sheet, t.lamp, mix(t.seasons.Winter, '#ffffff', 0.62), mix(t.seasons.Spring, '#ffffff', 0.6)], dates = r.span.days > 370

  const marquee = () => {
    const { x, y, w: fw, h: fh } = face, bh = fh * 0.56, by = y + fh * 0.14, side = fw * 0.075, rows = Math.max(1, named.length), rh = (bh - 26) / rows, letters = Math.max(...named.map((f) => [...f.title].length), 12)
    const fs = Math.min(rh * 0.66, ((fw - side * 2 - 40) / Math.min(letters, 26)) * 1.36), sign = r.span.title.length <= 9 ? r.span.title : 'CINEMA', sh = fh * 0.98, sw = Math.max(26, fw * 0.075), tall = sh / ([...sign].length + 0.7)
    const bulbs = (x0: number, y0: number, x1: number, y1: number) => { const many = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 15)); return range(many).map((i) => [x0 + ((x1 - x0) * (i + 0.5)) / many, y0 + ((y1 - y0) * (i + 0.5)) / many]) }
    const doors = y + fh, top = by + bh + 11, right = x + fw - side, mid = x + side
    return (
      <g>
        {/* The front of the house, its doors, and the light from inside. */}
        <path d={`M${n(mid)} ${n(doors)}V${n(y)}H${n(x + fw * 0.3)}V${n(y - fh * 0.06)}H${n(x + fw * 0.7)}V${n(y)}H${n(right)}V${n(doors)}Z`} fill={night} stroke={bare ? t.ink : 'none'} strokeWidth="1.1" />
        {range(4).map((i) => { const dw = (fw - side * 2) * 0.13, dx = x + fw / 2 + (i - 2) * (dw + 5) + 2; return <g key={i}><path d={`M${n(dx)} ${n(doors)}V${n(top + fh * 0.035)}h${n(dw)}V${n(doors)}Z`} fill={bare ? t.ground : t.lamp} stroke={t.ink} strokeWidth="1.2" /><path d={`M${n(dx + (i % 2 ? 5 : dw - 5))} ${n(doors - (doors - top) * 0.42)}v${n((doors - top) * 0.2)}`} stroke={letter} strokeWidth="2.6" /></g> })}
        {[0, 1].map((i) => { const pw = (fw - side * 2) * 0.12, px = i ? right - pw * 1.5 : mid + pw * 0.5; return <path key={i} d={`M${n(px)} ${n(doors - 7)}V${n(top + fh * 0.035)}h${n(pw)}V${n(doors - 7)}Z`} fill={bare ? t.ground : hot} stroke={bare ? t.ink : t.lamp} strokeWidth="1.6" /> })}
        {/* The canopy, seen a little from below. */}
        <path d={`M${n(x)} ${n(by + bh * 0.07)}L${n(mid)} ${n(by)}H${n(right)}L${n(x + fw)} ${n(by + bh * 0.07)}V${n(by + bh * 0.93)}L${n(right)} ${n(by + bh)}H${n(mid)}L${n(x)} ${n(by + bh * 0.93)}Z`} fill={hot} stroke={edge} strokeWidth="2" strokeLinejoin="round" />
        <path d={`M${n(x)} ${n(by + bh * 0.93)}L${n(mid)} ${n(by + bh)}H${n(right)}L${n(x + fw)} ${n(by + bh * 0.93)}L${n(x + fw * 0.82)} ${n(top)}H${n(x + fw * 0.18)}Z`} fill={bare ? t.ground : t.lamp} stroke={edge} strokeWidth="1.4" />
        <rect x={n(mid + 13)} y={n(by + 13)} width={n(fw - side * 2 - 26)} height={n(bh - 26)} fill={board} stroke={edge} strokeWidth="1.5" />
        {range(rows).map((i) => <path key={i} d={`M${n(mid + 16)} ${n(by + 13 + rh * (i + 1) - rh * 0.13)}H${n(right - 16)}`} stroke={letter} strokeWidth="0.8" opacity="0.35" />)}
        {named.map((f, i) => <text key={f.key} lang={lang(f.title)} x={n(x + fw / 2)} y={n(by + 13 + rh * i + rh * 0.8)} textAnchor="middle" fontSize={n(fs)} letterSpacing="0.05em" className="wr-tiles" fill={i % 2 && !bare ? '#a3261c' : letter}>{fit(f.title, 26)}</text>)}
        {[...bulbs(mid, by + 6.5, right, by + 6.5), ...bulbs(mid, by + bh - 6.5, right, by + bh - 6.5), ...bulbs(mid + 6.5, by + 12, mid + 6.5, by + bh - 12), ...bulbs(right - 6.5, by + 12, right - 6.5, by + bh - 12)].map(([bx, yy], i) => <circle key={i} className="wr-bulb" cx={n(bx)} cy={n(yy)} r="3.4" fill={bare ? t.ground : t.lamp} stroke={edge} strokeWidth="0.9" />)}
        {/* The upright sign. */}
        <rect x={n(x - sw * 0.75)} y={n(y - fh * 0.06)} width={n(sw)} height={n(sh)} fill={bare ? t.ground : night} stroke={bare ? t.ink : t.lamp} strokeWidth="2" />
        {[...sign].map((c, i) => <text key={i} x={n(x - sw * 0.25)} y={n(y - fh * 0.06 + tall * (i + 1.05))} textAnchor="middle" fontSize={n(Math.min(sw * 0.78, tall * 0.95))} className="wr-tiles" fill={bare ? t.ink : t.lamp}>{c}</text>)}
      </g>
    )
  }
  const stub = (f: Film, b: Box, i: number) => {
    const fill = t.plain ? (t.dark ? mix(t.ink, t.ground, 0.06) : t.sheet) : stock[(i * 3 + r.seed) % stock.length], ink = contrast('#1b1b1b', fill) > 5 ? '#1b1b1b' : '#fbf3df', q = b.h * 0.1, cut = b.w * 0.76, fs = Math.max(9.5, Math.min(18, b.w * 0.098)), title = lines(f.title, (b.w * 0.66) / (fs * 0.54 * broad(t)), 2), small = Math.max(9, fs * 0.68)
    return (
      <g key={f.key} transform={`rotate(${b.turn ?? 0} ${n(b.x + b.w / 2)} ${n(b.y + b.h / 2)}) translate(${n(b.x)} ${n(b.y)})`}>
        <path d={`M0 0H${n(cut - q)}a${n(q)} ${n(q)} 0 0 0 ${n(q * 2)} 0H${n(b.w)}V${n(b.h)}H${n(cut + q)}a${n(q)} ${n(q)} 0 0 0 ${n(-q * 2)} 0H0Z`} fill={fill} stroke={t.plain ? t.ink : mix(fill, '#1b1b1b', 0.5)} strokeWidth="1" />
        <path d={`M${n(cut)} ${n(q * 1.5)}V${n(b.h - q * 1.5)}`} stroke={ink} strokeWidth="1.2" strokeDasharray="2 4" /><path d={`M${n(b.w * 0.05)} ${n(b.h * 0.75)}H${n(cut - q)}`} stroke={ink} strokeWidth="0.8" />
        {title.map((l, j) => <text key={j} lang={lang(l)} x={n(b.w * 0.06)} y={n(b.h * 0.14 + fs * (0.75 + j * 1.18))} fontSize={n(fs)} className="wr-display" fill={ink}>{l}</text>)}
        <text x={n(b.w * 0.06)} y={n(b.h * 0.92)} fontSize={n(small)} className="wr-type" fill={ink}>{dayText(f.date, 'short', dates)}{f.screenings > 1 ? ` · ×${f.screenings}` : ''}</text>
        <text transform={`translate(${n(b.w * 0.885)} ${n(b.h / 2)}) rotate(-90)`} textAnchor="middle" dy="0.35em" fontSize={n(small)} letterSpacing="0.06em" className="wr-engraved" fill={ink}>{f.favourite ? 'Favourite' : fit(f.kind, 10)}</text>
      </g>
    )
  }
  const poster = (f: Film, b: Box, i: number) => {
    const g = numbers(r.seed + i * 131), bg = bare ? t.sheet : [night, t.lamp, t.seasons.Winter, t.line, t.seasons.Monsoon][Math.floor(g() * 5)], fg = contrast('#fbf3df', bg) > contrast('#1b1b1b', bg) ? '#fbf3df' : '#1b1b1b', kind = Math.floor(g() * 4), c = { x: b.x + b.w * (0.3 + g() * 0.4), y: b.y + b.h * 0.36, q: b.w * (0.2 + g() * 0.12) }
    const fs = Math.max(9.5, b.w * 0.115), title = lines(f.title, (b.w * 0.86) / (fs * 0.66), 3)
    return (
      <g key={f.key}>
        <rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} fill={bg} stroke={bare ? t.ink : 'none'} />
        <g fill={fg} stroke={fg} strokeWidth="0">
          {kind === 0 ? <><circle cx={n(c.x)} cy={n(c.y)} r={n(c.q)} />{range(5).map((k) => <path key={k} d={`M${n(b.x + b.w * 0.08)} ${n(b.y + b.h * (0.5 + k * 0.03))}h${n(b.w * 0.84)}`} strokeWidth={1 + k * 0.9} />)}</>
            : kind === 1 ? range(7).map((k) => <path key={k} d={`M${n(b.x + b.w * 0.1)} ${n(b.y + b.h * 0.6)}L${n(b.x + b.w * (0.2 + k * 0.12))} ${n(b.y + b.h * 0.08)}`} strokeWidth={1 + k} />)
              : kind === 2 ? range(5).map((k) => <circle key={k} cx={n(b.x + b.w / 2)} cy={n(c.y)} r={n((b.w * 0.4 * (k + 1)) / 5)} fill="none" strokeWidth="3" />)
                : <path d={`M${n(b.x + b.w * 0.1)} ${n(b.y + b.h * 0.6)}L${n(c.x)} ${n(b.y + b.h * 0.1)}L${n(b.x + b.w * 0.9)} ${n(b.y + b.h * 0.6)}Z`} />}
        </g>
        {title.map((l, j) => <text key={j} lang={lang(l)} x={n(b.x + b.w * 0.07)} y={n(b.y + b.h * 0.74 + j * fs * 1.12)} fontSize={n(fs)} className="wr-tiles" fill={fg}>{l}</text>)}
        <text x={n(b.x + b.w * 0.07)} y={n(b.y + b.h * 0.965)} fontSize={n(Math.max(9, fs * 0.62))} className="wr-type" fill={fg}>{dayText(f.date, 'short', dates)}</text>
      </g>
    )
  }
  // A cable between two pegs. It sags like a cable.
  const peg = { x: wide ? view * 0.36 : left, y: front ? face.y - h * 0.045 : under - h * 0.055 }, last = w - view * 0.035, low = under - h * 0.03
  // On a wide wall it keeps clear of the title: under it, and then straight up between the title and the front.
  const climb = !wide ? glide(0, ends.enter * h, peg.x, peg.y, 0.6) : front ? `${glide(0, ends.enter * h, view * 0.06, low)}H${n(view * 0.318)}Q${n(view * 0.343)} ${n(low)} ${n(view * 0.343)} ${n(low - h * 0.05)}V${n(peg.y + h * 0.04)}Q${n(view * 0.343)} ${n(peg.y)} ${n(peg.x)} ${n(peg.y)}` : glide(0, ends.enter * h, view * 0.05, peg.y + h * 0.02) + glide(view * 0.05, peg.y + h * 0.02, peg.x, peg.y)
  return (
    <Chapter
      id="culture" t={t} width={w} view={view} height={h} page={page} seed={r.seed + 3} words={words} className={wide ? '' : 'wr-tall'} title={title || titleOf('culture', r)} drawn="The cinema and its lamps are drawn. No real place or poster is shown."
      lead={<p>{amountOf(seen, 'title')}, {films.length === 1 ? 'and its ticket kept' : 'and every ticket kept'}.</p>}
      legend={<>
        <p>One {posters ? 'poster' : 'ticket stub'} for each title screened in these dates, with the day of its first screening here. A number such as ×2 counts the screenings. Every title counts once, so a series with many evenings has one.</p>
        {front && <p>The sign names titles you marked as a favourite first, then the earliest, four at most. It is not a ranking.</p>}
        <p>The colours and the tilt mean nothing.{posters ? ' The pictures were made up for this page and do not describe the title.' : ''}</p>
        {films.length > shown.length && <p>{rest(films.length, shown.length, 'titles')}</p>}
        <Told items={films} say={(f) => `${f.title} (${f.kind}), ${dayText(f.date)}${f.screenings > 1 ? ', ' + amountOf(f.screenings, 'screening') : ''}${f.completed ? '' : ', not finished here'}`} />
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {front && marquee()}
          {shown.map((f, i) => (posters ? poster : stub)(f, placed[i], i))}
          <TheLine t={t} d={`M0 ${n(ends.enter * h)}${climb}Q${n((peg.x + last) / 2)} ${n(peg.y - h * 0.035)} ${n(last)} ${n(peg.y)}L${n(w)} ${n(ends.leave * h)}`} />
        </svg>
      }
    >
      <Things page={page} label="The titles" items={shown} boxes={placed} facts={(f: Film) => [['Kind', f.kind], [f.screenings > 1 ? 'First screened here' : 'Screened', dayText(f.date)], ['Screenings in these dates', f.screenings.toLocaleString('en-IN')], ['Finished here', f.completed ? 'Yes' : 'Not recorded'], f.favourite && ['Marked', 'As a favourite'], f.rating !== undefined && ['Your rating', String(f.rating)]]} />
    </Chapter>
  )
}
