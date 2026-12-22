import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { schemas, WinterDB } from '../../core/database'
import { actions, allActions, bookCategories, inboxAction, shortcuts, worldNames } from './catalogue'
import { commit, newDraft, prepare, undo } from './engine'
import { CaptureError, normalize, validate } from './kernel'
import { saveRecord, verifyRollups } from '../money/ledger'
import { save as saveCircle } from '../circle/repository'
import { blank } from '../skills/repository'
import { search } from '../discover/search'
import { project } from '../calendar/projection'
import { calendarWorlds } from '../../core/calendar-schema'
import { credentialStatuses } from '../../core/career-schema'
import { contract, owner, assistant } from './contract'
import { inboxItems, setInboxState, statusOf } from './inbox'
import { lostMarkers, restoreMarkers } from './processing'
import { runBatch } from './batch'

vi.mock('../../core/attachments', () => ({
  processPhoto: async (file: Blob, id: string) => ({ id, image: file, thumbnail: file }),
}))

const T = '2031-05-14T03:00:00.000Z'
const DAY = '2031-05-14'
const stamp = (id: string) => ({ id, created: T, updated: T })
let db: WinterDB
let n = 0

async function seed() {
  await db.rows('arcs').put({ ...stamp('arc'), name: 'Spring Arc', start: '2031-05-01', archived: false, state: 'Active' })
  await db.rows('settings').put({ ...stamp('preferences'), id: 'preferences', name: '', zone: 'UTC', theme: 'Dark', animation: false, active: 'arc' })
  await db.rows('books').put({ ...stamp('ddia'), title: 'Designing Data-Intensive Applications', author: 'Martin Kleppmann', category: 'Technical', total: 600, starting: 0, current: 40, start: '2031-01-01', status: 'Reading' })
  await db.rows('media').put({ ...stamp('film'), title: 'Interstellar', type: 'Movie', status: 'Watchlist' })
  await db.rows('domains').put({ ...stamp('dom'), name: 'Computing' })
  await db.rows('skills').put({ ...stamp('dp'), ...blank, domainId: 'dom', name: 'Dynamic programming' })
  await db.rows('problems').put({ ...stamp('p1'), title: 'Climbing Stairs', platform: 'LeetCode', tags: [], patternIds: [], conceptIds: [], status: 'Solved', favourite: false })
  await db.rows('places').put({ ...stamp('goa'), title: 'Goa', category: 'Beach', status: 'Wishlist', tags: [], favorite: false, local: false, home: false, archived: false })
  await db.rows('hobbies').put({ ...stamp('guitar'), title: 'Guitar', category: 'Music', status: 'Active', tags: [], entries: [] })
  await saveRecord(db, 'moneyAccounts', { ...stamp('bank'), name: 'Fictional Bank', kind: 'Savings account', currency: 'INR', archived: false, reconciliations: [] })
  await saveRecord(db, 'moneyAccounts', { ...stamp('cash'), name: 'Wallet', kind: 'Cash', currency: 'INR', archived: false, reconciliations: [] })
  await saveRecord(db, 'moneyAccounts', { ...stamp('usd'), name: 'Dollar account', kind: 'Savings account', currency: 'USD', archived: false, reconciliations: [] })
  await saveCircle(db, 'circlePeople', { ...stamp('asha'), displayName: 'Asha Fictional' })
}
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(DAY + 'T10:00:00.000Z'))
  db = new WinterDB()
  Object.defineProperty(db, 'name', { value: 'CaptureTest' + n++ })
  await Dexie.delete(db.name)
  await db.open()
  await seed()
})
afterEach(async () => {
  vi.useRealTimers()
  db.close()
  await Dexie.delete(db.name)
})

/** Prepare and commit as the owner would, confirming and acknowledging where asked. */
async function capture(action: string, values: Record<string, unknown>, opts: { inboxId?: string } = {}) {
  const draft = newDraft(action, values, 'user', opts.inboxId)
  const prepared = await prepare(db, draft).catch((e) => { throw Error(action + ' ' + e.message + ' ' + JSON.stringify(e.fields ?? {})) })
  const receipt = await commit(db, prepared, { confirmed: true, acknowledged: true })
  return { draft, prepared, receipt }
}
const counts = async () => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.count()])))

