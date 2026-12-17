import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { keys, WinterDB } from './database'
import { makeBackup, readBackup, restore } from './backup'
import * as compose from '../modules/money/compose'
import { blankTransaction, bookOf, saveRecord, saveTransaction, verifyRollups } from '../modules/money/ledger'
import { position, summarize } from '../modules/money/analysis'
import { preview } from '../modules/studio/engine'
import { commit, undo } from '../modules/studio/journal'
import { remove as removeCareer, save as saveCareer, compensation } from '../modules/career/repository'
import { merge, remove as removeCircle, save as saveCircle } from '../modules/circle/repository'
import { extendWarranty, linkedTransactions, people, remove as removeAdmin, resolve, save as saveAdmin, saveService } from '../modules/admin/repository'
import { composeEmergency, emergencyFields, toMarkdown } from '../modules/admin/compose'
import { resolveSource } from '../modules/brain/repository'

// Release 7 cumulative acceptance: MoneyOS, Career Chronicle, Inner Circle and Life Admin in one
// workspace. Every person, organization and amount is fictional. Amounts are in paise.
const R = (rupees: number) => rupees * 100
const T = '2025-01-01T00:00:00.000Z'
let db = new WinterDB(), other = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await other.delete()
  db = new WinterDB(); other = new WinterDB(true)
})
const stamp = (id: string) => ({ id, created: T, updated: T })
const account = (id: string, kind: string, currency = 'INR') => saveRecord(db, 'moneyAccounts', { ...stamp(id), name: 'Fictional ' + id, kind, currency, archived: false, reconciliations: [] })
const post = (date: string, c: compose.Composed, extra: Record<string, unknown> = {}) => saveTransaction(db, { ...blankTransaction(date), ...c, ...extra })
const money = ['moneyAccounts', 'moneyTransactions', 'moneyCompensation', 'moneyRecurring', 'moneyHoldings', 'moneyValuations'] as const
const snapshot = async () => Object.fromEntries(await Promise.all(money.map(async (k) => [k, await db.rows(k).toArray()] as const)))

/** One ledger that every other Phase 5 world links into. Hand-worked balances in the comments. */
async function treasury() {
  await account('bank', 'Savings account')
  await account('card', 'Credit card')
  await account('funds', 'Mutual funds')
  await account('loan', 'Loan')
  await account('usd', 'Savings account', 'USD')
  await saveRecord(db, 'moneyHoldings', { ...stamp('index'), accountId: 'funds', name: 'Fictional index fund', kind: 'Mutual fund / SIP', archived: false })
  await saveRecord(db, 'moneyCompensation', { ...stamp('pkg'), employer: 'Fictional Optics', status: 'Current', effective: '2026-04-01', currency: 'INR', ctc: R(1_200_000), components: [], notes: '' })
  await saveRecord(db, 'moneyRecurring', { ...stamp('gym'), title: 'Fictional gym', kind: 'Subscription', direction: 'Outgoing', amount: R(1_000), currency: 'INR', accountId: 'bank', categoryId: 'cat-subscriptions', cadence: 'Monthly', start: '2026-04-05', active: true, skipped: [] })
  await post('2026-04-01', compose.opening('bank', 'INR', R(50_000), false))
  const salary = await post('2026-04-30', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(100_000) }]), { compensationId: 'pkg' })
  const gift = await post('2026-05-02', compose.expense('card', 'INR', [{ categoryId: 'cat-gifts', amount: R(3_000) }]), { payee: 'Fictional bookshop' })
  const cooker = await post('2026-05-03', compose.expense('card', 'INR', [{ categoryId: 'cat-shopping', amount: R(6_000) }]), { payee: 'Fictional appliance store' })
  const repair = await post('2026-05-20', compose.expense('bank', 'INR', [{ categoryId: 'cat-utilities', amount: R(1_500) }]), { payee: 'Fictional repair shop' })
  await post('2026-05-25', compose.refund('card', 'INR', [{ categoryId: 'cat-gifts', amount: R(500) }]))
  await post('2026-05-28', compose.transfer('bank', 'card', 'INR', R(8_500))) // card: −3,000 −6,000 +500 +8,500 = 0
  await post('2026-06-01', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: R(20_000), holdingId: 'index', units: '200' }))
  await saveRecord(db, 'moneyValuations', { ...stamp('v1'), date: '2026-06-30', accountId: 'funds', holdingId: 'index', value: R(22_000), currency: 'INR', source: 'Fictional statement' })
  await post('2026-06-05', compose.loanReceived('loan', 'bank', 'INR', R(40_000)))
  await post('2026-06-30', compose.repayment('bank', 'loan', 'INR', R(4_000), R(400)))
  await post('2026-06-10', compose.opening('usd', 'USD', R(1_000), false))
  await post('2026-06-11', compose.expense('usd', 'USD', [{ categoryId: 'cat-travel', amount: R(120) }]))
  return { salary, gift, cooker, repair }
}

