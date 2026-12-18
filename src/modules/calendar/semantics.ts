import type { calendarWorlds } from '../../core/calendar-schema'

type WorldName = (typeof calendarWorlds)[number]

/**
 * Temporal semantics shared by every Life Calendar provider (Phase 6A).
 *
 * - `actual`: something that happened and was recorded (a reading session, a posted transaction).
 * - `planned`: an intention, schedule, due date or target. Never counted as an accomplishment.
 * - `informational`: a recurring occasion or dated fact that is neither an activity nor a plan
 *   (a birthday, the historical date a note refers to).
 *
 * Privacy classes:
 * - `standard`: safe display metadata (a book or film title) may be shown in deliberate exploration.
 * - `personal`: only the generic category is ever projected (people, administration, career,
 *   correspondence, journal, private calendar entries).
 * - `sensitive`: health and financial records. The projection carries no values; detail is read
 *   only after an explicit local reveal and never leaves the current screen.
 */
export type Occurrence = 'actual' | 'planned' | 'informational'
export type Privacy = 'standard' | 'personal' | 'sensitive'
export type Precision = 'day' | 'month' | 'year'

const planned = new Set([
  'Payment due',
  'Expected income',
  'Policy renewal',
  'Dream target',
  'Administrative deadline',
  'Appointment',
  'Follow-up',
  'Document expiry',
  'Warranty ends',
  'Membership renewal',
  'Lease ends',
  'Maintenance due',
  'Transition target',
  'Credential renewal',
  'Career follow-up',
  'Interview stage',
  'Planned journey',
  'Letter opening date',
])
const informational = new Set([
  'Birthday',
  'Anniversary',
  'Remembrance',
  'Wedding anniversary',
  'Occasion',
  'Dated knowledge',
])
const personalWorlds = new Set<WorldName>([
  'Life Admin',
  'Inner Circle',
  'Career',
  'Time Capsule',
  'Journal',
  'Personal calendar',
])
const sensitiveWorlds = new Set<WorldName>(['MoneyOS'])
const sensitiveCategories = new Set([
  'Weight recorded',
  'Body measurement',
  'Sleep recorded',
  'Nap recorded',
  'Meal recorded',
  'Hydration recorded',
  'Wellbeing check-in',
])

export function occurrenceOf(
  world: WorldName,
  category: string,
  status?: string,
): Occurrence {
  if (world === 'Personal calendar')
    return status === 'Completed'
      ? 'actual'
      : status === 'Cancelled'
        ? 'informational'
        : 'planned'
  if (category.endsWith('originally planned')) return 'planned'
  if (planned.has(category)) return 'planned'
  // Inner Circle labels can carry a chosen name after a separator: "Birthday · Asha".
  if (informational.has(category.split(' · ')[0])) return 'informational'
  // A shared moment happened; birthdays and other occasions recur and are informational.
  if (world === 'Inner Circle') return ['Shared moment', 'Shared experience', 'Gratitude recorded', 'Heritage recorded', 'Occasion celebrated'].includes(category) ? 'actual' : 'informational'
  return 'actual'
}

export function privacyOf(world: WorldName, category: string): Privacy {
  if (sensitiveWorlds.has(world) || sensitiveCategories.has(category))
    return 'sensitive'
  if (personalWorlds.has(world)) return 'personal'
  return 'standard'
}

export const precisionOf = (date: string): Precision =>
  date.length === 10 ? 'day' : date.length === 7 ? 'month' : 'year'
