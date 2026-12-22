import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { schemas, WinterDB, type Key } from '../../core/database'
import { envelope } from '../../core/envelope'
import { project, type Event } from './projection'
import { summarize } from './summary'
import { healthDetails, moneyDetails } from './details'
import { comparePeriods, readDay, readRange, readRecord } from './contract'
import { occurrenceOf } from './semantics'
import { parseDateQuery } from '../../atlas/date-command'
import { blank } from '../skills/repository'
import { createDraft } from '../press/repository'
import { save as saveAdmin } from '../admin/repository'
import { save as saveCareer } from '../career/repository'
import { save as saveCircle } from '../circle/repository'
import { saveJourney, savePlace } from '../explorer/repository'
import * as compose from '../money/compose'
import { blankTransaction, ensureCategories, saveRecord, saveTransaction, setVoid } from '../money/ledger'
import { format as money } from '../../core/money'

// A fictional workspace with activity in every world on one selected day.
const D = '2031-05-14'
const zone = 'Asia/Kolkata'
const at = (time: string) => D + 'T' + time + '.000Z'
const stamp = (id: string, created = at('03:00:00')) => ({
  id,
  created,
  updated: created,
})

async function put(db: WinterDB, key: Key, row: Record<string, unknown>) {
  const parsed = schemas[key].safeParse(row)
  if (!parsed.success)
    throw new Error(
      key +
        ' ' +
        String(row.id) +
        ': ' +
        parsed.error.issues
          .map((issue) => issue.path.join('.') + ' ' + issue.message)
          .join('; '),
    )
  await db.rows(key).put(parsed.data as never)
}

