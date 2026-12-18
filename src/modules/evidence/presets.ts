import { shift } from '../../core/dates'
import { historicalBounds } from '../../core/life-schema'
import { addMonths, weekRange } from '../calendar/dates'
import type { World } from './catalogue'
import type { EventSelection, Period } from './contract'
import { standardWorlds } from './scopes'

/** Starting points for the Research Desk. Each one only fills in the form: they all use the same packet builder. */
export const periods = [
  ['this-week', 'This week'], ['last-week', 'Last week'], ['this-month', 'This month'], ['last-month', 'Last month'], ['this-year', 'This year'], ['last-year', 'Last year'], ['lifetime', 'Everything recorded'], ['custom', 'Custom dates'],
] as const
export type PeriodKind = (typeof periods)[number][0]
export function periodOf(kind: PeriodKind, today: string): Period | undefined {
  switch (kind) {
    case 'this-week': return weekRange(today)
    case 'last-week': return weekRange(shift(today, -7))
    case 'this-month': return historicalBounds(today.slice(0, 7))
    case 'last-month': return historicalBounds(addMonths(today, -1).slice(0, 7))
    case 'this-year': return historicalBounds(today.slice(0, 4))
    case 'last-year': return historicalBounds(String(Number(today.slice(0, 4)) - 1))
    default: return undefined
  }
}
export type Preset = { id: string; label: string; purpose: string; period: PeriodKind; worlds: readonly World[]; events: EventSelection }
export const presets: readonly Preset[] = [
  { id: 'weekly', label: 'Weekly reflection', purpose: 'A look back at one week', period: 'last-week', worlds: standardWorlds, events: 'all' },
  { id: 'monthly', label: 'Monthly review', purpose: 'A review of one month', period: 'last-month', worlds: standardWorlds, events: 'milestones' },
  { id: 'annual', label: 'Annual retrospective', purpose: 'A retrospective of one year', period: 'last-year', worlds: standardWorlds, events: 'milestones' },
  { id: 'intellectual', label: 'Intellectual growth', purpose: 'What I read, studied and practised', period: 'this-year', worlds: ['Library', 'Skills', 'Workshop', 'Second Brain'], events: 'milestones' },
  { id: 'culture', label: 'Reading and cultural development', purpose: 'Books, screenings and places', period: 'this-year', worlds: ['Library', 'Cinema', 'Explorer'], events: 'milestones' },
  { id: 'professional', label: 'Professional development', purpose: 'Skills, practice and professional milestones', period: 'this-year', worlds: ['Skills', 'Workshop', 'Career'], events: 'milestones' },
  { id: 'creative', label: 'Creative life', purpose: 'Hobbies, projects, photographs and newspapers', period: 'this-year', worlds: ['Playground', 'Memory Lane', 'Atlas Press'], events: 'milestones' },
  { id: 'newspaper', label: 'Newspaper evidence', purpose: 'Evidence for a newspaper', period: 'last-month', worlds: standardWorlds, events: 'milestones' },
  { id: 'custom', label: 'Custom cross-world report', purpose: 'A report of my own', period: 'this-month', worlds: ['Library', 'Cinema', 'Skills', 'Workshop'], events: 'milestones' },
]

/** What each world keeps that evidence does not report, and why. Shown beside the catalogue. */
export const notReported: Record<World, string> = {
  Library: 'Reading goals, because progress is derived and has no date of its own. Ownership, covers and ratings.',
  Cinema: 'Ratings and reviews as figures. A review can be added as an excerpt. Film reviews have no date of their own, so they are never placed on one.',
  Workshop: 'Roadmaps, patterns and current status, which describe today rather than a period.',
  Skills: 'Current mastery levels and revision schedules, which describe today rather than a period.',
  'Second Brain': 'Edits, collections and tags. Decisions are counted, and their text never leaves this device.',
  'Memory Lane': 'Hidden photographs and hidden albums, entirely. The pictures themselves, recognition and quality.',
  Vitality: 'Meals, wellbeing check-ins and body measurements as figures. Atlas draws no medical conclusion from any of it.',
  Journal: 'Mood and text as figures. Entries can be added as excerpts on this device.',
  Arcs: 'Arc snapshots and goals, which Arcs already reports. Reading, practice and learning count in their own worlds.',
  'Time Capsule': 'Anything about a sealed letter beyond the number written. Predictions, because their outcome has no recorded date.',
  'Life in Chapters': 'Places and objects. Milestones known only to a year are counted only in periods that cover that year.',
  'Before 30': 'Open dreams, targets and ages. Nothing is inferred as fulfilled.',
  Explorer: 'Planned journeys, companions, ratings and coordinates.',
  Playground: 'Current hobby and project status. Completed projects without an end date.',
  MoneyOS: 'Accounts, balances, payees, categories and notes. Those stay in MoneyOS reports.',
  Career: 'Applications, reviews, compensation, confidential notes and outcomes.',
  'Inner Circle': 'Private or hidden people and records, gifts, intentions, and any measure of a relationship.',
  'Life Admin': 'Documents, identifiers, locations, costs, emergency details and open matters.',
  'Personal calendar': 'Titles and descriptions. Planned and cancelled events are not counted.',
  'Atlas Press': 'Drafts. Published figures are quoted as printed and never recalculated.',
}
