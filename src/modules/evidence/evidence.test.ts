import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { calendarWorlds } from '../../core/calendar-schema'
import { keys, schemas, WinterDB, type Key } from '../../core/database'
import { envelope } from '../../core/envelope'
import { project } from '../calendar/projection'
import { summarize } from '../calendar/summary'
import { save as saveAdmin } from '../admin/repository'
import { save as saveCareer } from '../career/repository'
import { link, save as saveCircle } from '../circle/repository'
import { saveJourney, savePlace } from '../explorer/repository'
import * as compose from '../money/compose'
import { blankTransaction, ensureCategories, saveRecord, saveTransaction } from '../money/ledger'
import { collect } from '../press/reporting'
import { createDraft, publishableSources, saveEdition, sectionsFor } from '../press/repository'
import { blank } from '../skills/repository'
import { catalogue, metricById } from './catalogue'
import { comparePackets, namedPeriods, previous, yearEarlier } from './compare'
import type { EvidencePacket, EvidenceRequest } from './contract'
import { drill } from './drill'
import { toJson, toMarkdown, toPrompt, toReport } from './export'
import { buildPacket, type Reuse } from './packet'
import { allowedWorlds, standardWorlds, type Authorization } from './scopes'
import { excerptChoices, jpegSize, photoChoices } from './selection'
import { earliest } from './values'

// Every person, title and figure here is fictional. Expected values were counted by hand from the
// rows below; none is taken from the code under test.
const zone = 'Asia/Kolkata'
const today = '2031-07-10'
const june = { from: '2031-06-01', to: '2031-06-30' }
const worlds = calendarWorlds
const everything: Authorization = { scope: 'local-sensitive', grants: ['MoneyOS', 'Health'] }
const stamp = (id: string, created = '2031-05-10T06:00:00.000Z') => ({ id, created, updated: created })
let db: WinterDB
async function put(key: Key, row: Record<string, unknown>) {
  const parsed = schemas[key].safeParse(row)
  if (!parsed.success) throw Error(key + ' ' + String(row.id) + ': ' + parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; '))
  await db.rows(key).put(parsed.data as never)
}
/** The first bytes of a JPEG whose frame header says 1920 × 1080. */
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 4, 56, 7, 128, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1, 0xff, 0xd9])], { type: 'image/jpeg' })