describe('Action registry contracts', () => {
  it('declares a complete, unique, versioned contract for every action', () => {
    const ids = allActions.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const a of allActions) {
      expect(a.id).toMatch(/^[a-z0-9]+(\.[a-z-]+){1,2}$/)
      expect(a.version).toBe(1)
      expect(a.purpose.length).toBeGreaterThan(10)
      expect(a.scopes.length).toBeGreaterThan(0)
      expect(Object.keys(schemas)).toContain(a.table)
      expect(a.fields.length).toBeGreaterThan(0)
      if (a.risk === 'high') expect(a.privacy).toBe('restricted')
    }
    expect(actions.length).toBeGreaterThanOrEqual(50)
    expect(new Set(actions.map((a) => a.world)).size).toBe(19) // every world except Atlas Press (navigation only)
    expect(shortcuts.some((s) => s.world === 'Atlas Press')).toBe(true)
  })
  it('keeps option lists identical to the canonical schemas', () => {
    expect([...bookCategories]).toEqual([...schemas.books.shape.category.options])
    expect(Object.keys(worldNames)).toEqual([...calendarWorlds])
    const status = actions.find((a) => a.id === 'career.credential.create')!.fields.find((f) => f.name === 'status')!
    for (const s of status.options!) expect(credentialStatuses).toContain(s)
  })
  it('never exposes deletion, merging, reconciliation, sealing or publishing', () => {
    for (const a of allActions) expect(a.id).not.toMatch(/delete|remove|merge|reconcile|seal|publish|bulk/)
  })
  it('marks sensitive financial and health inputs', () => {
    const amount = actions.find((a) => a.id === 'money.expense.create')!.fields.find((f) => f.name === 'amount')!
    expect(amount.sensitive).toBe(true)
    expect(actions.find((a) => a.id === 'vitality.weight.create')!.fields[0].sensitive).toBe(true)
  })
})

describe('Input validation', () => {
  it('validates every field kind and reports per-field messages', () => {
    expect(() => normalize({ name: 'x', label: 'x', kind: 'url' }, 'javascript:alert(1)')).toThrow('http')
    expect(() => normalize({ name: 'x', label: 'x', kind: 'number', min: 1 }, '0')).toThrow()
    expect(() => normalize({ name: 'x', label: 'x', kind: 'number' }, '1.5')).toThrow('whole')
    expect(() => normalize({ name: 'x', label: 'x', kind: 'date' }, '2031-02-30')).toThrow()
    expect(normalize({ name: 'x', label: 'x', kind: 'history' }, '1998')).toBe('1998')
    expect(normalize({ name: 'x', label: 'x', kind: 'tags' }, 'a, b, a')).toEqual(['a', 'b'])
    try {
      validate(inboxAction, { body: '', surprise: 1 })
      expect.unreachable()
    } catch (e) {
      expect((e as CaptureError).code).toBe('invalid')
      expect(Object.keys((e as CaptureError).fields).sort()).toEqual(['_', 'body'])
    }
  })
})