let editionId = ''
async function seed(db: WinterDB) {
  // Arc Hall and Winter Arc
  await put(db, 'arcs', { ...stamp('arc'), name: 'Fictional Spring Arc', start: D, archived: false, state: 'Active', milestones: [{ id: 'ms', date: D, title: 'Fictional milestone' }] })
  await put(db, 'journal', { ...stamp('journal'), arcId: 'arc', date: D, mood: 'Calm', notes: 'PRIVATE journal body' })
  await put(db, 'activities', { ...stamp('activity'), arcId: 'arc', date: D, title: 'Fictional volunteering' })
  // Library: a session, a completion, a commonplace entry and a wishlist book that must not appear.
  await put(db, 'books', { ...stamp('book'), title: 'Fictional Systems Book', author: 'A. Author', category: 'Technical', total: 600, starting: 0, current: 148, start: '2031-05-01', status: 'Reading' })
  await put(db, 'books', { ...stamp('done'), title: 'Fictional Finished Novel', author: 'B. Author', category: 'Fiction', total: 200, starting: 0, current: 200, start: '2031-04-01', completed: D, status: 'Completed' })
  await put(db, 'books', { ...stamp('wish'), title: 'Fictional Wishlist Book', author: 'C. Author', category: 'Fiction', total: 0, starting: 0, current: 0, start: D, status: 'Planned' })
  await put(db, 'reading', { ...stamp('session'), date: D, bookId: 'book', from: 100, to: 148, pages: 48, chapters: [], minutes: 60 })
  await put(db, 'commonplace', { ...stamp('passage'), bookId: 'book', kind: 'Concept', date: D, text: 'PRIVATE commonplace text' })
  // Cinema: a video, a rewatched film and a watchlist title.
  await put(db, 'media', { ...stamp('video'), title: 'Fictional Lecture', type: 'YouTube Video', status: 'Completed' })
  await put(db, 'media', { ...stamp('film'), title: 'Fictional Film', type: 'Movie', status: 'Completed' })
  await put(db, 'media', { ...stamp('later'), title: 'Fictional Watchlist Film', type: 'Movie', status: 'Watchlist' })
  await put(db, 'watch', { ...stamp('view'), date: D, mediaId: 'video', minutes: 25, outcome: 'completed' })
  await put(db, 'watch', { ...stamp('rewatch'), date: D, mediaId: 'film', minutes: 120, outcome: 'completed', rewatch: true })
  // Algorithm Workshop: an identified solve, a legacy aggregate count and a contest.
  await put(db, 'problems', { ...stamp('problem'), title: 'Fictional Two Sum', platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false })
  await put(db, 'attempts', { ...stamp('attempt'), problemId: 'problem', date: D, outcome: 'Solved', source: 'Manual' })
  await put(db, 'dsa', { ...stamp('legacy'), arcId: 'arc', date: D, mode: 'Quick', count: 3 })
  await put(db, 'practiceContests', { ...stamp('contest'), platform: 'Codeforces', title: 'Fictional Round', zone, start: at('14:30:00'), status: 'Participated', attempted: [], solved: [], upsolve: [] })
  // Skill Universe
  await put(db, 'domains', { ...stamp('domain'), arcId: 'arc', name: 'Fictional Computing' })
  await put(db, 'skills', { ...stamp('concept'), arcId: 'arc', domainId: 'domain', name: 'Fictional Graphs', ...blank })
  await put(db, 'learning', { ...stamp('study'), arcId: 'arc', skillId: 'concept', date: D, kind: 'session', status: 'Learning', conceptIds: ['concept'], minutes: 40 })
  await put(db, 'skillReviews', { ...stamp('recall'), conceptId: 'concept', date: D })
  await put(db, 'skillEvidence', { ...stamp('proof'), title: 'Fictional proof', date: D, description: '', kind: 'Project', conceptIds: ['concept'], resources: [] })
  // Memory Lane: one visible photograph, one hidden and one inside a hidden album.
  for (const [id, hidden] of [['photo', false], ['hidden', true], ['in-album', false]] as const)
    await put(db, 'memories', { ...stamp(id), kind: 'gallery', date: D, caption: 'Caption ' + id, location: '', tags: [], bytes: 8, ...(hidden ? { hidden } : {}) })
  await put(db, 'photoCollections', { ...stamp('album'), kind: 'album', title: 'PRIVATE album', description: '', photos: ['in-album'], hidden: true })
  // Vitality: a workout, a draft that never happened, and sensitive measurements.
  await put(db, 'vitalityEntries', { ...stamp('workout'), kind: 'workout', date: D, title: 'Fictional strength', minutes: 45, draft: false, exercises: [] })
  await put(db, 'vitalityEntries', { ...stamp('draft'), kind: 'workout', date: D, title: 'Fictional abandoned plan', draft: true, exercises: [] })
  await put(db, 'vitalityEntries', { ...stamp('sleep'), kind: 'sleep', date: D, start: '2031-05-13T17:30:00.000Z', end: '2031-05-14T01:00:00.000Z', zone, nap: false, quality: 4 })
  await put(db, 'vitalityEntries', { ...stamp('water'), kind: 'water', date: D, ml: 750 })
  await put(db, 'weight', { ...stamp('weight'), date: D, kg: 71.5 })
  // Time Capsule: a letter written (still sealed) and an interview.
  await db.envelopes.put(envelope({ ...stamp('letter', at('10:00:00')), title: 'PRIVATE sealed letter', opening: '2040-01-01', sealed: at('10:05:00'), color: 'Mint' }))
  await put(db, 'interviews', { ...stamp('interview'), date: D, kind: 'Annual', answers: [] })
  // Second Brain: a note created today, a private decision and a note about this historical date.
  const brain = { kind: 'Note', body: 'PRIVATE body', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false }
  await put(db, 'brainEntries', { ...stamp('note', at('04:00:00')), ...brain, title: 'Fictional negotiation note' })
  await put(db, 'brainEntries', { ...stamp('decision', at('04:10:00')), ...brain, kind: 'Decision', title: 'PRIVATE decision' })
  await put(db, 'brainEntries', { ...stamp('history', '2032-01-01T00:00:00.000Z'), ...brain, title: 'Fictional dated fact', date: D })
  // Life in Chapters: an exact milestone and a month-only story that must not land on this day.
  const life = { kind: 'Milestone', summary: '', body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, location: '', subtitle: '', private: false }
  await put(db, 'lifeEntries', { ...stamp('first'), ...life, title: 'Fictional first talk', start: D, beginDay: D, endDay: D, first: true })
  await put(db, 'lifeEntries', { ...stamp('month'), ...life, kind: 'Story', title: 'Fictional month story', start: '2031-05', beginDay: '2031-05-01', endDay: '2031-05-31' })
  // Before 30: one fulfilled and one target date.
  const dream = { category: 'Adventure', status: 'Someday', why: '', description: '', actual: '', reflection: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [] }
  await put(db, 'dreams', { ...stamp('fulfilled'), ...dream, title: 'Fictional dream fulfilled', status: 'Fulfilled', completed: D })
  await put(db, 'dreams', { ...stamp('target'), ...dream, title: 'Fictional dream target', target: D })
  // Playground
  await put(db, 'hobbies', { ...stamp('hobby'), title: 'Fictional sketching', category: 'Art', description: '', motivation: '', resources: '', tags: [], status: 'Active', goals: '', entries: [] })
  await put(db, 'hobbySessions', { ...stamp('hobby-session'), title: 'Fictional sketch session', hobbyId: 'hobby', date: D, minutes: 30 })
  // Atlas Press
  const edition = await createDraft(db, 'Monthly', { from: '2031-04-01', to: '2031-04-30' }, zone, 'Fictional April Edition')
  editionId = edition.id
  await db.rows('pressEditions').update(edition.id, { published: at('12:00:00'), state: 'Published' })
  // A draft is not a published newspaper.
  await createDraft(db, 'Monthly', { from: '2031-05-01', to: '2031-05-31' }, zone, 'Fictional May Draft')
  // MoneyOS: one posted expense and one voided transaction.
  await ensureCategories(db)
  await saveRecord(db, 'moneyAccounts', { ...stamp('bank'), name: 'PRIVATE bank', kind: 'Savings account', currency: 'INR', archived: false, reconciliations: [] })
  await saveTransaction(db, { ...blankTransaction(D), ...compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: 54321 }]), payee: 'PRIVATE grocer' })
  const voided = await saveTransaction(db, { ...blankTransaction(D), ...compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: 99999 }]), payee: 'PRIVATE mistake' })
  await setVoid(db, voided.id, voided.updated, true)
  // Career Chronicle, Inner Circle and Life Admin: generic labels only.
  await saveCareer(db, 'careerAchievements', { id: 'win', title: 'PRIVATE launch at Secret Corp', date: D })
  await saveCircle(db, 'circleMoments', { id: 'moment', kind: 'Reunion', title: 'PRIVATE reunion', people: [], start: D })
  await saveCircle(db, 'circleMoments', { id: 'secret-moment', kind: 'Reflection', title: 'PRIVATE reflection', people: [], start: D, private: true })
  await saveAdmin(db, 'adminAppointments', { id: 'visit', purpose: 'PRIVATE visa interview', date: D, status: 'Completed' })
  await saveAdmin(db, 'adminDocuments', { id: 'passport', name: 'PRIVATE passport', expires: D })
  // Explorer: a completed journey visiting a place on this day, and a planned one.
  await savePlace(db, { ...stamp('place'), title: 'Fictional hill town', category: 'Park', country: 'India', status: 'Visited', archived: false, local: false, home: false, tags: [], favorite: false, latitude: 20, longitude: 78, address: 'PRIVATE street' })
  const trip = { title: 'Fictional hill trip', archived: false, transport: '', companions: '', itinerary: '', lessons: '', notes: '' }
  await saveJourney(db, { ...stamp('trip'), ...trip, status: 'Completed', start: '2031-05-13', end: '2031-05-15', stops: [{ id: 's', placeId: 'place', date: D }] } as never)
  await saveJourney(db, { ...stamp('future-trip'), ...trip, title: 'Fictional future trip', status: 'Planned', start: D, end: '2031-05-20', stops: [{ id: 's', placeId: 'place', date: D }] } as never)
  // Personal calendar: a private planned appointment.
  await put(db, 'calendarEvents', { ...stamp('plan'), title: 'PRIVATE appointment', description: 'PRIVATE address', date: D, kind: 'Appointment', status: 'Planned', recurrence: 'Once', commemorate: false })
}

