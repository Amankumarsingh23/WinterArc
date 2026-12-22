import type { Key, WinterDB } from '../../core/database'
import { calendarWorlds } from '../../core/calendar-schema'

/**
 * The canonical record registry (Phase 6B).
 *
 * One entry per IndexedDB table that Atlas can link to, search or show as a connection. It says,
 * for any row: the owning world, the record type, the canonical route, a privacy-safe title, the
 * privacy tier and (where the world allows it) the fields general search may read.
 *
 * It holds no data. Every result is read from the canonical stores; this file only describes them.
 * World-specific reference tables (Career, Inner Circle, Life Admin, Second Brain, Life in Chapters,
 * MoneyOS, Atlas Press) predate it and keep working; `registry.test.ts` checks that their routes
 * agree with the routes here.
 */
export type World = (typeof calendarWorlds)[number]
export const discoveryWorlds = calendarWorlds
/**
 * - `standard`: general search and connections.
 * - `personal`: only when the owner deliberately includes personal worlds; titles and short
 *   metadata only, never body text.
 * - `restricted`: never searchable and never shown through another record (sensitive financial and
 *   health values, sealed letters, private people and moments, confidential career records,
 *   sensitive administrative records, unpublished editions).
 */
export type Tier = 'standard' | 'personal' | 'restricted'
/** Every table a reference can name: the schema tables plus the Time Capsule envelope index. */
export type Table = Key | 'envelopes'
export type Ref = { table: Table; id: string }
export const refKey = (ref: { table: string; id: string }) => ref.table + ':' + ref.id
export function parseRef(value: string): Ref | undefined {
  const at = value.indexOf(':')
  if (at < 1 || at === value.length - 1) return undefined
  const table = value.slice(0, at)
  return table in specs ? { table: table as Table, id: value.slice(at + 1) } : undefined
}

type Rec = Record<string, unknown>
const s = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const list = (v: unknown) => (Array.isArray(v) ? v.map(s).filter(Boolean) : typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : [])
const join = (...v: unknown[]) => v.map(s).filter(Boolean).join(' · ')
const day = (v: unknown) => s(v).slice(0, 10)
const clip = (v: string, n = 90) => (v.length > n ? v.slice(0, n - 1).trimEnd() + '…' : v)

/** What general search may read from one row. Body text is only ever read for standard records. */
export type Fields = {
  tags?: string[]
  meta?: string[]
  text?: string
  date?: string
  /** What the date means: "Finished", "Taken", "Published"… */
  dated?: string
}
/** Evaluated once per index build: privacy settings that change a row's tier. */
export type Context = { privatePhotos: Set<string>; vitalityHidden: Set<string> }
type Spec = {
  world: World
  type: (row: Rec) => string
  path: (row: Rec) => string
  title: (row: Rec) => string
  tier: (row: Rec, ctx: Context) => Tier
  archived?: (row: Rec) => boolean
  /** Fields for general search; absent means the record is resolvable but never searched. */
  search?: (row: Rec) => Fields | undefined
  /** Records a lifetime group under (legacy Winter Arc problems): only the first row per key is searched. */
  dedupe?: (row: Rec) => string
}
const at = (base: string, field = 'id') => (row: Rec) => base + encodeURIComponent(s(row[field]))
const fixed = (type: string) => () => type
const standard = () => 'standard' as const
const personal = () => 'personal' as const
const restricted = () => 'restricted' as const
const flag = (name: string) => (row: Rec) => row[name] === true
/** A restricted record shows only its world's generic label, never its own text. */
const generic = (label: string): Pick<Spec, 'type' | 'title' | 'tier'> => ({ type: fixed(label), title: fixed(label), tier: restricted })

