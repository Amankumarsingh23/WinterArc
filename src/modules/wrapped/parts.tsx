import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { isHindi } from '../keepsakes/compose'
import { mix, numbers, range } from '../keepsakes/lines'
import { n, type Ends, type Wing } from './line'
import type { Retrospective } from './model'
import type { Season, Tones } from './style'

/** `words` are the owner's. `page` is set in a book, where nothing opens and nothing moves. */
export type ChapterProps = { r: Retrospective; t: Tones; w: number; h: number; ends: Ends; rendition?: string; /** The owner's own name for the chapter. */ title?: string; words?: string; page?: boolean }
/** A point on a circle. `turn` goes clockwise from the top, from 0 to 1. */
export const polar = (x: number, y: number, r: number, turn: number) => { const a = (turn - 0.25) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const }
export const at = (p: readonly [number, number]) => n(p[0]) + ' ' + n(p[1])
export const dayText = (d: string, month: 'long' | 'short' = 'long', year = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month, ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'))
export const amountOf = (v: number, one: string, many = one + 's') => v.toLocaleString('en-IN') + ' ' + (v === 1 ? one : many)
export const lang = (text: string) => (isHindi(text) ? 'hi' : undefined)
/** Text for a drawn label, cut by whole letters so that a Hindi syllable is never broken. */
const cutter = new Intl.Segmenter('hi', { granularity: 'grapheme' })
export function fit(text: string, letters: number) {
  const all = [...cutter.segment(text)].map((s) => s.segment)
  return all.length <= letters ? text : all.slice(0, Math.max(2, Math.floor(letters) - 1)).join('').trimEnd() + '…'
}
/** Poster capitals need more room than the other letterings. */
export const broad = (t: Pick<Tones, 'letters'>) => (t.letters === 'poster' ? 1.34 : 1)
/** Breaks a title over at most `rows` lines. */
export function lines(text: string, letters: number, rows: number): string[] {
  const out: string[] = []
  for (const word of text.split(/\s+/)) { const last = out.at(-1); if (last !== undefined && last.length + word.length < letters) out[out.length - 1] = last + ' ' + word; else out.push(word) }
  return out.length <= rows ? out.map((l) => fit(l, letters)) : [...out.slice(0, rows - 1).map((l) => fit(l, letters)), fit(out.slice(rows - 1).join(' '), letters)]
}

/**
 * The line of the year. It is drawn as its chapter comes into view, and is whole in a still picture. Every pen draws
 * along the same path: a thread is twisted over it, a brush swells under it, and chalk breaks it up.
 */
export function TheLine({ d, t, width = 3.4 }: { d: string; t: Tones; width?: number }) {
  const id = useId()
  const path = (props: Record<string, unknown>) => <path d={d} fill="none" strokeLinecap="round" strokeLinejoin="round" {...props} />
  const whole = path({ className: 'wr-line', pathLength: 1, stroke: t.line, strokeWidth: width })
  if (t.pen === 'ink') return whole
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x="-20" y="-20" width="40000" height="4000">{path({ className: 'wr-line wr-veil', pathLength: 1, stroke: '#fff', strokeWidth: width * 3.2 })}</mask>
      <g mask={`url(#${id})`}>
        {t.pen === 'thread' && <>{path({ stroke: t.line, strokeWidth: width * 1.25 })}{path({ stroke: mix(t.line, t.ground, 0.45), strokeWidth: width * 1.15, strokeDasharray: '1.5 5.5', strokeLinecap: 'butt' })}</>}
        {t.pen === 'brush' && <>{path({ stroke: t.line, strokeWidth: width * 2.5, opacity: 0.22 })}{path({ stroke: t.line, strokeWidth: width * 1.7, strokeDasharray: '210 3 90 2 340 5' })}{path({ stroke: mix(t.line, t.ground, 0.3), strokeWidth: width * 0.5, strokeDasharray: '60 34 120 70' })}</>}
        {t.pen === 'chalk' && <>{path({ stroke: t.line, strokeWidth: width * 1.5, strokeDasharray: '3 1.4 7 1 2 1.8 11 1.2' })}{path({ stroke: t.line, strokeWidth: width * 0.8, opacity: 0.8 })}</>}
      </g>
    </g>
  )
}

