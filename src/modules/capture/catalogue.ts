import type { DestinationId } from '../../atlas/destinations'
import type { World } from '../discover/records'

/**
 * The Atlas Action Registry: descriptors (Phase 6C).
 *
 * This file only describes actions. It imports no repository, schema or editor, so the command
 * palette and the capture desk can list every action without loading any world. Execution lives in
 * lazily loaded handlers (`handlers/*.ts`) that call each world's own repository.
 *
 * An action is a narrowly scoped creation or progress operation. Nothing here deletes, merges,
 * reconciles, publishes, seals or bulk-updates records.
 */
export const actionContractVersion = 1

/** How consequential the action is. Drives confirmation. */
export type Risk = 'low' | 'moderate' | 'high'
/** Same tiers as Connected Discovery: what the created record is. */
export type Privacy = 'standard' | 'personal' | 'restricted'
/**
 * - `none`: no check (each capture is a new, legitimate record).
 * - `notice`: a similar record exists; repeats are legitimate (reading twice a day, equal expenses).
 * - `confirm`: a likely duplicate catalogue entry; the owner must choose to add it anyway.
 * - `block`: the owning world forbids a second record (one journal entry per day and arc…).
 */
export type DuplicateRule = 'none' | 'notice' | 'confirm' | 'block'
/** - `none`: Save directly. - `review`: show the preview first. - `explicit`: tick a confirmation. */
export type Confirmation = 'none' | 'review' | 'explicit'
export type Undo = 'remove' | 'void' | 'none'
export type Scope =
  | 'capture.catalogue'
  | 'capture.activity'
  | 'capture.knowledge'
  | 'capture.finance'
  | 'capture.health'
  | 'capture.relationships'
  | 'capture.correspondence'
  | 'capture.administration'
  | 'capture.career'
  | 'capture.inbox'

/** Canonical record selectors (see `selectors.ts`). */
export type Source =
  | 'books' | 'media' | 'problems' | 'skills' | 'domains' | 'hobbies' | 'creativeProjects' | 'places'
  | 'expenseAccounts' | 'incomeAccounts' | 'transferAccounts' | 'expenseCategories' | 'incomeCategories'
  | 'people' | 'arcs' | 'activeArcs'

export type FieldKind =
  | 'text' | 'textarea' | 'url' | 'number' | 'decimal' | 'money' | 'date' | 'history' | 'time' | 'datetime'
  | 'select' | 'ref' | 'people' | 'boolean' | 'tags' | 'photo'

export type Field = {
  name: string
  label: string
  kind: FieldKind
  required?: boolean
  options?: readonly string[]
  source?: Source
  /** Never stored in templates, recents or drafts, never echoed in generic receipts. */
  sensitive?: boolean
  /** A system-generated default. Shown as such in the preview; the owner can change it. */
  default?: 'today' | 'activeArc' | string | number | boolean
  help?: string
  min?: number
  max?: number
  step?: string
  maxLength?: number
}

export type ActionDescriptor = {
  id: string
  version: number
  world: World
  /** Short imperative title shown in the catalogue. */
  title: string
  /** Human-readable purpose, also offered to future assistants. */
  purpose: string
  keywords: string
  fields: readonly Field[]
  risk: Risk
  privacy: Privacy
  duplicates: DuplicateRule
  /** Plain description of the duplicate rule. */
  duplicateRule: string
  undo: Undo
  undoRule: string
  scopes: readonly Scope[]
  /** The canonical table the result is written to. */
  table: string
  /** Lazily loaded handler module. */
  handler: HandlerModule
  /** Default values and what they mean. */
  defaults?: string
}

export type HandlerModule =
  | 'library' | 'cinema' | 'workshop' | 'skills' | 'brain' | 'memories' | 'vitality' | 'arcs' | 'capsule'
  | 'life' | 'dreams' | 'explorer' | 'playground' | 'money' | 'career' | 'circle' | 'admin' | 'calendar'

/** A navigation-only shortcut: the operation stays in its world's full editor. */
export type Shortcut = { id: string; world: World; title: string; keywords: string; href: string; reason: string }

/** Atlas's display names for the world labels used by Discovery and the Day Machine. */
export const worldNames: Record<World, string> = {
  Library: 'Lifetime Library',
  Cinema: 'Cinema Club',
  'Memory Lane': 'Memory Lane',
  Vitality: 'Vitality',
  Skills: 'Skill Universe',
  Workshop: 'Algorithm Workshop',
  Arcs: 'Arc Hall',
  Journal: 'Journal',
  'Second Brain': 'Second Brain',
  'Life in Chapters': 'Life in Chapters',
  'Time Capsule': 'Time Capsule',
  'Atlas Press': 'The Atlas Press',
  'Life Admin': 'Life Admin',
  'Inner Circle': 'Inner Circle',
  Career: 'Career Chronicle',
  MoneyOS: 'MoneyOS',
  Playground: 'Playground',
  Explorer: 'Explorer',
  'Before 30': 'Before 30',
  'Personal calendar': 'Life Calendar',
}
/** Launcher destination per world: hiding a world in the launcher hides its actions too. */
export const worldDestination: Record<World, DestinationId> = {
  Library: 'library', Cinema: 'cinema', 'Memory Lane': 'memories', Vitality: 'body', Skills: 'skills', Workshop: 'dsa', Arcs: 'arcs',
  Journal: 'arcs', 'Second Brain': 'brain', 'Life in Chapters': 'life', 'Time Capsule': 'letters', 'Atlas Press': 'press', 'Life Admin': 'admin',
  'Inner Circle': 'circle', Career: 'career', MoneyOS: 'money', Playground: 'playground', Explorer: 'explorer', 'Before 30': 'before-30',
  'Personal calendar': 'life-calendar',
}

/** Mirrors the Library schema enum; a test keeps them identical. */
export const bookCategories = [
  'Art & Design', 'Biography', 'Business', 'Career', 'Communication', 'Decision Making', 'Economics', 'Fantasy', 'Fiction', 'Finance',
  'Health & Fitness', 'History', 'Horror', 'Literature', 'Mathematics', 'Memoir', 'Mystery & Thriller', 'Other', 'Personal Development',
  'Philosophy', 'Poetry', 'Politics', 'Productivity', 'Psychology', 'Relationships', 'Romance', 'Science', 'Science Fiction',
  'Society & Culture', 'Spirituality', 'Technical', 'Travel', 'Writing',
] as const

// ---- Reusable field descriptors ---------------------------------------------------------------
const date = (label = 'Date'): Field => ({ name: 'date', label, kind: 'date', required: true, default: 'today' })
const notes = (label = 'Notes'): Field => ({ name: 'notes', label, kind: 'textarea', maxLength: 20000 })
const arc: Field = { name: 'arcId', label: 'Arc', kind: 'ref', source: 'arcs', default: 'activeArc', help: 'Defaults to the active arc when the date falls inside it.' }
const minutes = (label = 'Duration (minutes)', required = false): Field => ({ name: 'minutes', label, kind: 'number', min: 1, max: 1440, required })
const title = (label = 'Title'): Field => ({ name: 'title', label, kind: 'text', required: true, maxLength: 160 })
const history = (name: string, label: string, required = false): Field => ({ name, label, kind: 'history', required, help: 'A year, a month or an exact day. Leave blank if unknown.' })