const playground = (table: string, type: string): Spec => ({
  world: 'Playground',
  type: fixed(type),
  path: at('/atlas/playground/' + table + '/'),
  title: (r) => s(r.title),
  tier: standard,
  search: (r) => ({ tags: list(r.tags), meta: [s(r.category), s(r.status)], text: join(r.description, r.hypothesis, r.conclusion), date: s(r.start ?? r.discovered), dated: 'Began' }),
})
const careerSpec = (slug: string, type: string, title: (r: Rec) => string, searchable = true, hide?: (r: Rec) => boolean): Spec => ({
  world: 'Career',
  type: fixed(type),
  path: at('/atlas/career/' + slug + '/'),
  title,
  tier: (r) => (hide?.(r) ? 'restricted' : 'personal'),
  archived: flag('archived'),
  // Career prose may hold confidential employer information: only titles and short labels are read.
  search: searchable ? (r) => ({ tags: [...list(r.tags), ...list(r.skills), ...list(r.tools)], date: s(r.date ?? r.start ?? r.issued), dated: r.date ? 'Dated' : 'Began' }) : undefined,
})
const circleSpec = (slug: string, type: string, title: (r: Rec) => string, hide: (r: Rec) => boolean, searchable = true): Spec => ({
  world: 'Inner Circle',
  type: fixed(type),
  path: at('/atlas/circle/' + slug + '/'),
  title,
  tier: (r) => (hide(r) ? 'restricted' : 'personal'),
  archived: flag('archived'),
  search: searchable ? (r) => ({ tags: list(r.interests), meta: [s(r.kind), s(r.place), s(r.era), s(r.location)], date: s(r.start ?? r.when), dated: 'Dated' }) : undefined,
})
const adminSpec = (slug: string, type: string, searchable: boolean, hide?: (r: Rec) => boolean): Spec => ({
  world: 'Life Admin',
  type: fixed(type),
  path: at('/atlas/admin/' + slug + '/'),
  title: (r) => (searchable ? s(r.title ?? r.purpose) : type),
  tier: (r) => (!searchable || hide?.(r) ? 'restricted' : 'personal'),
  archived: flag('archived'),
  search: searchable ? (r) => ({ meta: [s(r.kind), s(r.category)] }) : undefined,
})
const money = (type: string, path: (r: Rec) => string): Spec => ({ world: 'MoneyOS', path, ...generic(type) })