/** The grain of the paper: nothing, laid lines, or the flecks of cotton. */
export function Paper({ w, h, colour, kind = 'laid', seed = 1 }: { w: number; h: number; colour: string; kind?: Tones['paper']; seed?: number }) {
  if (kind === 'smooth') return null
  if (kind === 'laid') return (
    <g stroke={colour} opacity="0.5">
      <path d={range(Math.ceil(h / 7)).map((i) => `M0 ${i * 7 + 3.5}H${n(w)}`).join('')} strokeWidth="0.45" />
      <path d={range(Math.ceil(w / 84)).map((i) => `M${i * 84 + 40} 0V${n(h)}`).join('')} strokeWidth="0.8" />
    </g>
  )
  const next = numbers(seed + 41)
  return <path d={range(Math.min(900, Math.round((w * h) / 4200))).map(() => `M${n(next() * w)} ${n(next() * h)}q${n(next() * 8 - 4)} ${n(next() * 6 - 3)} ${n(next() * 14 - 7)} ${n(next() * 8 - 4)}`).join('')} stroke={colour} strokeWidth="0.8" fill="none" opacity={kind === 'dark' ? 0.4 : 0.65} strokeLinecap="round" />
}
/** What an edition does to a sky: the engraver rules it, rain washes it, a matchbox prints rays and a cinema throws beams. */
export function Heaven({ t, w, h, seed, ruled, sun }: { t: Tones; w: number; h: number; seed: number; ruled: ReactNode; sun?: { x: number; y: number } }) {
  const next = numbers(seed + 17)
  if (t.edition === 'monsoon') return (
    <g fill={t.ruled}>
      {range(Math.max(5, Math.round(w / 210))).map((i) => { const x = next() * w, y = next() * h * 0.8, q = 120 + next() * 260; return <path key={i} d={blot(x, y, q, next)} opacity={n(0.07 + next() * 0.09)} /> })}
    </g>
  )
  if (t.edition === 'matchbox') {
    const c = sun ?? { x: w * 0.5, y: h }, far = Math.hypot(w, h) * 1.1, count = 36
    return <path d={range(count).map((i) => `M${n(c.x)} ${n(c.y)}L${at(polar(c.x, c.y, far, i / count))}L${at(polar(c.x, c.y, far, (i + 0.5) / count))}Z`).join('')} fill={t.faint} opacity={t.dark ? 0.35 : 0.3} clipPath={`path('M0 0H${n(w)}V${n(h * 1.35)}H0Z')`} />
  }
  if (t.edition === 'cinema') return (
    <g fill={t.lamp}>
      {range(Math.max(3, Math.round(w / 420))).map((i) => { const x = (i + 0.2 + next() * 0.6) * 420, lean = (next() - 0.5) * 520; return <path key={i} d={`M${n(x - 5)} ${n(h * 1.2)}L${n(x + lean - 80)} 0H${n(x + lean + 80)}L${n(x + 5)} ${n(h * 1.2)}Z`} opacity="0.06" /> })}
    </g>
  )
  return <>{ruled}</>
}
/** A wet edge. */
function blot(x: number, y: number, q: number, next: () => number) {
  const points = range(9).map((i) => polar(x, y, q * (0.72 + next() * 0.5), i / 9)), mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const
  return `M${at(mid(points[8], points[0]))}` + points.map((p, i) => `Q${at(p)} ${at(mid(p, points[(i + 1) % 9]))}`).join('') + 'Z'
}
/** What an edition puts around every wall. It stays in the margins. */
function Surround({ t, w, h, seed }: { t: Tones; w: number; h: number; seed: number }) {
  const next = numbers(seed + 5)
  if (t.edition === 'night') return (
    <g>
      <path d={range(Math.min(420, Math.round((w * h) / 5200))).map(() => { const x = next() * w, y = next() * h; return `M${n(x)} ${n(y)}h0.01` }).join('')} stroke={t.ink} strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      {range(3).map((i) => <circle key={i} cx={n(w * (0.2 + next() * 0.7))} cy={n(h * 1.1)} r={n(h * (0.7 + i * 0.28))} fill="none" stroke={t.faint} strokeWidth="0.8" strokeDasharray={i % 2 ? '2 7' : undefined} opacity="0.8" />)}
    </g>
  )
  if (t.edition === 'monsoon') return <g fill={t.faint}>{range(Math.max(3, Math.round(w / 380))).map((i) => <path key={i} d={blot(next() * w, h * (0.35 + next() * 0.75), 130 + next() * 260, next)} opacity={n(0.1 + next() * 0.14)} />)}</g>
  return null
}
function Border({ t, w, h }: { t: Tones; w: number; h: number }) {
  if (t.edition === 'matchbox') {
    const s = 13, across = Math.round(w / (s * 1.6)), step = w / across
    const teeth = (y: number, way: number) => range(across).map((i) => `M${n(i * step)} ${n(y)}L${n((i + 0.5) * step)} ${n(y + way * s * 0.72)}L${n((i + 1) * step)} ${n(y)}Z`).join('')
    return <g><path d={`M0 0H${w}V${s * 0.55}H0ZM0 ${n(h - s * 0.55)}H${w}V${n(h)}H0Z`} fill={t.line} /><path d={teeth(s * 0.55, 1) + teeth(h - s * 0.55, -1)} fill={t.line} /><path d={`M0 ${s * 1.5}H${w}M0 ${n(h - s * 1.5)}H${w}`} stroke={t.ink} strokeWidth="1.6" /></g>
  }
  if (t.edition === 'cinema') {
    const step = 24, hole = (y: number) => range(Math.ceil(w / step)).map((i) => `M${i * step + 7} ${n(y)}h10v7h-10z`).join('')
    return <g><path d={`M0 0H${w}V15H0ZM0 ${n(h - 15)}H${w}V${n(h)}H0Z`} fill="#070608" /><path d={hole(4) + hole(h - 11)} fill={mix(t.ground, t.ink, 0.5)} /></g>
  }
  return null
}