async function expectLedgerIntact() {
  // bank: 50,000 + 100,000 − 1,500 − 8,500 − 20,000 + 40,000 − 4,400 = 155,600
  expect(await bookOf(db, 'bank', 'INR', '2026-06-30')).toBe(R(155_600))
  expect(await bookOf(db, 'card', 'INR', '2026-06-30')).toBe(0)
  expect(await bookOf(db, 'loan', 'INR', '2026-06-30')).toBe(-R(36_000))
  expect(await bookOf(db, 'usd', 'USD', '2026-06-30')).toBe(R(880))
  const inr = (await position(db, '2026-06-30')).totals.get('INR')!
  // 155,600 + 0 + funds valued 22,000 − loan 36,000 = 141,600
  expect(inr.net).toBe(R(141_600))
  const fy = (await summarize(db, '2026-04', '2026-06')).get('INR')!
  expect(fy.income).toBe(R(100_000)) // neither the opening balance, the loan nor the transfer is income
  expect(fy.expenses).toBe(R(3_000 - 500 + 6_000 + 1_500 + 400)) // gift net of refund, cooker, repair, interest
  expect((await summarize(db, '2026-06', '2026-06')).get('USD')!.expenses).toBe(R(120))
  expect(await verifyRollups(db)).toBe(true)
}

