import type { calendarWorlds } from '../../core/calendar-schema'

/**
 * The shared metric catalogue (Phase 6D).
 *
 * One definition per figure Atlas reports. Atlas Press, the Day Machine and the Research Desk all take
 * a metric's name from here and its value from the calculation named here, so one figure cannot mean
 * two things. This file is data only: it reads nothing and calculates nothing.
 *
 * A definition's `version` changes whenever the same records could produce a different value.
 */
export type World = (typeof calendarWorlds)[number]
export type Unit =
  | 'pages' | 'minutes' | 'hours' | 'ml' | 'kg' | 'days' | 'money'
  | 'books' | 'chapters' | 'titles' | 'sessions' | 'episodes' | 'problems' | 'attempts' | 'contests'
  | 'concepts' | 'domains' | 'changes' | 'reviews' | 'items' | 'expeditions' | 'photographs' | 'arcs'
  | 'milestones' | 'entries' | 'letters' | 'records' | 'dreams' | 'journeys' | 'places' | 'moments'
  | 'occasions' | 'cases' | 'checklists' | 'jobs' | 'appointments' | 'tasks' | 'editions' | 'events' | 'plans'
/**
 * count: how many records. distinct: how many different things those records name.
 * sum: a measurement added up. average, latest: a measurement, never added across periods.
 */
export type Aggregation = 'count' | 'distinct' | 'sum' | 'average' | 'latest'
/**
 * standard: may appear in shareable and, when the owner sends it, external evidence.
 * personal: on this device only. sensitive: on this device, after choosing that world explicitly.
 */
export type PrivacyClass = 'standard' | 'personal' | 'sensitive'
export type MetricDefinition = {
  id: string
  version: number
  world: World
  name: string
  meaning: string
  unit: Unit
  aggregation: Aggregation
  /** The recorded date that places a record in a period. */
  dated: string
  /** Canonical tables the value is calculated from. */
  sources: readonly string[]
  /** How absence is reported. */
  missing: string
  privacy: PrivacyClass
  limitations?: string
  /** The authoritative function. Nothing else may calculate this figure. */
  calculation: string
  /** The Atlas Press metric key, when the newspaper and Day Machine use this definition. */
  press?: string
  /** For a measurement: the metric counting the activity it was measured on, used for coverage. */
  of?: string
}

const none = 'No record in the period means nothing was recorded. It is not evidence that nothing happened.'
const unmeasured = (what: string) => 'Records without ' + what + ' are left out and counted as missing. When none has it, the value is “not recorded”, never zero.'
type Extra = Partial<Pick<MetricDefinition, 'privacy' | 'limitations' | 'missing' | 'of' | 'calculation' | 'version'>>
type Line = [id: string, press: string | undefined, name: string, unit: Unit, aggregation: Aggregation, meaning: string, extra?: Extra]
const define = (world: World, dated: string, sources: readonly string[], calculation: string, lines: Line[], base: Extra = {}) =>
  lines.map(([id, press, name, unit, aggregation, meaning, extra]): MetricDefinition => ({
    id, version: 1, world, name, meaning, unit, aggregation, dated, sources, missing: none, privacy: 'standard', calculation, press, ...base, ...extra,
  }))

