import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-400-italic.css'
import type { WinterDB } from '../../core/database'
import { useInkedPlates } from '../keepsakes/ink'
import { usePlates, type Plates } from '../press/photos'
import { chapterIds, endsOf, type ChapterId } from './line'
import type { Retrospective } from './model'
import { Opening } from './Opening'
import { Road } from './Road'
import { lightAt, tonesOf, type EditionId } from './style'
import { Windows } from './Windows'

/**
 * The Journey. The chapters stand side by side along one wall and the reader walks to the right, so the line of
 * one chapter runs into the next at the edge they share. Nothing moves unless the reader does.
 */
const names: Partial<Record<ChapterId, string>> = { opening: 'Opening', moments: 'Moments', road: 'Road' }
const order: ChapterId[] = ['opening', 'moments', 'road']

export function Journey({ db, r, edition, still, children }: { db: WinterDB; r: Retrospective; edition: EditionId; still: boolean; children: ReactNode }) {
  const wall = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number }>(), [here, setHere] = useState(0)
  const ids = useMemo(() => r.panes.flatMap((p) => (p.moment?.type === 'photograph' ? [p.moment.id] : [])), [r])
  const large = usePlates(db, ids)
  // The small copies are enough for the engraved windows, and quicker to ink.
  const small = useMemo<Plates | undefined>(() => large && new Map([...large].map(([id, p]) => [id, p && { ...p, url: ids.length > 3 ? p.small : p.url }])), [large, ids])
  const inked = useInkedPlates(small, edition === 'almanac')
  const ends = endsOf(order)

  useLayoutEffect(() => {
    const el = wall.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    const el = wall.current
    if (!el) return
    const places = () => { const mid = el.scrollLeft + el.clientWidth * 0.5; setHere(Math.max(0, [...el.querySelectorAll<HTMLElement>('.wr-chapter')].findLastIndex((c) => c.offsetLeft <= mid))) }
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
  }, [])
  const walk = (to: number) => wall.current?.scrollTo({ left: to, behavior: still || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const go = (i: number) => { const c = wall.current?.querySelectorAll<HTMLElement>('.wr-chapter')[i]; if (c) walk(c.offsetLeft) }
  const keys = (e: KeyboardEvent) => {
    const el = wall.current
    if (!el || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('dialog, input, textarea, select')) return
    const by = { ArrowRight: 0.4, ArrowLeft: -0.4, PageDown: 0.92, PageUp: -0.92 }[e.key], end = { Home: 0, End: el.scrollWidth }[e.key]
    if (by === undefined && end === undefined) return
    e.preventDefault()
    walk(end ?? el.scrollLeft + by! * el.clientWidth)
  }
  const chapters = size && order.map((id, i) => {
    const props = { r, t: tonesOf(edition, lightAt(chapterIds.indexOf(id), chapterIds.length)), ...size, ends: ends[i] }
    return id === 'opening' ? <Opening key={id} {...props} /> : id === 'moments' ? <Windows key={id} {...props} plates={inked} large={large} /> : <Road key={id} {...props} />
  })
  const rail = tonesOf(edition, lightAt(chapterIds.indexOf(order[here]), chapterIds.length))
  return (
    <main className="wr-journey" data-still={still || undefined} onKeyDown={keys}>
      <h1 className="wr-hidden">Life Wrapped, {r.span.title}</h1>
      <div ref={wall} className="wr-wall" tabIndex={0} role="region" aria-label="The Journey. Use the left and right arrow keys to walk.">{chapters}</div>
      <nav className="wr-bar" aria-label="The Journey" style={{ color: rail.ink, background: rail.ground, borderColor: rail.faint }}>
        <Link to="/atlas/wrapped">Life Wrapped</Link>
        <ol>{order.map((id, i) => <li key={id}><button type="button" aria-current={here === i ? 'step' : undefined} onClick={() => go(i)}>{names[id]}</button></li>)}</ol>
        {children}
      </nav>
    </main>
  )
}
