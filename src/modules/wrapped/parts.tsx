import type { CSSProperties, ReactNode } from 'react'
import { range } from '../keepsakes/lines'
import { n, type ChapterId, type Ends } from './line'
import type { Retrospective } from './model'
import type { Season, Tones } from './style'

export type ChapterProps = { r: Retrospective; t: Tones; w: number; h: number; ends: Ends }
/** A point on a circle. `turn` goes clockwise from the top, from 0 to 1. */
export const polar = (x: number, y: number, r: number, turn: number) => { const a = (turn - 0.25) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const }
export const at = (p: readonly [number, number]) => n(p[0]) + ' ' + n(p[1])
export const dayText = (d: string, month: 'long' | 'short' = 'long', year = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month, ...(year && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'))
/** The line of the year. It is drawn as its chapter comes into view, and is whole in a still picture. */
export const TheLine = ({ d, t, width = 3.4 }: { d: string; t: Tones; width?: number }) => <path className="wr-line" d={d} pathLength={1} fill="none" stroke={t.line} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />

type Chapter = { id: ChapterId; t: Tones; width: number; title: ReactNode; lead?: ReactNode; className?: string; children?: ReactNode; art: ReactNode; legend: ReactNode }
/** One chapter: its wall, its picture, its words and how to read it. */
export function Chapter({ id, t, width, title, lead, className = '', children, art, legend }: Chapter) {
  const colours = { width, background: t.ground, color: t.ink, '--quiet': t.quiet, '--line': t.line, '--ground': t.ground, '--ink': t.ink, '--faint': t.faint, '--sheet': t.sheet }
  return (
    <section id={'wr-' + id} className={'wr-chapter wr-' + id + ' wr-' + t.edition + ' ' + className} data-light={t.light} aria-labelledby={'wr-h-' + id} style={colours as CSSProperties}>
      {art}
      <header className="wr-words">
        <h2 id={'wr-h-' + id}>{title}</h2>
        {lead && <div className="wr-lead">{lead}</div>}
      </header>
      {children}
      <details className="wr-legend"><summary>How to read this</summary><div>{legend}</div></details>
    </section>
  )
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
/** Laid paper: close lines one way and wide ones the other. */
export const Paper = ({ w, h, colour }: { w: number; h: number; colour: string }) => (
  <g stroke={colour} opacity="0.5">
    <path d={range(Math.ceil(h / 7)).map((i) => `M0 ${i * 7 + 3.5}H${n(w)}`).join('')} strokeWidth="0.45" />
    <path d={range(Math.ceil(w / 84)).map((i) => `M${i * 84 + 40} 0V${n(h)}`).join('')} strokeWidth="0.8" />
  </g>
)
/** A rolling outline across the wall. */
export const rolling = (w: number, base: number, high: number, wave: number, phase: number) =>
  range(Math.ceil(w / 22) + 1).map((i) => `${i ? 'L' : 'M'}${i * 22} ${n(base - high * (Math.sin((i * 22) / wave + phase) * 0.6 + Math.sin((i * 22) / (wave * 0.43) + phase * 2) * 0.4))}`).join('')
