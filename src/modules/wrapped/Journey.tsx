import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { arrange, type Choices } from './content'
import { endsOf, type Wing } from './line'
import type { Retrospective } from './model'
import { lightAt } from './style'
import { Behind, Curtain, Room, tonesFor, useHung } from './Wall'
import { shortNames, walk } from './walls'

/**
 * The Journey. The chapters stand side by side along one wall and the reader walks to the right, so the line of
 * one chapter runs into the next at the edge they share. Nothing moves unless the reader does.
 */
type Props = { db: WinterDB; r: Retrospective; choices: Choices; still: boolean; allowed?: ReadonlySet<string>; back: { to: string; name: string }; invitation?: ReactNode; children?: ReactNode }
export const withDrawer = (list: Wing[], drawer: boolean): Wing[] => (drawer ? [...list.filter((id) => id !== 'letter'), 'drawer', ...list.filter((id) => id === 'letter')] : list)

export function Journey({ db, r: read, choices, still, allowed, back, invitation, children }: Props) {
  const wall = useRef<HTMLDivElement>(null), r = useMemo(() => arrange(read, choices), [read, choices])
  const [size, setSize] = useState<{ w: number; h: number }>(), [here, setHere] = useState(0), [near, approach] = useState<ReadonlySet<Wing>>(new Set<Wing>(['opening']))
  const hung = useHung(db, r, choices.style, allowed)
  const order = useMemo(() => withDrawer(walk(choices.order, r), !!choices.drawer.length), [choices.order, choices.drawer, r])
  const ends = endsOf(order), shown = Math.min(here, order.length - 1)

  useLayoutEffect(() => {
    const el = wall.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [])
  const places = useCallback(() => {
    const el = wall.current
    if (!el) return
    const all = [...el.querySelectorAll<HTMLElement>('.wr-chapter')], mid = el.scrollLeft + el.clientWidth * 0.5
    setHere(Math.max(0, all.findLastIndex((c) => c.offsetLeft <= mid)))
    // A chapter opens when it is a window and a half away, and then stays.
    const reach = el.clientWidth * 1.5, close = all.filter((c) => c.offsetLeft < el.scrollLeft + el.clientWidth + reach && c.offsetLeft + c.offsetWidth > el.scrollLeft - reach).map((c) => c.id.slice(3) as Wing)
    approach((old) => (close.every((id) => old.has(id)) ? old : new Set([...old, ...close])))
  }, [])
  useEffect(() => { if (size) places() }, [size, order, places])
  useEffect(() => {
    const el = wall.current
    if (!el) return
    // A wheel that only turns up and down walks along the wall, unless the reader is in something that scrolls itself.
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      for (let x = e.target as HTMLElement | null; x && x !== el; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1)
    }
    el.addEventListener('scroll', places, { passive: true })
    el.addEventListener('wheel', wheel, { passive: false })
    return () => { el.removeEventListener('scroll', places); el.removeEventListener('wheel', wheel) }
  }, [places])
  const stroll = (to: number) => wall.current?.scrollTo({ left: to, behavior: still || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const go = (i: number) => { const c = wall.current?.querySelectorAll<HTMLElement>('.wr-chapter')[i]; if (c) stroll(c.offsetLeft) }
  const step = (way: number) => { const el = wall.current; if (el) stroll(el.scrollLeft + way * el.clientWidth * 0.92) }
  const keys = (e: KeyboardEvent) => {
    const el = wall.current
    if (!el || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('dialog, input, textarea, select')) return
    const by = { ArrowRight: 0.4, ArrowLeft: -0.4, PageDown: 0.92, PageUp: -0.92 }[e.key], end = { Home: 0, End: el.scrollWidth }[e.key]
    if (by === undefined && end === undefined) return
    e.preventDefault()
    stroll(end ?? el.scrollLeft + by! * el.clientWidth)
  }
  const rail = tonesFor(choices.style, order[shown], lightAt(shown, order.length))
  return (
    <main className="wr-journey" data-still={still || undefined} onKeyDown={keys}>
      <h1 className="wr-hidden">Life Wrapped, {choices.title}</h1>
      <div ref={wall} className="wr-wall" tabIndex={0} role="region" aria-label="The Journey. Use the left and right arrow keys to walk.">
        {size && order.map((id, i) => {
          const curtain = <Curtain key={id} id={id} r={r} choices={choices} light={lightAt(i, order.length)} {...size} />
          return near.has(id) ? <Behind key={id} curtain={curtain}><Room id={id} r={r} choices={choices} light={lightAt(i, order.length)} {...size} ends={ends[i]} hung={hung} invitation={invitation} /></Behind> : curtain
        })}
      </div>
      <nav className="wr-bar" aria-label="The Journey" style={{ color: rail.ink, background: rail.ground, borderColor: rail.faint }}>
        <Link className="wr-back" to={back.to}>{back.name}</Link>
        <div className="wr-steps">
          <button type="button" onClick={() => step(-1)} aria-label="Walk back"><Arrow way={-1} /></button>
          <ol>{order.map((id, i) => <li key={id}><button type="button" aria-current={shown === i ? 'step' : undefined} onClick={() => go(i)}>{shortNames[id]}</button></li>)}</ol>
          <label className="wr-pick"><span className="wr-hidden">Chapter</span><select value={shown} onChange={(e) => go(Number(e.target.value))}>{order.map((id, i) => <option key={id} value={i}>{i + 1} of {order.length}: {shortNames[id]}</option>)}</select></label>
          <button type="button" onClick={() => step(1)} aria-label="Walk on"><Arrow way={1} /></button>
        </div>
        <div className="wr-more">{size && size.w <= 640 ? <details className="wr-menu" style={{ background: rail.ground }}><summary>More</summary><div>{children}<Link to={back.to}>{back.name}</Link></div></details> : children}</div>
      </nav>
    </main>
  )
}
const Arrow = ({ way }: { way: -1 | 1 }) => <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><path d={way > 0 ? 'M1 7H24M18 1.5L24 7L18 12.5' : 'M25 7H2M8 1.5L2 7L8 12.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
