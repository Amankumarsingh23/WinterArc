import { useState } from 'react'
import { mix, range } from '../keepsakes/lines'
import { glide, n } from './line'
import { amountOf, Chapter, dayText, fit, lang, rest, TheLine, Things, Told, type Box, type ChapterProps } from './parts'
import type { Movement } from './rooms'
import { atMost, panels, titleOf, type Rect } from './walls'

/**
 * Chapter 7. A flip-book: one drawing for each activity, each a twelfth of a stride after the one before. The stride is
 * the same whatever the activity was. Nothing here scores, aims or judges.
 */
const strides = 12
/** A running figure, a hundred units high, its feet at 0. `phase` goes from 0 to 1 over one stride. */
export function Runner({ phase, fill }: { phase: number; fill: string }) {
  const turn = (a: number) => a * Math.PI * 2, rad = (d: number) => (d * Math.PI) / 180
  const reach = (x: number, y: number, deg: number, l: number) => [x + Math.sin(rad(deg)) * l, y + Math.cos(rad(deg)) * l] as const
  // The body rises twice in a stride, once off each foot.
  const limb = (p: number, y: number) => { const thigh = 8 + 42 * Math.sin(turn(p)), bend = 24 + 62 * Math.max(0, Math.cos(turn(p) - 0.5)), knee = reach(0, y, thigh, 25), foot = reach(knee[0], knee[1], thigh - bend, 25), toe = reach(foot[0], foot[1], thigh - bend + 78, 8); return { knee, foot, toe } }
  const rise = Math.abs(Math.sin(turn(phase))) * 7, sole = Math.max(...[phase, phase + 0.5].flatMap((p) => { const { foot, toe } = limb(p, -50 - rise); return [foot[1], toe[1]] }))
  // Whichever foot is lowest never goes through the ground.
  const lift = rise + Math.max(0, sole + 4.4), hip = [0, -50 - lift] as const, neck = [8, -82 - lift] as const
  const leg = (p: number) => { const { knee, foot, toe } = limb(p, hip[1]); return `M${n(hip[0])} ${n(hip[1])}L${n(knee[0])} ${n(knee[1])}L${n(foot[0])} ${n(foot[1])}L${n(toe[0])} ${n(toe[1])}` }
  const arm = (p: number) => { const upper = -4 + 46 * Math.sin(turn(p)), elbow = reach(neck[0] - 1, neck[1] + 5, upper, 17), hand = reach(elbow[0], elbow[1], upper + 78, 16); return `M${n(neck[0] - 1)} ${n(neck[1] + 5)}L${n(elbow[0])} ${n(elbow[1])}L${n(hand[0])} ${n(hand[1])}` }
  return (
    <g fill="none" stroke={fill} strokeLinecap="round" strokeLinejoin="round">
      <path d={arm(phase)} strokeWidth="5" opacity="0.62" /><path d={leg(phase + 0.5)} strokeWidth="7.4" opacity="0.62" />
      <path d={`M${n(hip[0])} ${n(hip[1])}L${n(neck[0])} ${n(neck[1] + 4)}`} strokeWidth="13" />
      <path d={leg(phase)} strokeWidth="8.4" /><path d={arm(phase + 0.5)} strokeWidth="5.6" />
      <circle cx={n(neck[0] + 5)} cy={n(neck[1] - 10)} r="8.4" fill={fill} stroke="none" />
    </g>
  )
}
export function Motion({ r, t, w: view, h, ends, rendition = 'auto', title, words, page }: ChapterProps) {
  const { movements } = r.rooms, wide = view > h * 1.05, [w] = panels('motion', r, view, h, page, rendition), shown = movements.slice(0, atMost(r, 'movements', page)), [turned, turn] = useState(0), now = Math.min(turned, shown.length - 1)
  const strip = rendition === 'strip' || shown.length <= (wide ? 8 : 4), paper = t.plain && t.dark ? mix(t.ink, t.ground, 0.04) : t.dark ? mix(t.ink, t.lamp, 0.1) : t.sheet, ink = t.dark ? '#1b1b1b' : t.onSheet, dates = r.span.days > 370
  const pad = wide ? view * 0.065 : page ? view * 0.1 : 22, ground = h * (wide ? 0.77 : 0.7)

  /** Few activities, or one strip: the figure crosses the whole wall, and leaves a trace for each. */
  const trace = () => {
    const room = w - pad * 2, step = room / Math.max(1, shown.length), size = Math.min(h * (wide ? 0.36 : 0.36), step * 2.6, view * 0.46), open = step > (wide ? 108 : 78)
    const boxes = shown.map((_, i): Box => ({ x: pad + step * (i + 0.5) - Math.max(12, Math.min(step, size * 0.7)) / 2, y: ground - size * 1.04, w: Math.max(24, Math.min(step, size * 0.7)), h: size * 1.06 }))
    const art = shown.map((m, i) => {
      const x = pad + step * (i + 0.5)
      return (
        <g key={m.key}>
          <g transform={`translate(${n(x)} ${n(ground - 3)}) scale(${(size / 100).toFixed(3)})`} opacity={open ? 1 : 0.8}><Runner phase={(i % strides) / strides} fill={m.kind === 'Sport' ? mix(t.ink, t.ground, 0.12) : mix(t.ink, t.lamp, 0.65)} /></g>
          {open && <><path d={`M${n(x)} ${n(ground + 9)}v9`} stroke={t.quiet} /><text x={n(x)} y={n(ground + 37 + (wide ? 0 : (i % 2) * 34))} textAnchor="middle" lang={lang(m.title)} fontSize={wide ? 16 : 13} className="wr-display" fill={t.ink}>{fit(m.title, (step * (wide ? 1 : 1.8)) / (wide ? 8.4 : 7))}</text><text x={n(x)} y={n(ground + 55 + (wide ? 0 : (i % 2) * 34))} textAnchor="middle" fontSize="12" className="wr-type" fill={t.quiet}>{dayText(m.date, 'short', dates)}</text></>}
        </g>
      )
    })
    return { art, boxes, floor: ground, flip: undefined }
  }
  /** Many: the pages of the flip-book are pinned over the whole wall, and the book itself lies among them. */
  const sheets = () => {
    const title: Rect = wide ? { x: 0, y: 0, w: view * 0.36, h: h * 0.36 } : { x: 0, y: 0, w: view, h: h * (page ? 0.17 : 0.19) }, side = Math.min(h * (wide ? 0.5 : page ? 0.3 : 0.27), view * 0.5)
    const flip: Rect = wide ? { x: view * 0.385, y: h * 0.1, w: side * 0.82, h: side } : { x: (view - side * 0.82) / 2, y: h * (page ? 0.185 : 0.2), w: side * 0.82, h: side }
    const flipped: Rect = { ...flip, w: flip.w + 18, h: flip.h + 82 }
    const wall: Rect = { x: pad * 0.7, y: h * 0.07, w: w - pad * 1.4, h: h * (wide ? 0.78 : page ? 0.82 : 0.79) }, gap = wide ? 9 : 6
    const meets = (a: Rect, b: Rect, room = 12) => a.x < b.x + b.w + room && b.x < a.x + a.w + room && a.y < b.y + b.h + room && b.y < a.y + a.h + room
    // The smallest number of columns that leaves a free place for every page.
    let cells: Rect[] = []
    for (let cols = 2; cols < 160; cols++) {
      const cw = (wall.w - gap * (cols - 1)) / cols, ch = cw * 1.2, rows = Math.floor((wall.h + gap) / (ch + gap))
      cells = range(rows).flatMap((y) => range(cols).map((x) => ({ x: wall.x + x * (cw + gap), y: wall.y + wall.h - (rows - y) * (ch + gap) + gap, w: cw, h: ch }))).filter((c) => !meets(c, title, 4) && !(page ? false : meets(c, flipped, 4)))
      if (cells.length >= shown.length) break
    }
    const boxes: Box[] = cells.slice(0, shown.length)
    const art = shown.map((m, i) => boxes[i] && <Frame key={m.key} m={m} b={boxes[i]} i={i} paper={paper} ink={ink} dates={dates} quiet={mix(ink, paper, 0.35)} />)
    return { art, boxes, floor: wall.y + wall.h + h * 0.028, flip: page ? undefined : flip }
  }
  const set = strip ? trace() : sheets(), sorts = [...new Set(shown.map((m) => m.kind))]
  return (
    <Chapter
      id="motion" t={t} width={w} view={view} height={h} page={page} seed={r.seed + 6} words={words} className={wide ? '' : 'wr-tall'} title={title || titleOf('motion', r)} drawn="The figure is drawn. It does not show how you moved."
      lead={<p>{amountOf(movements.length, 'activity', 'activities')}, {movements.length === 1 ? 'and one drawing' : 'and a drawing for each'}.{set.flip ? ' Turn the pages and it moves.' : ''}</p>}
      legend={<>
        <p>One {strip ? 'figure' : 'page'} for each recorded workout and sport session, in order. Each is drawn a twelfth of a stride after the one before, whatever the activity was.{strip && sorts.length > 1 ? ' Workouts are in the lighter colour.' : ''}</p>
        <p>Nothing here is a score or an aim. Days without a drawing are days without a record.</p>
        {movements.length > shown.length && <p>{rest(movements.length, shown.length, 'activities')}</p>}
        <Told items={movements} say={(m) => `${m.title} (${m.kind.toLowerCase()}), ${dayText(m.date)}`} />
      </>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {set.art}
          <TheLine t={t} d={`M0 ${n(ends.enter * h)}${glide(0, ends.enter * h, pad * 0.7, set.floor)}H${n(w - pad * 0.7)}${glide(w - pad * 0.7, set.floor, w, ends.leave * h)}`} />
          {set.flip && shown[now] && <g><path d={range(4).map((k) => `M${n(set.flip!.x + 5 + k * 4)} ${n(set.flip!.y + 5 + k * 4)}h${n(set.flip!.w)}v${n(set.flip!.h)}h${n(-set.flip!.w)}z`).reverse().join('')} fill={mix(paper, ink, 0.12)} stroke={ink} strokeWidth="0.8" /><Frame m={shown[now]} b={set.flip} i={now} paper={paper} ink={ink} dates={dates} quiet={mix(ink, paper, 0.35)} large /></g>}
        </svg>
      }
    >
      <Things page={page} label="Activities" items={shown} boxes={set.boxes} facts={(m: Movement) => [['Kind', m.kind], ['Date', dayText(m.date)]]} />
      {set.flip && <label className="wr-flip" style={{ left: set.flip.x, top: set.flip.y + set.flip.h + 22, width: set.flip.w + 16 }}><span>Turn the pages</span><input type="range" min={0} max={shown.length - 1} value={now} aria-valuetext={`${shown[now].title}, ${dayText(shown[now].date)}`} onChange={(e) => turn(Number(e.target.value))} /></label>}
    </Chapter>
  )
}
function Frame({ m, b, i, paper, ink, quiet, dates, large }: { m: Movement; b: Rect; i: number; paper: string; ink: string; quiet: string; dates: boolean; large?: boolean }) {
  const fs = large ? Math.max(13, b.w * 0.062) : Math.min(13, b.w * 0.13), words = large || b.w > 64
  return (
    <g>
      <rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} fill={paper} stroke={ink} strokeWidth="0.8" />
      <path d={`M${n(b.x + b.w * 0.1)} ${n(b.y + b.h * 0.77)}h${n(b.w * 0.8)}`} stroke={quiet} strokeWidth={large ? 1.6 : 0.8} />
      <g transform={`translate(${n(b.x + b.w * 0.48)} ${n(b.y + b.h * 0.755)}) scale(${((b.h * 0.6) / 100).toFixed(3)})`}><Runner phase={(i % strides) / strides} fill={ink} /></g>
      {words && <text x={n(b.x + b.w * 0.08)} y={n(b.y + b.h * 0.92)} fontSize={n(Math.max(9, fs))} className="wr-type" fill={ink}>{large ? fit(m.title, b.w / (fs * 0.56) - 9) : dayText(m.date, 'short', false)}</text>}
      {large && <text x={n(b.x + b.w * 0.92)} y={n(b.y + b.h * 0.92)} textAnchor="end" fontSize={n(fs)} className="wr-type" fill={ink}>{dayText(m.date, 'short', dates)}</text>}
    </g>
  )
}