async function seed() {
  // Library: 40 + 10 pages (one session without pages), 60 + 30 minutes (one without).
  const book = (id: string, title: string, extra = {}) => put('books', { ...stamp(id), title, author: 'A. Author', category: 'Technical', total: 600, starting: 0, current: 50, start: '2031-05-20', status: 'Reading', ...extra })
  await book('b1', 'Fictional Systems Book')
  await book('b2', 'Fictional Novel', { status: 'Completed', completed: '2031-06-20' })
  await book('b3', 'Fictional Later Book', { status: 'Completed', completed: '2031-07-02' })
  for (const id of ['c1', 'c2']) await put('chapters', { ...stamp(id), arcId: 'arc', bookId: 'b1', title: 'Chapter ' + id, number: 1, first: 0, last: 0 })
  const read = (id: string, date: string, bookId: string, pages: number, extra = {}) => put('reading', { ...stamp(id), date, bookId, from: 0, to: pages, pages, chapters: [], ...extra })
  await read('r1', '2031-06-02', 'b1', 40, { minutes: 60, chapters: ['c1', 'c2'] })
  await read('r2', '2031-06-03', 'b1', 10, { chapters: ['c2'] })
  await read('r3', '2031-06-20', 'b2', 0, { pagesRecorded: false, minutes: 30 })
  await read('r4', '2031-07-01', 'b1', 99, { minutes: 99 })
  await put('commonplace', { ...stamp('cp'), bookId: 'b1', kind: 'Passage', date: '2031-06-04', text: 'A fictional passage about | queues' })
  await put('commonplace', { ...stamp('cp-name'), bookId: 'b1', kind: 'Reflection', date: '2031-06-05', text: 'Discussed this with Asha at lunch' })
  // Cinema: seven screenings of three titles.
  for (const [id, type] of [['f1', 'Movie'], ['s1', 'TV series'], ['v1', 'YouTube Video']] as const) await put('media', { ...stamp(id), title: 'Fictional ' + type, type, status: 'Completed' })
  const watch = (id: string, date: string, mediaId: string, extra = {}) => put('watch', { ...stamp(id), date, mediaId, ...extra })
  await watch('w1', '2031-06-05', 'f1', { outcome: 'completed', minutes: 120 })
  await watch('w2', '2031-06-06', 'f1', { outcome: 'completed', rewatch: true, minutes: 118 })
  await watch('w3', '2031-06-07', 's1', { outcome: 'watched', season: 1, episodeIds: [1, 2], minutes: 50 })
  await watch('w4', '2031-06-08', 's1', { outcome: 'watched', season: 1, episodeIds: [2, 3] })
  await watch('w5', '2031-06-09', 's1', { outcome: 'watched', episodes: 4, minutes: 100 })
  await watch('w6', '2031-06-10', 's1', { outcome: 'partial', season: 1, episodeIds: [9] })
  await watch('w7', '2031-06-11', 'v1', { outcome: 'completed', minutes: 20 })
  // Workshop: p1 was first solved in May, p2 in June. Contest times are UTC; days are Indian.
  for (const id of ['p1', 'p2']) await put('problems', { ...stamp(id), title: 'Fictional Problem ' + id, platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false })
  const attempt = (id: string, date: string, problemId: string, outcome: string, extra = {}) => put('attempts', { ...stamp(id), date, problemId, outcome, source: 'Manual', ...extra })
  await attempt('a0', '2031-05-01', 'p1', 'Solved')
  await attempt('a1', '2031-06-02', 'p1', 'Solved', { minutes: 20, revision: true })
  await attempt('a2', '2031-06-03', 'p2', 'Attempted', { minutes: 30 })
  await attempt('a3', '2031-06-04', 'p2', 'Solved', { upsolved: true })
  await put('dsa', { ...stamp('q1'), arcId: 'arc', date: '2031-06-02', mode: 'Quick', count: 5 })
  await put('dsa', { ...stamp('q2'), arcId: 'arc', date: '2031-06-03', mode: 'Detailed', title: 'Fictional legacy problem' })
  const contest = (id: string, start: string) => put('practiceContests', { ...stamp(id), platform: 'Codeforces', title: 'Round ' + id, zone, start, status: 'Participated', attempted: [], solved: [], upsolve: [] })
  await contest('in', '2031-05-31T20:00:00.000Z')
  await contest('out', '2031-06-30T20:00:00.000Z')
  // Skills: two sessions, one mastery change, one early self-assessment with no kind.
  for (const id of ['d1', 'd2']) await put('domains', { ...stamp(id), arcId: 'arc', name: 'Domain ' + id })
  await put('skills', { ...stamp('k1'), arcId: 'arc', domainId: 'd1', name: 'Fictional Graphs', ...blank })
  await put('skills', { ...stamp('k2', '2031-06-10T06:00:00.000Z'), arcId: 'arc', domainId: 'd2', name: 'Fictional Proofs', ...blank })
  const learn = (id: string, date: string, extra = {}) => put('learning', { ...stamp(id), arcId: 'arc', skillId: 'k1', date, status: 'Learning', ...extra })
  await learn('l1', '2031-06-02', { kind: 'session', conceptIds: ['k1', 'k2'], minutes: 40 })
  await learn('l2', '2031-06-03', { kind: 'session', conceptIds: ['k1'] })
  await learn('l3', '2031-06-04', { kind: 'mastery', from: 'Learning', to: 'Understood' })
  await learn('l4', '2031-06-05')
  await put('skillReviews', { ...stamp('rv'), conceptId: 'k1', date: '2031-06-06' })
  await put('skillEvidence', { ...stamp('ev'), title: 'Fictional proof', date: '2031-06-07', description: '', kind: 'Project', conceptIds: ['k1'], resources: [] })
  // Vitality: one workout, one sport without minutes, a draft; 8 h and 6 h of sleep and a nap.
  const body = (id: string, date: string, row: Record<string, unknown>) => put('vitalityEntries', { ...stamp(id), date, ...row })
  await body('wo', '2031-06-02', { kind: 'workout', title: 'Fictional strength', minutes: 45, draft: false, exercises: [] })
  await body('dr', '2031-06-02', { kind: 'workout', title: 'Plan', draft: true, exercises: [] })
  await body('sp', '2031-06-03', { kind: 'sport', title: 'Fictional badminton' })
  await body('n1', '2031-06-02', { kind: 'sleep', start: '2031-06-01T17:00:00.000Z', end: '2031-06-02T01:00:00.000Z', zone, nap: false })
  await body('n2', '2031-06-03', { kind: 'sleep', start: '2031-06-02T19:00:00.000Z', end: '2031-06-03T01:00:00.000Z', zone, nap: false })
  await body('np', '2031-06-03', { kind: 'sleep', start: '2031-06-03T08:00:00.000Z', end: '2031-06-03T09:00:00.000Z', zone, nap: true })
  await body('h1', '2031-06-02', { kind: 'water', ml: 500 })
  await body('h2', '2031-06-03', { kind: 'water', ml: 250 })
  await put('weight', { ...stamp('kg1'), date: '2031-06-01', kg: 72 })
  await put('weight', { ...stamp('kg2'), date: '2031-06-15', kg: 71.5 })
  // Memory Lane: two visible photographs on one day, one hidden, one in a hidden album.
  for (const [id, date, hidden] of [['ph1', '2031-06-14', false], ['ph2', '2031-06-14', false], ['ph3', '2031-06-14', true], ['ph4', '2031-06-15', false]] as const) {
    await put('memories', { ...stamp(id), kind: 'gallery', date, caption: 'Caption ' + id, location: '', tags: [], bytes: jpeg().size * 2, ...(hidden ? { hidden } : {}) })
    await db.pictures.put({ id: 'memory/' + id, image: jpeg(), thumbnail: jpeg() } as never)
  }
  await put('photoCollections', { ...stamp('album'), kind: 'album', title: 'SECRET album', description: '', photos: ['ph4'], hidden: true })
  await put('photoCollections', { ...stamp('story'), kind: 'album', title: 'Hill days', description: '', photos: ['ph1', 'ph3'] })
  // Arcs: one began, one ended; one of two milestones is marked for the newspaper.
  await put('arcs', { ...stamp('arc'), name: 'Fictional Summer Arc', start: '2031-06-01', archived: false, state: 'Active', milestones: [{ id: 'm1', date: '2031-06-10', title: 'Marked milestone', editorial: true }, { id: 'm2', date: '2031-06-11', title: 'Quiet milestone' }] })
  await put('arcs', { ...stamp('old'), name: 'Fictional Spring Arc', start: '2031-01-01', end: '2031-06-15', archived: false, state: 'Completed' })
  await put('activities', { ...stamp('act'), arcId: 'arc', date: '2031-06-09', title: 'Fictional volunteering' })
  for (const day of ['02', '03']) await put('journal', { ...stamp('j' + day), arcId: 'arc', date: '2031-06-' + day, mood: 'Calm', notes: 'SECRET journal ' + day })
  // Second Brain: the note is written at 00:30 in India on 1 June, still May in UTC.
  const brain = { kind: 'Note', body: 'A fictional thought', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false }
  await put('brainEntries', { ...stamp('bn', '2031-05-31T19:00:00.000Z'), ...brain, title: 'Fictional note' })
  await put('brainEntries', { ...stamp('bi', '2031-06-05T06:00:00.000Z'), ...brain, kind: 'Idea', title: 'Fictional idea' })
  await put('brainEntries', { ...stamp('bd', '2031-06-06T06:00:00.000Z'), ...brain, kind: 'Decision', title: 'SECRET decision', body: 'SECRET reasons' })
  await put('brainEntries', { ...stamp('bx', '2031-06-07T06:00:00.000Z'), ...brain, title: 'Excluded note', body: 'SECRET excluded', excluded: true })
  // Life in Chapters: a day, a month and a year-only milestone (the year is wider than June).
  const life = (id: string, title: string, start: string, extra = {}) => put('lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra })
  await life('lm1', 'Fictional first talk', '2031-06-10')
  await life('lm2', 'Fictional month milestone', '2031-06')
  await life('lm3', 'Fictional year milestone', '2031')
  await life('ch1', 'Fictional new city', '2031-06', { kind: 'Chapter', ongoing: true })
  await life('ch2', 'Fictional campus years', '2027-07-01', { kind: 'Chapter', end: '2031-06-30' })
  // Time Capsule
  const letter = async (id: string, created: string, extra = {}) => {
    const row = { ...stamp(id, created), title: 'SECRET letter ' + id, body: 'SECRET body ' + id, opening: '2040-01-01', sealed: created, color: 'Mint' as const, occasion: 'Custom', attachment: false, ...extra }
    await put('letters', row)
    await db.envelopes.put(envelope(row))
  }
  await letter('sealed', '2031-06-04T06:00:00.000Z')
  await letter('opened', '2031-05-04T06:00:00.000Z', { opened: '2031-06-05T06:00:00.000Z' })
  await put('interviews', { ...stamp('iv'), date: '2031-06-12', kind: 'Birthday', answers: [] })
  // Playground
  await put('hobbies', { ...stamp('hb'), title: 'Fictional sketching', category: 'Art', tags: [], status: 'Active', entries: [{ id: 'e1', date: '2031-06-08', kind: 'Milestone', text: 'First portrait' }, { id: 'e2', date: '2031-06-09', kind: 'Progress', text: 'Shading' }] })
  await put('hobbySessions', { ...stamp('hs'), title: 'Sketching', hobbyId: 'hb', date: '2031-06-08', minutes: 30 })
  const project_ = (id: string, extra = {}) => put('creativeProjects', { ...stamp(id), title: 'Project ' + id, category: 'Art', tags: [], status: 'Completed', selected: false, entries: [], days: [], ...extra })
  await project_('cp1', { end: '2031-06-12', days: ['2031-06-12'] })
  await project_('cp2')
  // MoneyOS: 100.00 INR income, 543.21 INR and 10.00 USD spent, 50.00 INR moved, 200.00 INR invested.
  await ensureCategories(db)
  const account = (id: string, kind: string, currency = 'INR') => saveRecord(db, 'moneyAccounts', { ...stamp(id), name: 'SECRET ' + id, kind, currency, archived: false, reconciliations: [] })
  await account('bank', 'Savings account')
  await account('wallet', 'Digital wallet')
  await account('funds', 'Mutual funds')
  await account('usd', 'Savings account', 'USD')
  const post = (date: string, c: compose.Composed) => saveTransaction(db, { ...blankTransaction(date), ...c })
  await post('2031-06-01', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: 10000 }]))
  await post('2031-06-05', compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: 54321 }]))
  await post('2031-06-06', compose.expense('usd', 'USD', [{ categoryId: 'cat-groceries', amount: 1000 }]))
  await post('2031-06-07', compose.transfer('bank', 'wallet', 'INR', 5000))
  await post('2031-06-08', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: 20000 }))
  // Explorer: three days away, one recorded stop, and a plan that is not travel.
  await savePlace(db, { ...stamp('pl'), title: 'Fictional hill town', category: 'Park', status: 'Visited', archived: false, local: false, home: false, tags: [], favorite: false } as never)
  await saveJourney(db, { ...stamp('trip'), title: 'Fictional hill trip', archived: false, status: 'Completed', start: '2031-06-13', end: '2031-06-15', companions: 'Meera Nair', stops: [{ id: 's', placeId: 'pl', date: '2031-06-14' }] } as never)
  await saveJourney(db, { ...stamp('plan'), title: 'Fictional future trip', archived: false, status: 'Planned', start: '2031-06-25', end: '2031-06-26', stops: [{ id: 's', placeId: 'pl', date: '2031-06-25' }] } as never)
  // Before 30
  const dream = { category: 'Adventure', status: 'Fulfilled', why: '', description: '', actual: '', reflection: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [], completed: '2031-06-14' }
  await put('dreams', { ...stamp('dr1'), ...dream, title: 'See a fictional sunrise' })
  await put('dreams', { ...stamp('dr2'), ...dream, title: 'Loved object', loved: true })
  // Inner Circle: Asha is ordinary, Ravi private. Anything involving Ravi alone stays out.
  await saveCircle(db, 'circlePeople', { id: 'asha', displayName: 'Asha Rao' })
  await saveCircle(db, 'circlePeople', { id: 'ravi', displayName: 'Ravi Iyer', visibility: 'Private' })
  const moment = (id: string, people: string[], extra = {}) => saveCircle(db, 'circleMoments', { id, kind: 'Reunion', title: 'Moment ' + id, people, start: '2031-06-12', ...extra })
  await moment('mo1', ['asha'])
  await moment('mo2', ['asha', 'ravi'])
  await moment('mo3', ['asha'], { private: true })
  await saveCircle(db, 'circleOccasions', { id: 'oc', title: 'Family lunch', kind: 'Family celebration', people: ['asha'], month: 6, day: 12, celebrations: [{ id: 'x', year: 2031, status: 'Celebrated' }, { id: 'y', year: 2030, status: 'Celebrated' }] })
  await saveCircle(db, 'circleOccasions', { id: 'oc2', title: 'Not marked', kind: 'Family celebration', people: ['asha'], month: 6, day: 13, celebrations: [{ id: 'x', year: 2031, status: 'Planned' }] })
  await saveCircle(db, 'circleGratitude', { id: 'gr', title: 'Thankful', people: ['asha'], date: '2031-06-12' })
  await saveCircle(db, 'circleGratitude', { id: 'gr2', title: 'Undated thanks', people: ['asha'] })
  await saveCircle(db, 'circleHeritage', { id: 'he', kind: 'Recipe', title: 'Family recipe', people: [], recorded: '2031-06-20', when: '1960' })
  await link(db, ['asha', 'ravi'], 'memories', 'ph1')
  await link(db, ['asha'], 'memories', 'ph3')
  await link(db, ['ravi'], 'journeys', 'trip')
  // Life Admin
  await saveAdmin(db, 'adminCases', { id: 'ca', title: 'SECRET passport case', category: 'Document application', organization: 'SECRET office', status: 'Resolved', opened: '2031-05-01', closed: '2031-06-10', updates: [{ id: 'u1', date: '2031-06-08', note: 'SECRET note' }, { id: 'u2', date: '2031-06-08', note: 'SECRET second' }] })
  await saveAdmin(db, 'adminCases', { id: 'cb', title: 'SECRET open case', status: 'Waiting', opened: '2031-06-01' })
  await saveAdmin(db, 'adminRuns', { id: 'ru1', title: 'Move home', kind: 'Transition kit', status: 'Completed', completed: '2031-06-11' })
  await saveAdmin(db, 'adminRuns', { id: 'ru2', title: 'Monsoon check', kind: 'Checklist', status: 'Completed', completed: '2031-06-12' })
  await saveAdmin(db, 'adminRuns', { id: 'ru3', title: 'Unfinished', kind: 'Checklist', status: 'Active', target: '2031-06-12' })
  await saveAdmin(db, 'adminService', { id: 'se1', title: 'SECRET model', kind: 'Repair', status: 'Done', date: '2031-06-13' })
  await saveAdmin(db, 'adminService', { id: 'se2', title: 'Later', status: 'Planned', date: '2031-06-14' })
  await saveAdmin(db, 'adminAppointments', { id: 'ap1', purpose: 'SECRET visit', date: '2031-06-16', status: 'Completed' })
  await saveAdmin(db, 'adminAppointments', { id: 'ap2', purpose: 'SECRET upcoming', date: '2031-06-17', status: 'Planned' })
  await saveAdmin(db, 'adminInbox', { id: 'ib', title: 'SECRET errand', status: 'Done', completed: '2031-06-18' })
  // Career
  await saveCareer(db, 'careerExperiences', { id: 'ex', organization: 'Zenmark Labs', type: 'Employment', start: '2031-01-05', roles: [{ id: 'ro', title: 'Engineer', start: '2031-01-05' }] })
  await saveCareer(db, 'careerAchievements', { id: 'ac', title: 'SECRET launch', date: '2031-06-10' })
  await saveCareer(db, 'careerAchievements', { id: 'ad', title: 'SECRET draft', date: '2031-06-10', draft: true })
  await saveCareer(db, 'careerCredentials', { id: 'cr', name: 'Fictional certificate', issued: '2031-06' })
  await saveCareer(db, 'careerCredentials', { id: 'cr2', name: 'Not yet', status: 'Planned', issued: '2031-06' })
  await saveCareer(db, 'careerProjects', { id: 'cj', title: 'SECRET project', status: 'Completed', end: '2031-06-15' })
  // Personal calendar
  const plan = (id: string, extra = {}) => put('calendarEvents', { ...stamp(id), title: 'SECRET plan ' + id, description: '', date: '2031-06-18', kind: 'Plan', status: 'Planned', recurrence: 'Once', commemorate: false, ...extra })
  await plan('cal1', { status: 'Completed', completed: '2031-06-19' })
  await plan('cal2')
}
/** Hand-counted June figures. `null` means nothing was measured. Coverage is [measured, of]. */
const expected: Record<string, number | null | [number, [number, number]]> = {
  'library.pages': [50, [2, 3]], 'library.sessions': 3, 'library.minutes': [90, [2, 3]], 'library.chapters': 2, 'library.books-completed': 1,
  'cinema.titles': 3, 'cinema.screenings': 7, 'cinema.films-completed': 1, 'cinema.series-completed': 0, 'cinema.films': 1, 'cinema.series': 1, 'cinema.videos': 1, 'cinema.videos-completed': 1,
  'cinema.video-sessions': 1, 'cinema.other': 0, 'cinema.other-completed': 0, 'cinema.cycles': 3, 'cinema.seasons': 0, 'cinema.episodes': 3, 'cinema.episode-counts': 4, 'cinema.partials': 1, 'cinema.rewatches': 1, 'cinema.minutes': [408, [5, 7]],
  'workshop.solves': 2, 'workshop.new-solves': 1, 'workshop.attempts': 3, 'workshop.resolves': 1, 'workshop.upsolves': 1, 'workshop.minutes': [50, [2, 3]], 'workshop.contests': 1, 'workshop.revisions': 1, 'workshop.legacy-count': 5, 'workshop.legacy-named': 1,
  'skills.concepts-created': 1, 'skills.concepts': 2, 'skills.domains': 2, 'skills.mastery': 2, 'skills.sessions': 2, 'skills.minutes': [40, [1, 2]], 'skills.reviews': 1, 'skills.evidence': 1, 'skills.expeditions': 0,
  'vitality.workouts': 1, 'vitality.sports': 1, 'vitality.minutes': [45, [1, 2]], 'vitality.sleep-nights': 2, 'vitality.sleep-average': [7, [2, 30]], 'vitality.water': 750, 'vitality.weight-count': 2, 'vitality.weight-latest': 71.5,
  'memories.photos': 2, 'memories.days': 1, 'arcs.started': 1, 'arcs.completed': 1, 'arcs.milestones': 1, 'arcs.activities': 1, 'journal.entries': 2,
  'brain.notes': 2, 'brain.ideas': 1, 'brain.decisions': 1, 'life.milestones': 2, 'life.chapters-begun': 1, 'life.chapters-completed': 1, 'capsule.written': 1, 'capsule.opened': 1, 'capsule.interviews': 1,
  'playground.sessions': 1, 'playground.milestones': 1, 'playground.completed': 1, 'money.records': 5, 'money.budgets': 0, 'explorer.days': 3, 'explorer.journeys': 1, 'explorer.places': 1, 'dreams.fulfilled': 1,
  'circle.moments': 1, 'circle.celebrations': 1, 'circle.shared': 1, 'circle.gratitude': 1, 'circle.heritage': 1,
  'admin.cases': 1, 'admin.transitions': 1, 'admin.checklists': 1, 'admin.maintenance': 1, 'admin.appointments': 1, 'admin.tasks': 1,
  'career.achievements': 1, 'career.credentials': 1, 'career.projects': 1, 'press.published': 0, 'calendar.completed': 1,
}
const make = (request: Partial<EvidenceRequest> = {}, auth: Authorization = { scope: 'local' }, at = today) =>
  buildPacket(db, { purpose: 'Fictional review', period: june, worlds: auth.scope === 'external' || auth.scope === 'shareable' ? standardWorlds : allowedWorlds(auth), ...request }, auth, { zone, today: at })