const remove = 'Undo removes the record only while it is unchanged and nothing links to it.'
const moneyUndo = 'Undo voids the transaction. The record is kept so the ledger stays auditable, and balances exclude it.'

type Spec = Omit<ActionDescriptor, 'version' | 'undoRule' | 'duplicateRule'> & { undoRule?: string; duplicateRule?: string }
const action = (spec: Spec): ActionDescriptor => ({
  version: 1,
  undoRule: spec.undo === 'remove' ? remove : spec.undo === 'void' ? moneyUndo : 'Correct this record in its world.',
  duplicateRule: {
    none: 'Each capture creates a new record.',
    notice: 'Similar records are shown, but repeated activity is legitimate and is saved.',
    confirm: 'A likely duplicate must be acknowledged before saving.',
    block: 'The world allows only one such record; edit the existing one instead.',
  }[spec.duplicates],
  ...spec,
})

export const actions: readonly ActionDescriptor[] = [
  // Lifetime Library ------------------------------------------------------------------------------
  action({
    id: 'library.book.add', world: 'Library', title: 'Add a book', purpose: 'Add a book to the Library, as a wishlist entry or one you are reading.',
    keywords: 'library wishlist reading list new title author', handler: 'library', table: 'books', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A book with the same title and author must be acknowledged.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to Planned (wishlist). Total pages 0 means unknown. Started on today.',
    fields: [
      title('Book title'),
      { name: 'author', label: 'Author', kind: 'text', maxLength: 240 },
      { name: 'category', label: 'Category', kind: 'select', required: true, options: bookCategories },
      { name: 'status', label: 'Status', kind: 'select', options: ['Planned', 'Reading'], default: 'Planned' },
      { name: 'total', label: 'Total pages', kind: 'number', min: 0, help: 'Leave blank if unknown.' },
      { name: 'start', label: 'Added on', kind: 'date', default: 'today' },
    ],
  }),
  action({
    id: 'library.session.create', world: 'Library', title: 'Record a reading session', purpose: 'Record pages, time or notes read from a book on a day.',
    keywords: 'library log reading pages read session progress book', handler: 'library', table: 'reading', risk: 'moderate', privacy: 'standard', duplicates: 'notice',
    duplicateRule: 'Other sessions for the same book and day are shown; several sessions a day are legitimate.', undo: 'remove', scopes: ['capture.activity'],
    defaults: 'Starts from your current page in the book. Without a last page, your place in the book does not move.',
    fields: [
      { name: 'bookId', label: 'Book', kind: 'ref', source: 'books', required: true },
      date(),
      { name: 'to', label: 'Last page reached', kind: 'number', min: 0, help: 'Optional. Moves your place in the book.' },
      { name: 'pages', label: 'Pages read', kind: 'number', min: 0, help: 'Optional. Leave blank to count from your last page.' },
      minutes(),
      arc,
      notes(),
    ],
  }),
  action({
    id: 'library.commonplace.create', world: 'Library', title: 'Save a passage or note from a book', purpose: 'Add a commonplace entry (passage, observation, question, concept or reflection) to a book.',
    keywords: 'library commonplace quote passage highlight book note', handler: 'library', table: 'commonplace', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [
      { name: 'bookId', label: 'Book', kind: 'ref', source: 'books', required: true },
      { name: 'kind', label: 'Kind', kind: 'select', required: true, options: ['Passage', 'Observation', 'Question', 'Concept', 'Reflection'], default: 'Passage' },
      { name: 'text', label: 'Text', kind: 'textarea', required: true, maxLength: 20000 },
      { name: 'commentary', label: 'My commentary', kind: 'textarea', maxLength: 20000 },
      { name: 'tags', label: 'Tags (comma separated)', kind: 'text', maxLength: 500 },
      { name: 'page', label: 'Page', kind: 'number', min: 1 },
      date(),
    ],
  }),
  // Cinema Club ------------------------------------------------------------------------------------
  action({
    id: 'cinema.title.add', world: 'Cinema', title: 'Add a film or series', purpose: 'Add a title to Cinema Club, for example to the watchlist.',
    keywords: 'cinema watchlist movie film series anime documentary add title', handler: 'cinema', table: 'media', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A title with the same name and type must be acknowledged. Rewatches are screenings, not new titles.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to Watchlist. No external metadata is fetched.',
    fields: [
      title('Title'),
      { name: 'type', label: 'Type', kind: 'select', required: true, options: ['Movie', 'TV series', 'Web series', 'Anime', 'Documentary', 'Short film', 'Other'], default: 'Movie' },
      { name: 'status', label: 'Status', kind: 'select', options: ['Watchlist', 'Watching', 'Completed', 'Paused'], default: 'Watchlist' },
      { name: 'year', label: 'Release year', kind: 'number', min: 1, max: 9999 },
    ],
  }),
  action({
    id: 'cinema.video.add', world: 'Cinema', title: 'Save a YouTube video', purpose: 'Save a YouTube video with the title you enter. Use Smart Import to fetch details from YouTube.',
    keywords: 'cinema youtube video link educational lecture watch later', handler: 'cinema', table: 'media', risk: 'low', privacy: 'standard', duplicates: 'block',
    duplicateRule: 'A video already in the catalogue cannot be added twice.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to Watchlist. Nothing is fetched from YouTube.',
    fields: [
      { name: 'reference', label: 'YouTube link', kind: 'url', required: true },
      title('Video title'),
      { name: 'status', label: 'Status', kind: 'select', options: ['Watchlist', 'Completed'], default: 'Watchlist' },
    ],
  }),
  action({
    id: 'cinema.screening.create', world: 'Cinema', title: 'Record a screening', purpose: 'Record watching a title, including a rewatch or some episodes.',
    keywords: 'cinema log viewing watched screening episode rewatch session', handler: 'cinema', table: 'watch', risk: 'moderate', privacy: 'standard', duplicates: 'notice',
    duplicateRule: 'Other screenings of the title on that day are shown; rewatches are legitimate.', undo: 'remove', scopes: ['capture.activity'],
    fields: [
      { name: 'mediaId', label: 'Title', kind: 'ref', source: 'media', required: true },
      date(),
      { name: 'outcome', label: 'Outcome', kind: 'select', options: ['partial', 'watched', 'completed'], help: 'partial · watched · completed' },
      { name: 'episodes', label: 'Episodes watched', kind: 'number', min: 0 },
      { name: 'season', label: 'Season', kind: 'number', min: 1 },
      minutes('Minutes watched'),
      { name: 'rewatch', label: 'This is a rewatch', kind: 'boolean' },
      arc,
      notes(),
    ],
  }),
  // Algorithm Workshop -----------------------------------------------------------------------------
  action({
    id: 'dsa.problem.add', world: 'Workshop', title: 'Add a problem to the practice bank', purpose: 'Add a coding problem to the Algorithm Workshop.',
    keywords: 'dsa algorithm workshop problem leetcode codeforces practice bank', handler: 'workshop', table: 'problems', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A platform identifier already in the bank is refused; the same title on the same platform must be acknowledged.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to To try.',
    fields: [
      title('Problem title'),
      { name: 'platform', label: 'Platform', kind: 'select', required: true, options: ['Codeforces', 'LeetCode', 'AtCoder', 'CodeChef', 'CSES', 'GeeksforGeeks', 'Custom'], default: 'LeetCode' },
      { name: 'externalId', label: 'Platform identifier', kind: 'text', maxLength: 160 },
      { name: 'url', label: 'Problem link', kind: 'url' },
      { name: 'difficulty', label: 'Difficulty', kind: 'text', maxLength: 160 },
      { name: 'tags', label: 'Tags', kind: 'tags' },
    ],
  }),
  action({
    id: 'dsa.attempt.create', world: 'Workshop', title: 'Record a problem attempt', purpose: 'Record an attempt at an identified problem: solved, attempted or studied.',
    keywords: 'dsa attempt solved coding practice problem submit revision', handler: 'workshop', table: 'attempts', risk: 'moderate', privacy: 'standard', duplicates: 'notice',
    duplicateRule: 'Other attempts at the problem that day are shown; repeated attempts are legitimate.', undo: 'remove', scopes: ['capture.activity'],
    fields: [
      { name: 'problemId', label: 'Problem', kind: 'ref', source: 'problems', required: true },
      date(),
      { name: 'outcome', label: 'Outcome', kind: 'select', required: true, options: ['Solved', 'Attempted', 'Studied'] },
      { name: 'guidance', label: 'Guidance', kind: 'select', options: ['Independent', 'Assisted', 'Editorial-assisted'] },
      minutes(),
      { name: 'language', label: 'Language', kind: 'text', maxLength: 160 },
      { name: 'revision', label: 'This is a revision', kind: 'boolean' },
      arc,
      { name: 'approach', label: 'Approach or revision notes', kind: 'textarea' },
    ],
  }),
  action({
    id: 'dsa.activity.capture', world: 'Workshop', title: 'Record a day’s practice count', purpose: 'Record how many problems you practised on a day without naming them (aggregate activity).',
    keywords: 'dsa quick count problems solved today aggregate practice', handler: 'workshop', table: 'dsa', risk: 'moderate', privacy: 'standard', duplicates: 'block',
    duplicateRule: 'One aggregate count per day and arc; edit the existing count instead.', undo: 'remove', scopes: ['capture.activity'],
    defaults: 'Belongs to the active arc. Aggregate counts never create named problems.',
    fields: [
      date(),
      { name: 'count', label: 'Problems practised', kind: 'number', required: true, min: 0 },
      { name: 'topic', label: 'Topic', kind: 'text', maxLength: 160 },
      { name: 'easy', label: 'Easy', kind: 'number', min: 0 },
      { name: 'medium', label: 'Medium', kind: 'number', min: 0 },
      { name: 'hard', label: 'Hard', kind: 'number', min: 0 },
      minutes('Practice minutes'),
      { ...arc, source: 'activeArcs', required: true },
      notes(),
    ],
  }),
  // Skill Universe ---------------------------------------------------------------------------------
  action({
    id: 'skills.concept.create', world: 'Skills', title: 'Capture a concept', purpose: 'Add a concept to a knowledge domain in Skill Universe.',
    keywords: 'skills concept knowledge learn topic add', handler: 'skills', table: 'skills', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A concept with the same name must be acknowledged.', undo: 'remove', scopes: ['capture.knowledge'],
    defaults: 'A new concept starts unexplored. Mastery never increases automatically.',
    fields: [
      { name: 'name', label: 'Concept', kind: 'text', required: true, maxLength: 160 },
      { name: 'domainId', label: 'Domain', kind: 'ref', source: 'domains', required: true },
      { name: 'description', label: 'Description', kind: 'textarea' },
    ],
  }),
  action({
    id: 'skills.session.create', world: 'Skills', title: 'Record a learning session', purpose: 'Record time spent learning a concept.',
    keywords: 'skills learning session study log course practice', handler: 'skills', table: 'learning', risk: 'moderate', privacy: 'standard', duplicates: 'notice', undo: 'remove', scopes: ['capture.activity'],
    defaults: 'Mastery is unchanged; record mastery in Skill Universe.',
    fields: [
      { name: 'skillId', label: 'Concept', kind: 'ref', source: 'skills', required: true },
      date(),
      minutes(),
      { name: 'method', label: 'Method', kind: 'text', maxLength: 2000 },
      arc,
      notes(),
    ],
  }),
  action({
    id: 'skills.evidence.create', world: 'Skills', title: 'Record learning evidence', purpose: 'Record evidence of learning (a project, course, explanation…) for a concept.',
    keywords: 'skills evidence proof project certificate course demonstration', handler: 'skills', table: 'skillEvidence', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [
      title('Evidence title'),
      { name: 'skillId', label: 'Concept', kind: 'ref', source: 'skills', required: true },
      { name: 'kind', label: 'Kind', kind: 'select', required: true, options: ['Project', 'Solved problem', 'Experiment', 'Certification', 'Course', 'Explanation', 'Presentation', 'Demonstration', 'External link'] },
      date(),
      { name: 'url', label: 'Link', kind: 'url' },
      { name: 'description', label: 'Description', kind: 'textarea' },
    ],
  }),
  // Second Brain -----------------------------------------------------------------------------------
  action({
    id: 'brain.idea.create', world: 'Second Brain', title: 'Capture an idea', purpose: 'Save an idea in Second Brain.',
    keywords: 'second brain idea thought spark save', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [{ name: 'title', label: 'Idea', kind: 'text', required: true, maxLength: 240 }, { name: 'body', label: 'Details', kind: 'textarea' }, { name: 'tags', label: 'Tags', kind: 'tags' }],
  }),
  action({
    id: 'brain.entry.create', world: 'Second Brain', title: 'Capture a knowledge entry', purpose: 'Save a note, observation, lesson, question or research note in Second Brain.',
    keywords: 'second brain note knowledge lesson observation question research', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [
      { name: 'kind', label: 'Kind', kind: 'select', required: true, options: ['Note', 'Observation', 'Lesson', 'Question', 'Research'], default: 'Note' },
      { name: 'title', label: 'Title', kind: 'text', maxLength: 240 },
      { name: 'body', label: 'Entry', kind: 'textarea', required: true },
      { name: 'tags', label: 'Tags', kind: 'tags' },
    ],
  }),
  action({
    id: 'brain.quote.create', world: 'Second Brain', title: 'Save a quotation', purpose: 'Save a quotation, optionally with who said or wrote it.',
    keywords: 'second brain quote quotation saying wisdom attribution', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'The same quotation text already saved must be acknowledged.', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [{ name: 'body', label: 'Quotation', kind: 'textarea', required: true }, { name: 'attribution', label: 'Attribution', kind: 'text', maxLength: 240 }, { name: 'tags', label: 'Tags', kind: 'tags' }],
  }),
  action({
    id: 'brain.resource.create', world: 'Second Brain', title: 'Save a resource or link', purpose: 'Save a reference, article or resource link in Second Brain.',
    keywords: 'second brain link url article resource reference bookmark', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A link already saved must be acknowledged.', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [{ name: 'url', label: 'Link', kind: 'url', required: true }, { name: 'title', label: 'Title', kind: 'text', maxLength: 240 }, { name: 'body', label: 'Why it matters', kind: 'textarea' }, { name: 'tags', label: 'Tags', kind: 'tags' }],
  }),
  action({
    id: 'brain.decision.create', world: 'Second Brain', title: 'Start a decision record', purpose: 'Start a decision as a draft to think through later in Second Brain.',
    keywords: 'second brain decision choice reflection draft', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    defaults: 'Saved as a draft decision. Nothing is decided for you.',
    fields: [{ name: 'title', label: 'Decision', kind: 'text', required: true, maxLength: 240 }, { name: 'body', label: 'Context', kind: 'textarea' }],
  }),
  // Memory Lane ------------------------------------------------------------------------------------
  action({
    id: 'memories.photo.add', world: 'Memory Lane', title: 'Add a photograph', purpose: 'Add a photograph to Memory Lane with the date and caption you give.',
    keywords: 'memory lane photo photograph picture camera memory upload daily', handler: 'memories', table: 'memories', risk: 'moderate', privacy: 'standard', duplicates: 'block',
    duplicateRule: 'Only one daily photograph per day and arc; gallery photographs have no limit.', undo: 'remove', scopes: ['capture.activity'],
    defaults: 'Saved to the gallery. The date is the one you enter: it is never read from the file.',
    fields: [
      { name: 'photo', label: 'Photograph', kind: 'photo', required: true },
      date('Date of the memory'),
      { name: 'caption', label: 'Caption', kind: 'text', maxLength: 500 },
      { name: 'location', label: 'Location', kind: 'text', maxLength: 160, help: 'Only what you type. Location is never read from the photograph.' },
      { name: 'kind', label: 'Placement', kind: 'select', options: ['gallery', 'daily'], default: 'gallery', help: 'gallery · daily (one per day)' },
      { name: 'hidden', label: 'Keep this photograph private', kind: 'boolean' },
    ],
  }),
  // Vitality ---------------------------------------------------------------------------------------
  action({
    id: 'vitality.weight.create', world: 'Vitality', title: 'Record weight', purpose: 'Record a body-weight measurement.',
    keywords: 'vitality body weight kg scale', handler: 'vitality', table: 'weight', risk: 'high', privacy: 'restricted', duplicates: 'block',
    duplicateRule: 'One weight per day and arc; edit the existing measurement instead.', undo: 'remove', scopes: ['capture.health'],
    fields: [{ name: 'kg', label: 'Weight (kg)', kind: 'decimal', required: true, min: 0.01, max: 1000, step: '0.01', sensitive: true }, date(), { name: 'time', label: 'Time', kind: 'time' }, arc],
  }),
  action({
    id: 'vitality.sleep.create', world: 'Vitality', title: 'Record sleep', purpose: 'Record a night’s sleep or a nap.',
    keywords: 'vitality sleep nap bedtime wake rest', handler: 'vitality', table: 'vitalityEntries', risk: 'high', privacy: 'restricted', duplicates: 'notice', undo: 'remove', scopes: ['capture.health'],
    defaults: 'Times use this device’s timezone. The record date is the day you woke.',
    fields: [
      { name: 'start', label: 'Bedtime', kind: 'datetime', required: true, sensitive: true },
      { name: 'end', label: 'Woke up', kind: 'datetime', required: true, sensitive: true },
      { name: 'nap', label: 'This was a nap', kind: 'boolean' },
      { name: 'quality', label: 'Quality (1–5)', kind: 'number', min: 1, max: 5, sensitive: true },
      arc,
    ],
  }),
  action({
    id: 'vitality.water.create', world: 'Vitality', title: 'Record hydration', purpose: 'Record water drunk.',
    keywords: 'vitality water hydration drink ml', handler: 'vitality', table: 'vitalityEntries', risk: 'high', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.health'],
    fields: [{ name: 'ml', label: 'Water (ml)', kind: 'number', required: true, min: 1, sensitive: true }, date(), arc],
  }),
  action({
    id: 'vitality.workout.create', world: 'Vitality', title: 'Record a workout', purpose: 'Record a workout with its duration. Add sets and exercises in Vitality.',
    keywords: 'vitality workout gym training exercise', handler: 'vitality', table: 'vitalityEntries', risk: 'high', privacy: 'restricted', duplicates: 'notice', undo: 'remove', scopes: ['capture.health'],
    fields: [title('Workout'), minutes('Duration (minutes)', true), date(), arc, notes()],
  }),
  action({
    id: 'vitality.sport.create', world: 'Vitality', title: 'Record a sports activity', purpose: 'Record a game, run, ride or other sport.',
    keywords: 'vitality sport run cycle football cricket badminton swim', handler: 'vitality', table: 'vitalityEntries', risk: 'high', privacy: 'restricted', duplicates: 'notice', undo: 'remove', scopes: ['capture.health'],
    fields: [title('Sport'), minutes(), { name: 'distance', label: 'Distance (km)', kind: 'decimal', min: 0, step: '0.01' }, { name: 'location', label: 'Where', kind: 'text', maxLength: 240 }, { name: 'result', label: 'Result', kind: 'text', maxLength: 240 }, date(), arc],
  }),
  action({
    id: 'vitality.meal.create', world: 'Vitality', title: 'Record a meal', purpose: 'Record a meal, optionally with nutrition values you know.',
    keywords: 'vitality meal food breakfast lunch dinner snack nutrition kitchen', handler: 'vitality', table: 'vitalityEntries', risk: 'high', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.health'],
    defaults: 'Nutrition values are never estimated.',
    fields: [
      { name: 'category', label: 'Meal', kind: 'select', required: true, options: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Other'] },
      title('What you ate'),
      { name: 'calories', label: 'Calories (kcal)', kind: 'number', min: 0, sensitive: true },
      { name: 'protein', label: 'Protein (g)', kind: 'decimal', min: 0, sensitive: true },
      date(), arc,
    ],
  }),
  // Journal and Arc Hall ---------------------------------------------------------------------------
  action({
    id: 'journal.entry.create', world: 'Journal', title: 'Write a journal entry', purpose: 'Write the day’s journal entry.',
    keywords: 'journal diary reflection evening mood day write', handler: 'arcs', table: 'journal', risk: 'moderate', privacy: 'personal', duplicates: 'block',
    duplicateRule: 'One journal entry per day and arc; edit the existing entry instead.', undo: 'remove', scopes: ['capture.activity'],
    fields: [
      date(),
      { name: 'mood', label: 'Mood', kind: 'select', options: ['Bright', 'Calm', 'Neutral', 'Low', 'Heavy'] },
      { name: 'moment', label: 'A moment worth keeping', kind: 'textarea', required: true },
      { name: 'reflection', label: 'Reflection', kind: 'textarea' },
      arc,
    ],
  }),
  action({
    id: 'arcs.activity.create', world: 'Arcs', title: 'Record a general activity', purpose: 'Record something you did that no other world owns.',
    keywords: 'activity did general log arc event', handler: 'arcs', table: 'activities', risk: 'moderate', privacy: 'standard', duplicates: 'notice', undo: 'remove', scopes: ['capture.activity'],
    duplicateRule: 'Activities with the same title that day are shown. Reading, viewing, practice and health have their own actions.',
    fields: [title('Activity'), date(), { name: 'tags', label: 'Tags', kind: 'tags' }, { name: 'reflection', label: 'Reflection', kind: 'textarea' }, arc],
  }),
  action({
    id: 'arcs.milestone.create', world: 'Arcs', title: 'Mark an arc milestone', purpose: 'Add a dated milestone to an arc.',
    keywords: 'arc milestone season progress mark', handler: 'arcs', table: 'arcs', risk: 'moderate', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A milestone with the same title in the same arc must be acknowledged.', undo: 'remove', scopes: ['capture.activity'],
    undoRule: 'Undo removes this milestone only while the arc is unchanged.',
    fields: [{ name: 'arcId', label: 'Arc', kind: 'ref', source: 'arcs', required: true, default: 'activeArc' }, title('Milestone'), date()],
  }),
  // Time Capsule -----------------------------------------------------------------------------------
  action({
    id: 'capsule.letter.draft', world: 'Time Capsule', title: 'Start a letter to your future self', purpose: 'Start an unsealed letter draft. Sealing stays in Time Capsule.',
    keywords: 'time capsule letter future self write draft', handler: 'capsule', table: 'letters', risk: 'moderate', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.correspondence'],
    undoRule: 'Undo removes the draft only while it is unchanged and unsealed.',
    defaults: 'Saved as an unsealed draft. Nothing is sealed, opened or scheduled.',
    fields: [
      { name: 'title', label: 'Title', kind: 'text', maxLength: 160, sensitive: true },
      { name: 'body', label: 'Letter', kind: 'textarea', sensitive: true },
      { name: 'occasion', label: 'Occasion or intention', kind: 'text', maxLength: 160, sensitive: true },
      { name: 'opening', label: 'Intended opening date', kind: 'date', help: 'Only a note on the draft. Choose it again when you seal.' },
    ],
  }),
  // Life in Chapters -------------------------------------------------------------------------------
  action({
    id: 'life.milestone.create', world: 'Life in Chapters', title: 'Record a life milestone', purpose: 'Record a milestone in your life story, with an exact, approximate or unknown date.',
    keywords: 'life chapters milestone history moment autobiography', handler: 'life', table: 'lifeEntries', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A milestone with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.activity'],
    fields: [title('Milestone'), history('start', 'When'), { name: 'body', label: 'What happened', kind: 'textarea' }, { name: 'location', label: 'Where', kind: 'text', maxLength: 240 }],
  }),
  action({
    id: 'life.first.create', world: 'Life in Chapters', title: 'Record a first experience', purpose: 'Record the first time you did something.',
    keywords: 'life first time experience milestone ever', handler: 'life', table: 'lifeEntries', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A first experience with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.activity'],
    fields: [title('First experience'), history('start', 'When'), { name: 'body', label: 'What it was like', kind: 'textarea' }, { name: 'location', label: 'Where', kind: 'text', maxLength: 240 }],
  }),
  action({
    id: 'life.story.draft', world: 'Life in Chapters', title: 'Start a life story', purpose: 'Start a personal story to finish in Life in Chapters.',
    keywords: 'life story write autobiography memory draft', handler: 'life', table: 'lifeEntries', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.knowledge'],
    fields: [title('Story title'), history('start', 'When it happened'), { name: 'body', label: 'Story', kind: 'textarea' }],
  }),
  // Before 30 --------------------------------------------------------------------------------------
  action({
    id: 'dreams.dream.create', world: 'Before 30', title: 'Capture a dream or ambition', purpose: 'Add a dream, ambition or intention to Before 30.',
    keywords: 'before 30 dream ambition bucket list intention wish goal', handler: 'dreams', table: 'dreams', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A dream with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to Someday. A dream is fulfilled only when you mark it so in Before 30.',
    fields: [
      title('Dream'),
      { name: 'why', label: 'Why it matters', kind: 'textarea' },
      { name: 'category', label: 'Category', kind: 'text', maxLength: 240 },
      { name: 'status', label: 'Status', kind: 'select', options: ['Someday', 'Considering', 'Planned', 'In progress'], default: 'Someday' },
      { name: 'target', label: 'Target date', kind: 'date' },
    ],
  }),
  // Explorer ---------------------------------------------------------------------------------------
  action({
    id: 'explorer.place.add', world: 'Explorer', title: 'Add a place to the wishlist', purpose: 'Add a place you want to visit (or have visited) to Explorer.',
    keywords: 'explorer travel place wishlist destination city visit', handler: 'explorer', table: 'places', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A place with the same name and city must be acknowledged.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status defaults to Wishlist. Coordinates are never guessed.',
    fields: [
      title('Place'),
      { name: 'category', label: 'Category', kind: 'text', required: true, maxLength: 240, default: 'Place' },
      { name: 'city', label: 'City', kind: 'text', maxLength: 240 },
      { name: 'region', label: 'State or region', kind: 'text', maxLength: 240 },
      { name: 'country', label: 'Country', kind: 'text', maxLength: 240 },
      { name: 'status', label: 'Status', kind: 'select', options: ['Wishlist', 'Visited'], default: 'Wishlist' },
      { name: 'motivation', label: 'Why go', kind: 'textarea' },
    ],
  }),
  action({
    id: 'explorer.visit.create', world: 'Explorer', title: 'Record a visit', purpose: 'Record an actual visit to a saved place as a one-stop journey.',
    keywords: 'explorer visit trip travelled went journey day out', handler: 'explorer', table: 'journeys', risk: 'moderate', privacy: 'standard', duplicates: 'notice', undo: 'remove', scopes: ['capture.activity'],
    fields: [{ name: 'placeId', label: 'Place', kind: 'ref', source: 'places', required: true }, date('Visit date'), { name: 'title', label: 'Title', kind: 'text', maxLength: 240 }, { name: 'journal', label: 'Notes', kind: 'textarea' }],
  }),
  action({
    id: 'explorer.journey.plan', world: 'Explorer', title: 'Capture a journey idea', purpose: 'Capture a planned journey to a saved place. Plans never count as travel.',
    keywords: 'explorer plan journey trip idea future travel', handler: 'explorer', table: 'journeys', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.catalogue'],
    fields: [title('Journey'), { name: 'placeId', label: 'First destination', kind: 'ref', source: 'places', required: true }, history('start', 'Roughly when', true), { name: 'itinerary', label: 'Ideas', kind: 'textarea' }],
  }),
  // Playground -------------------------------------------------------------------------------------
  action({
    id: 'play.hobby.add', world: 'Playground', title: 'Capture a hobby interest', purpose: 'Add a hobby you are curious about or practise.',
    keywords: 'playground hobby interest pastime curious', handler: 'playground', table: 'hobbies', risk: 'low', privacy: 'standard', duplicates: 'confirm',
    duplicateRule: 'A hobby with the same name must be acknowledged.', undo: 'remove', scopes: ['capture.catalogue'],
    fields: [title('Hobby'), { name: 'category', label: 'Category', kind: 'text', required: true, maxLength: 240 }, { name: 'status', label: 'Status', kind: 'select', options: ['Curious', 'Exploring', 'Active'], default: 'Curious' }, history('discovered', 'Discovered')],
  }),
  action({
    id: 'play.project.create', world: 'Playground', title: 'Create a project idea', purpose: 'Capture a creative project idea.',
    keywords: 'playground creative project idea make build', handler: 'playground', table: 'creativeProjects', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Saved as an Idea.',
    fields: [title('Project'), { name: 'category', label: 'Category', kind: 'text', required: true, maxLength: 240 }, { name: 'hobbyId', label: 'Hobby', kind: 'ref', source: 'hobbies' }, { name: 'description', label: 'Description', kind: 'textarea' }],
  }),
  action({
    id: 'play.session.create', world: 'Playground', title: 'Record a hobby session', purpose: 'Record time spent on a hobby.',
    keywords: 'playground hobby session practice play creative time', handler: 'playground', table: 'hobbySessions', risk: 'moderate', privacy: 'standard', duplicates: 'notice', undo: 'remove', scopes: ['capture.activity'],
    fields: [{ name: 'hobbyId', label: 'Hobby', kind: 'ref', source: 'hobbies', required: true }, title('Session'), date(), minutes(), { name: 'projectId', label: 'Project', kind: 'ref', source: 'creativeProjects' }, { name: 'reflection', label: 'Reflection', kind: 'textarea' }],
  }),
  action({
    id: 'play.experiment.create', world: 'Playground', title: 'Capture an experiment idea', purpose: 'Capture an experiment with its hypothesis. The hypothesis is kept as written.',
    keywords: 'playground experiment hypothesis try test idea', handler: 'playground', table: 'experiments', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.catalogue'],
    fields: [title('Experiment'), { name: 'hypothesis', label: 'Hypothesis', kind: 'textarea', required: true }, { name: 'hobbyId', label: 'Hobby', kind: 'ref', source: 'hobbies' }, history('start', 'Start')],
  }),
  // MoneyOS ----------------------------------------------------------------------------------------
  action({
    id: 'money.expense.create', world: 'MoneyOS', title: 'Record an expense', purpose: 'Post an expense from one account to one category.',
    keywords: 'moneyos expense spend spent paid bought purchase money', handler: 'money', table: 'moneyTransactions', risk: 'high', privacy: 'restricted', duplicates: 'notice',
    duplicateRule: 'Same-day expenses of the same amount from the account are shown; equal expenses are legitimate.', undo: 'void', scopes: ['capture.finance'],
    defaults: 'Currency comes from the account. Nothing defaults to zero.',
    fields: [
      { name: 'amount', label: 'Amount', kind: 'money', required: true, sensitive: true },
      { name: 'accountId', label: 'Paid from', kind: 'ref', source: 'expenseAccounts', required: true },
      { name: 'categoryId', label: 'Category', kind: 'ref', source: 'expenseCategories', required: true },
      date(),
      { name: 'payee', label: 'Payee', kind: 'text', maxLength: 240, sensitive: true },
      { name: 'description', label: 'Description', kind: 'text', maxLength: 2000, sensitive: true },
    ],
  }),
  action({
    id: 'money.income.create', world: 'MoneyOS', title: 'Record income', purpose: 'Post income received into one account.',
    keywords: 'moneyos income received salary freelance refund earned money', handler: 'money', table: 'moneyTransactions', risk: 'high', privacy: 'restricted', duplicates: 'notice',
    duplicateRule: 'Same-day income of the same amount into the account is shown; it is still saved if you confirm.', undo: 'void', scopes: ['capture.finance'],
    defaults: 'Currency comes from the account. Deductions and salary structures stay in MoneyOS.',
    fields: [
      { name: 'amount', label: 'Amount received', kind: 'money', required: true, sensitive: true },
      { name: 'accountId', label: 'Received into', kind: 'ref', source: 'incomeAccounts', required: true },
      { name: 'categoryId', label: 'Category', kind: 'ref', source: 'incomeCategories', required: true },
      date(),
      { name: 'payee', label: 'From', kind: 'text', maxLength: 240, sensitive: true },
      { name: 'description', label: 'Description', kind: 'text', maxLength: 2000, sensitive: true },
    ],
  }),
  action({
    id: 'money.transfer.create', world: 'MoneyOS', title: 'Record a transfer between accounts', purpose: 'Move money between two of your accounts in the same currency.',
    keywords: 'moneyos transfer move between accounts card bill payment self', handler: 'money', table: 'moneyTransactions', risk: 'high', privacy: 'restricted', duplicates: 'notice', undo: 'void', scopes: ['capture.finance'],
    defaults: 'Both accounts must use the same currency. Conversions and fees stay in MoneyOS.',
    fields: [
      { name: 'amount', label: 'Amount', kind: 'money', required: true, sensitive: true },
      { name: 'fromId', label: 'From account', kind: 'ref', source: 'transferAccounts', required: true },
      { name: 'toId', label: 'To account', kind: 'ref', source: 'transferAccounts', required: true },
      date(),
      { name: 'description', label: 'Description', kind: 'text', maxLength: 2000, sensitive: true },
    ],
  }),
  // Career Chronicle -------------------------------------------------------------------------------
  action({
    id: 'career.achievement.create', world: 'Career', title: 'Capture an achievement', purpose: 'Capture an achievement as a draft in the Brag Book.',
    keywords: 'career achievement win brag book accomplishment', handler: 'career', table: 'careerAchievements', risk: 'moderate', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.career'],
    defaults: 'Saved as a draft: drafts never appear in résumés until you complete them.',
    fields: [title('Achievement'), history('date', 'When'), { name: 'category', label: 'Category', kind: 'select', options: ['Technical contribution', 'Business impact', 'Ownership', 'Leadership', 'Collaboration', 'Mentoring', 'Innovation', 'Reliability', 'Learning', 'Communication', 'Customer impact', 'Recognition'], default: 'Technical contribution' }, { name: 'result', label: 'What changed', kind: 'textarea', sensitive: true }],
  }),
  action({
    id: 'career.project.idea', world: 'Career', title: 'Capture a professional project idea', purpose: 'Capture a professional project idea.',
    keywords: 'career project idea professional side portfolio', handler: 'career', table: 'careerProjects', risk: 'low', privacy: 'personal', duplicates: 'confirm',
    duplicateRule: 'A project with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.career'],
    defaults: 'Saved with status Idea.',
    fields: [title('Project'), { name: 'description', label: 'Description', kind: 'textarea', sensitive: true }],
  }),
  action({
    id: 'career.credential.create', world: 'Career', title: 'Record a credential or course', purpose: 'Record a certification, course, degree or licence you earned or are pursuing.',
    keywords: 'career credential certificate certification course degree licence', handler: 'career', table: 'careerCredentials', risk: 'moderate', privacy: 'personal', duplicates: 'confirm',
    duplicateRule: 'A credential with the same name and issuer must be acknowledged.', undo: 'remove', scopes: ['capture.career'],
    fields: [{ name: 'name', label: 'Credential', kind: 'text', required: true, maxLength: 240 }, { name: 'issuer', label: 'Issuer', kind: 'text', maxLength: 240 }, { name: 'type', label: 'Type', kind: 'select', options: ['Certification', 'License', 'Degree', 'Course', 'Membership', 'Other'], default: 'Course' }, { name: 'status', label: 'Status', kind: 'select', required: true, options: ['Planned', 'In progress', 'Earned'] }, history('issued', 'Issued')],
  }),
  action({
    id: 'career.opportunity.draft', world: 'Career', title: 'Capture a career opportunity', purpose: 'Note a job or opportunity to follow up in Career Chronicle.',
    keywords: 'career opportunity job application role interview opening', handler: 'career', table: 'careerOpportunities', risk: 'moderate', privacy: 'restricted', duplicates: 'confirm',
    duplicateRule: 'The same role at the same organisation must be acknowledged.', undo: 'remove', scopes: ['capture.career'],
    defaults: 'Status starts at the first stage. No compensation is recorded.',
    fields: [{ name: 'organization', label: 'Organisation', kind: 'text', required: true, maxLength: 240, sensitive: true }, { name: 'role', label: 'Role', kind: 'text', required: true, maxLength: 240, sensitive: true }, { name: 'source', label: 'Where you found it', kind: 'text', maxLength: 240 }],
  }),
  // Inner Circle -----------------------------------------------------------------------------------
  action({
    id: 'circle.gratitude.create', world: 'Inner Circle', title: 'Record gratitude', purpose: 'Record gratitude for something someone did.',
    keywords: 'inner circle gratitude thank thanks kindness grateful', handler: 'circle', table: 'circleGratitude', risk: 'moderate', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.relationships'],
    fields: [title('Gratitude for'), { name: 'people', label: 'People', kind: 'people', source: 'people' }, history('date', 'When'), { name: 'what', label: 'What happened', kind: 'textarea', sensitive: true }],
  }),
  action({
    id: 'circle.moment.create', world: 'Inner Circle', title: 'Record a shared moment', purpose: 'Record a moment shared with people in your Inner Circle.',
    keywords: 'inner circle moment shared family friend reunion conversation', handler: 'circle', table: 'circleMoments', risk: 'high', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.relationships'],
    defaults: 'Private by default.',
    fields: [title('Moment'), { name: 'kind', label: 'Kind', kind: 'select', required: true, options: ['First meeting', 'Shared chapter', 'Friendship milestone', 'Family occasion', 'Change in context', 'Reunion', 'Meaningful conversation', 'Shared achievement', 'Reflection', 'Other'], default: 'Other' }, { name: 'people', label: 'People', kind: 'people', source: 'people' }, history('start', 'When'), { name: 'body', label: 'What happened', kind: 'textarea', sensitive: true }, { name: 'private', label: 'Keep private', kind: 'boolean', default: true }],
  }),
  action({
    id: 'circle.gift.create', world: 'Inner Circle', title: 'Capture a gift idea', purpose: 'Capture a gift idea for someone.',
    keywords: 'inner circle gift idea present birthday surprise', handler: 'circle', table: 'circleGifts', risk: 'moderate', privacy: 'restricted', duplicates: 'none', undo: 'remove', scopes: ['capture.relationships'],
    defaults: 'Saved as an Idea. Spending is never recorded here.',
    fields: [title('Gift idea'), { name: 'people', label: 'For', kind: 'people', source: 'people' }, { name: 'form', label: 'Form', kind: 'select', options: ['Purchase', 'Experience', 'Handmade', 'Letter', 'Act of kindness', 'Other'], default: 'Purchase' }, history('target', 'For when'), { name: 'motivation', label: 'Why', kind: 'textarea', sensitive: true }],
  }),
  action({
    id: 'circle.occasion.create', world: 'Inner Circle', title: 'Add an occasion', purpose: 'Add an anniversary, celebration or remembrance for people in your Inner Circle.',
    keywords: 'inner circle occasion anniversary celebration remembrance date', handler: 'circle', table: 'circleOccasions', risk: 'moderate', privacy: 'personal', duplicates: 'confirm',
    duplicateRule: 'An occasion with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.relationships'],
    fields: [title('Occasion'), { name: 'kind', label: 'Kind', kind: 'select', required: true, options: ['Anniversary', 'Family celebration', 'Personal milestone', 'Remembrance', 'Reunion', 'Other'] }, { name: 'people', label: 'People', kind: 'people', source: 'people' }, { name: 'date', label: 'Date', kind: 'history', required: true, help: 'A full date, or a year if that is all you know.' }, { name: 'recurrence', label: 'Repeats', kind: 'select', options: ['Annual', 'Once'], default: 'Annual' }],
  }),
  // Life Admin -------------------------------------------------------------------------------------
  action({
    id: 'admin.task.create', world: 'Life Admin', title: 'Capture an administrative task', purpose: 'Add a practical task to the Life Admin inbox.',
    keywords: 'life admin task todo paperwork errand chore inbox', handler: 'admin', table: 'adminInbox', risk: 'moderate', privacy: 'personal', duplicates: 'confirm',
    duplicateRule: 'An open task with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.administration'],
    defaults: 'Opens in the Life Admin inbox. Full identity numbers, passwords and codes are refused.',
    fields: [title('Task'), { name: 'description', label: 'Details', kind: 'textarea' }, { name: 'due', label: 'Due', kind: 'date' }, { name: 'deadline', label: 'Deadline', kind: 'select', options: ['None', 'Soft target', 'Hard deadline'], default: 'None' }, { name: 'priority', label: 'Priority', kind: 'select', options: ['Low', 'Normal', 'High'], default: 'Normal' }],
  }),
  action({
    id: 'admin.renewal.create', world: 'Life Admin', title: 'Capture a renewal to arrange', purpose: 'Note a document, membership or policy that needs renewing.',
    keywords: 'life admin renewal renew expiry passport licence insurance reminder', handler: 'admin', table: 'adminInbox', risk: 'moderate', privacy: 'personal', duplicates: 'confirm',
    duplicateRule: 'An open renewal with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.administration'],
    defaults: 'Saved as a Renewal task in the Life Admin inbox; convert it into a document or case there.',
    fields: [title('What needs renewing'), { name: 'due', label: 'Renew by', kind: 'date' }, { name: 'description', label: 'Details', kind: 'textarea' }],
  }),
  action({
    id: 'admin.case.create', world: 'Life Admin', title: 'Open an administrative case', purpose: 'Open a case to follow an application, request or complaint.',
    keywords: 'life admin case application request complaint refund claim', handler: 'admin', table: 'adminCases', risk: 'moderate', privacy: 'restricted', duplicates: 'confirm',
    duplicateRule: 'An open case with the same title must be acknowledged.', undo: 'remove', scopes: ['capture.administration'],
    fields: [title('Case'), { name: 'category', label: 'Category', kind: 'select', options: ['Document application', 'Address update', 'Refund request', 'Warranty claim', 'Service request', 'Complaint', 'Housing paperwork', 'University paperwork', 'Employment onboarding', 'Other'], default: 'Other' }, { name: 'organization', label: 'Organisation', kind: 'text', maxLength: 240 }, history('opened', 'Opened')],
  }),
  action({
    id: 'admin.appointment.create', world: 'Life Admin', title: 'Add an appointment or deadline', purpose: 'Add a practical appointment or a hard deadline.',
    keywords: 'life admin appointment deadline visit office bank due', handler: 'admin', table: 'adminAppointments', risk: 'moderate', privacy: 'restricted', duplicates: 'notice', undo: 'remove', scopes: ['capture.administration'],
    defaults: 'Saved as Planned.',
    fields: [title('Purpose'), { name: 'kind', label: 'Kind', kind: 'select', options: ['Appointment', 'Deadline'], default: 'Appointment' }, { name: 'date', label: 'Date', kind: 'date', required: true }, { name: 'time', label: 'Time', kind: 'time' }, { name: 'location', label: 'Where', kind: 'text', maxLength: 240 }],
  }),
  // Life Calendar ----------------------------------------------------------------------------------
  action({
    id: 'calendar.event.create', world: 'Personal calendar', title: 'Add a planned event', purpose: 'Add a plan, appointment or reminder to Life Calendar. Plans are never recorded as done.',
    keywords: 'life calendar event plan appointment reminder schedule date', handler: 'calendar', table: 'calendarEvents', risk: 'low', privacy: 'personal', duplicates: 'notice',
    duplicateRule: 'Events with the same title that day are shown.', undo: 'remove', scopes: ['capture.catalogue'],
    defaults: 'Status is Planned. Mark it completed in Life Calendar after it happens.',
    fields: [title('Event'), { name: 'date', label: 'Date', kind: 'date', required: true, default: 'today' }, { name: 'time', label: 'Time', kind: 'time' }, { name: 'kind', label: 'Kind', kind: 'select', options: ['Plan', 'Appointment', 'Reminder', 'Milestone', 'Custom'], default: 'Plan' }, { name: 'description', label: 'Details', kind: 'textarea' }],
  }),
]

