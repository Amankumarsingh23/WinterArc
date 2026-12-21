import { useMemo } from 'react'
import { mix, numbers, range } from '../keepsakes/lines'
import { clothOf } from './cloth'
import type { Choices } from './content'
import { n, type Wing } from './line'
import type { Retrospective } from './model'
import { sheet } from './pages'
import { lang, TheLine } from './parts'
import { lightAt, type Light } from './style'
import { Room, tonesFor, type Cast, type Hung } from './Wall'

/**
 * The front of a book: one of six designs. A cover says the title and the dates and nothing else. Its windows are
 * only lamps and its road has no landmarks, so it may lie on a table or stand in the cabinet. A photograph is on it
 * only when the owner put it there.
 */
const { w: W, h: H } = sheet
const lightOf: Record<string, Light> = { wheel: 'Dawn', house: 'Dusk', road: 'Midnight', cloth: 'Dusk' }
export function Cover({ r, c, hung, cast }: { r: Retrospective; c: Choices; hung: Hung; cast?: Cast }) {
  const photo = c.style.cover === 'photo' ? hung.large?.get(c.coverPhoto ?? '') : undefined, design = c.style.cover === 'photo' && !photo ? 'letters' : c.style.cover
  const light = lightOf[design] ?? lightAt(0, 9), t = tonesFor(c.style, design === 'house' ? 'moments' : design === 'road' ? 'road' : 'opening', light)
  // The pictures of a cover are drawn from the dates alone.
  const bare = useMemo<Retrospective>(() => ({ ...r, undated: [], stretches: r.stretches.map((s) => ({ ...s, landmarks: [] })) }), [r])
  const figured = /^\d{4}$/.test(c.title), scene = (id: Wing) => <div aria-hidden="true"><Room id={id} r={bare} choices={{ ...c, titles: {}, captions: {} }} light={light} w={W} h={H} ends={{ enter: 0.74, leave: 0.74 }} hung={hung} page cast={cast} lamps /></div>
  const size = figured ? (design === 'letters' ? 430 : 232) : Math.max(44, Math.min(design === 'letters' ? 150 : 92, 1500 / Math.max(8, [...c.title].length) + 18))
  return (
    <div className={'wr-cover wr-cover-' + design + ' wr-in-' + t.edition + ' wr-letters-' + t.letters + (t.dark ? ' wr-cover-dark' : '')} style={{ background: t.ground, color: t.ink, '--line': t.line, '--ground': t.ground, '--ink': t.ink } as React.CSSProperties}>
      <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect width={W} height={H} fill={t.ground} />{design === 'cloth' && <Cloth t={t} seed={r.seed} />}</svg>
      {design === 'wheel' && <div className="wr-cover-scene" style={{ transformOrigin: `${W / 2}px ${H * 0.57}px`, transform: 'translate(214px, 322px) scale(1.74)' }}>{scene('opening')}</div>}
      {design === 'house' && <div className="wr-cover-scene">{scene('moments')}</div>}
      {design === 'road' && <div className="wr-cover-scene" style={{ transform: `translateX(${-W}px)` }}>{scene('road')}</div>}
      {photo && <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><image href={photo.url} x="0" y="0" width={W} height={H * 0.71} preserveAspectRatio="xMidYMid slice" /><path d={`M0 ${H * 0.71}H${W}`} stroke={t.ink} strokeWidth="1.4" /></svg>}
      {design !== 'wheel' && design !== 'road' && design !== 'house' && <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><TheLine t={t} width={4} d={design === 'cloth' ? `M0 ${H * 0.86}H${W}` : design === 'letters' ? `M0 ${H * 0.83}C260 ${H * 0.83} 300 ${H * 0.9} 470 ${H * 0.9}S680 ${H * 0.79} ${W} ${H * 0.79}` : `M0 ${H * 0.93}C260 ${H * 0.93} 520 ${H * 0.965} ${W} ${H * 0.94}`} /></svg>}
      <div className="wr-cover-words" style={design === 'cloth' ? { background: t.sheet, color: t.onSheet } : undefined}>
        <strong lang={lang(c.title)} className={figured ? 'wr-cover-year' : undefined} style={{ fontSize: size }}>{figured && design === 'letters' ? <>{c.title.slice(0, 2)}<br />{c.title.slice(2)}</> : c.title}</strong>
        {c.title !== r.span.dates && <span>{r.span.dates}</span>}
      </div>
    </div>
  )
}
/** Bookbinder's cloth: a fine weave, a blocked border and one small ornament. */
export function Cloth({ t, seed, w = W, h = H }: { t: ReturnType<typeof tonesFor>; seed: number; w?: number; h?: number }) {
  const base = clothOf(t, seed), thread = mix(base, '#000000', 0.22), gold = t.lamp, next = numbers(seed + 9), petals = 6 + Math.floor(next() * 7), cx = w / 2, cy = h * 0.66
  return (
    <g>
      <rect width={w} height={h} fill={base} />
      <path d={range(Math.ceil(h / 4)).map((i) => `M${(i % 2) * 2} ${i * 4 + 1}H${w}`).join('')} stroke={thread} strokeWidth="1.1" strokeDasharray="2.4 1.8" opacity="0.6" />
      <g fill="none" stroke={gold}><path d={`M46 46H${w - 46}V${h - 46}H46Z`} strokeWidth="3" /><path d={`M56 56H${w - 56}V${h - 56}H56Z`} strokeWidth="1" />
        <g strokeWidth="2.4">{range(petals).map((i) => <path key={i} transform={`rotate(${n((i * 360) / petals)} ${cx} ${n(cy)})`} d={`M${cx} ${n(cy)}q-26 -58 0 -116q26 58 0 116`} />)}<circle cx={cx} cy={n(cy)} r="16" fill={gold} stroke="none" /><circle cx={cx} cy={n(cy)} r="128" strokeWidth="1.2" strokeDasharray="2 7" strokeLinecap="round" /></g>
      </g>
    </g>
  )
}