describe('Release 7 · one treasury under four worlds', () => {
  it('links from Career, Inner Circle and Life Admin never write, duplicate or delete MoneyOS records', async () => {
    const tx = await treasury()
    await expectLedgerIntact()
    const before = await snapshot()

    const opportunity = await saveCareer(db, 'careerOpportunities', { organization: 'Fictional Optics', role: 'Engineer', status: 'Offer', compensationId: 'pkg' })
    expect((await compensation(db, ['pkg']))[0].received).toBe(1)
    const asha = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha' })
    const shawl = await saveCircle(db, 'circleGifts', { title: 'Fictional book', people: [asha.id], transactions: [tx.gift.id], status: 'Given' })
    const cooker = await saveAdmin(db, 'adminPossessions', { name: 'Fictional rice cooker', category: 'Kitchen', acquired: '2026-05', transactions: [tx.cooker.id], events: [{ id: 'e1', date: '2026-05-03', kind: 'Acquired', transactionId: tx.cooker.id }] })
    const fix = await saveService(db, { title: 'Fictional repair', possessionId: cooker.id, date: '2026-05-20', status: 'Done', transactions: [tx.repair.id] })
    const warranty = await saveAdmin(db, 'adminWarranties', { title: 'Fictional cooker warranty', possessionId: cooker.id, start: '2026-05', end: '2027-05-31', transactions: [tx.cooker.id] })
    await extendWarranty(db, warranty, '2028-05-31', '2026-06-01', 'Fictional extension')
    const gym = await saveAdmin(db, 'adminMemberships', { organization: 'Fictional gym', cadence: 'Monthly', renewal: '2026-07-05', recurringId: 'gym' })
    expect((await linkedTransactions(db, [tx.cooker.id])).map((t) => t.id)).toEqual([tx.cooker.id])

    // Linking, editing and deleting in other worlds leaves every MoneyOS row exactly as it was.
    expect(await snapshot()).toEqual(before)
    await saveCircle(db, 'circleGifts', { title: 'Fictional book (edited)' }, shawl)
    await removeCareer(db, 'careerOpportunities', opportunity.id)
    await removeCircle(db, 'circleGifts', shawl.id)
    await removeCircle(db, 'circlePeople', asha.id)
    await removeAdmin(db, 'adminService', fix.id)
    await removeAdmin(db, 'adminWarranties', warranty.id)
    await removeAdmin(db, 'adminPossessions', cooker.id)
    await removeAdmin(db, 'adminMemberships', gym.id)
    expect(await snapshot()).toEqual(before)
    await expectLedgerIntact()
  })

  it('a transaction deleted in MoneyOS leaves the records that cited it, shown as unavailable', async () => {
    const tx = await treasury()
    const cooker = await saveAdmin(db, 'adminPossessions', { name: 'Fictional rice cooker', category: 'Kitchen', transactions: [tx.cooker.id], refs: [{ table: 'moneyTransactions', id: tx.cooker.id }] })
    const gift = await saveCircle(db, 'circleGifts', { title: 'Fictional book', transactions: [tx.gift.id] })
    const { removeTransactions } = await import('../modules/money/ledger')
    await removeTransactions(db, [tx.cooker.id, tx.gift.id])
    expect(await verifyRollups(db)).toBe(true)
    expect((await db.rows('adminPossessions').get(cooker.id))!.transactions).toEqual([tx.cooker.id])
    expect((await db.rows('circleGifts').get(gift.id))!.transactions).toEqual([tx.gift.id])
    expect(await linkedTransactions(db, [tx.cooker.id])).toEqual([])
    expect(await resolve(db, [{ table: 'moneyTransactions', id: tx.cooker.id }])).toEqual([undefined])
  })

  it('Data Studio refuses to undo an imported statement once another world cites it', async () => {
    await account('bank', 'Savings account')
    const rows = [1, 2].map((i) => ({ ...blankTransaction('2026-09-0' + i), ...compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: R(100 * i) }]), payee: 'Fictional shop ' + i }))
    const batch = await commit(db, 'moneyTransactions', await preview(db, 'moneyTransactions', rows))
    const imported = await db.rows('moneyTransactions').toArray()
    expect(imported).toHaveLength(2)
    const lamp = await saveAdmin(db, 'adminPossessions', { name: 'Fictional lamp', category: 'Furniture', transactions: [imported[0].id] })
    await expect(undo(db, batch.id)).rejects.toThrow('adminPossessions may reference this batch')
    expect(await db.rows('moneyTransactions').count()).toBe(2)
    // A second import of the same statement is detected as duplicates rather than posted twice.
    const again = await preview(db, 'moneyTransactions', rows)
    expect(again.every((p) => p.action !== 'Add')).toBe(true)
    await removeAdmin(db, 'adminPossessions', lamp.id)
    await undo(db, batch.id)
    expect(await db.rows('moneyTransactions').count()).toBe(0)
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('Release 7 · people merged in Inner Circle', () => {
  it('Life Admin and Second Brain links made before a merge still find the person kept', async () => {
    const asha = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha', preferredName: 'Asha' })
    const twin = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha K.' })
    const card = await saveAdmin(db, 'adminEmergency', { title: 'Fictional family contact', kind: 'Contact reference', body: 'Fictional instructions', people: [twin.id] })
    const doc = await saveAdmin(db, 'adminDocuments', { name: 'Fictional rent agreement', refs: [{ table: 'circlePeople', id: twin.id }] })
    await merge(db, asha.id, twin.id)
    expect(await db.rows('circlePeople').get(twin.id)).toBeUndefined()

    // Nothing in Life Admin is rewritten by the merge; the stored ID resolves through the alias.
    expect((await db.rows('adminEmergency').get(card.id))!.people).toEqual([twin.id])
    expect((await people(db, [twin.id, asha.id, 'missing'])).map((p) => p?.id)).toEqual([asha.id, asha.id, undefined])
    const [ref] = await resolve(db, doc.refs)
    expect(ref).toMatchObject({ label: 'Asha', href: '/atlas/circle/people/' + asha.id })
    expect(await resolveSource(db, { table: 'circlePeople', id: twin.id })).toMatchObject({ path: '/atlas/circle/people/' + asha.id })

    // The emergency sheet, when the owner explicitly includes this card, still names the contact.
    const found = await people(db, card.people)
    const names = new Map(found.flatMap((p, i) => (p ? [[card.people[i], p.preferredName || p.displayName] as const] : [])))
    const all = new Set(emergencyFields(card).map((f) => f.key))
    expect(toMarkdown(composeEmergency([card], all, names, new Map()))).toContain('Asha')
    // By default it is a sensitive card and nothing about it is printed.
    expect(toMarkdown(composeEmergency([card], new Set(), names, new Map()))).not.toContain('Asha')
  })
})

describe('Release 7 · complete backup of all four worlds', () => {
  it('a ZIP v20 round trip restores every Phase 5 record and the ledger balances', async () => {
    const tx = await treasury()
    const asha = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha' })
    await saveCircle(db, 'circleGifts', { title: 'Fictional book', people: [asha.id], transactions: [tx.gift.id] })
    await saveCareer(db, 'careerOpportunities', { organization: 'Fictional Optics', role: 'Engineer', status: 'Offer', compensationId: 'pkg' })
    await saveAdmin(db, 'adminPossessions', { name: 'Fictional rice cooker', category: 'Kitchen', transactions: [tx.cooker.id], people: [asha.id] })
    const backup = await readBackup(await makeBackup(db, new Date().toISOString()))
    await restore(other, backup, 'replace')
    const phase5 = keys.filter((k) => /^(money|career|circle|admin)/.test(k))
    expect(phase5.length).toBeGreaterThan(40)
    for (const k of phase5) expect(await other.rows(k).toArray(), k).toEqual(await db.rows(k).toArray())
    expect(await bookOf(other, 'bank', 'INR', '2026-06-30')).toBe(R(155_600))
    expect(await verifyRollups(other)).toBe(true)
  })
})