type Chapter = { id: Wing; t: Tones; width: number; /** One window, or one page. */ view: number; height?: number; title: ReactNode; lead?: ReactNode; className?: string; children?: ReactNode; art: ReactNode; legend: ReactNode; drawn?: string; words?: string; page?: boolean; seed?: number; grain?: boolean }
/** One chapter: its wall, its picture, its words and how to read it. `drawn` says what is only decoration. */
export function Chapter({ id, t, width, view, height, title, lead, className = '', children, art, legend, drawn, words, page, seed = 1, grain = true }: Chapter) {
  const wide = width, tall = height ?? 0, own = useId()
  const colours = { width, '--view': view + 'px', ...(page && { height }), background: t.ground, color: t.ink, '--quiet': t.quiet, '--line': t.line, '--ground': t.ground, '--ink': t.ink, '--faint': t.faint, '--sheet': t.sheet, '--on-sheet': t.onSheet, '--on-earth': t.onEarth, '--lamp': t.lamp }
  return (
    <section id={page ? undefined : 'wr-' + id} className={'wr-chapter wr-' + id + (t.plain ? ' wr-plain' : ' wr-rich') + ' wr-in-' + t.edition + ' wr-letters-' + t.letters + (page ? ' wr-as-page ' : ' ') + className} data-light={t.light} data-dark={t.dark || undefined} aria-labelledby={own} style={colours as CSSProperties}>
      {tall > 0 && (
        <svg className="wr-art" width={wide} height={tall} viewBox={`0 0 ${wide} ${tall}`} aria-hidden="true">
          <rect width={wide} height={tall} fill={t.ground} />
          <Surround t={t} w={wide} h={tall} seed={seed} />{grain && <Paper w={wide} h={tall} colour={t.faint} kind={t.paper} seed={seed} />}
        </svg>
      )}
      {art}
      {tall > 0 && (t.edition === 'matchbox' || t.edition === 'cinema') && <svg className="wr-art wr-over" width={wide} height={tall} viewBox={`0 0 ${wide} ${tall}`} aria-hidden="true"><Border t={t} w={wide} h={tall} /></svg>}
      <header className="wr-words">
        <h2 id={own} lang={typeof title === 'string' ? lang(title) : undefined}>{title}</h2>
        {lead && <div className="wr-lead">{lead}</div>}
        {words && <p className="wr-own" lang={lang(words)}>{words}</p>}
      </header>
      {children}
      {page ? drawn && <p className="wr-drawn">{drawn}</p> : <details className="wr-legend"><summary>How to read this</summary><div>{drawn && <p>{drawn}</p>}{legend}</div></details>}
    </section>
  )
}

export type Box = { x: number; y: number; w: number; h: number; /** Degrees, about its centre. */ turn?: number }
export type Fact = readonly [name: string, value: string]
type Thing = { key: string; title: string; href?: string }
/**
 * The things in a picture that can be opened: a button over each, and one sheet that tells what is recorded about it.
 * `boxes` are in the order of `items`.
 */