const valueOf = (packet: EvidencePacket, id: string, currency?: string) => packet.metrics.find((m) => m.metric.startsWith(id + '@') && m.currency === currency)

beforeEach(async () => {
  db = new WinterDB()
  await seed()
})
afterEach(async () => {
  await db.delete()
})

describe('figures', () => {
  it('match hand-counted values in every world', async () => {
    const { packet } = await make({ worlds }, everything)
    const found = Object.fromEntries(packet.metrics.filter((m) => m.unit !== 'money').map((m) => [m.metric.split('@')[0], m.coverage ? [m.value, [m.coverage.measured, m.coverage.of]] : m.value]))
    expect(found).toEqual(expected)
    expect(Object.keys(expected).length + 3).toBe(catalogue.length)
    expect(packet.metrics.filter((m) => m.unit === 'money').map((m) => [m.metric, m.currency, m.value, m.state])).toEqual([
      ['money.income@1', 'INR', 10000, 'recorded'], ['money.income@1', 'USD', null, 'none'],
      ['money.spending@1', 'INR', 54321, 'recorded'], ['money.spending@1', 'USD', 1000, 'recorded'],
      ['money.invested@1', 'INR', 20000, 'recorded'], ['money.invested@1', 'USD', null, 'none'],
    ])
    // Part of a month is calculated from its days and agrees with the same arithmetic.
    const part = (await make({ worlds: ['MoneyOS'], period: { from: '2031-06-05', to: '2031-06-06' } }, everything)).packet
    expect(valueOf(part, 'money.spending', 'INR')?.value).toBe(54321)
    expect(valueOf(part, 'money.income', 'INR')?.value).toBe(null)
  })

  it('are the figures Atlas Press and the Day Machine report, under the same definitions', async () => {
    const { packet } = await make({ worlds }, everything)
    const press = new Map((await collect(db, june, zone)).flatMap((r) => r.metrics.map((m) => [m.key, m] as const)))
    for (const m of catalogue.filter((d) => d.press && d.unit !== 'money')) {
      const own = valueOf(packet, m.id)!
      expect([m.id, own.name, own.state === 'none' ? 0 : own.value]).toEqual([m.id, press.get(m.press!)!.label, press.get(m.press!)!.value ?? 0])
    }
    for (const f of (await summarize(db, june, zone)).figures) expect([f.definition, f.value]).toEqual([f.definition, packet.metrics.find((m) => m.metric === f.definition)!.value])
  })

  it('never turn a missing measurement or an empty period into zero', async () => {
    await db.rows('reading').toCollection().modify((r) => { delete r.minutes })
    const { packet } = await make({ worlds: ['Library', 'Cinema'] })
    expect(valueOf(packet, 'library.minutes')).toMatchObject({ value: null, state: 'unmeasured', coverage: { measured: 0, of: 3 } })
    expect(packet.missing).toContainEqual({ world: 'Library', about: 'Recorded reading minutes', reason: 'unmeasured', note: 'None of the 3 records has this measurement. The amount is unknown, not zero.' })
    const empty = (await make({ worlds: ['Library'], period: { from: '2020-01-01', to: '2020-01-31' } })).packet
    expect(valueOf(empty, 'library.pages')).toMatchObject({ value: null, state: 'none' })
    expect(valueOf(empty, 'library.sessions')).toMatchObject({ value: 0, state: 'none' })
    expect(empty.missing).toEqual([{ world: 'Library', about: 'All figures', reason: 'none', note: 'Nothing was recorded in this period. That is not evidence that nothing happened.' }])
    expect(toReport(empty)).toContain('Nothing recorded: Library.')
    expect(toReport(empty)).not.toMatch(/\b0 pages/)
  })

  it('can each be traced to exactly the records they count', async () => {
    const { packet } = await make({ worlds }, everything)
    for (const m of packet.metrics.filter((x) => x.unit !== 'money' && !['money.records@1', 'money.budgets@1'].includes(x.metric))) {
      const id = m.metric.split('@')[0]
      const list = await drill(db, id, june, zone, everything)
      const sum = list.items.reduce((s, i) => s + (i.amount ?? 0), 0)
      if (m.aggregation === 'count' || (m.aggregation === 'distinct' && m.unit !== 'episodes')) expect([id, list.total]).toEqual([id, m.value])
      else if (m.aggregation === 'average') expect([id, sum / list.total]).toEqual([id, m.value])
      else expect([id, sum]).toEqual([id, m.value ?? 0])
      if (m.coverage && m.aggregation === 'sum') expect([id, list.total - list.missing, list.total]).toEqual([id, m.coverage.measured, m.coverage.of])
      // Every record opens somewhere, and a restricted one shows only its generic label.
      for (const item of list.items) expect([id, !!item.record.href]).toEqual([id, true])
      expect([id, JSON.stringify(list)]).toEqual([id, expect.not.stringMatching(/SECRET (letter sealed|passport|office|errand|model|visit|bank)/)])
    }
    expect((await drill(db, 'library.pages', june, zone, { scope: 'local' })).items[0]).toMatchObject({ missing: true, parent: { title: 'Fictional Novel', href: '/atlas/library/book/b2' } })
    await expect(drill(db, 'money.records', june, zone, { scope: 'local' })).rejects.toThrow('not available')
    expect(await drill(db, 'money.records', june, zone, everything)).toMatchObject({ total: 5, items: [], link: { href: '/atlas/money/ledger?from=2031-06-01&to=2031-06-30' } })
    expect((await drill(db, 'cinema.screenings', june, zone, { scope: 'local' }, 1)).items).toEqual([])
  })

  it('stop at today, and say so', async () => {
    const { packet } = await make({ worlds: ['Library', 'Explorer'], plans: true, events: 'all' }, { scope: 'local' }, '2031-06-02')
    expect(packet.period.through).toBe('2031-06-02')
    expect(valueOf(packet, 'library.pages')?.value).toBe(40)
    expect(packet.limitations.join(' ')).toContain('count up to 2031-06-02')
    // A plan keeps its future date and is never an event that happened.
    expect(packet.events.filter((e) => e.date > '2031-06-02').map((e) => [e.kind, e.occurrence])).toEqual([['Planned journey', 'planned']])
    expect(toMarkdown(packet)).toMatch(/## Plans and occasions, not things that happened\n\n- E\d+ · 2031-06-25/)
    const future = (await make({ worlds: ['Library'], period: { from: '2031-08-01', to: '2031-08-31' } })).packet
    expect(future.metrics).toEqual([])
    expect(future.limitations.join(' ')).toContain('has not begun')
  })
})

describe('events', () => {
  it('keep approximate dates, separate plans and mark self-assessment', async () => {
    const { packet } = await make({ worlds: ['Life in Chapters', 'Skills', 'Explorer'], events: 'all' })
    expect(packet.events.find((e) => e.title === 'Fictional month milestone')).toMatchObject({ date: '2031-06', precision: 'month', source: { table: 'lifeEntries', id: 'lm2', href: '/atlas/chapters/entry/lm2' } })
    expect(packet.events.some((e) => e.title === 'Fictional year milestone')).toBe(false)
    expect(packet.events.filter((e) => e.nature === 'self-assessed').map((e) => e.kind).sort()).toEqual(['Mastery transition', 'Skill self-assessment'])
    expect(packet.events.some((e) => e.kind === 'Planned journey')).toBe(false)
    expect(packet.activity.rows).toContainEqual({ bucket: '2031-06', world: 'Life in Chapters', count: 2 })
  })

  it('are limited openly, milestones first, without changing figures or totals', async () => {
    const full = (await make({ worlds: ['Library'], events: 'all' })).packet
    const short = (await make({ worlds: ['Library'], events: 'all', maxEvents: 2 })).packet
    // Three sessions, one completion and two commonplace entries.
    expect(full.events).toHaveLength(6)
    expect(short.events.map((e) => e.kind)).toEqual(['Book completed', 'Reading session'])
    expect(short.truncation).toEqual([{ section: 'events', included: 2, available: 6 }])
    expect(short.activity).toEqual(full.activity)
    expect(short.metrics).toEqual(full.metrics)
    expect(toMarkdown(short)).toContain('Only 2 of 6 events are included.')
    const built = await make({ worlds: ['Library'], events: 'all' })
    const without = await make({ worlds: ['Library'], events: 'all', removed: [built.keys[0]] })
    expect(without.packet.events).toHaveLength(5)
    expect(without.packet.metrics).toEqual(full.metrics)
    expect(without.packet.limitations.join(' ')).toContain('removed by hand')
  })

  it('count each canonical record once even when several people share it', async () => {
    const { packet } = await make({ worlds: ['Inner Circle', 'Life Admin'], events: 'all' })
    expect(packet.events.filter((e) => e.kind === 'Shared experience')).toHaveLength(1)
    expect(packet.events.filter((e) => e.kind === 'Case update')).toHaveLength(2)
    expect(packet.events.every((e) => e.title === undefined)).toBe(true)
  })

  it('reach the calendar with generic labels and their recorded dates', async () => {
    const rows = await project({ db, range: june, zone, scope: 'explore', worlds: ['Life Admin', 'Playground', 'Inner Circle', 'Skills'] })
    const at = (category: string) => rows.filter((r) => r.category === category).map((r) => r.date)
    expect([at('Case resolved'), at('Case update'), at('Transition completed'), at('Checklist completed'), at('Maintenance completed'), at('Practical task completed')])
      .toEqual([['2031-06-10'], ['2031-06-08', '2031-06-08'], ['2031-06-11'], ['2031-06-12'], ['2031-06-13'], ['2031-06-18']])
    expect([at('Creative milestone'), at('Hobby journal entry'), at('Gratitude recorded'), at('Heritage recorded'), at('Skill self-assessment'), at('Learning session')])
      .toEqual([['2031-06-08'], ['2031-06-09'], ['2031-06-12'], ['2031-06-20'], ['2031-06-05'], ['2031-06-02', '2031-06-03']])
    expect(JSON.stringify(rows)).not.toMatch(/SECRET|portrait|Thankful|recipe/)
  })
})

describe('privacy scopes', () => {
  it('refuse worlds, grants and photographs before anything is read', async () => {
    const closed = new Proxy(db, { get: () => { throw Error('The database was read.') } })
    const attempt = (auth: Authorization, request: Partial<EvidenceRequest>) => buildPacket(closed, { purpose: '', period: june, worlds: ['Library'], ...request }, auth, { zone, today })
    for (const world of ['MoneyOS', 'Career', 'Time Capsule', 'Inner Circle', 'Life Admin', 'Journal', 'Second Brain', 'Personal calendar'] as const) {
      await expect(attempt({ scope: 'external' }, { worlds: ['Library', world] })).rejects.toThrow('not available in the chosen privacy scope')
      await expect(attempt({ scope: 'shareable' }, { worlds: [world] })).rejects.toThrow('not available')
    }
    await expect(attempt({ scope: 'local' }, { worlds: ['MoneyOS'] })).rejects.toThrow('not available')
    // Revealing something here never authorizes sending it.
    await expect(attempt({ scope: 'external', grants: ['MoneyOS'] }, {})).rejects.toThrow('this device only')
    await expect(attempt({ scope: 'shareable', grants: ['Health'] }, {})).rejects.toThrow('this device only')
    await expect(attempt({ scope: 'external' }, { photos: ['ph1'] })).rejects.toThrow('Photographs')
    await expect(attempt({ scope: 'assistant' }, {})).rejects.toThrow('not available in Atlas')
  })

  it('keep health and money out of ordinary local evidence', async () => {
    const { packet } = await make({ worlds: worlds.filter((w) => w !== 'MoneyOS'), events: 'all' })
    expect(packet.metrics.some((m) => /money|sleep|water|weight/.test(m.metric))).toBe(false)
    expect(packet.events.some((e) => /Sleep|Nap|Weight|Hydration|Financial/.test(e.kind))).toBe(false)
    // The packet's random ID and creation time can contain 750 by chance, so they are blanked first.
    expect(JSON.stringify(packet).replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}|\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'x')).not.toMatch(/71\.5|54321|750/)
    const { packet: granted } = await make({ worlds: ['Vitality'], events: 'all' }, { scope: 'local-sensitive', grants: ['Health'] })
    expect(granted.events.filter((e) => e.kind === 'Sleep recorded')).toHaveLength(2)
    expect(granted.metrics.some((m) => m.unit === 'money')).toBe(false)
    // What the owner hid in Vitality stays hidden after a grant.
    await put('settings', { ...stamp('preferences'), name: '', zone, theme: 'Light', animation: true, vitalityHidden: ['sleep', 'workout'] })
    const { packet: hidden } = await make({ worlds: ['Vitality'], events: 'all' }, { scope: 'local-sensitive', grants: ['Health'] })
    expect(valueOf(hidden, 'vitality.sleep-nights')?.state).toBe('none')
    expect(valueOf(hidden, 'vitality.workouts')).toBeUndefined()
    expect(valueOf(hidden, 'vitality.minutes')).toBeUndefined()
  })

  it('leave nothing private in text that may leave the device', async () => {
    // Titles that name a person, an employer or an identifier, and a story that cites a private world.
    await db.rows('books').update('b2', { title: 'Letters from Asha' })
    await db.rows('lifeEntries').update('lm1', { title: 'First day at Zenmark Labs' })
    await db.rows('lifeEntries').update('lm2', { title: 'Quiet admin story', refs: [{ table: 'adminHandbook', id: 'x' }] as never })
    await db.rows('skills').update('k2', { name: 'Reset password: hunter2' })
    await db.rows('journeys').update('trip', { title: 'Hills with Meera Nair' })
    const request: Partial<EvidenceRequest> = {
      events: 'all', plans: true, relationships: true,
      records: [{ table: 'books', id: 'b2' }, { table: 'careerAchievements', id: 'ac' }, { table: 'envelopes', id: 'sealed' }, { table: 'memories', id: 'ph3' }, { table: 'circlePeople', id: 'asha' }, { table: 'books', id: 'b1' }],
      excerpts: [{ table: 'commonplace', id: 'cp' }, { table: 'commonplace', id: 'cp-name' }, { table: 'journal', id: 'j02' }, { table: 'brainEntries', id: 'bd' }, { table: 'brainEntries', id: 'bx' }, { table: 'brainEntries', id: 'bi' }],
    }
    for (const scope of ['external', 'shareable'] as const) {
      const { packet, withheld } = await make(request, { scope })
      const all = [toJson(packet), toMarkdown(packet), toReport(packet), ...(scope === 'external' ? [toPrompt(packet)] : [])].join('\n')
      expect(all).not.toMatch(/SECRET|Asha|Ravi|Meera|Zenmark|hunter2|Quiet admin|Caption|₹|54321|71\.5|\/atlas\/|"source"|"id": "(b1|r1|lm1)"/)
      expect(all).not.toMatch(/Inner Circle|Life Admin|Career|MoneyOS|Journal entry|Time Capsule/)
      expect(packet.records.map((r) => r.title)).toEqual(['Fictional Systems Book'])
      expect(packet.excerpts.map((x) => [x.kind, x.nature])).toEqual([['Commonplace passage', 'quotation'], ['Idea', 'reflection']])
      expect(packet.attachments).toEqual([])
      // The event stays, without its title; the owner is told, the packet only says it may happen.
      expect(packet.events.find((e) => e.kind === 'Book completed')).toEqual({ ref: expect.any(String), world: 'Library', date: '2031-06-20', precision: 'day', occurrence: 'actual', kind: 'Book completed', title: undefined, nature: 'recorded', source: undefined })
      expect(withheld).toBeGreaterThanOrEqual(5)
      expect(all).not.toContain('withheld":')
    }
  })

  it('make a prompt only from a packet prepared for sending', async () => {
    for (const scope of ['local', 'shareable'] as const) expect(() => toPrompt(packets[scope])).toThrow('Prepare this report')
    const { packet } = await make({ worlds: ['Library'] }, { scope: 'external' })
    const prompt = toPrompt(packet)
    expect(prompt).toContain(toMarkdown(packet).trim())
    expect(prompt).toContain('Use only the evidence below')
    expect(prompt).toContain('what is missing or incomplete')
  })
  const packets: Record<'local' | 'shareable', EvidencePacket> = { local: { scope: 'local' } as EvidencePacket, shareable: { scope: 'shareable' } as EvidencePacket }

  it('offer only excerpts and photographs the scope allows', async () => {
    const list = async (scope: 'local' | 'external', of: Parameters<typeof excerptChoices>[4]) => (await excerptChoices(db, june, zone, scope, of)).map((c) => c.pick.id).sort()
    expect(await list('external', ['Library'])).toEqual(['bi', 'bn', 'cp', 'cp-name'])
    expect(await list('local', ['Library', 'Journal'])).toEqual(['cp', 'cp-name', 'j02', 'j03'])
    expect((await photoChoices(db, june, 'local')).map((p) => p.id).sort()).toEqual(['ph1', 'ph2'])
    expect(await photoChoices(db, june, 'external')).toEqual([])
  })
})

