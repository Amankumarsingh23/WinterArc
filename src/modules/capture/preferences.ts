import { isDemoWorkspace } from '../../core/workspace-identity'
import { actionById, type ActionDescriptor } from './catalogue'
import type { Values } from './kernel'

/**
 * Capture preferences live in browser storage, separately for the demo and personal workspaces.
 * They hold action IDs and owner-chosen template defaults only. Sensitive fields (amounts, health
 * values, private text) are never stored, and template names are the owner's own words.
 */
export type Template = { id: string; name: string; action: string; values: Values }
export type CapturePreferences = { recents: string[]; favourites: string[]; templates: Template[] }

const key = () => (isDemoWorkspace() ? 'atlas.capture.v1.demo' : 'atlas.capture.v1.personal')
const empty: CapturePreferences = { recents: [], favourites: [], templates: [] }

/**
 * The non-sensitive values of a form that a template (or, with `draft`, a session draft) may keep.
 * Photos, amounts, health measures and dates never are. Templates also drop long free text and links.
 */
export function templateValues(action: ActionDescriptor, values: Values, draft = false): Values {
  const out: Values = {}
  for (const f of action.fields) {
    const v = values[f.name]
    if (f.sensitive || f.kind === 'photo' || f.kind === 'date' || f.kind === 'datetime' || f.kind === 'history') continue
    if (!draft && (f.kind === 'textarea' || f.kind === 'url')) continue
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || (Array.isArray(v) && v.every((x) => typeof x === 'string'))) out[f.name] = v
  }
  return out
}

export function decode(raw: string | null): CapturePreferences {
  if (!raw) return empty
  try {
    const p = JSON.parse(raw) as Partial<CapturePreferences>
    const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === 'string' && Boolean(actionById(id))))] : [])
    const templates = Array.isArray(p.templates)
      ? p.templates.flatMap((t) => {
          const action = t && typeof t.action === 'string' ? actionById(t.action) : undefined
          if (!action || typeof t.id !== 'string' || typeof t.name !== 'string') return []
          return [{ id: t.id, name: t.name.slice(0, 80), action: action.id, values: templateValues(action, (t.values ?? {}) as Values) }]
        })
      : []
    return { recents: ids(p.recents).slice(0, 8), favourites: ids(p.favourites), templates: templates.slice(0, 40) }
  } catch {
    return empty
  }
}
export function readPreferences() {
  try {
    return decode(localStorage.getItem(key()))
  } catch {
    return empty
  }
}
export function writePreferences(p: CapturePreferences) {
  try {
    localStorage.setItem(key(), JSON.stringify(p))
  } catch {
    /* Preferences are optional; capture works without browser storage. */
  }
}
export const used = (p: CapturePreferences, id: string): CapturePreferences => ({ ...p, recents: [id, ...p.recents.filter((x) => x !== id)].slice(0, 8) })
export const toggleFavourite = (p: CapturePreferences, id: string): CapturePreferences => ({ ...p, favourites: p.favourites.includes(id) ? p.favourites.filter((x) => x !== id) : [...p.favourites, id] })

/** Starter templates: an action and a name only, so nothing is pre-recorded. */
export const starters: { name: string; action: string }[] = [
  { name: 'Daily reading', action: 'library.session.create' },
  { name: 'DSA practice', action: 'dsa.attempt.create' },
  { name: 'Learning session', action: 'skills.session.create' },
  { name: 'Educational video', action: 'cinema.video.add' },
  { name: 'Workout', action: 'vitality.workout.create' },
  { name: 'Daily expense', action: 'money.expense.create' },
  { name: 'Evening reflection', action: 'journal.entry.create' },
  { name: 'Creative project session', action: 'play.session.create' },
]

/** Draft preservation for standard, non-sensitive actions only, for this browser session. */
const draftKey = (action: string) => key().replace('v1', 'draft.v1') + '.' + action
export function readDraft(action: ActionDescriptor): Values | undefined {
  if (action.privacy !== 'standard') return undefined
  try {
    const raw = sessionStorage.getItem(draftKey(action.id))
    return raw ? templateValues(action, JSON.parse(raw) as Values, true) : undefined
  } catch {
    return undefined
  }
}
export function writeDraft(action: ActionDescriptor, values: Values | undefined) {
  if (action.privacy !== 'standard') return
  try {
    if (values) sessionStorage.setItem(draftKey(action.id), JSON.stringify(templateValues(action, values, true)))
    else sessionStorage.removeItem(draftKey(action.id))
  } catch {
    /* optional */
  }
}