export const specs: Partial<Record<Table, Spec>> = {
  books: {
    world: 'Library', type: fixed('Book'), path: at('/atlas/library/book/'), title: (r) => s(r.title), tier: standard,
    search: (r) => ({ tags: list(r.tags), meta: [s(r.author), s(r.category), s(r.genre), s(r.edition), s(r.isbn), ...list(r.collections),
      ...(Array.isArray(r.editions) ? r.editions.flatMap(e => [s(e.label), s(e.language), s(e.translator), s(e.isbn), s(e.publisher)]) : [])], text: s(r.description), date: s(r.completed ?? r.start), dated: r.completed ? 'Finished' : 'Started' }),
  },
  chapters: { world: 'Library', type: fixed('Book chapter'), path: r => at('/atlas/library/book/', 'bookId')(r) + '?chapter=' + encodeURIComponent(s(r.id)), title: (r) => s(r.title), tier: standard, search: r => ({ meta: ['Chapter ' + s(r.number)] }) },
  reading: { world: 'Library', type: fixed('Reading session'), path: at('/atlas/library/book/', 'bookId'), title: (r) => 'Reading session · ' + day(r.date), tier: standard },
  commonplace: {
    world: 'Library', type: (r) => 'Commonplace ' + s(r.kind).toLowerCase(), path: r => at('/atlas/library/book/', 'bookId')(r) + '?entry=' + encodeURIComponent(s(r.id)), title: (r) => clip(s(r.text)), tier: standard,
    search: (r) => ({ tags: list(r.tags), meta: [s(r.kind)], text: s(r.text), date: s(r.date), dated: 'Recorded' }),
  },
  media: {
    world: 'Cinema', type: (r) => s(r.type) || 'Title', path: at('/atlas/cinema/title/'), title: (r) => s(r.title), tier: standard,
    archived: (r) => r.status === 'Archived',
    search: (r) => ({ tags: list(r.tags), meta: [s(r.creator), s(r.genre), s(r.language), s(r.country), s(r.type), s(r.year)], text: s(r.takeaways), date: s(r.completed), dated: 'Finished' }),
  },
  watch: { world: 'Cinema', type: fixed('Screening'), path: at('/atlas/cinema/title/', 'mediaId'), title: (r) => 'Screening · ' + day(r.date), tier: standard },
  memories: {
    world: 'Memory Lane', type: fixed('Photograph'), path: at('/atlas/memories/photo/'), title: (r) => s(r.caption) || 'Photograph · ' + day(r.date),
    tier: (r, ctx) => (r.hidden || ctx.privatePhotos.has(s(r.id)) ? 'restricted' : 'standard'),
    search: (r) => ({ tags: list(r.tags), meta: [s(r.location)], text: s(r.description), date: s(r.date), dated: 'Taken' }),
  },
  photoCollections: {
    world: 'Memory Lane', type: (r) => ({ album: 'Album', story: 'Photo story', exhibition: 'Exhibition' })[s(r.kind)] ?? 'Collection',
    path: at('/atlas/memories/collection/'), title: (r) => s(r.title), tier: (r) => (r.hidden ? 'restricted' : 'standard'), archived: flag('archived'),
    search: (r) => ({ tags: list(r.tags), meta: [s(r.location)], text: s(r.intro), date: s(r.start), dated: 'Began' }),
  },
  skills: {
    world: 'Skills', type: fixed('Concept'), path: at('/atlas/skills/concepts/'), title: (r) => s(r.name), tier: standard,
    search: (r) => ({ tags: [...list(r.tags), ...list(r.aliases)], meta: [s(r.mastery), s(r.status)], text: s(r.description), date: s(r.understood ?? r.started), dated: r.understood ? 'Understood' : 'Started' }),
  },
  domains: { world: 'Skills', type: fixed('Knowledge domain'), path: at('/atlas/skills/domains/'), title: (r) => s(r.name), tier: standard, search: (r) => ({ text: s(r.description) }) },
  expeditions: {
    world: 'Skills', type: fixed('Learning expedition'), path: at('/atlas/skills/expeditions/'), title: (r) => s(r.title), tier: standard, archived: (r) => r.state === 'Archived',
    search: (r) => ({ meta: [s(r.state)], text: s(r.objective), date: s(r.start), dated: 'Began' }),
  },
  skillEvidence: {
    world: 'Skills', type: fixed('Learning evidence'), path: at('/atlas/skills/evidence/'), title: (r) => s(r.title), tier: standard,
    search: (r) => ({ meta: [s(r.kind)], text: s(r.description), date: s(r.date), dated: 'Recorded' }),
  },
  learning: { world: 'Skills', type: fixed('Learning session'), path: at('/atlas/skills/concepts/', 'skillId'), title: (r) => 'Learning session · ' + day(r.date), tier: standard },
  skillReviews: { world: 'Skills', type: fixed('Concept review'), path: at('/atlas/skills/concepts/', 'conceptId'), title: (r) => 'Concept review · ' + day(r.date), tier: standard },
  revisions: { world: 'Skills', type: fixed('Revision card'), path: at('/atlas/skills/concepts/', 'conceptId'), title: fixed('Revision card'), tier: standard },
  problems: {
    world: 'Workshop', type: fixed('Problem'), path: at('/atlas/dsa/problem/'), title: (r) => s(r.title), tier: standard, archived: (r) => r.status === 'Archived',
    search: (r) => ({ tags: list(r.tags), meta: [s(r.platform), s(r.externalId), s(r.difficulty), s(r.status)], text: s(r.notes), date: day(r.created), dated: 'Added' }),
  },
  patterns: { world: 'Workshop', type: fixed('Pattern'), path: at('/atlas/dsa/patterns/'), title: (r) => s(r.title), tier: standard, search: (r) => ({ text: s(r.description) }) },
  practiceRoadmaps: { world: 'Workshop', type: fixed('Roadmap'), path: at('/atlas/dsa/roadmaps/'), title: (r) => s(r.title), tier: standard, search: () => ({}) },
  practiceContests: { world: 'Workshop', type: fixed('Contest'), path: at('/atlas/dsa/contests/'), title: (r) => s(r.title), tier: standard, search: (r) => ({ meta: [s(r.platform)], date: day(r.start), dated: 'Held' }) },
  attempts: { world: 'Workshop', type: fixed('Attempt'), path: at('/atlas/dsa/attempt/'), title: (r) => 'Attempt · ' + day(r.date), tier: standard },
  // Legacy Winter Arc practice. One result per named problem, however many revision rows it has.
  dsa: {
    world: 'Workshop', type: fixed('Legacy named problem'), path: () => '/dsa', title: (r) => s(r.title) || 'Legacy practice count · ' + day(r.date), tier: standard,
    search: (r) => (r.mode === 'Detailed' ? { meta: [s(r.platform), s(r.topic)], date: s(r.date), dated: 'Practised' } : undefined),
    dedupe: (r) => (r.mode === 'Detailed' ? 'dsa:' + [s(r.platform).trim().toLowerCase(), s(r.title).trim().toLowerCase()].join(':') : 'count:' + s(r.id)),
  },
  arcs: {
    world: 'Arcs', type: fixed('Arc'), path: at('/atlas/arcs/arc/'), title: (r) => s(r.name), tier: standard, archived: flag('archived'),
    search: (r) => ({ meta: [s(r.theme)], text: join(r.description, r.intention), date: s(r.start), dated: 'Began' }),
  },
  activities: { world: 'Arcs', type: fixed('Activity record'), path: at('/atlas/arcs/journal/activities/'), title: (r) => s(r.title), tier: standard, search: (r) => ({ tags: list(r.tags), date: s(r.date), dated: 'Recorded' }) },
  journal: { world: 'Journal', type: fixed('Journal entry'), path: at('/atlas/arcs/journal/journal/'), title: (r) => 'Journal entry · ' + day(r.date), tier: personal, search: (r) => ({ tags: list(r.tags), date: s(r.date), dated: 'Written' }) },
  brainEntries: {
    world: 'Second Brain', type: (r) => { const k = s(r.kind); return k ? k[0].toUpperCase() + k.slice(1) : 'Note' }, path: at('/atlas/second-brain/note/'),
    title: (r) => s(r.title).trim() || clip(s(r.body).trim()) || s(r.url) || 'Untitled note', tier: standard, archived: flag('archived'),
    search: (r) => ({ tags: list(r.tags), meta: [s(r.kind), s(r.attribution), s(r.sourceType)], text: join(r.body, r.commentary), date: s(r.date) || day(r.created), dated: r.date ? 'Refers to' : 'Captured' }),
  },
  brainCollections: { world: 'Second Brain', type: fixed('Collection'), path: () => '/atlas/second-brain/collections', title: (r) => s(r.title), tier: standard, search: (r) => ({ text: s(r.description) }) },
  lifeEntries: {
    world: 'Life in Chapters', type: (r) => s(r.kind) || 'Entry', path: at('/atlas/chapters/entry/'), title: (r) => s(r.title), tier: standard,
    search: (r) => ({ tags: list(r.tags), meta: [s(r.kind), s(r.category), s(r.location), s(r.theme), s(r.subtitle)], text: s(r.body), date: s(r.start), dated: r.kind === 'Chapter' ? 'Began' : 'Dated' }),
  },
  dreams: {
    world: 'Before 30', type: fixed('Dream'), path: at('/atlas/before-30/edit/'), title: (r) => s(r.title), tier: standard, archived: (r) => r.status === 'Outgrown',
    search: (r) => ({ tags: list(r.tags), meta: [s(r.category), s(r.status)], text: join(r.description, r.why), date: s(r.completed ?? r.target), dated: r.completed ? 'Fulfilled' : 'Target' }),
  },
  places: {
    world: 'Explorer', type: fixed('Place'), path: at('/atlas/explorer/place/'), title: (r) => s(r.title), tier: standard, archived: flag('archived'),
    search: (r) => ({ tags: list(r.tags), meta: [s(r.category), s(r.city), s(r.region), s(r.country), s(r.status)], text: s(r.description) }),
  },
  // Companions are names of people: never read by general search.
  journeys: {
    world: 'Explorer', type: fixed('Journey'), path: at('/atlas/explorer/journey/'), title: (r) => s(r.title), tier: standard, archived: flag('archived'),
    search: (r) => ({ meta: [s(r.status)], text: s(r.itinerary), date: s(r.start), dated: r.status === 'Planned' ? 'Planned for' : 'Began' }),
  },
  hobbies: playground('hobbies', 'Hobby'),
  creativeProjects: playground('creativeProjects', 'Creative project'),
  experiments: playground('experiments', 'Experiment'),
  hobbySessions: { world: 'Playground', type: fixed('Hobby session'), path: at('/atlas/playground/hobbySessions/'), title: (r) => s(r.title), tier: standard },
  pressEditions: {
    world: 'Atlas Press', type: fixed('Edition'), path: at('/atlas/press/issue/'), title: (r) => (r.published ? s(r.headline) : 'Unpublished edition'),
    tier: (r) => (r.published && r.state !== 'Draft' ? 'standard' : 'restricted'),
    search: (r) => ({ text: s(r.subtitle), date: day(r.published), dated: 'Published' }),
  },
  // What a keepsake says is private to it. Only its existence and date can be found, and only among personal records.
  keepsakes: {
    world: 'Memory Lane', type: (r) => s(r.kind) || 'Keepsake', path: at('/atlas/keepsakes/item/'), title: (r) => (r.state === 'Kept' ? join(s(r.kind), s(r.date)) : 'Unfinished keepsake'),
    tier: (r) => (r.state === 'Kept' ? 'personal' : 'restricted'), search: (r) => ({ date: s(r.date), dated: 'About' }),
  },
  yearbooks: {
    world: 'Memory Lane', type: fixed('Yearbook'), path: (r) => (r.state === 'Kept' ? '/atlas/wrapped/book/' : '/atlas/wrapped/draft/') + encodeURIComponent(s(r.id)), title: (r) => (r.state === 'Kept' ? 'Yearbook from ' + s(r.from) : 'Unfinished yearbook'),
    tier: (r) => (r.state === 'Kept' ? 'personal' : 'restricted'), search: (r) => ({ date: s(r.from), dated: 'From' }),
  },
  vitalityLibrary: {
    world: 'Vitality', type: (r) => ({ exercise: 'Exercise', routine: 'Routine', meal: 'Meal', recipe: 'Recipe', sport: 'Sport', goal: 'Goal' })[s(r.kind)] ?? 'Library item',
    path: () => '/atlas/vitality/library', title: (r) => s(r.title),
    // Goals can describe health targets; meals and recipes follow the owner's nutrition preference.
    tier: (r, ctx) => (r.kind === 'goal' || ((r.kind === 'meal' || r.kind === 'recipe') && ctx.vitalityHidden.has('meal')) ? 'restricted' : 'standard'),
    archived: flag('archived'), search: (r) => ({ meta: [s(r.kind)] }),
  },
  vitalityEntries: { world: 'Vitality', path: () => '/atlas/vitality', ...generic('Vitality record') },
  weight: { world: 'Vitality', path: () => '/atlas/vitality/body', ...generic('Body record') },
  calendarEvents: {
    world: 'Personal calendar', type: (r) => s(r.kind) || 'Event', path: at('/atlas/calendar/event/'), title: (r) => s(r.title), tier: personal,
    search: (r) => ({ meta: [s(r.kind)], date: s(r.date), dated: 'On' }),
  },
  // Only opened letters have a visible title. Sealed letters and drafts are never searched or named.
  envelopes: {
    world: 'Time Capsule', type: fixed('Letter'), path: at('/atlas/time-capsule/letter/'),
    title: (r) => (r.state === 'Opened' ? s(r.title) : 'Sealed letter'), tier: (r) => (r.state === 'Opened' ? 'personal' : 'restricted'),
    search: (r) => ({ date: day(r.opened), dated: 'Opened' }),
  },
  letters: {
    world: 'Time Capsule', type: fixed('Letter'), path: at('/atlas/time-capsule/letter/'),
    title: (r) => (r.opened ? s(r.title) : 'Sealed letter'), tier: (r) => (r.opened && !r.archived ? 'personal' : 'restricted'),
  },
  interviews: { world: 'Time Capsule', type: fixed('Annual interview'), path: at('/atlas/time-capsule/interviews/'), title: (r) => s(r.kind) + ' interview · ' + day(r.date), tier: personal, search: (r) => ({ date: s(r.date), dated: 'Recorded' }) },
  predictions: { world: 'Time Capsule', path: at('/atlas/time-capsule/predictions/'), ...generic('Prediction') },
  capsuleBoxes: { world: 'Time Capsule', path: at('/atlas/time-capsule/boxes/'), ...generic('Memory box') },
  careerExperiences: careerSpec('experiences', 'Experience', (r) => { const roles = (r.roles as Rec[] | undefined) ?? []; return join(r.organization, roles[roles.length - 1]?.title) }),
  careerProjects: careerSpec('projects', 'Professional project', (r) => s(r.title)),
  careerAchievements: careerSpec('achievements', 'Achievement', (r) => (r.draft ? 'Draft achievement' : s(r.title)), true, flag('draft')),
  careerCredentials: careerSpec('credentials', 'Credential', (r) => s(r.name)),
  careerGoals: careerSpec('goals', 'Career goal', (r) => s(r.title)),
  careerStories: careerSpec('stories', 'Interview story', (r) => s(r.title)),
  // Applications, decisions, reviews, résumés and journal notes can be confidential: never searched.
  careerOpportunities: careerSpec('opportunities', 'Career opportunity', fixed('Career opportunity'), false, () => true),
  careerDecisions: careerSpec('decisions', 'Career decision', fixed('Career decision'), false, () => true),
  careerReviews: careerSpec('reviews', 'Performance review', fixed('Performance review'), false, () => true),
  careerResumes: careerSpec('resumes', 'Résumé', fixed('Résumé'), false, () => true),
  careerJournal: careerSpec('journal', 'Career journal entry', fixed('Career journal entry'), false, () => true),
  circlePeople: circleSpec('people', 'Person', (r) => s(r.preferredName) || s(r.displayName), (r) => r.visibility !== 'Normal'),
  circleGroups: circleSpec('groups', 'Relationship group', (r) => s(r.name), () => false),
  circleMoments: circleSpec('moments', 'Relationship moment', (r) => s(r.title), flag('private')),
  circleHeritage: circleSpec('heritage', 'Heritage record', (r) => s(r.title), flag('private')),
  circleOccasions: circleSpec('occasions', 'Occasion', (r) => s(r.title), flag('hidden')),
  circleGifts: circleSpec('gifts', 'Gift idea', fixed('Gift idea'), () => true, false),
  circleIntentions: circleSpec('intentions', 'Intention', fixed('Intention'), () => true, false),
  circleGratitude: circleSpec('gratitude', 'Gratitude entry', fixed('Gratitude entry'), () => true, false),
  adminHandbook: adminSpec('handbook', 'Handbook entry', true, flag('private')),
  adminPossessions: adminSpec('household', 'Possession', true),
  adminTemplates: adminSpec('checklists', 'Checklist template', true),
  adminRuns: adminSpec('runs', 'Checklist', true),
  // Documents, cases, appointments and the rest can carry identifiers: Life Admin's own search only.
  adminDocuments: adminSpec('documents', 'Life Admin document', false),
  adminCases: adminSpec('cases', 'Life Admin case', false),
  adminAppointments: adminSpec('appointments', 'Appointment', false),
  adminWarranties: adminSpec('warranties', 'Warranty', false),
  adminMemberships: adminSpec('memberships', 'Membership', false),
  adminService: adminSpec('service', 'Service record', false),
  adminResidences: adminSpec('housing', 'Residence', false),
  adminInbox: adminSpec('inbox', 'Life Admin task', false),
  adminEmergency: adminSpec('emergency', 'Emergency reference', false),
  adminAudits: { world: 'Life Admin', path: at('/atlas/admin/audits/'), ...generic('Annual Life Audit') },
  moneyTransactions: money('MoneyOS transaction', at('/atlas/money/ledger/')),
  moneyAccounts: money('MoneyOS account', at('/atlas/money/accounts/')),
  moneyGoals: money('MoneyOS goal', at('/atlas/money/goals/')),
  moneyCompensation: money('MoneyOS compensation', at('/atlas/money/salary/')),
  moneyJournal: money('MoneyOS milestone', at('/atlas/money/journal/')),
  moneyPolicies: money('MoneyOS policy', () => '/atlas/money/tax'),
  moneyRecurring: money('MoneyOS recurring payment', () => '/atlas/money/plans'),
}
export const specOf = (table: string) => (specs as Record<string, Spec | undefined>)[table]
export const searchableTables = (Object.keys(specs) as Table[]).filter((k) => specs[k]!.search)

