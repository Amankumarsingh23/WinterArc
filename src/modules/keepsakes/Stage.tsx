import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import type { Composition } from '../../core/keepsake-schema'
import { usePlates } from '../press/photos'
import { papers } from './compose'
import { useInkedPlates } from './ink'
import { photoStates } from './repository'
import { sheetClass, sheetSize, sides, type Shown } from './Artifact'

/** The photographs of one composition, checked and then opened. Undefined until all of them are known. */
export function useShown(db: WinterDB, c: Composition | undefined): Shown | undefined {
  const key = JSON.stringify((c?.leaves ?? []).flatMap((l) => l.photos).map(({ id, print, bytes }) => ({ id, print, bytes })))
  const checked = useLiveQuery(async () => ({ key, states: await photoStates(db, JSON.parse(key)) }), [db, key])
  const states = checked?.key === key ? checked.states : undefined
  // Only photographs that may be shown are opened. The others never reach the page.
  const plates = usePlates(db, states ? [...states].filter(([, s]) => s === 'ready').map(([id]) => id) : [])
  const inked = useInkedPlates(plates, !!c?.inked)
  return states && plates && inked && [...states].every(([id, s]) => s !== 'ready' || plates.has(id)) ? { states, plates: inked } : undefined
}

const pixels = 96 / 25.4
/** The sheets at their printed size, scaled to the space there is. `onOver` says which sides hold too much. */
export function Stage({ c, shown, onOver }: { c: Composition; shown: Shown | undefined; onOver?: (over: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0), [heights, setHeights] = useState<number[]>([])
  const [reading, read] = useState(false)
  const list = shown ? sides(c, shown) : [], paper = papers[c.size], full = paper.width * pixels
  const scale = width ? Math.min(1, width / full) : 1
  const count = list.length
  useLayoutEffect(() => {
    const frame = box.current
    if (!frame || !count) return
    const measure = () => {
      setWidth(frame.clientWidth)
      setHeights(Array.from(frame.querySelectorAll<HTMLElement>('.ka'), (el) => el.offsetHeight))
    }
    const watch = new ResizeObserver(measure)
    watch.observe(frame)
    frame.querySelectorAll('.ka').forEach((el) => watch.observe(el))
    measure()
    return () => watch.disconnect()
  }, [count, reading])
  const over = reading ? '' : list.filter((_, i) => heights[i] > paper.height * pixels + 3).map((s) => s.name).join()
  useEffect(() => { if (!reading && heights.length) onOver?.(over ? over.split(',') : []) }, [over, reading, heights.length, onOver])
  // Paper is always the laid-out page, even when the reading size was open.
  useEffect(() => {
    const page = () => flushSync(() => read(false))
    window.addEventListener('beforeprint', page)
    return () => window.removeEventListener('beforeprint', page)
  }, [])
  return (
    <div className="ks-stage">
      <style>{`@page { size: ${paper.page}; margin: ${c.long ? '15mm 0' : '0'}; }`}</style>
      {width > 0 && scale < 0.75 && <button type="button" className="ks-no-print" aria-pressed={reading} onClick={() => read(!reading)}>{reading ? 'Show the whole page' : 'Read at full size'}</button>}
      <div ref={box} className="ks-sheets">
        {!shown && <p role="status">Opening photographs…</p>}
        {list.map((s, i) => (
          <div key={s.name} className="ks-scale" style={reading || !heights[i] ? undefined : { width: full * scale, height: heights[i] * scale }}>
            <article className={sheetClass(c) + (reading ? ' ka-fluid' : '')} data-side={s.name} aria-label={c.kind + ', ' + s.name.toLowerCase()} style={{ ...sheetSize(c), transform: reading ? undefined : `scale(${scale})`, transformOrigin: '0 0' }}>{s.node}</article>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Opens the print dialog once every typeface and photograph is ready. */
export async function printSheets(root: HTMLElement) {
  await document.fonts.ready
  await Promise.all(Array.from(root.querySelectorAll<HTMLImageElement>('.ka img'), (img) => img.decode().catch(() => {})))
  window.print()
}
