import type { Event } from '../calendar/projection'
import { calendarWorlds } from '../../core/calendar-schema'
import { secretProblem } from '../../core/admin-schema'
import type { WinterDB } from '../../core/database'
import { catalogue, type MetricDefinition, type World } from './catalogue'

/**
 * Privacy scopes for evidence (Phase 6D). A scope is chosen before anything is read: worlds and
 * metrics outside it are never queried, so there is nothing to hide afterwards.
 *
 * - `local`: shown on this device. Every world except MoneyOS and health values, once selected.
 * - `local-sensitive`: the same, plus MoneyOS or health values for the worlds granted by name.
 * - `shareable`: for other people. Standard worlds only, no ids, links, photographs or people.
 * - `external`: text the owner may copy to an outside AI. The same limits as shareable, and the
 *   only scope from which a prompt can be made.
 * - `assistant`: reserved for a future integrated AI. Always refused until a later phase defines how
 *   the owner grants it.
 *
 * Scopes do not add up. A local grant cannot be combined with `shareable` or `external`.
 */
export const scopes = ['local', 'local-sensitive', 'shareable', 'external', 'assistant'] as const
export type Scope = (typeof scopes)[number]
export const grants = ['MoneyOS', 'Health'] as const
export type Grant = (typeof grants)[number]
export type Authorization = { scope: Scope; grants?: readonly Grant[] }

/** Thrown for anything a scope does not allow. The message never says what was refused or why it exists. */
export class ScopeError extends Error {}

/** Worlds whose ordinary records may leave the device when the owner chooses to send them. */
export const standardWorlds: readonly World[] = [
  'Library', 'Cinema', 'Skills', 'Workshop', 'Arcs', 'Life in Chapters', 'Memory Lane', 'Vitality', 'Playground', 'Explorer', 'Before 30', 'Atlas Press',
]
/** Selected at first. Life stories, journeys and dreams are offered but must be chosen. */
export const defaultWorlds: Record<Exclude<Scope, 'assistant'>, readonly World[]> = {
  local: standardWorlds,
  'local-sensitive': standardWorlds,
  shareable: ['Library', 'Cinema', 'Skills', 'Workshop'],
  external: ['Library', 'Cinema', 'Skills', 'Workshop'],
}
export const leavesDevice = (scope: Scope) => scope === 'shareable' || scope === 'external' || scope === 'assistant'
export function allowedWorlds({ scope, grants = [] }: Authorization): readonly World[] {
  if (scope === 'assistant') return []
  if (leavesDevice(scope)) return standardWorlds
  return calendarWorlds.filter((world) => world !== 'MoneyOS' || (scope === 'local-sensitive' && grants.includes('MoneyOS')))
}
/** Checks a request before any read. Throws rather than quietly narrowing it. */
export function authorize(auth: Authorization, worlds: readonly World[]) {
  if (auth.scope === 'assistant') throw new ScopeError('Integrated AI retrieval is not available in Atlas.')
  if (auth.grants?.length && auth.scope !== 'local-sensitive') throw new ScopeError('A sensitive reveal applies to this device only.')
  const allowed = allowedWorlds(auth)
  if (worlds.some((world) => !allowed.includes(world))) throw new ScopeError('This selection is not available in the chosen privacy scope.')
}
export function metricAllowed(m: MetricDefinition, { scope, grants = [] }: Authorization) {
  if (m.privacy === 'standard') return scope !== 'assistant'
  if (leavesDevice(scope)) return false
  return m.privacy === 'personal' || (scope === 'local-sensitive' && grants.includes(m.world === 'MoneyOS' ? 'MoneyOS' : 'Health'))
}
export const metricsFor = (auth: Authorization, worlds: readonly World[]) =>
  catalogue.filter((m) => worlds.includes(m.world) && metricAllowed(m, auth))
export function eventAllowed(event: Event, { scope, grants = [] }: Authorization) {
  if (event.privacy === 'standard') return true
  if (leavesDevice(scope)) return false
  return event.privacy === 'personal' || (scope === 'local-sensitive' && grants.includes(event.world === 'MoneyOS' ? 'MoneyOS' : 'Health'))
}

/** Worlds whose records make another record private once it refers to them. */
export const privateTable = (table: string) => /^(career|circle|admin|money|envelopes|letters|predictions|interviews|journal|calendarEvents|weight|vitalityEntries|capsule)/.test(table)

const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * A check for text that may leave the device. It refuses text that names someone in Inner Circle or
 * an organization in Career, or that looks like an identifier, password or code. Names are compared
 * as whole words, so a common word that is also someone's name withholds more than it must.
 */
export async function textGuard(db: WinterDB): Promise<(text: string) => boolean> {
  const [people, work, opportunities, journeys] = await Promise.all([
    db.rows('circlePeople').toArray(),
    db.rows('careerExperiences').toArray(),
    db.rows('careerOpportunities').toArray(),
    db.rows('journeys').toArray(),
  ])
  const names = new Set<string>()
  const keep = (value: string | undefined) => {
    const name = (value ?? '').normalize('NFKC').trim().toLowerCase()
    if ([...name].length >= 2) names.add(name)
  }
  for (const p of people) {
    keep(p.displayName)
    keep(p.preferredName)
    // First name alone: "Trip with Asha" names the person stored as "Asha Rao".
    const first = p.displayName.trim().split(/\s+/)[0]
    if ([...first].length >= 3) keep(first)
  }
  for (const e of work) keep(e.organization)
  for (const o of opportunities) keep(o.organization)
  for (const j of journeys) for (const name of (j.companions ?? '').split(/[,;\n]/)) if (name.trim().split(/\s+/).length <= 4) keep(name)
  const patterns: RegExp[] = []
  const list = [...names].sort((a, b) => b.length - a.length)
  for (let i = 0; i < list.length; i += 400)
    patterns.push(new RegExp('(?<![\\p{L}\\p{M}\\p{N}])(?:' + list.slice(i, i + 400).map(escape).join('|') + ')(?![\\p{L}\\p{M}\\p{N}])', 'u'))
  return (text) => {
    if (secretProblem(text)) return false
    const value = text.normalize('NFKC').toLowerCase()
    return !patterns.some((p) => p.test(value))
  }
}