export async function context(db: WinterDB): Promise<Context> {
  const [hiddenPhotos, hiddenAlbums, prefs] = await Promise.all([
    db.rows('memories').filter((r) => r.hidden === true).primaryKeys(),
    db.rows('photoCollections').where('kind').equals('album').filter((r) => r.hidden === true).toArray(),
    db.rows('settings').get('preferences'),
  ])
  return {
    privatePhotos: new Set([...hiddenPhotos, ...hiddenAlbums.flatMap((a) => a.photos)]),
    vitalityHidden: new Set(prefs?.vitalityHidden ?? []),
  }
}

export type Status = 'available' | 'archived' | 'merged' | 'restricted' | 'unavailable' | 'invalid'
export type Resolved = {
  /** The reference as stored. */
  ref: Ref
  /** Where it resolves after following merges; equal to `ref` unless `merged`. */
  canonical: Ref
  status: Status
  world?: World
  type: string
  title: string
  href?: string
  tier: Tier
}
const MAX_HOPS = 5

/**
 * Resolves canonical references in one batch. Never throws for a missing record: an unavailable
 * reference stays visible with a respectful state. Merged Inner Circle people are followed through
 * their `aliases` index, at most five hops, refusing cycles. Restricted records resolve to their
 * world's generic label only.
 */