/** Operations that stay in their world's full editor. Capture links there instead of pretending. */
export const shortcuts: readonly Shortcut[] = [
  { id: 'cinema.smart-import', world: 'Cinema', title: 'Import a YouTube video with Smart Import', keywords: 'cinema youtube smart import fetch details', href: '/atlas/cinema?action=import', reason: 'Smart Import asks YouTube for details only when you choose to fetch them.' },
  { id: 'skills.review', world: 'Skills', title: 'Review concepts', keywords: 'skills revision recall review spaced', href: '/atlas/skills/revision', reason: 'Reviews reschedule revision cards, which stays in Skill Universe.' },
  { id: 'arcs.journal', world: 'Arcs', title: 'Winter Arc daily log', keywords: 'winter arc quick log daily rituals', href: '/?capture=1', reason: 'The Winter Arc daily log keeps its own rituals and checks.' },
  { id: 'capsule.seal', world: 'Time Capsule', title: 'Seal or open letters', keywords: 'time capsule seal open deliver', href: '/atlas/time-capsule', reason: 'Sealing and opening letters are deliberate acts in Time Capsule.' },
  { id: 'press.draft', world: 'Atlas Press', title: 'Continue a newspaper draft', keywords: 'atlas press newspaper editorial idea edition', href: '/atlas/press/continue', reason: 'Editions are composed and published only in the Editorial Studio. Published editions stay frozen.' },
  { id: 'press.new', world: 'Atlas Press', title: 'Create a monthly newspaper', keywords: 'atlas press newspaper monthly edition', href: '/atlas/press/new', reason: 'Edition drafts are period-bound and built in the Editorial Studio.' },
  { id: 'money.import', world: 'MoneyOS', title: 'Import a bank statement', keywords: 'moneyos csv statement bank import', href: '/atlas/money/import', reason: 'Statements use MoneyOS’s own import with matching and review.' },
  { id: 'money.other', world: 'MoneyOS', title: 'Record a split, refund, loan or investment', keywords: 'moneyos split refund loan investment conversion salary', href: '/atlas/money/ledger/new', reason: 'Complex transactions use the full MoneyOS editor.' },
  { id: 'circle.person', world: 'Inner Circle', title: 'Add a person to Inner Circle', keywords: 'inner circle person new people contact', href: '/atlas/circle/people/new', reason: 'People are added deliberately in Inner Circle, never created by capture.' },
  { id: 'admin.document', world: 'Life Admin', title: 'Catalogue a document', keywords: 'life admin document certificate passport location', href: '/atlas/admin/documents/new', reason: 'Documents carry masked identifiers and locations; use the full Life Admin editor.' },
  { id: 'studio.books', world: 'Library', title: 'Import many books with Data Studio', keywords: 'data studio import csv json bulk books', href: '/settings/studio?dataset=books', reason: 'Larger structured imports use Data Studio’s preview, mapping and undo.' },
  { id: 'studio.any', world: 'Second Brain', title: 'Import many records with Data Studio', keywords: 'data studio import export csv json bulk', href: '/settings/studio', reason: 'Larger structured imports use Data Studio.' },
]

