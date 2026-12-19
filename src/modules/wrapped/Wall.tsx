import { lazy, Suspense, useMemo, type ReactNode } from 'react'
import type { WinterDB } from '../../core/database'
import { useInkedPlates } from '../keepsakes/ink'
import { usePlates, type Plates } from '../press/photos'
import type { Choices } from './content'
import type { Ends, Wing } from './line'
import type { Retrospective } from './model'
import type { ChapterProps } from './parts'
import { isInked, tonesOf, type Light, type Style, type Tones } from './style'
import { chapterNames, widthOf } from './walls'

/** Each chapter is loaded when somebody comes near it, and not before. */
const rooms = {
  opening: lazy(() => import('./Opening').then((m) => ({ default: m.Opening }))), mind: lazy(() => import('./Mind').then((m) => ({ default: m.Mind }))),
  culture: lazy(() => import('./Culture').then((m) => ({ default: m.Culture }))), made: lazy(() => import('./Made').then((m) => ({ default: m.Made }))),
  world: lazy(() => import('./World').then((m) => ({ default: m.World }))), motion: lazy(() => import('./Motion').then((m) => ({ default: m.Motion }))), road: lazy(() => import('./Road').then((m) => ({ default: m.Road }))),
}
const Windows = lazy(() => import('./Windows').then((m) => ({ default: m.Windows })))
const Letter = lazy(() => import('./Letter').then((m) => ({ default: m.Letter })))
const Drawer = lazy(() => import('./Letter').then((m) => ({ default: m.Drawer })))

/** Three chapters exist in a drawn and an airy form. The owner may choose either, whatever the edition does. */
const forms: Partial<Record<string, boolean>> = { dial: false, halo: true, house: false, wall: true, land: false, strip: true }
export function tonesFor(style: Style, id: Wing, light: Light): Tones {
  const t = tonesOf(style, light), form = id === 'opening' || id === 'moments' || id === 'road' ? forms[style.renditions[id] ?? ''] : undefined
  return form === undefined || form === t.plain ? t : { ...t, plain: form }
}
export type Hung = { plates: Plates | undefined; large: Plates | undefined }
/** The photographs of a retrospective: as they are, and as they hang in its windows. `allowed` leaves out those that may not be shown. */
export function useHung(db: WinterDB, r: Retrospective | undefined, style: Style, allowed?: ReadonlySet<string>): Hung {
  const ids = useMemo(() => (r ? [...new Set(r.panes.flatMap((p) => (p.moment?.type === 'photograph' && (!allowed || allowed.has(p.moment.id)) ? [p.moment.id] : [])))] : []), [r, allowed])
  const large = usePlates(db, ids)
  // The small copies are enough for the engraved windows, and quicker to ink.
  const small = useMemo<Plates | undefined>(() => large && new Map([...large].map(([id, p]) => [id, p && { ...p, url: ids.length > 3 ? p.small : p.url }])), [large, ids])
  return { plates: useInkedPlates(small, isInked(style)), large }
}

type Props = { id: Wing; r: Retrospective; choices: Choices; light: Light; w: number; h: number; ends: Ends; hung: Hung; page?: boolean; /** Shown in a letter that has no words yet. */ invitation?: ReactNode; part?: { of: number; at: number }; letter?: string }
/** One chapter, whichever presentation it stands in. */
export function Room({ id, r, choices, light, w, h, ends, hung, page, invitation, part, letter }: Props) {
  const t = useMemo(() => tonesFor(choices.style, id, light), [choices.style, id, light]), own = id === 'drawer' ? undefined : id
  const props: ChapterProps = { r, t, w, h, ends, page, rendition: own && choices.style.renditions[own], title: own && choices.titles[own], words: own && choices.captions[own] }
  if (id === 'moments') return <Windows {...props} {...hung} />
  if (id === 'letter') return <Letter {...props} words={letter ?? choices.letter} part={part}>{invitation}</Letter>
  if (id === 'drawer') return <Drawer {...props} />
  const Chapter = rooms[id]
  return <Chapter {...props} />
}
/** What stands in a chapter's place until it is near: its name, its colour and exactly its width. */
export function Curtain({ id, r, choices, light, w, h }: Pick<Props, 'id' | 'r' | 'choices' | 'light' | 'w' | 'h'>) {
  const t = tonesFor(choices.style, id, light)
  return <section id={'wr-' + id} className="wr-chapter wr-curtain" style={{ width: widthOf(id, r, w, h, false, id === 'drawer' ? undefined : choices.style.renditions[id]), background: t.ground, color: t.ink }}><h2>{(id !== 'drawer' && choices.titles[id]) || chapterNames[id]}</h2></section>
}
export const Behind = ({ curtain, children }: { curtain: ReactNode; children: ReactNode }) => <Suspense fallback={curtain}>{children}</Suspense>