let db: WinterDB
beforeEach(async () => {
  db = new WinterDB()
  await seed(db)
})
afterEach(async () => {
  await db.delete()
})

const day = { from: D, to: D }
const view = (rows: Event[]) =>
  rows.map((row) => [row.world, row.category, row.source.id, row.occurrence]).sort((a, b) => a.join('|').localeCompare(b.join('|')))

describe('Universal Day Machine', () => {
  it('opens each reread on its own dates without duplicating a first completion or surfacing reflections',async()=>{
    await db.rows('books').update('done',{journeys:[
      {id:'first',kind:'First reading',status:'Finished',start:'2031-04-01',completed:D,initial:0},
      {id:'again',kind:'Reread',status:'Finished',start:D,completed:D,initial:0,reflection:'PRIVATE opinion'}
    ]})
    const rows=(await project({db,range:day,zone,scope:'direct',worlds:['Library']})).filter(e=>e.source.id==='done')
    expect(rows.map(r=>r.category).sort()).toEqual(['Book completed','Reread completed','Reread started'])
    expect(new Set(rows.map(r=>r.key)).size).toBe(3)
    expect(rows.find(r=>r.category==='Reread completed')?.href).toContain('?journey=again')
    expect(JSON.stringify(rows)).not.toContain('PRIVATE opinion')
  })
  it('projects every world on a selected day against an independently written expectation', async () => {
    const expected = [
      ['Arcs', 'Activity record', 'activity', 'actual'],
      ['Career', 'Professional achievement', 'win', 'actual'],
      ['Explorer', 'Planned journey', 'future-trip', 'planned'],
      ['Explorer', 'Travel visit', 'trip', 'actual'],
      ['Inner Circle', 'Shared moment', 'moment', 'actual'],
      ['Life Admin', 'Appointment attended', 'visit', 'actual'],
      ['Life Admin', 'Document expiry', 'passport', 'planned'],
      ['MoneyOS', 'Financial records', 'day:' + D, 'actual'],
      ['Arcs', 'Arc milestone', 'arc', 'actual'],
      ['Arcs', 'Arc started', 'arc', 'actual'],
      ['Atlas Press', 'Newspaper published', editionId, 'actual'],
      ['Before 30', 'Dream fulfilled', 'fulfilled', 'actual'],
      ['Before 30', 'Dream target', 'target', 'planned'],
      ['Cinema', 'Movie screening', 'rewatch', 'actual'],
      ['Cinema', 'YouTube Video screening', 'view', 'actual'],
      ['Journal', 'Journal entry', 'journal', 'actual'],
      ['Library', 'Book completed', 'done', 'actual'],
      ['Library', 'Commonplace entry', 'passage', 'actual'],
      ['Library', 'Reading session', 'session', 'actual'],
      ['Life in Chapters', 'First experience', 'first', 'actual'],
      ['Memory Lane', 'Photograph', 'photo', 'actual'],
      ['Personal calendar', 'Appointment', 'plan', 'planned'],
      ['Playground', 'Hobby session', 'hobby-session', 'actual'],
      ['Second Brain', 'Dated knowledge', 'history', 'informational'],
      ['Second Brain', 'Note created', 'note', 'actual'],
      ['Skills', 'Concept review', 'recall', 'actual'],
      ['Skills', 'Learning evidence', 'proof', 'actual'],
      ['Skills', 'Learning session', 'study', 'actual'],
      ['Time Capsule', 'Annual interview', 'interview', 'actual'],
      ['Time Capsule', 'Letter written', 'letter', 'actual'],
      ['Vitality', 'Hydration recorded', 'water', 'actual'],
      ['Vitality', 'Sleep recorded', 'sleep', 'actual'],
      ['Vitality', 'Weight recorded', 'weight', 'actual'],
      ['Vitality', 'Workout', 'workout', 'actual'],
      ['Workshop', 'Contest', 'contest', 'actual'],
      ['Workshop', 'Legacy practice count', 'legacy', 'actual'],
      ['Workshop', 'Practice attempt', 'attempt', 'actual'],
    ].sort((a, b) => a.join('|').localeCompare(b.join('|')))
    const rows = await project({ db, range: day, zone, scope: 'explore' })
    expect(view(rows)).toEqual(expected)
    // Stable, unique identities that never depend on display titles.
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length)
    expect(rows.find((row) => row.source.id === 'session')?.key).toBe(
      'reading:session:Reading session:' + D,
    )
    // Canonical navigation to the original record.
    expect(rows.find((row) => row.source.id === 'session')?.href).toBe('/atlas/library/book/book')
    expect(rows.find((row) => row.source.id === 'attempt')?.href).toBe('/atlas/dsa/attempt/attempt')
    expect(rows.find((row) => row.source.id === 'activity')?.href).toBe('/atlas/arcs/journal/activities/activity')
    expect(rows.find((row) => row.source.id === 'letter')?.href).toBe('/atlas/time-capsule/archive')
    // Safe display metadata in deliberate exploration only.
    expect(rows.find((row) => row.source.id === 'session')?.detail).toBe('Fictional Systems Book · 48 pages · 60 min')
    expect(rows.find((row) => row.source.id === 'rewatch')?.detail).toContain('Rewatch')
    expect(rows.find((row) => row.source.id === 'legacy')?.detail).toBe('3 problems (aggregate)')
    const neutral = await project({ db, range: day, zone })
    expect(neutral.every((row) => row.detail === undefined)).toBe(true)
  })

  it('never exposes hidden photographs, sealed letters, private notes, decisions or health values', async () => {
    for (const scope of ['direct', 'explore', 'incidental'] as const) {
      const rows = await project({ db, range: day, zone, scope })
      // A random record ID (the newspaper's) can contain digits such as 543 by chance, so IDs are blanked first.
      const text = JSON.stringify(rows).replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/g, 'id')
      expect(text).not.toMatch(/PRIVATE|Secret|71\.5|750|543|999|Caption hidden|Caption in-album|₹/)
      expect(rows.some((row) => ['hidden', 'in-album', 'decision', 'draft', 'secret-moment'].includes(row.source.id))).toBe(false)
      expect(rows.filter((row) => row.privacy !== 'standard').every((row) => row.detail === undefined)).toBe(true)
    }
    const incidental = await project({ db, range: day, zone, scope: 'incidental' })
    expect(incidental.some((row) => ['Vitality', 'Journal', 'Time Capsule', 'Personal calendar', 'Before 30', 'MoneyOS', 'Career', 'Inner Circle', 'Life Admin', 'Explorer'].includes(row.world) && row.category !== 'Workout')).toBe(false)
  })

  it('keeps plans apart from history, approximate dates off exact days and wishlists out', async () => {
    const rows = await project({ db, range: day, zone })
    expect(rows.some((row) => row.source.id === 'wish')).toBe(false)
    expect(rows.some((row) => row.source.id === 'later')).toBe(false)
    expect(rows.some((row) => row.source.id === 'month')).toBe(false)
    const month = await project({ db, range: { from: '2031-05-01', to: '2031-05-31' }, zone })
    expect(month.find((row) => row.source.id === 'month')).toMatchObject({ date: '2031-05', precision: 'month' })
    expect(occurrenceOf('MoneyOS', 'Payment due')).toBe('planned')
    expect(occurrenceOf('Life Admin', 'Appointment attended')).toBe('actual')
    expect(occurrenceOf('Inner Circle', 'Birthday · Fictional Friend')).toBe('informational')
    // Edits and deletions are reflected immediately: there is no second activity store.
    await db.rows('reading').delete('session')
    await db.rows('watch').update('view', { date: '2031-05-15' })
    const after = await project({ db, range: day, zone })
    expect(after.some((row) => ['session', 'view'].includes(row.source.id))).toBe(false)
  })

  it('places timestamps on the workspace day across a time-zone boundary', async () => {
    // 20:00 UTC on the 14th is already the 15th in India.
    await put(db, 'brainEntries', { ...stamp('late', D + 'T20:00:00.000Z'), kind: 'Idea', title: 'Fictional late idea', body: '', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false })
    const india = await project({ db, range: day, zone })
    const utc = await project({ db, range: day, zone: 'UTC' })
    expect(india.some((row) => row.source.id === 'late')).toBe(false)
    expect(utc.find((row) => row.source.id === 'late')).toMatchObject({ date: D, instant: D + 'T20:00:00.000Z' })
  })

  it('summarises the day with canonical Press definitions and keeps legacy counts separate', async () => {
    const summary = await summarize(db, day, zone)
    const value = (key: string) => summary.figures.find((row) => row.key === key)?.value
    expect(value('pages')).toBe(48)
    expect(value('reads')).toBe(1)
    expect(value('screenings')).toBe(2)
    expect(value('solves')).toBe(1)
    expect(value('legacy')).toBe(3)
    expect(value('study')).toBe(1)
    expect(value('photos')).toBe(1)
    expect(value('workouts')).toBe(1)
    expect(value('creative-sessions')).toBe(1)
    expect(summary.figures.every((row) => row.provenance.startsWith('press:'))).toBe(true)
    // Health values and money never enter the summary.
    expect(JSON.stringify(summary).replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/g, 'id')).not.toMatch(/71\.5|750|kg/)
    // An undocumented measurement is "not recorded", not zero.
    await db.rows('reading').update('session', { pagesRecorded: false })
    expect((await summarize(db, day, zone)).figures.find((row) => row.key === 'pages')?.value).toBeNull()
    // A day with nothing recorded has no figures at all.
    expect((await summarize(db, { from: '2031-05-20', to: '2031-05-20' }, zone)).figures).toEqual([])
  })

  it('reveals sensitive values only on request and never notes', async () => {
    const health = await healthDetails(db, D)
    expect(health.map((row) => row.label)).toEqual(['Weight', 'Sleep', 'Hydration'])
    expect(health.find((row) => row.label === 'Sleep')?.value).toBe('7 h 30 min · quality 4/5')
    await db.rows('settings').put({ ...stamp('preferences'), id: 'preferences', name: 'Reader', zone, theme: 'Dark', animation: false, vitalityHidden: ['weight'] } as never)
    expect((await healthDetails(db, D)).map((row) => row.label)).not.toContain('Weight')
    expect((await project({ db, range: day, zone })).some((row) => row.category === 'Weight recorded')).toBe(false)
    // Money totals come from MoneyOS and exclude the voided record.
    expect(await moneyDetails(db, D)).toEqual([
      { label: 'Spending · INR', value: money(54321, 'INR'), href: '/atlas/money/ledger?from=' + D + '&to=' + D },
    ])
    const group = (await project({ db, range: day, zone })).find((row) => row.world === 'MoneyOS')
    expect(group).toMatchObject({ count: 1, title: '1 financial record', privacy: 'sensitive' })
  })

  it('offers a versioned, read-only evidence contract', async () => {
    const response = await readDay(db, zone, D)
    expect(response.version).toBe(1)
    expect(response.scope).toBe('authorized-explore')
    expect(response.events.length).toBeGreaterThan(20)
    expect(response.summary.figures.length).toBeGreaterThan(5)
    const actual = await readRange({ db, zone, range: day, actualOnly: true })
    expect(actual.events.every((row) => row.occurrence === 'actual')).toBe(true)
    const record = await readRecord(db, zone, day, 'arcs', 'arc')
    expect(record.events.map((row) => row.category).sort()).toEqual(['Arc milestone', 'Arc started'])
    const compared = await comparePeriods(db, zone, day, { from: '2031-05-20', to: '2031-05-20' })
    expect(compared.periods[1].figures).toEqual([])
    await expect(readRange({ db, zone, range: { from: '2031-05-14', to: '2031-05-13' } })).rejects.toThrow(RangeError)
    await expect(readRange({ db, zone, range: { from: '2000-01-01', to: '2031-01-01' } })).rejects.toThrow(RangeError)
  })

  it('keeps demo workspaces isolated', async () => {
    const demo = new WinterDB(true)
    try {
      expect(await project({ db: demo, range: day, zone, scope: 'explore' })).toEqual([])
    } finally {
      await demo.delete()
    }
  })
})

describe('command palette dates', () => {
  it('recognises explicit and relative dates and rejects invalid ones', () => {
    const today = '2026-12-18'
    expect(parseDateQuery('2025-12-18', today)).toBe('2025-12-18')
    expect(parseDateQuery('18/12/2025', today)).toBe('2025-12-18')
    expect(parseDateQuery('18 Dec 2025', today)).toBe('2025-12-18')
    expect(parseDateQuery('December 18, 2025', today)).toBe('2025-12-18')
    expect(parseDateQuery('3rd March', today)).toBe('2026-03-03')
    expect(parseDateQuery('yesterday', today)).toBe('2026-12-17')
    expect(parseDateQuery('last year', today)).toBe('2025-12-18')
    expect(parseDateQuery('5 years ago', '2028-02-29')).toBe('2023-02-28')
    expect(parseDateQuery('2025-02-30', today)).toBeUndefined()
    expect(parseDateQuery('reading', today)).toBeUndefined()
    expect(parseDateQuery('', today)).toBeUndefined()
  })
})