const press = (department: string) => 'press/reporting.ts collect → ' + department
export const catalogue: readonly MetricDefinition[] = [
  ...define('Library', 'The session’s reading date', ['reading'], press('literary'), [
    ['library.pages', 'pages', 'Pages read', 'pages', 'sum', 'Pages recorded in reading sessions, including rereading.', { of: 'library.sessions', missing: unmeasured('a page count'), limitations: 'Pages read, not the length of the books. A whole book marked complete adds no pages by itself.' }],
    ['library.sessions', 'reads', 'Reading sessions', 'sessions', 'count', 'Reading sessions recorded. Several sessions can belong to one book.'],
    ['library.minutes', 'reading-time', 'Recorded reading minutes', 'minutes', 'sum', 'Minutes entered on reading sessions.', { of: 'library.sessions', missing: unmeasured('a duration') }],
    ['library.chapters', 'chapters', 'Distinct linked chapter records', 'chapters', 'distinct', 'Different chapters linked from the period’s sessions.', { limitations: 'Only chapters the owner linked; a session without links adds none.' }],
  ]),
  ...define('Library', 'The book’s completion date', ['books'], press('literary'), [
    ['library.books-completed', 'books', 'Books completed', 'books', 'count', 'Books whose recorded completion date falls in the period.', { limitations: 'Each book holds one completion date, so a second reading is not a second completion.' }],
  ]),
  ...define('Cinema', 'The screening date', ['watch', 'media'], press('cinema'), [
    ['cinema.titles', 'titles', 'Unique screened titles', 'titles', 'distinct', 'Different titles with at least one screening.'],
    ['cinema.screenings', 'screenings', 'Screenings', 'sessions', 'count', 'Viewing sessions recorded, including partial viewings and rewatches.'],
    ['cinema.films-completed', 'films', 'Films completed', 'titles', 'distinct', 'Different films and short films with a completed screening.'],
    ['cinema.series-completed', 'series', 'Series completed', 'titles', 'distinct', 'Different series with a session recorded as completing the series.'],
    ['cinema.films', 'films-watched', 'Films watched', 'titles', 'distinct', 'Different films and short films screened, finished or not.'],
    ['cinema.series', 'series-watched', 'Series watched', 'titles', 'distinct', 'Different series screened, finished or not.'],
    ['cinema.videos', 'videos-watched', 'YouTube videos watched', 'titles', 'distinct', 'Different videos viewed.'],
    ['cinema.videos-completed', 'videos-completed', 'YouTube videos completed', 'titles', 'distinct', 'Different videos with a completed viewing.'],
    ['cinema.video-sessions', 'video-viewings', 'YouTube viewing sessions', 'sessions', 'count', 'Viewing sessions of videos.'],
    ['cinema.other', 'other-watched', 'Other media watched', 'titles', 'distinct', 'Different documentaries and other titles screened.'],
    ['cinema.other-completed', 'other-completed', 'Other media completed', 'titles', 'distinct', 'Different documentaries and other titles completed.'],
    ['cinema.cycles', 'cycles', 'Completion cycles', 'sessions', 'count', 'Sessions recorded as completing a title. A completed rewatch is another cycle.'],
    ['cinema.seasons', 'seasons', 'Season completion sessions', 'sessions', 'count', 'Sessions recorded as finishing a season.'],
    ['cinema.episodes', 'episodes', 'Identified episodes', 'episodes', 'distinct', 'Different numbered episodes recorded, without partial viewings or rewatches.', { limitations: 'Episodes are never inferred from a season or series marked complete.' }],
    ['cinema.episode-counts', 'episode-counts', 'Count-only episodes', 'episodes', 'sum', 'Episodes entered as a number without saying which. Kept apart from identified episodes.', { limitations: 'Cannot be checked for repeats, so it is never added to identified episodes.' }],
    ['cinema.partials', 'partials', 'Partial screenings', 'sessions', 'count', 'Sessions recorded as partial.'],
    ['cinema.rewatches', 'rewatches', 'Rewatch screenings', 'sessions', 'count', 'Sessions marked as a rewatch.'],
    ['cinema.minutes', 'watch-time', 'Recorded viewing minutes', 'minutes', 'sum', 'Minutes entered on screenings.', { of: 'cinema.screenings', missing: unmeasured('a duration'), limitations: 'Not the running time of the titles.' }],
  ]),
  ...define('Workshop', 'The attempt date; a contest on its local day', ['attempts', 'problems', 'practiceContests'], 'core/phase-two-reporting.ts practiceReport', [
    ['workshop.solves', 'solves', 'Unique identified solves', 'problems', 'distinct', 'Different identified problems solved in the period, first time or again.'],
    ['workshop.new-solves', 'new-solves', 'Newly solved problems', 'problems', 'count', 'Problems whose earliest solved attempt, across the whole history, falls in the period.'],
    ['workshop.attempts', 'attempts', 'Identified attempts', 'attempts', 'count', 'Attempts at identified problems, solved or not.'],
    ['workshop.resolves', 'resolves', 'Re-solves', 'attempts', 'count', 'Solved attempts at problems already solved before.'],
    ['workshop.upsolves', 'upsolves', 'Upsolves', 'attempts', 'count', 'Solved attempts marked as solved after a contest.'],
    ['workshop.minutes', 'practice-time', 'Recorded practice minutes', 'minutes', 'sum', 'Minutes entered on attempts.', { of: 'workshop.attempts', missing: unmeasured('a duration') }],
    ['workshop.contests', 'contests', 'Contest participations', 'contests', 'count', 'Contests marked as participated.'],
    ['workshop.revisions', 'revision', 'Revision attempts', 'attempts', 'count', 'Attempts marked as revision.'],
  ]),
  ...define('Workshop', 'The Winter Arc day', ['dsa'], 'core/phase-two-reporting.ts practiceReport', [
    ['workshop.legacy-count', 'legacy', 'Legacy aggregate problems', 'problems', 'sum', 'Daily problem totals from early Winter Arc, entered as a number without naming problems.', { limitations: 'Never added to identified solves: the same problem could be in both.' }],
    ['workshop.legacy-named', 'named-legacy', 'Legacy named entries', 'entries', 'count', 'Named problem entries from early Winter Arc.', { limitations: 'Counts entries, so a revised problem appears more than once.' }],
  ]),
  ...define('Skills', 'The session, review or evidence date', ['learning', 'skills'], press('intellectual'), [
    ['skills.concepts-created', 'concepts-created', 'Concepts created', 'concepts', 'count', 'Concepts added to Skill Universe.', { limitations: 'Adding a concept is not learning it.' }],
    ['skills.concepts', 'concepts-studied', 'Concepts studied', 'concepts', 'distinct', 'Different concepts named by learning sessions.'],
    ['skills.domains', 'domains', 'Domains represented', 'domains', 'distinct', 'Different knowledge domains of the concepts studied or created.'],
    ['skills.mastery', 'mastery', 'Mastery updates', 'changes', 'count', 'Recorded changes of mastery, including early Winter Arc self-assessments.', { limitations: 'A self-assessment, not a measurement. Never inferred from study time.' }],
    ['skills.sessions', 'study', 'Learning sessions', 'sessions', 'count', 'Learning sessions recorded. Mastery updates are not sessions.'],
    ['skills.minutes', 'study-time', 'Recorded learning minutes', 'minutes', 'sum', 'Minutes entered on learning sessions.', { of: 'skills.sessions', missing: unmeasured('a duration') }],
    ['skills.reviews', 'reviews', 'Reviews recorded', 'reviews', 'count', 'Concept reviews recorded.'],
    ['skills.evidence', 'evidence', 'New evidence items', 'items', 'count', 'Learning evidence dated in the period.'],
    ['skills.expeditions', 'expeditions', 'Expeditions with sessions', 'expeditions', 'distinct', 'Different learning expeditions with a session in the period.'],
  ]),
  ...define('Vitality', 'The activity date', ['vitalityEntries'], press('vitality'), [
    ['vitality.workouts', 'workouts', 'Workouts', 'sessions', 'count', 'Workouts performed. Draft workouts are plans and are left out.'],
    ['vitality.sports', 'sports', 'Sports sessions', 'sessions', 'count', 'Sports sessions recorded.'],
    ['vitality.minutes', 'activity-time', 'Recorded activity minutes', 'minutes', 'sum', 'Minutes entered on workouts and sports sessions.', { missing: unmeasured('a duration') }],
  ]),
  ...define('Vitality', 'The measurement date', ['vitalityEntries', 'weight'], 'evidence/values.ts health', [
    ['vitality.sleep-nights', undefined, 'Nights of sleep recorded', 'days', 'count', 'Sleep records that are not naps.'],
    ['vitality.sleep-average', undefined, 'Average recorded sleep', 'hours', 'average', 'Average length of the recorded nights, from their start and end.', { missing: 'Nights without a record are missing, not zero. The average describes recorded nights only.' }],
    ['vitality.water', undefined, 'Hydration recorded', 'ml', 'sum', 'Water entered in the period: what was recorded, not what was drunk.'],
    ['vitality.weight-count', undefined, 'Weight measurements', 'records', 'count', 'Weight measurements recorded.'],
    ['vitality.weight-latest', undefined, 'Latest recorded weight', 'kg', 'latest', 'The last weight recorded in the period.', { missing: 'Not recorded when the period has no measurement. An earlier value is never carried forward.' }],
  ], { privacy: 'sensitive', limitations: 'Recorded values only. Atlas draws no medical or causal conclusion.' }),
  ...define('Memory Lane', 'The photograph’s date', ['memories'], press('photographs'), [
    ['memories.photos', 'photos', 'Eligible photographs', 'photographs', 'count', 'Photographs that are not hidden and not in a hidden album.', { limitations: 'Photographs, not distinct memories: several can show one moment.' }],
    ['memories.days', 'photo-days', 'Days photographed', 'days', 'distinct', 'Different days with an eligible photograph.'],
  ]),
  ...define('Arcs', 'The arc’s start, end or milestone date', ['arcs'], 'core/phase-two-reporting.ts editorialSummary', [
    ['arcs.started', 'arcs-start', 'Arcs started', 'arcs', 'count', 'Arcs whose start date falls in the period.'],
    ['arcs.completed', 'arcs-close', 'Arcs completed', 'arcs', 'count', 'Arcs that ended in the period and are marked completed or archived.'],
    ['arcs.milestones', 'milestones', 'Selected arc milestones', 'milestones', 'count', 'Arc milestones the owner marked for the newspaper.', { limitations: 'Unmarked milestones appear as events, not in this figure.' }],
  ]),
  ...define('Arcs', 'The activity date', ['activities'], 'evidence/values.ts arcs', [
    ['arcs.activities', undefined, 'Activity records', 'records', 'count', 'General activity records kept in Winter Arc.', { limitations: 'Reading, practice and learning have their own worlds and are not counted here.' }],
  ]),
  ...define('Journal', 'The entry date', ['journal'], 'core/phase-two-reporting.ts editorialSummary', [
    ['journal.entries', 'journal', 'Journal entries', 'entries', 'count', 'Journal entries recorded.'],
  ], { privacy: 'personal' }),
  ...define('Second Brain', 'The local day the entry was captured', ['brainEntries'], press('ideas'), [
    ['brain.notes', 'brain-notes', 'Notes and fragments captured', 'entries', 'count', 'Entries captured that are neither ideas nor decisions.', { limitations: 'Includes archived entries and entries kept out of resurfacing.' }],
    ['brain.ideas', 'brain-ideas', 'Ideas captured', 'entries', 'count', 'Ideas captured.', { limitations: 'Includes archived ideas and ideas kept out of resurfacing.' }],
    ['brain.decisions', 'brain-decisions', 'Decisions recorded', 'entries', 'count', 'Decisions recorded.'],
  ], { privacy: 'personal' }),
  ...define('Life in Chapters', 'The entry’s own date, exact or approximate', ['lifeEntries'], press('life'), [
    ['life.milestones', 'life-milestones', 'Life milestones recorded', 'milestones', 'count', 'Milestones dated in the period.', { limitations: 'A milestone known only to a month or year counts when that whole span is inside the period.' }],
    ['life.chapters-begun', 'life-chapters-start', 'Life chapters begun', 'chapters', 'count', 'Life chapters that began in the period.'],
    ['life.chapters-completed', 'life-chapters-end', 'Life chapters completed', 'chapters', 'count', 'Life chapters that ended in the period. Ongoing chapters have no end.'],
  ]),
  ...define('Time Capsule', 'The local day the letter was written or opened', ['envelopes'], press('letters'), [
    ['capsule.written', 'letter-written', 'Letters written', 'letters', 'count', 'Letters written, sealed or not. Nothing else about a sealed letter is read.'],
    ['capsule.opened', 'letter-opened', 'Letters opened', 'letters', 'count', 'Letters opened.'],
  ], { privacy: 'personal' }),
  ...define('Time Capsule', 'The interview date', ['interviews'], 'evidence/values.ts interviews', [
    ['capsule.interviews', undefined, 'Interviews with yourself', 'entries', 'count', 'Annual, birthday and personal interviews recorded.'],
  ], { privacy: 'personal' }),
  ...define('Playground', 'The session date', ['hobbySessions'], press('creativity'), [
    ['playground.sessions', 'creative-sessions', 'Hobby sessions', 'sessions', 'count', 'Hobby sessions recorded.'],
  ]),
  ...define('Playground', 'The dated journal entry, or the project’s end', ['creativeProjects', 'hobbies', 'experiments'], 'evidence/values.ts creative', [
    ['playground.milestones', undefined, 'Creative milestones', 'milestones', 'count', 'Journal entries marked as milestones in hobbies, projects and experiments.'],
    ['playground.completed', undefined, 'Creative projects completed', 'items', 'count', 'Projects marked completed with an end date in the period.', { limitations: 'A completed project without an end date is not counted anywhere.' }],
  ]),
  ...define('MoneyOS', 'The transaction date', ['moneyTransactions'], press('money'), [
    ['money.records', 'money-records', 'Financial records kept', 'records', 'count', 'Posted transactions of every type: spending, income, transfers and investments alike.', { limitations: 'A number of records, not of purchases or of money.' }],
    ['money.budgets', 'money-budgets', 'Monthly plans made', 'plans', 'count', 'Monthly budgets for the months in the period. A plan, not spending.'],
  ], { privacy: 'sensitive' }),
  ...define('MoneyOS', 'The transaction date', ['moneyTransactions', 'moneyCategories', 'moneyAccounts'], 'money/analysis.ts summarize, summarizeDays', [
    ['money.income', undefined, 'Income', 'money', 'sum', 'Money received in income categories. Transfers between own accounts and realised gains are not income.'],
    ['money.spending', undefined, 'Spending', 'money', 'sum', 'Net spending in expense categories, after refunds. Transfers and investment purchases are not spending.'],
    ['money.invested', undefined, 'Added to investments', 'money', 'sum', 'Net additions to investment accounts. A movement of money, not spending.'],
  ], { privacy: 'sensitive', limitations: 'One figure per currency, in exact minor units. Currencies are never added together.' }),
  ...define('Explorer', 'The days of a completed journey', ['journeys'], press('travel'), [
    ['explorer.days', 'travel-days', 'Documented travel days', 'days', 'distinct', 'Different days documented on completed journeys.', { limitations: 'Only days with a recorded date. Planned journeys are never counted.' }],
  ]),
  ...define('Explorer', 'The days of a completed journey', ['journeys'], 'evidence/values.ts travel', [
    ['explorer.journeys', undefined, 'Journeys with documented days', 'journeys', 'distinct', 'Different completed journeys with a documented day in the period.'],
    ['explorer.places', undefined, 'Places visited', 'places', 'distinct', 'Different places with a dated stop on a completed journey.', { limitations: 'A stop known only to a month or year is left out.' }],
  ]),
  ...define('Before 30', 'The fulfilment date', ['dreams'], press('dreams'), [
    ['dreams.fulfilled', 'dreams-fulfilled', 'Dreams fulfilled', 'dreams', 'count', 'Dreams marked fulfilled with a date in the period.', { limitations: 'Never inferred from other records, and never compared with an age or a deadline.' }],
  ]),
  ...define('Inner Circle', 'The recorded date of the moment, occasion or shared record', ['circleMoments', 'circleOccasions', 'circleShared', 'circleGratitude', 'circleHeritage'], press('people'), [
    ['circle.moments', 'people-moments', 'Shared moments recorded', 'moments', 'count', 'Moments recorded in Inner Circle.'],
    ['circle.celebrations', 'people-celebrations', 'Occasions celebrated', 'occasions', 'count', 'Occasions marked as celebrated whose day that year falls in the period.'],
    ['circle.shared', 'people-shared', 'Shared experiences', 'items', 'distinct', 'Different photographs, journeys, chapters and other records shared with someone.'],
    ['circle.gratitude', 'people-gratitude', 'Gratitude entries', 'entries', 'count', 'Dated gratitude entries.'],
    ['circle.heritage', 'people-heritage', 'Family heritage recorded', 'records', 'count', 'Heritage records with a recording date in the period.'],
  ], { privacy: 'personal', limitations: 'Counts records, never people or closeness. Private records, and anything involving a private, hidden or archived person, are left out.' }),
  ...define('Life Admin', 'The date the work was finished', ['adminCases', 'adminRuns', 'adminService', 'adminAppointments', 'adminInbox'], press('practical'), [
    ['admin.cases', 'practical-cases', 'Cases resolved', 'cases', 'count', 'Administrative cases resolved, with a closing date.'],
    ['admin.transitions', 'practical-transitions', 'Life transitions completed', 'checklists', 'count', 'Transition kits completed, such as moving home.'],
    ['admin.checklists', 'practical-checklists', 'Checklists completed', 'checklists', 'count', 'Other checklists completed.'],
    ['admin.maintenance', 'practical-service', 'Maintenance and repairs done', 'jobs', 'count', 'Service records marked done.'],
    ['admin.appointments', 'practical-appointments', 'Appointments attended', 'appointments', 'count', 'Appointments marked completed. A routine obligation, not an achievement.'],
    ['admin.tasks', 'practical-tasks', 'Practical tasks done', 'tasks', 'count', 'Life Admin inbox tasks marked done. A routine obligation, not an achievement.'],
  ], { privacy: 'personal', limitations: 'Completed work only. Planned, missed and cancelled items are never counted.' }),
  ...define('Career', 'The recorded professional date', ['careerAchievements', 'careerCredentials', 'careerProjects'], press('career'), [
    ['career.achievements', 'career-achievements', 'Professional achievements', 'items', 'count', 'Achievements recorded with a date, without drafts.'],
    ['career.credentials', 'career-credentials', 'Credentials earned', 'items', 'count', 'Credentials with an issue date in the period, without those only planned or in progress.'],
    ['career.projects', 'career-projects', 'Professional projects completed', 'items', 'count', 'Projects marked completed with an end date in the period.'],
  ], { privacy: 'personal', limitations: 'Counts only. Employers, outcomes, reviews, applications and compensation are never read into evidence.' }),
  ...define('Atlas Press', 'The local day of publication', ['pressEditions'], 'evidence/values.ts editions', [
    ['press.published', undefined, 'Newspapers published', 'editions', 'count', 'Editions published. Drafts are not published newspapers.'],
  ]),
  ...define('Personal calendar', 'The day the event was completed', ['calendarEvents'], 'evidence/values.ts calendar', [
    ['calendar.completed', undefined, 'Calendar events completed', 'events', 'count', 'Personal events marked completed. Planned and cancelled events are left out.'],
  ], { privacy: 'personal' }),
]

const byId = new Map(catalogue.map((m) => [m.id, m]))
const byPress = new Map(catalogue.flatMap((m) => (m.press ? [[m.press, m] as const] : [])))
export const metricById = (id: string) => byId.get(id)
/** The definition behind an Atlas Press or Day Machine figure. */
export const metricForPress = (key: string) => byPress.get(key)
export const metricRef = (m: Pick<MetricDefinition, 'id' | 'version'>) => m.id + '@' + m.version