describe('Lifecycle', () => {
  it('previews without changing any table', async () => {
    const before = await counts()
    const writes: string[] = []
    const listener = (parts: Record<string, unknown>) => writes.push(...Object.keys(parts))
    Dexie.on('storagemutated', listener)
    for (const [id, values] of [
      ['library.session.create', { bookId: 'ddia', pages: 30 }],
      ['money.expense.create', { amount: '250', accountId: 'bank', categoryId: 'cat-food' }],
      ['vitality.weight.create', { kg: 70.2 }],
      ['circle.moment.create', { title: 'Tea', people: ['asha'] }],
    ] as const) await prepare(db, newDraft(id, values))
    Dexie.on('storagemutated').unsubscribe(listener)
    expect(writes.filter((k) => k.includes(db.name))).toEqual([])
    expect(await counts()).toEqual(before)
  })

  it('links captured thoughts to the active edition only after the journey begins',async()=>{
    await db.rows('books').update('ddia',{journeys:[{id:'second',kind:'Reread',status:'Reading',initial:0,start:DAY}]})
    const {receipt}=await capture('library.commonplace.create',{bookId:'ddia',text:'A passage',commentary:'An interpretation',tags:'design, design, history'})
    expect(await db.rows('commonplace').get(receipt.id)).toMatchObject({journeyId:'second',commentary:'An interpretation',tags:['design','history']})
    const prior=await capture('library.commonplace.create',{bookId:'ddia',date:'2031-01-01',text:'Before the reread'})
    expect((await db.rows('commonplace').get(prior.receipt.id))?.journeyId).toBeUndefined()
  })

  it('records a reading session from the current page without inferring progress', async () => {
    const { prepared, receipt } = await capture('library.session.create', { bookId: 'ddia', pages: 35, minutes: 40 })
    expect(prepared.values.arcId).toBe('arc')
    const row = await db.rows('reading').get(receipt.id)
    expect(row).toMatchObject({ bookId: 'ddia', from: 40, to: 40, pages: 35, pagesRecorded: true, minutes: 40, date: DAY })
    expect(receipt.status).toBe('saved')
    expect(receipt.href).toBe('/atlas/library/book/ddia')
    expect((await db.rows('books').get('ddia'))!.status).toBe('Reading')
  })

  it('applies the active arc only when the date falls inside it, and says so', async () => {
    const inside = await prepare(db, newDraft('library.session.create', { bookId: 'ddia', pages: 3, date: '2031-05-10' }))
    expect(inside.values.arcId).toBe('arc')
    expect(inside.provenance.arcId).toBe('default')
    const before = await prepare(db, newDraft('library.session.create', { bookId: 'ddia', pages: 3, date: '2031-04-01' }))
    expect(before.values.arcId).toBeUndefined()
    const cleared = await prepare(db, newDraft('library.session.create', { bookId: 'ddia', pages: 3, date: '2031-05-10', arcId: '' }))
    expect(cleared.values.arcId).toBeUndefined()
  })

  it('requires the right confirmation and acknowledgement', async () => {
    const low = await prepare(db, newDraft('brain.idea.create', { title: 'Negotiation idea' }))
    expect(low.confirmation).toBe('none')
    const money = await prepare(db, newDraft('money.expense.create', { amount: '250', accountId: 'bank', categoryId: 'cat-food' }))
    expect(money.confirmation).toBe('explicit')
    await expect(commit(db, money)).rejects.toMatchObject({ code: 'confirmation-required' })
    expect(await db.rows('moneyTransactions').count()).toBe(0)
    const proposed = await prepare(db, newDraft('brain.idea.create', { title: 'From an assistant' }, 'proposed'))
    expect(proposed.confirmation).toBe('review')
    await expect(commit(db, proposed)).rejects.toMatchObject({ code: 'confirmation-required' })
    const dup = await prepare(db, newDraft('library.book.add', { title: 'designing data-intensive applications', author: 'Martin  Kleppmann', category: 'Technical' }))
    expect(dup.acknowledge).toBe(true)
    await expect(commit(db, dup)).rejects.toMatchObject({ code: 'acknowledgement-required' })
    expect(await db.rows('books').count()).toBe(1)
  })

  it('prevents duplicate submissions from double clicks and retries', async () => {
    const draft = newDraft('library.session.create', { bookId: 'ddia', pages: 10 })
    const prepared = await prepare(db, draft)
    const [a, b] = await Promise.all([commit(db, prepared, { confirmed: true }), commit(db, prepared, { confirmed: true })])
    expect(a.id).toBe(b.id)
    const retry = await commit(db, prepared, { confirmed: true })
    expect(retry.status).toBe('already-saved')
    expect(await db.rows('reading').count()).toBe(1)
  })

  it('keeps legitimate repeated activities', async () => {
    await capture('library.session.create', { bookId: 'ddia', pages: 10 })
    const second = await capture('library.session.create', { bookId: 'ddia', pages: 10 })
    expect(second.prepared.notices[0]).toMatch(/already recorded 1 session/)
    for (let i = 0; i < 2; i++) await capture('money.expense.create', { amount: '250', accountId: 'bank', categoryId: 'cat-food' })
    expect(await db.rows('reading').count()).toBe(2)
    expect(await db.rows('moneyTransactions').count()).toBe(2)
    await capture('cinema.screening.create', { mediaId: 'film', rewatch: true })
    await capture('cinema.screening.create', { mediaId: 'film', rewatch: true })
    expect(await db.rows('watch').count()).toBe(2)
  })

  it('refuses a stale preview', async () => {
    const prepared = await prepare(db, newDraft('library.session.create', { bookId: 'ddia', pages: 10 }))
    await db.rows('books').update('ddia', { updated: '2031-05-15T00:00:00.000Z', current: 80 })
    await expect(commit(db, prepared, { confirmed: true })).rejects.toMatchObject({ code: 'stale' })
    expect(await db.rows('reading').count()).toBe(0)
    const gone = await prepare(db, newDraft('cinema.screening.create', { mediaId: 'film' }))
    await db.rows('media').delete('film')
    await expect(commit(db, gone, { confirmed: true })).rejects.toMatchObject({ code: 'stale' })
  })

  it('keeps nothing when the repository refuses, and the draft can be retried', async () => {
    const prepared = await prepare(db, newDraft('journal.entry.create', { moment: 'A quiet evening' }))
    await db.rows('journal').put({ ...stamp('j1'), arcId: 'arc', date: prepared.values.date as string, mood: '' })
    await expect(commit(db, prepared, { confirmed: true })).rejects.toBeInstanceOf(CaptureError)
    expect(await db.rows('journal').count()).toBe(1)
    // Once the conflict is gone the workspace matches the preview again, so the same draft saves.
    await db.rows('journal').delete('j1')
    expect((await commit(db, prepared, { confirmed: true })).status).toBe('saved')
  })
})