export function Things<T extends Thing>({ items, boxes, facts, label, page }: { items: readonly T[]; boxes: readonly Box[]; facts: (item: T) => readonly (Fact | false | undefined)[]; label: string; page?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null), [open, show] = useState<T>()
  if (page) return null
  return (
    <>
      <ul className="wr-things" aria-label={label}>
        {boxes.map((b, i) => items[i] && <li key={items[i].key}><button type="button" style={{ left: b.x, top: b.y, width: b.w, height: b.h, rotate: b.turn ? b.turn + 'deg' : undefined }} onClick={() => { show(items[i]); dialog.current?.showModal() }}><span lang={lang(items[i].title)}>{items[i].title}</span></button></li>)}
      </ul>
      <dialog ref={dialog} className="wr-inside wr-record" aria-label={open?.title} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        {open && (
          <div>
            <h3 lang={lang(open.title)}>{open.title}</h3>
            <dl>{facts(open).map((f) => f && <div key={f[0]}><dt>{f[0]}</dt><dd>{f[1]}</dd></div>)}</dl>
            <p className="wr-inside-links">{open.href ? <Link to={open.href}>Open the record</Link> : <span />}<button type="button" onClick={() => dialog.current?.close()}>Close</button></p>
          </div>
        )}
      </dialog>
    </>
  )
}
/** The same facts as the picture, in words, for the legend. */
export function Told<T extends Thing>({ items, say }: { items: readonly T[]; say: (item: T) => string }) {
  return <ul>{items.map((i) => <li key={i.key} lang={lang(i.title)}>{say(i)}</li>)}</ul>
}

/** The moon from its phase in eighths: 0 is new and 4 is full. */
export function Moon({ x, y, r, phase, lit, dim, edge }: { x: number; y: number; r: number; phase: number; lit: string; dim: string; edge: string }) {
  const half = Math.abs(Math.cos((phase * Math.PI) / 4)) * r, p = phase <= 4 ? phase : 8 - phase
  return (
    <g transform={`translate(${n(x)} ${n(y)})${phase <= 4 ? '' : ' scale(-1 1)'}`}>
      <circle r={n(r)} fill={phase === 4 ? lit : dim} stroke={edge} strokeWidth={Math.max(0.7, r * 0.09)} />
      {p > 0 && p < 4 && <path d={`M0 ${n(-r)}A${n(r)} ${n(r)} 0 0 1 0 ${n(r)}A${n(half)} ${n(r)} 0 0 ${p > 2 ? 1 : 0} 0 ${n(-r)}Z`} fill={lit} />}
    </g>
  )
}
/** A small mark for each season, drawn around its own centre. */
export function SeasonMark({ season, s, colour }: { season: Season; s: number; colour: string }) {
  const k = (v: number) => (v * s).toFixed(2)
  if (season === 'Winter') return <path d={range(3).map((i) => { const a = (i * Math.PI) / 3; return `M${k(Math.cos(a))} ${k(Math.sin(a))}L${k(-Math.cos(a))} ${k(-Math.sin(a))}` }).join('')} stroke={colour} strokeWidth={s * 0.22} strokeLinecap="round" />
  if (season === 'Spring') return <g fill={colour}>{range(5).map((i) => { const a = (i * Math.PI * 2) / 5; return <circle key={i} cx={k(Math.cos(a) * 0.6)} cy={k(Math.sin(a) * 0.6)} r={k(0.4)} /> })}</g>
  if (season === 'Summer') return (
    <g stroke={colour} strokeWidth={s * 0.2} strokeLinecap="round">
      <circle r={k(0.42)} fill={colour} stroke="none" />
      <path d={range(8).map((i) => { const a = (i * Math.PI) / 4; return `M${k(Math.cos(a) * 0.7)} ${k(Math.sin(a) * 0.7)}L${k(Math.cos(a) * 1.05)} ${k(Math.sin(a) * 1.05)}` }).join('')} />
    </g>
  )
  if (season === 'Monsoon') return <path d={[-0.5, 0.2, 0.9].map((x) => `M${k(x)} ${k(-0.8)}l${k(-0.4)} ${k(1.4)}`).join('')} stroke={colour} strokeWidth={s * 0.24} strokeLinecap="round" />
  return <path d={`M${k(-1)} ${k(0.5)}Q${k(-0.3)} ${k(-1)} ${k(1)} ${k(-0.6)}Q${k(0.6)} ${k(0.9)} ${k(-1)} ${k(0.5)}Z`} fill={colour} />
}
/** A rolling outline across the wall. */
export const rolling = (w: number, base: number, high: number, wave: number, phase: number) =>
  range(Math.ceil(w / 22) + 1).map((i) => `${i ? 'L' : 'M'}${i * 22} ${n(base - high * (Math.sin((i * 22) / wave + phase) * 0.6 + Math.sin((i * 22) / (wave * 0.43) + phase * 2) * 0.4))}`).join('')
/** The quiet sign that some of a long list is drawn and all of it is in the words. */
export const rest = (all: number, drawn: number, name: string) => (all > drawn ? `${drawn.toLocaleString('en-IN')} of ${all.toLocaleString('en-IN')} ${name} are drawn. All of them are listed here.` : undefined)
