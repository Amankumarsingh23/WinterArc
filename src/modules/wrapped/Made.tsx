import { mix, numbers, range } from '../keepsakes/lines'
import { glide, n } from './line'
import { amountOf, broad, Chapter, dayText, fit, lang, lines, rest, TheLine, Things, Told, type Box, type ChapterProps } from './parts'
import type { Work } from './rooms'
import { atMost, pack, panels, titleOf } from './walls'

/** Chapter 4. Practice woven into cloth, one column for each week, and the finished projects hung on a rail beside it. */
const picks = 7
export function Made({ r, t, w: view, h, ends, rendition = 'auto', title, words, page }: ChapterProps) {
  const { works, cloth } = r.rooms, wide = view > h * 1.05, sizes = panels('made', r, view, h, page, rendition), w = sizes.reduce((a, b) => a + b, 0), shown = works.slice(0, atMost(r, 'works', page))
  const woven = !!cloth.threads.length, first = woven ? sizes[0] : 0, yarns = [t.seasons.Autumn, t.seasons.Monsoon, t.seasons.Winter], bare = t.plain
  const weeks = cloth.starts.length, ahead = cloth.starts.map((s) => !r.span.through || s > r.span.through), done = ahead.filter((a) => !a).length, next = numbers(r.seed + 61)
  const cell = bare ? t.sheet : t.dark ? mix(t.ground, t.ink, 0.1) : mix(t.sheet, t.ground, 0.25), warp = mix(cell, t.ink, bare ? 0.2 : 0.26)
  // The cloth runs from one edge of the wall to the other, like a roll let out over a beam.
  const left = wide ? view * 0.035 : page ? view * 0.08 : 14, right = first - (wide ? view * 0.035 : page ? view * 0.08 : 14), high = h * (wide ? 0.34 : page ? 0.28 : 0.3), low = h * (wide ? 0.82 : page ? 0.82 : 0.79), bands = Math.max(1, cloth.threads.length), band = Math.min((low - high) / bands, h * 0.34), top = high + (low - high - band * bands) * 0.4, foot = top + band * bands, cw = (right - left) / Math.max(1, weeks), hem = Math.max(22, band * 0.13), ph = ((band - hem) * 0.86) / picks
  /** A dyed ground, the thread of the figures on it, and the thread in the middle of each. */
  const dyed = (k: number) => bare ? { ground: k % 2 ? mix(cell, t.ink, 0.05) : cell, yarn: k ? t.ink : t.line, knot: k ? t.ink : t.line } : { ground: mix(yarns[k % 3], '#14181f', t.dark ? 0.34 : 0.2), yarn: '#f3e3c6', knot: [t.lamp, '#e8a08a', '#f0c56a'][k % 3] }

  /**
   * The cloth. Every craft is a dyed band, and every column of it is a week. The picks of a week lie one above the
   * other around the middle of the band, the widest in the middle, so that they read as a figure and not as a bar.
   */
  const loom = () => {
    const wood = bare ? t.ground : t.dark ? mix(t.ground, t.lamp, 0.35) : mix('#8a5a36', t.ink, 0.15), beam = (y: number) => <g><rect x={n(left - 10)} y={n(y)} width={n(right - left + 20)} height={n(h * 0.02)} rx="3" fill={wood} stroke={t.ink} strokeWidth="1.4" />{!bare && <path d={range(3).map((i) => `M${n(left)} ${n(y + h * 0.005 * (i + 1))}H${n(right)}`).join('')} stroke={t.ink} strokeWidth="0.6" opacity="0.5" />}</g>
    const edge = left + cw * done, every = Math.max(1, Math.round(weeks / (wide ? 13 : 6))), cloths = cloth.threads.map((_, k) => dyed(k))
    const teeth = (y: number, high: number, way: number) => { const many = Math.max(6, Math.round((edge - left) / (wide ? 22 : 15))), w0 = (edge - left) / many; return range(many).map((i) => `M${n(left + i * w0)} ${n(way > 0 ? y : y + high)}l${n(w0 / 2)} ${n(way * high)}l${n(w0 / 2)} ${n(-way * high)}Z`).join('') }
    return (
      <g>
        <path d={range(Math.ceil((right - left) / 5)).map((i) => `M${n(left + i * 5)} ${n(top - h * 0.03)}V${n(foot + h * 0.03)}`).join('')} stroke={warp} strokeWidth="1" />
        {cloth.threads.map((thread, k) => {
          const y = top + band * k, { ground, yarn, knot } = cloths[k], wide0 = Math.max(0, edge - left), mid = y + hem + (band - hem) / 2, border = bare ? t.ink : cloths[(k + 1) % cloths.length].ground
          return (
            <g key={thread.name}>
              <rect x={n(left)} y={n(y)} width={n(wide0)} height={n(band)} fill={ground} />
              {/* The plain weave under the figures. */}
              <path d={range(Math.floor((band - hem) / 5)).map((i) => `M${n(left + (i % 2 ? 2 : 0))} ${n(y + hem + (i + 0.5) * 5)}H${n(edge)}`).join('')} stroke={mix(ground, bare ? t.ink : '#000000', bare ? 0.12 : 0.22)} strokeWidth="1" strokeDasharray="2.5 2" />
              {/* A twill, tone on tone, the same from one edge to the other. It is texture and counts nothing. */}
              {!bare && <path d={range(Math.floor((band - hem) / 18)).map((i) => `M${n(left)} ${n(y + hem + i * 18 + 13)}` + range(Math.floor(wide0 / 22)).map(() => 'l11 -9l11 9').join('')).join('')} fill="none" stroke={mix(ground, '#ffffff', 0.1)} strokeWidth="1.6" />}
              {/* The woven border, where the name of the craft stands. */}
              <rect x={n(left)} y={n(y)} width={n(wide0)} height={n(hem)} fill={bare ? ground : mix(border, t.ink, cloths.length > 1 ? 0.1 : 0.35)} /><path d={teeth(y + hem * 0.2, hem * 0.6, 1)} fill={bare ? 'none' : yarn} stroke={bare ? t.ink : 'none'} strokeWidth="0.8" /><path d={`M${n(left)} ${n(y + 1)}H${n(edge)}M${n(left)} ${n(y + hem - 1)}H${n(edge)}`} stroke={bare ? t.ink : knot} strokeWidth={bare ? 0.8 : 2} />
              {thread.counts.map((count, i) => { const many = Math.min(picks, count); return range(many).map((p) => { const off = p - (many - 1) / 2, long = (cw - Math.min(3, cw * 0.14)) * (1 - (Math.abs(off) / (many / 2 + 0.5)) * 0.82); return <path key={i + '-' + p} className="wr-pick-thread" d={`M${n(left + (i + 0.5) * cw - long / 2)} ${n(mid + off * ph)}h${n(long)}`} stroke={Math.abs(off) < 0.6 ? knot : yarn} strokeWidth={n(ph * 0.82)} /> }) })}
            </g>
          )
        })}
        <path d={`M${n(left)} ${n(foot)}H${n(edge)}`} stroke={bare ? t.ink : cloths[0].ground} strokeWidth={bare ? 0.8 : 9} />
        {beam(top - h * 0.045)}{beam(foot + h * 0.03)}
        {cloth.starts.map((s, i) => i % every === 0 && <text key={s} x={n(left + i * cw)} y={n(foot + h * 0.03 + h * 0.02 + 19)} fontSize={wide ? 12.5 : 11.5} fill={t.ink} className="wr-engraved">{cloth.unit === 'year' ? s.slice(0, 4) : dayText(s, 'short', false)}</text>)}
      </g>
    )
  }
  /** One patch for each week. The triangles in it are the records of that week. */
  const quilt = () => {
    const { boxes } = pack(weeks, { x: left + (wide ? view * 0.3 : 0), y: h * (wide ? 0.12 : page ? 0.22 : 0.235), w: right - left - (wide ? view * 0.3 : 0), h: h * (wide ? 0.72 : page ? 0.64 : 0.6) }, 1, 0, h * 0.2)
    return (
      <g strokeLinejoin="round">
        {boxes.map((b, i) => {
          const own = cloth.threads.flatMap((x, k) => range(Math.min(6, x.counts[i])).map(() => k)).slice(0, 9), q = b.w / 3
          return (
            <g key={i}>
              <rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} fill={ahead[i] ? 'none' : (i + Math.floor(i / 7)) % 2 ? cell : mix(cell, t.ink, 0.07)} stroke={mix(cell, t.ink, 0.45)} strokeWidth="1" strokeDasharray={ahead[i] ? '3 4' : undefined} />
              {own.map((k, j) => { const x = b.x + (j % 3) * q, y = b.y + Math.floor(j / 3) * q; return <path key={j} d={(i + j) % 2 ? `M${n(x)} ${n(y)}h${n(q)}v${n(q)}Z` : `M${n(x)} ${n(y + q)}V${n(y)}h${n(q)}Z`} fill={bare ? (k ? t.ink : t.line) : yarns[k]} opacity={bare && k === 2 ? 0.5 : 1} /> })}
              <path d={`M${n(b.x + 4)} ${n(b.y + 4)}h${n(b.w - 8)}v${n(b.h - 8)}h${n(8 - b.w)}z`} fill="none" stroke={t.ink} strokeWidth="0.8" strokeDasharray="3 3" opacity="0.5" />
            </g>
          )
        })}
      </g>
    )
  }

  /* The gallery. Every piece hangs on the line itself. */
  const pad = wide ? view * 0.04 : page ? view * 0.1 : 24, from = first + (woven || !wide ? pad : view * 0.38), cols = shown.length > 3 ? Math.ceil(shown.length / 2) : shown.length, rows = shown.length > 3 ? 2 : 1, space = w - from - pad, step = space / Math.max(1, cols)
  const rail = h * (wide ? 0.14 : woven ? 0.2 : 0.25), drop = h * (wide ? 0.82 : 0.84) - rail, size = Math.min(step * 0.86, (drop / rows) * 0.66, h * (rows > 1 ? 0.26 : 0.42))
  const hung = shown.map((_, i): Box => { const col = Math.floor(i / rows), row = i % rows, string = rows > 1 ? h * 0.03 : h * (0.05 + next() * 0.09); return { x: from + step * (col + 0.5) - size / 2 + (next() - 0.5) * step * 0.06, y: rail + string + row * (drop / rows), w: size, h: size * 1.16 } })
  const piece = (work: Work, b: Box, i: number) => {
    const g = numbers(r.seed + 600 + i * 37), tone = bare ? t.ink : [t.seasons.Autumn, t.seasons.Winter, t.seasons.Monsoon, t.line][Math.floor(g() * 4)], grid = 9, q = (b.w * 0.8) / grid, fs = Math.max(11.5, Math.min(19, b.w * 0.088)), art = b.h * 0.72, kind = Math.floor(g() * 3), title = lines(work.title, (b.w * 0.94) / (fs * 0.5 * broad(t)), 2), over = rows > 1 && i % 2 === 1 ? hung[i - 1] : undefined
    const on = (x: number, y: number) => { const dx = Math.abs(x - 4), dy = Math.abs(y - 4); return kind === 0 ? (dx + dy) % 3 === 0 : kind === 1 ? Math.max(dx, dy) % 2 === 0 : (dx * dy + dx) % 3 === 1 || dx === dy }
    return (
      <g key={work.key}>
        <path d={over ? `M${n(over.x - 3)} ${n(over.y + over.h * 0.72)}L${n(b.x - 3)} ${n(b.y)}M${n(over.x + over.w + 3)} ${n(over.y + over.h * 0.72)}L${n(b.x + b.w + 3)} ${n(b.y)}` : `M${n(b.x + b.w * 0.16)} ${n(rail)}V${n(b.y)}M${n(b.x + b.w * 0.84)} ${n(rail)}V${n(b.y)}`} stroke={t.ink} strokeWidth="1" opacity="0.7" />
        <rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(art)} fill={cell} stroke={t.ink} strokeWidth="1.3" /><path d={`M${n(b.x - 5)} ${n(b.y)}h${n(b.w + 10)}`} stroke={t.ink} strokeWidth="4.5" strokeLinecap="round" />
        <path d={range(grid).flatMap((y) => range(grid).flatMap((x) => (on(x, y) ? [`M${n(b.x + b.w * 0.1 + x * q + 0.7)} ${n(b.y + art * 0.09 + y * ((art * 0.82) / grid) + 0.7)}h${n(q - 1.4)}v${n((art * 0.82) / grid - 1.4)}h${n(1.4 - q)}z`] : []))).join('')} fill={tone} />
        <path d={range(Math.floor(b.w / 6)).map((k) => `M${n(b.x + 3 + k * 6)} ${n(b.y + art)}v${n(5 + (k % 3) * 1.6)}`).join('')} stroke={t.ink} strokeWidth="1" opacity="0.7" />
        {title.map((l, j) => <text key={j} lang={lang(l)} x={n(b.x)} y={n(b.y + art + 12 + fs * (0.9 + j * 1.2))} fontSize={n(fs)} className="wr-display" fill={t.ink}>{l}</text>)}
        <text x={n(b.x)} y={n(b.y + art + 14 + fs * (0.9 + title.length * 1.2))} fontSize={n(Math.max(11, fs * 0.72))} className="wr-type" fill={t.quiet}>{fit([dayText(work.date, 'short', r.span.days > 370), work.category].filter(Boolean).join(' · '), b.w / (Math.max(11, fs * 0.72) * 0.5))}</text>
      </g>
    )
  }
  // One weft thread: it enters the cloth, goes over and under, and comes out as the rail of the gallery.
  const pass = rendition === 'quilt' ? h * (wide ? 0.88 : 0.87) : foot, waves = Math.max(4, Math.round((right - left) / 22)), ww = (right - left) / waves
  const through = woven ? glide(0, ends.enter * h, left, pass) + range(waves).map((i) => `q${n(ww / 2)} ${i % 2 ? 7 : -7} ${n(ww)} 0`).join('') : ''
  const d = `M0 ${n(ends.enter * h)}${through}` + (shown.length ? glide(woven ? right : 0, woven ? pass : ends.enter * h, from - 14, rail) + `H${n(w - pad * 0.7)}` + glide(w - pad * 0.7, rail, w, ends.leave * h, 0.6) : glide(right, pass, w, ends.leave * h, 0.6))
  return (
    <Chapter
      id="made" t={t} width={w} view={view} height={h} page={page} seed={r.seed + 4} words={words} className={wide ? '' : 'wr-tall'} title={title || titleOf('made', r)} drawn="The patterns and colours are drawn, not recorded."
      lead={<p>{woven ? `Practice, woven ${cloth.unit} by ${cloth.unit}.` : ''}{works.length ? `${woven ? ' ' : ''}${amountOf(works.length, 'finished project')} ${works.length === 1 ? 'hangs' : 'hang'}${woven ? ' beside it' : ' on the line'}.` : ''}</p>}
      legend={<>
        {woven && <p>{rendition === 'quilt' ? `One patch for each ${cloth.unit}. Each triangle in it is one record, nine at most.` : `One column for each ${cloth.unit}, from left to right. Each bright pick is one record in that ${cloth.unit}, ${picks} at most, and they lie around the middle of their band.`} Plain cloth means nothing was recorded, which is not evidence that nothing was made.{ahead.some(Boolean) ? ' The bare part has not come yet.' : ''}</p>}
        {woven && <ul className="wr-key">{cloth.threads.map((x, k) => <li key={x.name}><i style={{ background: rendition === 'quilt' ? (bare ? (k ? t.ink : t.line) : yarns[k]) : bare ? dyed(k).yarn : dyed(k).ground, opacity: bare && k === 2 && rendition === 'quilt' ? 0.5 : 1 }} />{x.name}: {x.counts.reduce((a, b) => a + b, 0).toLocaleString('en-IN')}, in {amountOf(x.counts.filter(Boolean).length, cloth.unit)}</li>)}</ul>}
        {!!works.length && <p>One piece hangs for each creative project finished in these dates. Its pattern is decoration.</p>}
        {works.length > shown.length && <p>{rest(works.length, shown.length, 'projects')}</p>}
        <Told items={works} say={(x) => `${x.title}${x.category ? ' (' + x.category + ')' : ''}, finished on ${dayText(x.date)}`} />
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {woven && (rendition === 'quilt' ? quilt() : loom())}
          <TheLine t={t} d={d} />
          {shown.map((x, i) => piece(x, hung[i], i))}
        </svg>
      }
    >
      {woven && rendition !== 'quilt' && <ol className="wr-yarns">{cloth.threads.map((x, k) => <li key={x.name} style={{ top: top + band * k + hem / 2 - 10.5, left: left + 10 }}>{x.name}</li>)}</ol>}
      <Things page={page} label="Finished projects" items={shown} boxes={hung.map((b) => ({ ...b, h: b.h * 0.72 }))} facts={(x: Work) => [['Kind', x.category || 'Not recorded'], ['Finished', dayText(x.date)]]} />
    </Chapter>
  )
}
