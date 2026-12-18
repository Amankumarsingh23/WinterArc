import type { WinterDB } from '../../core/database'
import { readLauncherSettings } from '../../atlas/launcher-settings'
import { destinations } from '../../atlas/destinations'
import { matchesSearch } from '../../core/search'
import type { World } from '../discover/records'
import { allActions, shortcuts, worldDestination, worldNames, type ActionDescriptor, type Shortcut } from './catalogue'

/** Vitality actions follow the owner's Vitality visibility settings. */
const vitalityKind: Record<string, string> = {
  'vitality.weight.create': 'weight', 'vitality.sleep.create': 'sleep', 'vitality.water.create': 'water',
  'vitality.workout.create': 'workout', 'vitality.sport.create': 'sport', 'vitality.meal.create': 'meal',
}

export type Visible = { actions: ActionDescriptor[]; shortcuts: Shortcut[] }

/** Actions of worlds hidden in the launcher (and hidden Vitality kinds) are not offered. */
export async function visibleActions(db: WinterDB): Promise<Visible> {
  const hidden = new Set<string>(readLauncherSettings().hidden)
  const vitalityHidden = new Set<string>((await db.rows('settings').get('preferences'))?.vitalityHidden ?? [])
  const shown = (w: World) => !hidden.has(worldDestination[w])
  return {
    actions: allActions.filter((a) => (a.id === 'inbox.capture' || shown(a.world)) && !vitalityHidden.has(vitalityKind[a.id] ?? '')),
    shortcuts: shortcuts.filter((s) => shown(s.world)),
  }
}

export const matchAction = (q: string, a: ActionDescriptor | Shortcut) => matchesSearch(q, [a.title, a.keywords, worldNames[a.world]])

/** The world the owner is in, so capture can offer that world's actions first. */
export function worldAt(pathname: string): World | undefined {
  const here = destinations
    .filter((d) => d.href.startsWith('/atlas/') && (pathname === d.href || pathname.startsWith(d.href + '/')))
    .sort((a, b) => b.href.length - a.href.length)[0]
  if (!here) return undefined
  return (Object.keys(worldDestination) as World[]).find((w) => worldDestination[w] === here.id && w !== 'Journal')
}

/** Initial values when an inbox item is turned into a record. Everything stays editable. */
export function valuesFromInbox(action: ActionDescriptor, item: { title: string; text: string; url?: string; date?: string }) {
  const out: Record<string, unknown> = {}
  const names = new Set(action.fields.map((f) => f.name))
  const text = action.fields.find((f) => f.kind === 'textarea')
  if (names.has('title')) out.title = item.title.slice(0, 140)
  if (text && (text.name !== 'title')) out[text.name] = item.text
  if (names.has('url') && item.url) out.url = item.url
  if (names.has('date') && item.date) out.date = item.date
  return out
}
