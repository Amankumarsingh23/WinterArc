import type { ReactNode } from 'react'
import { mix, range } from '../keepsakes/lines'
import { glide, n } from './line'
import type { Retrospective } from './model'
import { amountOf, Chapter, lang, TheLine, type ChapterProps } from './parts'
import { titleOf } from './walls'

/** Chapter 9. Paper, a lamp and the owner's words. The line becomes the writing line, and ends. No figures. */
export function Letter({ r, t, w, h, ends, rendition = 'auto', title, words, page, children, part }: ChapterProps & { /** How to begin, when nothing is written yet. */ children?: ReactNode; /** In a book a long letter goes on over several pages. */ part?: { of: number; at: number } }) {
  const wide = w > h * 1.05, only = rendition === 'page', later = !!part?.at
  const sheet = wide ? { x: w * 0.37, y: h * 0.075, w: w * 0.5, h: h * 0.86 } : page ? { x: w * 0.1, y: h * 0.07, w: w * 0.8, h: h * 0.84 } : { x: 14, y: h * 0.135, w: w - 28, h: h * 0.78 }
  const inset = sheet.w * (page || wide ? 0.11 : 0.08), top = sheet.y + sheet.h * (later ? 0.07 : wide ? 0.2 : page ? 0.17 : 0.13), rule = top - h * 0.03, end = sheet.x + sheet.w * (words ? 0.46 : 0.6), paper = only ? t.ground : t.sheet, ink = only ? t.ink : t.onSheet
  const lamp = { x: wide ? w * 0.2 : w * 0.8, y: h * 0.93, s: h / 820 }
  return (
    <Chapter
      id="letter" t={t} width={w} view={w} height={h} page={page} seed={r.seed + 7} className={(wide ? '' : 'wr-tall ') + (only ? 'wr-only' : '')} title={later ? <span className="wr-hidden">{title || titleOf('letter', r)}, continued</span> : title || titleOf('letter', r)}
      legend={<p>These are your own words, exactly as you wrote them. Atlas never writes here. The lamp and the paper are decoration, and the red line ends where the year does.</p>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {!only && wide && <>
            <path d={`M0 ${n(h * 0.93)}H${n(w)}V${n(h)}H0Z`} fill={mix(t.ground, t.ink, t.plain ? 0.04 : 0.14)} /><path d={`M0 ${n(h * 0.93)}H${n(w)}`} stroke={t.ink} strokeWidth="1.2" />
            {/* The light falls on the desk as a flat pale shape. Nothing glows. */}
            <path d={`M${n(lamp.x + 78 * lamp.s)} ${n(lamp.y - 300 * lamp.s)}L${n(lamp.x + 620 * lamp.s)} ${n(h * 0.93)}H${n(lamp.x - 40 * lamp.s)}Z`} fill={t.lamp} opacity={t.plain ? 0.22 : 0.3} />
            <g transform={`translate(${n(lamp.x)} ${n(lamp.y)}) scale(${lamp.s.toFixed(3)})`} stroke={t.ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
              <path d="M-64 0Q-62 -16 -22 -19H22Q62 -16 64 0Z" fill={t.plain ? t.sheet : t.seasons.Monsoon} /><path d="M0 -19L-58 -190L24 -340" fill="none" strokeWidth="6" /><circle cx="-58" cy="-190" r="8" fill={t.sheet} />
              <path d="M2 -372L66 -330L96 -262Q44 -232 -8 -290Z" fill={t.plain ? t.sheet : t.seasons.Monsoon} /><path d="M96 -262Q44 -232 -8 -290Q20 -252 44 -246Q74 -240 96 -262Z" fill={t.lamp} />
              {!t.plain && <path d={range(6).map((i) => `M${8 + i * 9} ${-362 + i * 8}q-10 36 ${-12 + i * 6} ${62 + i * 7}`).join('')} fill="none" strokeWidth="1.2" opacity="0.6" />}
            </g>
          </>}
          {!only && <>
            <path d={`M${n(sheet.x + 7)} ${n(sheet.y + 9)}h${n(sheet.w)}v${n(sheet.h)}h${n(-sheet.w)}z`} fill={t.ink} opacity="0.13" /><path d={`M${n(sheet.x)} ${n(sheet.y)}h${n(sheet.w)}v${n(sheet.h)}h${n(-sheet.w)}z`} fill={paper} stroke={mix(paper, t.ink, 0.3)} strokeWidth="1" />
            {!words && <path d={range(Math.floor((sheet.y + sheet.h * 0.94 - top) / (h * 0.048))).map((i) => `M${n(sheet.x + inset)} ${n(top + (i + 1.2) * h * 0.048)}h${n(sheet.w - inset * 2)}`).join('')} stroke={mix(paper, ink, 0.16)} strokeWidth="1" />}
          </>}
          {!later && <TheLine t={{ ...t, ground: paper }} d={`M0 ${n(ends.enter * h)}${glide(0, ends.enter * h, sheet.x + inset, rule, 0.62)}H${n(end)}`} />}
          {!later && <g className="wr-pen" transform={`translate(${n(end + 2)} ${n(rule)}) rotate(-38) scale(${n(Math.max(0.62, h / 900))})`} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"><path d="M0 0L22 -7V7Z" fill={t.lamp} /><path d="M22 -7L34 -9H150Q160 -9 160 0Q160 9 150 9H34L22 7Z" fill={t.plain ? paper : mix(t.line, '#1b1b1b', 0.25)} /><path d="M0 0L15 0M92 -9V9M98 -9V9" fill="none" /></g>}
        </svg>
      }
    >
      <div className="wr-written" tabIndex={page ? undefined : 0} role={page ? undefined : 'region'} aria-label={page ? undefined : 'The letter'} style={{ left: sheet.x + inset, top, width: sheet.w - inset * 2, height: sheet.y + sheet.h * 0.95 - top, color: ink }}>
        {words ? words.split(/\n{2,}/).map((p, i) => <p key={i} lang={lang(p)}>{p}</p>) : children}
      </div>
    </Chapter>
  )
}

/** Career, people, money and practical life: the ones the owner added by hand, in the plainest style there is. */
export function Drawer({ r, t, w, h, ends, page }: ChapterProps) {
  const wide = w > h * 1.05, rows = ledger(r), worlds = [...new Set(rows.map((x) => x.world))], x = wide ? w * 0.36 : page ? w * 0.1 : 16, width = wide ? w * 0.57 : w - x * 2, y = h * (wide ? 0.1 : 0.17), tall = h * (wide ? 0.8 : 0.72), bar = 28
  return (
    <Chapter
      id="drawer" t={t} width={w} view={w} height={h} page={page} seed={r.seed + 9} className={wide ? '' : 'wr-tall'} title="The Private Drawer"
      lead={<p>For you alone. You added {worlds.length === 1 ? 'this' : 'each of these'} by hand, and nothing here goes into a copy you share.</p>}
      legend={<><p>Each line is a figure from that world, with the same definition as everywhere else in Atlas. A dash means it was not recorded, which is not the same as zero. Currencies are never added together.</p><ul>{r.definitions.filter((d) => rows.some((x) => x.metric === d.metric)).map((d) => <li key={d.metric}>{d.name}: {d.meaning}</li>)}</ul></>}
      art={
        <svg className="wr-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <rect x={n(x)} y={n(y)} width={n(width)} height={n(tall)} fill={t.sheet} stroke={t.ink} strokeWidth="1.2" />
          <path d={range(Math.floor(tall / bar) - 1).map((i) => `M${n(x)} ${n(y + (i + 1) * bar)}h${n(width)}`).join('')} stroke={mix(t.sheet, t.seasons.Winter, 0.45)} strokeWidth="0.8" /><path d={`M${n(x + width * 0.68)} ${n(y)}v${n(tall)}M${n(x + width * 0.68 + 3)} ${n(y)}v${n(tall)}M${n(x + 22)} ${n(y)}v${n(tall)}`} stroke={mix(t.sheet, t.line, 0.5)} strokeWidth="0.8" />
          <TheLine t={t} d={`M0 ${n(ends.enter * h)}${glide(0, ends.enter * h, x, y + tall + 8)}H${n(x + width)}${glide(x + width, y + tall + 8, w, ends.leave * h)}`} />
        </svg>
      }
    >
      <div className="wr-ledger" tabIndex={page ? undefined : 0} role={page ? undefined : 'region'} aria-label={page ? undefined : 'Private figures'} style={{ left: x, top: y, width, height: tall, color: t.onSheet }}>
        <table>
          {worlds.map((world) => <tbody key={world}><tr><th colSpan={2} scope="rowgroup">{world}</th></tr>{rows.filter((f) => f.world === world).map((f) => <tr key={f.metric + (f.currency ?? '')}><td>{f.name}</td><td>{f.amount}</td></tr>)}</tbody>)}
        </table>
        {!rows.length && <p>Nothing is recorded in these worlds for these dates.</p>}
      </div>
    </Chapter>
  )
}
const closed = ['Career', 'Inner Circle', 'MoneyOS', 'Life Admin']
export const inDrawer = (world: string) => closed.includes(world)
/** A figure in words. Money is kept in minor units, and each currency says how many it has. */
export function amountWords(f: Retrospective['figures'][number]): string {
  if (f.value === null || f.state === 'none' || f.state === 'unmeasured') return '–'
  if (f.currency) { const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: f.currency }); return money.format(f.value / 10 ** (money.resolvedOptions().maximumFractionDigits ?? 2)) }
  return f.unit === 'minutes' ? (f.value >= 60 ? amountOf(Math.round(f.value / 6) / 10, 'hour') : amountOf(f.value, 'minute')) : f.value.toLocaleString('en-IN')
}
export const ledger = (r: Retrospective) => r.figures.filter((f) => inDrawer(f.world) && f.state !== 'none').map((f) => ({ ...f, amount: amountWords(f) }))