/** The Atlas Inbox's own capture: anything whose destination is not decided yet. */
export const inboxAction = action({
  id: 'inbox.capture', world: 'Second Brain', title: 'Capture anything to the Atlas Inbox', purpose: 'Capture a rough thought, snippet, link or reminder now and decide where it belongs later.',
  keywords: 'inbox capture anything thought snippet link later unsorted rough', handler: 'brain', table: 'brainEntries', risk: 'low', privacy: 'standard', duplicates: 'none', undo: 'remove', scopes: ['capture.inbox'],
  defaults: 'Kept unprocessed in the Atlas Inbox (stored as a Second Brain inbox entry).',
  fields: [
    { name: 'body', label: 'What do you want to keep?', kind: 'textarea', required: true },
    { name: 'url', label: 'Link', kind: 'url' },
    { name: 'intended', label: 'Probably belongs in', kind: 'select', options: Object.keys(worldNames) },
    { name: 'date', label: 'Refers to the date', kind: 'date', help: 'Only if it is about a specific day.' },
    { name: 'tags', label: 'Tags', kind: 'tags' },
  ],
})

export const allActions: readonly ActionDescriptor[] = [inboxAction, ...actions]
const byId = new Map(allActions.map((a) => [a.id, a]))
export const actionById = (id: string) => byId.get(id)

/** Confirmation follows risk. Proposed (not owner-typed) input and likely duplicates always need review. */
export function confirmationFor(a: Pick<ActionDescriptor, 'risk' | 'privacy'>): Confirmation {
  if (a.risk === 'high') return 'explicit'
  if (a.risk === 'moderate' || a.privacy === 'restricted') return 'review'
  return 'none'
}