export async function resolveRefs(db: WinterDB, refs: readonly { table: string; id: string }[], ctx?: Context): Promise<Resolved[]> {
  const known = await (ctx ? Promise.resolve(ctx) : context(db))
  const byTable = new Map<string, string[]>()
  for (const r of refs) if (specOf(r.table)) byTable.set(r.table, [...(byTable.get(r.table) ?? []), r.id])
  const rows = new Map<string, Rec>()
  await Promise.all([...byTable].map(async ([table, ids]) => {
    const found = (await db.table(table).bulkGet([...new Set(ids)])) as (Rec | undefined)[]
    for (const row of found) if (row) rows.set(table + ':' + s(row.id), row)
  }))
  return Promise.all(refs.map(async (raw) => {
    const ref = { table: raw.table as Table, id: raw.id }
    const spec = specOf(ref.table)
    if (!spec || !ref.id) return { ref, canonical: ref, status: 'invalid' as const, type: 'Unknown record', title: 'Unknown record', tier: 'restricted' as const }
    let row = rows.get(refKey(ref))
    let canonical = ref
    let merged = false
    if (!row && ref.table === 'circlePeople') {
      const seen = new Set([ref.id])
      let id = ref.id
      for (let hop = 0; hop < MAX_HOPS && !row; hop++) {
        const next = (await db.rows('circlePeople').where('aliases').equals(id).first()) as Rec | undefined
        if (!next || seen.has(s(next.id))) break
        seen.add(s(next.id))
        id = s(next.id)
        row = next
      }
      if (row) { canonical = { table: ref.table, id: s(row.id) }; merged = true }
    }
    if (!row) return { ref, canonical, status: 'unavailable' as const, world: spec.world, type: spec.type({}), title: 'Unavailable record', tier: 'restricted' as const }
    const tier = spec.tier(row, known)
    const status: Status = tier === 'restricted' ? 'restricted' : merged ? 'merged' : spec.archived?.(row) ? 'archived' : 'available'
    return { ref, canonical, status, world: spec.world, type: spec.type(row), title: tier === 'restricted' ? spec.type(row) : spec.title(row) || spec.type(row), href: spec.path(row), tier }
  }))
}