describe('Financial correctness', () => {
  it('posts exact, balanced transactions with the account currency and keeps rollups exact', async () => {
    const { receipt } = await capture('money.expense.create', { amount: '1,250.50', accountId: 'bank', categoryId: 'cat-food', payee: 'Café' })
    const t = (await db.rows('moneyTransactions').get(receipt.id))!
    expect(t.type).toBe('Expense')
    expect(t.postings.map((p) => [p.accountId ?? p.categoryId, p.amount, p.currency])).toEqual([['bank', -125050, 'INR'], ['cat-food', 125050, 'INR']])
    expect(receipt.title).toBe('MoneyOS transaction') // no amount or payee in a generic receipt
    await capture('money.income.create', { amount: '5000', accountId: 'bank', categoryId: 'cat-salary' })
    await capture('money.transfer.create', { amount: '100', fromId: 'bank', toId: 'cash' })
    expect(await verifyRollups(db)).toBe(true)
  })
  it('refuses zero, ambiguous, cross-currency and wrong-kind input instead of defaulting', async () => {
    await expect(prepare(db, newDraft('money.expense.create', { amount: '0', accountId: 'bank', categoryId: 'cat-food' }))).rejects.toThrow('greater than zero')
    await expect(prepare(db, newDraft('money.expense.create', { amount: '', accountId: 'bank', categoryId: 'cat-food' }))).rejects.toMatchObject({ code: 'invalid' })
    await expect(prepare(db, newDraft('money.expense.create', { amount: '10.555', accountId: 'bank', categoryId: 'cat-food' }))).rejects.toThrow('decimal places')
    expect((await prepare(db, newDraft('money.transfer.create', { amount: '1', fromId: 'bank', toId: 'usd' }))).blocked).toMatch(/different currencies/)
    expect((await prepare(db, newDraft('money.expense.create', { amount: '1', accountId: 'bank', categoryId: 'cat-salary' }))).blocked).toMatch(/expense category/)
  })
  it('corrects by voiding, never by deleting, and keeps balances exact', async () => {
    const { receipt } = await capture('money.expense.create', { amount: '99', accountId: 'bank', categoryId: 'cat-food' })
    await undo(db, receipt)
    expect((await db.rows('moneyTransactions').get(receipt.id))!.status).toBe('Void')
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('Sensitive-field rejection', () => {
  it('refuses secrets and full identity numbers in Life Admin and the inbox', async () => {
    await expect(prepare(db, newDraft('admin.task.create', { title: 'Renew card password: hunter2' }))).rejects.toThrow(/password/)
    await expect(prepare(db, newDraft('inbox.capture', { body: 'Aadhaar 1234 5678 9012' }))).rejects.toThrow(/identity number/)
    expect(await db.rows('adminInbox').count()).toBe(0)
  })
})

describe('Correction and undo', () => {
  it('undoes an unchanged record and refuses once it changes or gains a link', async () => {
    const a = await capture('brain.idea.create', { title: 'Undo me' })
    await undo(db, a.receipt)
    expect(await db.rows('brainEntries').get(a.receipt.id)).toBeUndefined()
    const b = await capture('library.book.add', { title: 'A New Book', category: 'Fiction' })
    await db.rows('books').update(b.receipt.id, { updated: '2032-01-01T00:00:00.000Z' })
    await expect(undo(db, b.receipt)).rejects.toMatchObject({ code: 'unsafe-undo' })
    const c = await capture('library.book.add', { title: 'Linked Book', category: 'Fiction' })
    await capture('brain.entry.create', { body: 'About it' }).then(async ({ receipt }) => {
      const note = (await db.rows('brainEntries').get(receipt.id))!
      await db.rows('brainEntries').put({ ...note, refs: [{ table: 'books', id: c.receipt.id }] })
    })
    await expect(undo(db, c.receipt)).rejects.toThrow(/link/)
    const d = await capture('library.book.add', { title: 'Read Book', category: 'Fiction', status: 'Reading' })
    await capture('library.session.create', { bookId: d.receipt.id, pages: 5 })
    await expect(undo(db, d.receipt)).rejects.toThrow(/Sessions/)
  })
})

describe('Every supported world', () => {
  it('persists a representative capture in each world through its repository', async () => {
    const cases: [string, Record<string, unknown>][] = [
      ['library.book.add', { title: 'Atomic Habits', author: 'James Clear', category: 'Personal Development' }],
      ['library.commonplace.create', { bookId: 'ddia', text: 'Logs are the heart of systems.', page: 12 }],
      ['cinema.title.add', { title: 'Arrival', type: 'Movie' }],
      ['cinema.video.add', { reference: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'A lecture' }],
      ['dsa.problem.add', { title: 'Coin Change', platform: 'LeetCode', externalId: '322' }],
      ['dsa.attempt.create', { problemId: 'p1', outcome: 'Solved', minutes: 20 }],
      ['dsa.activity.capture', { count: 3, topic: 'DP', easy: 1, medium: 2 }],
      ['skills.concept.create', { name: 'Memoisation', domainId: 'dom' }],
      ['skills.session.create', { skillId: 'dp', minutes: 30 }],
      ['skills.evidence.create', { title: 'Knapsack demo', skillId: 'dp', kind: 'Project' }],
      ['brain.quote.create', { body: 'Well begun is half done.', attribution: 'Aristotle' }],
      ['brain.resource.create', { url: 'https://example.org/article' }],
      ['brain.decision.create', { title: 'Which course next' }],
      ['memories.photo.add', { photo: new Blob(['jpeg'], { type: 'image/jpeg' }), caption: 'Sunset' }],
      ['vitality.weight.create', { kg: 70.25 }],
      ['vitality.sleep.create', { start: '2031-05-13T23:00', end: '2031-05-14T07:00' }],
      ['vitality.water.create', { ml: 500 }],
      ['vitality.workout.create', { title: 'Push day', minutes: 45 }],
      ['vitality.sport.create', { title: 'Badminton', minutes: 60 }],
      ['vitality.meal.create', { category: 'Lunch', title: 'Dal rice' }],
      ['journal.entry.create', { moment: 'Long walk', mood: 'Calm' }],
      ['arcs.activity.create', { title: 'Volunteered at the library' }],
      ['arcs.milestone.create', { title: 'Halfway' }],
      ['capsule.letter.draft', { title: 'To me at 30', body: 'Dear future me' }],
      ['life.milestone.create', { title: 'Moved to Pune', start: '2019-07' }],
      ['life.first.create', { title: 'First flight', start: '2015' }],
      ['life.story.draft', { title: 'The monsoon trek' }],
      ['dreams.dream.create', { title: 'See the northern lights' }],
      ['explorer.place.add', { title: 'Hampi', category: 'Heritage', city: 'Hampi' }],
      ['explorer.visit.create', { placeId: 'goa' }],
      ['explorer.journey.plan', { title: 'Konkan coast', placeId: 'goa', start: '2032' }],
      ['play.hobby.add', { title: 'Pottery', category: 'Craft' }],
      ['play.project.create', { title: 'Song', category: 'Music', hobbyId: 'guitar' }],
      ['play.session.create', { hobbyId: 'guitar', title: 'Scales', minutes: 30 }],
      ['play.experiment.create', { title: 'Morning practice', hypothesis: 'Practising before work sticks better.' }],
      ['money.income.create', { amount: '100', accountId: 'bank', categoryId: 'cat-other-income' }],
      ['career.achievement.create', { title: 'Shipped the search index' }],
      ['career.project.idea', { title: 'Open-source CLI' }],
      ['career.credential.create', { name: 'Cloud course', status: 'In progress' }],
      ['career.opportunity.draft', { organization: 'Fictional Labs', role: 'Engineer' }],
      ['circle.gratitude.create', { title: 'Help with the move', people: ['asha'] }],
      ['circle.moment.create', { title: 'Tea on the terrace', people: ['asha'] }],
      ['circle.gift.create', { title: 'A book', people: ['asha'] }],
      ['circle.occasion.create', { title: 'Friendship day', kind: 'Anniversary', date: '2020-08-02', people: ['asha'] }],
      ['admin.task.create', { title: 'Update address at the bank' }],
      ['admin.renewal.create', { title: 'Passport renewal', due: '2031-09-01' }],
      ['admin.case.create', { title: 'Refund for broken kettle' }],
      ['admin.appointment.create', { title: 'Bank visit', date: '2031-05-20' }],
      ['calendar.event.create', { title: 'Dentist', kind: 'Appointment', date: '2031-05-21' }],
    ]
    const covered = new Set<string>()
    for (const [id, values] of cases) {
      const { receipt } = await capture(id, values)
      expect(receipt.status, id).toBe('saved')
      covered.add(actions.find((a) => a.id === id)!.world)
    }
    expect(covered.size).toBe(19)
    expect((await db.rows('careerAchievements').toArray())[0].draft).toBe(true)
    expect((await db.rows('calendarEvents').toArray())[0].status).toBe('Planned')
    expect((await db.rows('dreams').toArray())[0].status).toBe('Someday')
    expect((await db.rows('places').get('goa'))!.status).toBe('Wishlist')
    expect((await db.rows('skills').get('dp'))!.mastery).toBeUndefined()
    expect((await db.rows('circlePeople').count())).toBe(1)
    const place = (await db.rows('places').where('title').equals('Hampi').first())!
    expect(place.latitude).toBeUndefined()
  })
  it('never fulfils a dream or seals a letter', async () => {
    await expect(prepare(db, newDraft('dreams.dream.create', { title: 'x', status: 'Fulfilled' }))).rejects.toMatchObject({ code: 'invalid' })
    const { receipt } = await capture('capsule.letter.draft', { title: 'Later', body: 'Words' })
    const letter = (await db.rows('letters').get(receipt.id))!
    expect(letter.sealed).toBeUndefined()
    expect(receipt.title).toBe('Letter')
  })
  it('blocks what the owning world forbids', async () => {
    await capture('journal.entry.create', { moment: 'One' })
    const again = await prepare(db, newDraft('journal.entry.create', { moment: 'Two' }))
    expect(again.blocked).toMatch(/already exists/)
    await expect(commit(db, again, { confirmed: true })).rejects.toMatchObject({ code: 'blocked' })
    await capture('cinema.video.add', { reference: 'https://youtu.be/dQw4w9WgXcQ', title: 'A' })
    expect((await prepare(db, newDraft('cinema.video.add', { reference: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'B' }))).blocked).toBeTruthy()
  })
})

describe('Atlas Inbox', () => {
  it('captures, processes exactly once, keeps the original and can reopen through undo', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Read DDIA chapter 5 later', intended: 'Library' })
    let [entry] = await inboxItems(db, 'unprocessed')
    expect(entry.id).toBe(item.id)
    const draft = newDraft('library.session.create', { bookId: 'ddia', pages: 20 }, 'user', item.id)
    const prepared = await prepare(db, draft)
    const done = await commit(db, prepared, { confirmed: true })
    const stored = (await db.rows('brainEntries').get(item.id))!
    expect(stored.capture).toMatchObject({ table: 'reading', id: done.id })
    expect(statusOf(stored)).toBe('processed')
    expect(stored.body).toBe('Read DDIA chapter 5 later')
    // Processing again (a second draft for the same item) is refused and creates nothing.
    const twice = await prepare(db, newDraft('library.session.create', { bookId: 'ddia', pages: 20 }, 'user', item.id))
    await expect(commit(db, twice, { confirmed: true })).rejects.toMatchObject({ code: 'already-processed' })
    expect(await db.rows('reading').count()).toBe(1)
    await undo(db, done)
    entry = (await inboxItems(db, 'unprocessed'))[0]
    expect(entry.id).toBe(item.id)
    expect(await db.rows('reading').count()).toBe(0)
  })
  it('becomes one record when two tabs process it at the same moment', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Read twenty pages' })
    // Each tab has its own draft, so nothing but the stored item can stop the second one.
    const drafts = [newDraft('library.session.create', { bookId: 'ddia', pages: 20 }, 'user', item.id), newDraft('brain.idea.create', { title: 'Read twenty pages' }, 'user', item.id)]
    const ready = await Promise.all(drafts.map((d) => prepare(db, d)))
    const results = await Promise.allSettled(ready.map((p) => commit(db, p, { confirmed: true, acknowledged: true })))
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({ reason: { code: 'already-processed' } })
    expect((await db.rows('reading').count()) + (await db.rows('brainEntries').filter((e) => e.kind === 'Idea').count())).toBe(1)
  })
  it('preserves the inbox item when processing fails', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Weigh in' })
    await capture('vitality.weight.create', { kg: 70 })
    const failing = await prepare(db, newDraft('vitality.weight.create', { kg: 71 }, 'user', item.id))
    await expect(commit(db, failing, { confirmed: true })).rejects.toBeInstanceOf(CaptureError)
    const stored = (await db.rows('brainEntries').get(item.id))!
    expect(stored.inbox).toBe(true)
    expect(stored.capture).toBeUndefined()
  })
  it('projects Life Admin inbox items without duplicating them', async () => {
    await capture('admin.task.create', { title: 'Collect certificate' })
    const all = await inboxItems(db, 'all')
    expect(all.filter((i) => i.source === 'Life Admin')).toHaveLength(1)
    expect(await db.rows('brainEntries').count()).toBe(0)
  })
})

describe('Inbox items saved by a build from before 6C', () => {
  // Those builds validate with a schema that has no processing fields, so saving drops all three.
  const olderSave = async (id: string, change: object = {}) => {
    const row = { ...(await db.rows('brainEntries').get(id))! }
    delete row.capture
    delete row.awaiting
    delete row.intended
    await db.rows('brainEntries').put({ ...row, ...change, updated: '2031-06-01T00:00:00.000Z' })
  }
  const process = async (inboxId: string, action: string, values: Record<string, unknown>) => {
    const prepared = await prepare(db, newDraft(action, values, 'user', inboxId))
    return commit(db, prepared, { confirmed: true, acknowledged: true })
  }
  it('refuses to process a returned item again when its record exists, whatever the second action', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Read DDIA' })
    const made = await process(item.id, 'library.session.create', { bookId: 'ddia', pages: 20 })
    expect(made.id.startsWith('inbox-' + item.id + '~')).toBe(true)
    await olderSave(item.id, { inbox: true, archived: false })
    expect((await inboxItems(db, 'unprocessed')).map((i) => i.id)).toContain(item.id)
    await expect(process(item.id, 'library.session.create', { bookId: 'ddia', pages: 20 })).rejects.toMatchObject({ code: 'already-processed' })
    await expect(process(item.id, 'brain.idea.create', { title: 'Same thought' })).rejects.toMatchObject({ code: 'already-processed' })
    expect(await db.rows('reading').count()).toBe(1)
    // The owner can restore the note; it names the canonical record and changes nothing else.
    expect((await lostMarkers(db)).map((l) => l.evidence)).toEqual([{ table: 'reading', id: made.id }])
    expect(await restoreMarkers(db)).toBe(1)
    const stored = (await db.rows('brainEntries').get(item.id))!
    expect(stored).toMatchObject({ inbox: false, archived: true, body: 'Read DDIA', capture: { action: 'recovered', table: 'reading', id: made.id } })
    expect(await restoreMarkers(db)).toBe(0)
  })
  it('recognises financial records and milestones stored inside an arc', async () => {
    const { receipt: one } = await capture('inbox.capture', { body: 'Lunch 250' })
    await process(one.id, 'money.expense.create', { amount: '250', accountId: 'bank', categoryId: 'cat-food' })
    const { receipt: two } = await capture('inbox.capture', { body: 'Finished the course' })
    await process(two.id, 'arcs.milestone.create', { arcId: 'arc', title: 'Finished the course' })
    await olderSave(one.id, { inbox: true })
    await olderSave(two.id, { inbox: true })
    expect((await lostMarkers(db)).map((l) => l.evidence.table).sort()).toEqual(['arcs', 'moneyTransactions'])
    await expect(process(one.id, 'money.expense.create', { amount: '250', accountId: 'bank', categoryId: 'cat-food' })).rejects.toMatchObject({ code: 'already-processed' })
    expect(await db.rows('moneyTransactions').count()).toBe(1)
  })
  it('asks the owner when nothing proves what happened, and never guesses from similar text', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Quasar idea' })
    await capture('brain.idea.create', { title: 'Quasar idea' })
    await olderSave(item.id, { inbox: false, archived: true })
    await expect(process(item.id, 'brain.idea.create', { title: 'Quasar idea' })).rejects.toMatchObject({ code: 'reconcile' })
    expect(await lostMarkers(db)).toEqual([])
    // Returning it to the inbox is the owner's explicit decision, and then it can be processed once.
    await setInboxState(db, item.id, 'unprocessed')
    await process(item.id, 'brain.idea.create', { title: 'Quasar idea' })
    await expect(process(item.id, 'brain.idea.create', { title: 'Quasar idea' })).rejects.toMatchObject({ code: 'already-processed' })
  })
  it('reopens the item on undo even when its marker was dropped', async () => {
    const { receipt: item } = await capture('inbox.capture', { body: 'Walk' })
    const made = await process(item.id, 'library.session.create', { bookId: 'ddia', pages: 5 })
    await olderSave(item.id)
    await undo(db, made)
    expect((await db.rows('brainEntries').get(item.id))!).toMatchObject({ inbox: true, archived: false })
    await process(item.id, 'library.session.create', { bookId: 'ddia', pages: 5 })
    expect(await db.rows('reading').count()).toBe(1)
  })
})