describe('photograph references', () => {
  it('carry identity, date, caption and stored size, never the picture', async () => {
    const { packet } = await make({ worlds: ['Memory Lane'], photos: ['ph1', 'ph3', 'ph4', 'missing'] })
    // Hidden photographs and those in a hidden album cannot be referenced, even by id.
    expect(packet.attachments).toEqual([{
      ref: 'P1', kind: 'photograph', source: { table: 'memories', id: 'ph1', href: '/atlas/memories/photo/ph1' }, date: '2031-06-14', caption: 'Caption ph1', privacy: 'local',
      collections: [{ kind: 'album', title: 'Hill days' }], stored: { width: 1920, height: 1080, orientation: 'landscape', derivative: true },
    }])
    expect(toJson(packet).length).toBeLessThan(20000)
    expect(await jpegSize(new Blob(['not a jpeg']))).toBeUndefined()
  })
})

describe('comparison', () => {
  it('gives differences always and percentages only where they mean something', async () => {
    for (let i = 1; i <= 8; i++) await put('reading', { ...stamp('may' + i), date: '2031-05-0' + i, bookId: 'b1', from: 0, to: 5, pages: 5, chapters: [], minutes: 10 })
    const [may, jun] = [(await make({ worlds: ['Library', 'Vitality'], period: { from: '2031-05-01', to: '2031-05-31' } })).packet, (await make({ worlds: ['Library', 'Vitality'] })).packet]
    const result = comparePackets(may, jun)
    const at = (id: string) => ({ percent: undefined, difference: undefined, ...result.changes.find((c) => c.metric === id + '@1')! })
    expect(result.equalLength).toBe(true)
    expect(at('library.sessions')).toMatchObject({ a: { value: 8 }, b: { value: 3 }, difference: -5, percent: -62.5 })
    // June has a session without pages, so its total is only a lower bound.
    expect(at('library.pages')).toMatchObject({ difference: 10, percent: undefined, noPercent: 'Some records lack this measurement.' })
    expect(at('library.books-completed')).toMatchObject({ a: { value: 0 }, b: { value: 1 }, difference: 1, percent: undefined, noPercent: 'Nothing was recorded in the first period.' })
    expect(at('vitality.minutes')).toMatchObject({ a: { value: null, state: 'none' }, b: { value: 45 }, difference: undefined, noPercent: 'One period has no record of this.' })
  })

  it('states rates and their denominators for periods of different length', async () => {
    const half = (await make({ worlds: ['Library'], period: { from: '2031-06-01', to: '2031-06-15' } })).packet
    const result = comparePackets(half, (await make({ worlds: ['Library'] })).packet)
    // Two sessions in 15 days and three in 30: 0.93 and 0.7 per 7 days.
    expect(result.changes.find((c) => c.metric === 'library.sessions@1')).not.toHaveProperty('percent')
    expect(result.changes.find((c) => c.metric === 'library.sessions@1')).toMatchObject({ difference: 1, noPercent: 'The periods are 15 and 30 days long.', rate: { a: 0.93, b: 0.7, per: 'per 7 days' } })
    expect(result.changes.find((c) => c.metric === 'library.chapters@1')?.rate).toBeUndefined()
    expect(result.notes.join(' ')).not.toMatch(/improv|better than|because|productiv/i)
  })

  it('finds the same dates a year earlier, keeping whole months whole', () => {
    expect(yearEarlier({ from: '2031-05-03', to: '2031-05-17' })).toEqual({ from: '2030-05-03', to: '2030-05-17' })
    expect(yearEarlier({ from: '2029-02-01', to: '2029-02-28' })).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(yearEarlier({ from: '2028-02-01', to: '2028-02-29' })).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(yearEarlier({ from: '2029-01-01', to: '2029-12-31' })).toEqual({ from: '2028-01-01', to: '2028-12-31' })
  })

  it('offers earlier periods, arcs and life chapters with their dates', async () => {
    expect(previous(june)).toEqual({ from: '2031-05-01', to: '2031-05-31' })
    expect(previous({ from: '2028-01-01', to: '2028-12-31' })).toEqual({ from: '2027-01-01', to: '2027-12-31' })
    expect(previous({ from: '2031-06-11', to: '2031-06-20' })).toEqual({ from: '2031-06-01', to: '2031-06-10' })
    expect((await namedPeriods(db, today)).map((p) => [p.id, p.period.from, p.period.to, p.approximate])).toEqual([
      ['arc:old', '2031-01-01', '2031-06-15', false], ['arc:arc', '2031-06-01', today, false], ['chapter:ch1', '2031-06-01', today, true], ['chapter:ch2', '2027-07-01', '2031-06-30', false],
    ])
    expect(await earliest(db, ['Library', 'Workshop'])).toBe('2031-05-01')
  })
})

