import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Activity, BookMarked, BookOpen, Brain, Briefcase, CalendarDays, Camera, ClipboardCheck, CodeXml, Film, Flag,
  HeartHandshake, Landmark, Mail, Mountain, Newspaper, NotebookPen, Palette, Sparkles, Waypoints, type LucideIcon,
} from 'lucide-react'
import type { WinterDB } from '../../core/database'
import { onTablesChanged } from './derived'
import type { World } from './records'

export const root = '/atlas/discover'

/** The filters in the address now. The router redraws a little later, so a quick second change must not start from the drawn ones. */
export const liveParams = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '')
export const worldIcons: Record<World, LucideIcon> = {
  Library: BookOpen, Cinema: Film, 'Memory Lane': Camera, Vitality: Activity, Skills: Sparkles, Workshop: CodeXml,
  Arcs: Flag, Journal: NotebookPen, 'Second Brain': Brain, 'Life in Chapters': BookMarked, 'Time Capsule': Mail,
  'Atlas Press': Newspaper, 'Life Admin': ClipboardCheck, 'Inner Circle': HeartHandshake, Career: Briefcase,
  MoneyOS: Landmark, Playground: Palette, Explorer: Waypoints, 'Before 30': Mountain, 'Personal calendar': CalendarDays,
}
/** One accessible hue per world family; text always carries the name, colour is never the only cue. */
export const worldTone: Record<World, string> = {
  Library: '#3f6b4f', Cinema: '#7a3b4a', 'Memory Lane': '#8a5a2b', Vitality: '#3d6f6a', Skills: '#4b4f8c', Workshop: '#2f5f7a',
  Arcs: '#6b5a2e', Journal: '#5c4a6b', 'Second Brain': '#5a4790', 'Life in Chapters': '#7a4f2e', 'Time Capsule': '#6a5130',
  'Atlas Press': '#3c3c3c', 'Life Admin': '#466347', 'Inner Circle': '#8c4b5b', Career: '#33506d', MoneyOS: '#2f5a43',
  Playground: '#86522d', Explorer: '#2e6170', 'Before 30': '#6e5b2a', 'Personal calendar': '#4f5a6b',
}

export function WorldMark({ world }: { world?: World }) {
  if (!world) return null
  const Icon = worldIcons[world]
  return (
    <span className="cx-world" style={{ '--tone': worldTone[world] } as CSSProperties}>
      <Icon size={14} aria-hidden="true" />
      {world}
    </span>
  )
}

/** Renders text with <mark> around the given ranges. */
export function Marked({ text, ranges }: { text: string; ranges: readonly [number, number][] }) {
  if (!ranges.length) return <>{text}</>
  const parts: ReactNode[] = []
  let at = 0
  ranges.forEach(([from, to], i) => {
    if (from > at) parts.push(text.slice(at, from))
    parts.push(<mark key={i}>{text.slice(from, to)}</mark>)
    at = to
  })
  if (at < text.length) parts.push(text.slice(at))
  return <>{parts}</>
}

/** Bumps whenever any table of this workspace changes, in this tab or another one. */
export function useChanges(db: WinterDB) {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const stop = onTablesChanged(db, () => setVersion((v) => v + 1))
    return () => {
      stop()
    }
  }, [db])
  return version
}

const formatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const months = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
/** Formats a full, month or year date without inventing precision. */
export function when(date?: string) {
  if (!date) return ''
  if (date.length === 4) return date
  if (date.length === 7) return months.format(new Date(date + '-01T12:00:00Z'))
  return formatter.format(new Date(date.slice(0, 10) + 'T12:00:00Z'))
}

/** A checkbox that reflects the address but answers a click at once, before the router updates. */
export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: string }) {
  const [local, setLocal] = useState(checked)
  const [seen, setSeen] = useState(checked)
  if (seen !== checked) {
    setSeen(checked)
    setLocal(checked)
  }
  return <label><input type="checkbox" checked={local} onChange={(e) => { setLocal(e.target.checked); onChange(e.target.checked) }} /> {children}</label>
}