describe('Multi-activity capture', () => {
  it('reports partial failure and retries without duplicating successes', async () => {
    const drafts = [
      newDraft('library.session.create', { bookId: 'ddia', pages: 12 }),
      newDraft('dsa.attempt.create', { problemId: 'p1', outcome: 'Solved' }),
      newDraft('journal.entry.create', { moment: 'Evening' }),
    ]
    await db.rows('journal').put({ ...stamp('j'), arcId: 'arc', date: (await prepare(db, drafts[0])).values.date as string, mood: '' })
    const first = await runBatch(db, drafts, { confirmed: new Set(drafts.map((d) => d.id)) })
    expect(first.map((r) => r.state)).toEqual(['saved', 'saved', 'blocked'])
    await db.rows('journal').delete('j')
    const second = await runBatch(db, drafts, { confirmed: new Set(drafts.map((d) => d.id)) })
    expect(second.map((r) => r.state)).toEqual(['saved', 'saved', 'saved'])
    expect(second.slice(0, 2).every((r) => r.receipt?.status === 'already-saved')).toBe(true)
    expect(await db.rows('reading').count()).toBe(1)
    expect(await db.rows('attempts').count()).toBe(1)
  })
  it('needs per-entry confirmation for sensitive entries', async () => {
    const d = newDraft('money.expense.create', { amount: '10', accountId: 'bank', categoryId: 'cat-food' })
    const [r] = await runBatch(db, [d], { confirmed: new Set() })
    expect(r.state).toBe('needs-confirmation')
    expect(await db.rows('moneyTransactions').count()).toBe(0)
  })
})