describe('reproducibility and integrity', () => {
  it('writes nothing, repeats exactly and survives a full backup and restore', async () => {
    const snapshot = async (d: WinterDB) => JSON.stringify(await Promise.all(keys.map(async (k) => [k, await d.rows(k).toArray()])))
    const before = await snapshot(db)
    const request: Partial<EvidenceRequest> = { worlds, events: 'all', plans: true, relationships: true, photos: ['ph1'], excerpts: [{ table: 'commonplace', id: 'cp' }] }
    const first = (await make(request, everything)).packet
    expect(await snapshot(db)).toBe(before)
    const again = (await make(request, everything)).packet
    expect(again.fingerprint).toBe(first.fingerprint)
    expect(again.id).not.toBe(first.id)
    const copy = await readBackup(await makeBackup(db, '2031-07-10T06:00:00.000Z'))
    await db.delete()
    db = new WinterDB()
    await restore(db, copy, 'replace')
    expect((await make(request, everything)).packet.fingerprint).toBe(first.fingerprint)
    await db.rows('reading').update('r1', { pages: 41 })
    expect((await make(request, everything)).packet.fingerprint).not.toBe(first.fingerprint)
  })

  it('reuses a reading only for the same request, scope and records', async () => {
    const reuse: Reuse = { version: 1 }
    const build = (request: Partial<EvidenceRequest>, auth: Authorization) => buildPacket(db, { purpose: '', period: june, worlds: ['Library', 'Vitality'], events: 'all', ...request }, auth, { zone, today, reuse })
    const local: Authorization = { scope: 'local' }, health: Authorization = { scope: 'local-sensitive', grants: ['Health'] }
    const first = await build({}, local)
    const reading = reuse.reading
    const trimmed = await build({ removed: [first.keys[0]] }, local)
    expect(reuse.reading).toBe(reading)
    expect(trimmed.packet.events).toHaveLength(first.packet.events.length - 1)
    expect(trimmed.packet.metrics).toEqual(first.packet.metrics)
    expect(valueOf((await build({}, health)).packet, 'vitality.weight-latest')?.value).toBe(71.5)
    const outward = (await build({}, { scope: 'external' })).packet
    expect(JSON.stringify(outward)).not.toContain('71.5')
    expect(outward.metrics.some((m) => m.metric.startsWith('vitality.weight'))).toBe(false)
    await db.rows('reading').update('r1', { pages: 41 })
    reuse.version++
    expect(valueOf((await build({}, local)).packet, 'library.pages')?.value).toBe(51)
  })

  it('keeps the demo workspace apart', async () => {
    const demo = new WinterDB(true)
    try {
      const { packet } = await buildPacket(demo, { purpose: '', period: june, worlds: ['Library'] }, { scope: 'local' }, { zone, today })
      expect(packet.metrics.every((m) => m.state === 'none')).toBe(true)
    } finally {
      await demo.delete()
    }
  })

  it('quotes published newspapers as they were printed', async () => {
    const draft = await createDraft(db, 'Monthly', june, zone, 'Fictional June Edition')
    const ready = await saveEdition(db, { ...draft, reports: await collect(db, june, zone, undefined, today) })
    await saveEdition(db, ready, 'publish')
    await db.rows('reading').update('r1', { pages: 400 })
    const { packet } = await make({ worlds: ['Library', 'Atlas Press'] })
    expect(valueOf(packet, 'library.pages')?.value).toBe(410)
    expect(packet.published[0]).toMatchObject({ title: 'Fictional June Edition', frozen: true })
    expect(packet.published[0].figures).toContainEqual({ name: 'Pages read', value: 50 })
    // Journal and correspondence were in the paper, but their worlds are not selected here.
    expect(packet.published[0].figures.some((f) => /Journal|Letters/.test(f.name))).toBe(false)
  })
})

describe('newspaper departments', () => {
  it('count People & Relationships and Practical Life by hand-written rules and stay out until included', async () => {
    const reports = await collect(db, june, zone, undefined, today, ['people', 'practical'])
    const figures = (id: string) => Object.fromEntries(reports.find((r) => r.id === id)!.metrics.map((m) => [m.key.split('-')[1], m.value]))
    expect(figures('people')).toEqual({ moments: 1, celebrations: 1, shared: 1, gratitude: 1, heritage: 1 })
    expect(figures('practical')).toEqual({ cases: 1, transitions: 1, checklists: 1, service: 1, appointments: 1, tasks: 1 })
    expect(reports.find((r) => r.id === 'practical')!.prose).toBe('1 life transition completed, 1 checklist completed, 1 administrative case resolved, 1 maintenance or repair job done. Everyday matters: 1 appointment attended, 1 practical task done.')
    expect(JSON.stringify(reports)).not.toMatch(/SECRET|Asha|Ravi|Moment mo[23]/)
    expect(sectionsFor('Classic')).not.toContain('people')
    expect(sectionsFor('Collector')).not.toContain('practical')
  })

  it('name a private story only where the owner selected it, and never in a shareable paper', async () => {
    const draft = await createDraft(db, 'Monthly', june, zone, 'Fictional June Edition')
    const reports = await collect(db, june, zone, undefined, today)
    const left = await saveEdition(db, { ...draft, reports })
    expect(left.reports.some((r) => ['people', 'practical'].includes(r.id))).toBe(false)
    const row = await saveEdition(db, { ...left, sections: [...left.sections, 'people', 'practical'], selections: ['moment:mo1', 'adminRun:ru1'], reports })
    const people = row.reports.find((r) => r.id === 'people')!, practical = row.reports.find((r) => r.id === 'practical')!
    expect(publishableSources(row, people, false).map((s) => s.title)).toEqual(['Moment mo1'])
    expect(publishableSources(row, people, true)).toEqual([])
    expect(publishableSources(row, practical, true)).toEqual([])
    const published = await saveEdition(db, row, 'publish')
    // Unselected names are not frozen into the snapshot at all.
    expect(published.snapshot!.find((r) => r.id === 'people')!.sources.map((s) => s.key)).toEqual(['moment:mo1'])
    // Later edits in the owning world never reach a published paper.
    await saveCircle(db, 'circleMoments', { title: 'Renamed' }, await db.rows('circleMoments').get('mo1') as never)
    expect((await db.rows('pressEditions').get(row.id))!.snapshot).toEqual(published.snapshot)
    const redacted = await saveEdition(db, published, 'redact')
    expect(JSON.stringify(redacted)).not.toMatch(/Moment mo1|Move home|moment:/)
  })

  it('leave out the bereaved, hidden people and records about anyone private', async () => {
    const asha = (await db.rows('circlePeople').get('asha'))!
    const count = async () => (await collect(db, june, zone, undefined, today, ['people']))[0].metrics.map((m) => m.value)
    const lost = await saveCircle(db, 'circlePeople', { deceased: true, died: '2030' }, asha as never)
    // A celebration is quiet after a bereavement; the shared history remains.
    expect(await count()).toEqual([1, 0, 1, 1, 1])
    const remembered = await saveCircle(db, 'circlePeople', { remember: true }, lost as never)
    expect(await count()).toEqual([1, 1, 1, 1, 1])
    await saveCircle(db, 'circlePeople', { visibility: 'Hidden' }, remembered as never)
    // Only the heritage record names nobody.
    expect(await count()).toEqual([0, 0, 0, 0, 1])
  })
})

describe('catalogue', () => {
  it('defines every metric once, with a source, a meaning and what missing data means', () => {
    expect(new Set(catalogue.map((m) => m.id)).size).toBe(catalogue.length)
    const presses = catalogue.flatMap((m) => m.press ?? [])
    expect(new Set(presses).size).toBe(presses.length)
    expect(new Set(catalogue.map((m) => m.world))).toEqual(new Set(calendarWorlds))
    for (const m of catalogue) {
      expect([m.id, !!m.meaning && !!m.missing && !!m.dated && !!m.calculation && m.sources.length > 0]).toEqual([m.id, true])
      if (m.of) expect(metricById(m.of)?.world).toBe(m.world)
      expect([m.id, /score|productiv|intelligen/i.test(m.name)]).toEqual([m.id, false])
    }
  })
})