describe('Cross-world integration', () => {
  it('appears in Discovery search and the Day Machine immediately, with no copies', async () => {
    const { receipt } = await capture('brain.idea.create', { title: 'Quasar negotiation framework' })
    const found = await search(db, { query: 'quasar' })
    expect(found.hits.map((h) => h.ref.id)).toContain(receipt.id)
    const s = await capture('library.session.create', { bookId: 'ddia', pages: 9, date: '2031-05-12' })
    const day = await project({ db, range: { from: '2031-05-12', to: '2031-05-12' }, zone: 'UTC' })
    expect(JSON.stringify(day)).toContain(s.receipt.id)
  })
  it('keeps restricted captures out of general search', async () => {
    await capture('circle.moment.create', { title: 'Zephyr private dinner', people: ['asha'] })
    expect((await search(db, { query: 'zephyr' })).hits).toHaveLength(0)
  })
  it('isolates the demo workspace', async () => {
    const demo = new WinterDB(true)
    Object.defineProperty(demo, 'name', { value: 'CaptureDemo' + n++ })
    await demo.open()
    await capture('brain.idea.create', { title: 'Personal only' })
    expect(await demo.rows('brainEntries').count()).toBe(0)
    demo.close()
    await Dexie.delete(demo.name)
  })
})

describe('Provider-independent tool contract', () => {
  it('denies an assistant by default and never lets it execute', async () => {
    const ai = assistant()
    expect(await contract.listActions(ai)).toEqual([])
    await expect(contract.previewAction(db, ai, 'brain.idea.create', { title: 'x' })).rejects.toMatchObject({ code: 'denied' })
    const granted = assistant(['capture.knowledge'])
    expect((await contract.listActions(granted)).map((a) => a.id)).toContain('brain.idea.create')
    expect((await contract.listActions(granted)).map((a) => a.id)).not.toContain('money.expense.create')
    const schema = await contract.getInputSchema(granted, 'brain.idea.create')
    expect(JSON.stringify(schema)).toContain('title')
    const preview = await contract.previewAction(db, granted, 'brain.idea.create', { title: 'Proposed idea' })
    expect(preview.confirmation).toBe('review')
    expect(preview.inputs.title).toBe('proposed')
    await expect(contract.executeAction(db, preview.token, 'forged')).rejects.toMatchObject({ code: 'confirmation-required' })
    await expect(contract.confirmAction(granted, preview.token)).rejects.toMatchObject({ code: 'denied' })
    const confirmation = await contract.confirmAction(owner, preview.token)
    const result = await contract.executeAction(db, preview.token, confirmation)
    expect((await contract.getResult(db, result.table, result.id))?.status).toBe('available')
    await expect(contract.executeAction(db, preview.token, confirmation)).rejects.toMatchObject({ code: 'confirmation-required' })
  })
  it('hides sensitive values from action descriptors offered to assistants', async () => {
    const list = await contract.listActions(assistant(['capture.finance']))
    expect(JSON.stringify(list)).not.toMatch(/Fictional Bank|bank/)
  })
})
