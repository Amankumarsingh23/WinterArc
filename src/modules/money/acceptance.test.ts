import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { financialYear, financialYearRange } from '../../core/money'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import * as compose from './compose'
import { blankTransaction, bookOf, overAllocated, saveRecord, saveTransaction, saveTransactions, setVoid, verifyRollups, type TransactionInput } from './ledger'
import { amortize, futureCost, independence, position, project, summarize, xirr } from './analysis'

// Phase 5A acceptance scenarios. Every expected value is worked out by hand in the comments,
// not taken from the implementation. All records are fictional. Amounts are in paise.
const R = (rupees: number) => rupees * 100
let db = new WinterDB()
afterEach(async () => {
  await db.delete()
  db = new WinterDB()
})
const stamp = (id: string) => ({ id, created: '2025-01-01T00:00:00.000Z', updated: '2025-01-01T00:00:00.000Z' })
const account = (id: string, kind: string) => saveRecord(db, 'moneyAccounts', { ...stamp(id), name: id, kind, currency: 'INR', archived: false, reconciliations: [] })
const post = (date: string, c: compose.Composed, extra: Partial<TransactionInput> = {}) => saveTransaction(db, { ...blankTransaction(date), ...c, ...extra })
const inr = async (date: string) => (await position(db, date)).totals.get('INR')!
const month = async (from: string, to = from) => (await summarize(db, from, to)).get('INR')!

describe('A · salary and expenses', () => {
  it('opening 10,000 + salary 1,00,000 − rent 20,000 − groceries 5,000', async () => {
    await account('bank', 'Savings account')
    await post('2026-05-01', compose.opening('bank', 'INR', R(10_000), false))
    await post('2026-05-02', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(100_000) }]))
    await post('2026-05-03', compose.expense('bank', 'INR', [{ categoryId: 'cat-rent', amount: R(20_000) }]))
    await post('2026-05-04', compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: R(5_000) }]))
    // 10,000 + 100,000 − 20,000 − 5,000 = 85,000
    expect(await bookOf(db, 'bank', 'INR', '2026-05-31')).toBe(R(85_000))
    const s = await month('2026-05')
    expect(s.income).toBe(R(100_000)) // the opening balance is equity, not income
    expect(s.expenses).toBe(R(25_000))
    expect((await inr('2026-05-31')).net).toBe(R(85_000))
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('B · credit card lifecycle', () => {
  it('purchase 10,000, repay 6,000, refund 2,000 → owe 2,000, spent 8,000', async () => {
    await account('bank', 'Savings account')
    await account('card', 'Credit card')
    await post('2026-06-01', compose.opening('bank', 'INR', R(50_000), false))
    await post('2026-06-02', compose.expense('card', 'INR', [{ categoryId: 'cat-shopping', amount: R(10_000) }]))
    await post('2026-06-10', compose.transfer('bank', 'card', 'INR', R(6_000)))
    await post('2026-06-12', compose.refund('card', 'INR', [{ categoryId: 'cat-shopping', amount: R(2_000) }]))
    // Card balance: −10,000 + 6,000 + 2,000 = −2,000, i.e. 2,000 owed.
    expect(await bookOf(db, 'card', 'INR', '2026-06-30')).toBe(-R(2_000))
    const t = await inr('2026-06-30')
    expect(t.liabilities).toBe(R(2_000))
    // Bank 50,000 − 6,000 = 44,000; net worth 44,000 − 2,000 = 42,000 = 50,000 − 8,000 net spending.
    expect(t.net).toBe(R(42_000))
    const s = await month('2026-06')
    expect(s.expenses).toBe(R(8_000)) // repayment adds nothing; the refund reduces spending
    expect(s.income).toBe(0)
  })
})

describe('C · investment lifecycle', () => {
  it('purchase 50,000, later valued at 60,000', async () => {
    await account('bank', 'Savings account')
    await account('funds', 'Mutual funds')
    await saveRecord(db, 'moneyHoldings', { ...stamp('index'), accountId: 'funds', name: 'Fictional index fund', kind: 'Mutual fund / SIP', archived: false })
    await post('2026-01-01', compose.opening('bank', 'INR', R(80_000), false))
    await post('2026-01-10', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: R(50_000), holdingId: 'index', units: '1000' }))
    await saveRecord(db, 'moneyValuations', { ...stamp('v1'), date: '2026-03-31', accountId: 'funds', holdingId: 'index', value: R(60_000), currency: 'INR', source: 'Fictional statement' })
    const s = await month('2026-01', '2026-03')
    expect(s.expenses).toBe(0) // a purchase is not consumption
    expect(s.income).toBe(0) // an unrealized gain is neither salary nor cash income
    expect(s.contributions).toBe(R(50_000))
    // Before the valuation: bank 30,000 + funds at cost 50,000 = 80,000 (unchanged by buying).
    expect((await inr('2026-02-28')).net).toBe(R(80_000))
    // After: bank 30,000 + valued holding 60,000 = 90,000, not 30,000 + 50,000 + 60,000.
    const after = await inr('2026-04-01')
    expect(after.net).toBe(R(90_000))
    expect(after.assets).toBe(R(90_000))
    const funds = (await position(db, '2026-04-01')).accounts.find((a) => a.account.id === 'funds')!
    expect(funds.book).toBe(R(50_000))
    expect(funds.value).toBe(R(60_000))
    expect(funds.holdings[0].cost).toBe(R(50_000))
  })
})

describe('D · loan lifecycle', () => {
  it('proceeds 1,00,000, repay 10,000 principal + 2,000 interest', async () => {
    await account('bank', 'Savings account')
    await account('loan', 'Loan')
    await post('2026-07-01', compose.loanReceived('loan', 'bank', 'INR', R(100_000)))
    await post('2026-08-01', compose.repayment('bank', 'loan', 'INR', R(10_000), R(2_000)))
    expect(await bookOf(db, 'loan', 'INR', '2026-08-31')).toBe(-R(90_000)) // 90,000 principal remains
    expect(await bookOf(db, 'bank', 'INR', '2026-08-31')).toBe(R(88_000)) // 100,000 − 12,000
    const s = await month('2026-07', '2026-08')
    expect(s.income).toBe(0) // borrowing is not earning
    expect(s.expenses).toBe(R(2_000)) // only the interest is a cost
    expect(s.byCategory.get('cat-interest-paid')).toBe(R(2_000))
    // Net worth: 88,000 − 90,000 = −2,000, exactly the interest paid.
    expect((await inr('2026-08-31')).net).toBe(-R(2_000))
  })
})

describe('E · goals share one account without double counting', () => {
  it('allocations are capped by the balance and never change net worth', async () => {
    await account('bank', 'Savings account')
    await post('2026-01-01', compose.opening('bank', 'INR', R(100_000), false))
    const goal = (id: string, amount: number) => ({ ...stamp(id), title: id, template: 'Other', target: R(200_000), currency: 'INR', priority: 1, status: 'Active', accountIds: [], allocations: [{ id: id + '-a', date: '2026-02-01', accountId: 'bank', amount }] })
    await saveRecord(db, 'moneyGoals', goal('trip', R(60_000)))
    await saveRecord(db, 'moneyGoals', goal('fund', R(40_000))) // 60,000 + 40,000 = 100,000: allowed
    await expect(saveRecord(db, 'moneyGoals', goal('third', R(1)))).rejects.toThrow('Each rupee can fund only one goal')
    expect((await inr('2026-12-01')).net).toBe(R(100_000)) // allocation is a label, not money
    // Raising one goal past the balance is refused; lowering it is always allowed.
    const trip = (await db.rows('moneyGoals').get('trip'))!
    await expect(saveRecord(db, 'moneyGoals', { ...trip, allocations: [...trip.allocations, { id: 'x', date: '2026-03-01', accountId: 'bank', amount: R(1) }] }, trip.updated)).rejects.toThrow()
    await saveRecord(db, 'moneyGoals', { ...trip, allocations: [...trip.allocations, { id: 'release', date: '2026-03-01', accountId: 'bank', amount: -R(10_000) }] }, trip.updated)
    await saveRecord(db, 'moneyGoals', goal('third', R(10_000)))
    expect(await overAllocated(db, '2026-12-01')).toEqual([])
    // Spending after allocating leaves goals holding more than the account has: flagged, not hidden.
    await post('2026-04-01', compose.expense('bank', 'INR', [{ categoryId: 'cat-travel', amount: R(30_000) }]))
    const over = await overAllocated(db, '2026-12-01')
    expect(over.map((o) => [o.account.id, o.allocated, o.balance])).toEqual([['bank', R(100_000), R(70_000)]])
  })
})

describe('F · historical reporting and backdated corrections', () => {
  it('a backdated edit updates every later view; later valuations never apply earlier', async () => {
    await account('bank', 'Savings account')
    await account('funds', 'Mutual funds')
    await post('2025-03-01', compose.opening('bank', 'INR', R(20_000), false))
    const rent = await post('2025-03-15', compose.expense('bank', 'INR', [{ categoryId: 'cat-rent', amount: R(5_000) }]))
    await post('2025-05-10', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(30_000) }]))
    await post('2025-06-01', compose.transfer('bank', 'funds', 'INR', R(10_000)))
    await saveRecord(db, 'moneyValuations', { ...stamp('v-old'), date: '2025-06-30', accountId: 'funds', value: R(11_000), currency: 'INR', source: 'Fictional' })
    await saveRecord(db, 'moneyValuations', { ...stamp('v-new'), date: '2026-06-30', accountId: 'funds', value: R(15_000), currency: 'INR', source: 'Fictional' })
    const funds = async (date: string) => (await position(db, date)).accounts.find((a) => a.account.id === 'funds')!.value
    expect(await funds('2025-06-15')).toBe(R(10_000)) // before any valuation: book value
    expect(await funds('2025-12-31')).toBe(R(11_000)) // the 2026 valuation is not applied to 2025
    expect(await funds('2026-07-01')).toBe(R(15_000))
    // FY2024-25 (Apr 2024–Mar 2025) holds the rent; FY2025-26 holds the salary.
    expect((await month('2024-04', '2025-03')).expenses).toBe(R(5_000))
    expect((await month('2025-04', '2026-03')).income).toBe(R(30_000))
    // Correct the March rent to 7,000 and move it back to February.
    await saveTransaction(db, { ...rent, date: '2025-02-20', ...compose.expense('bank', 'INR', [{ categoryId: 'cat-rent', amount: R(7_000) }]) }, rent.updated)
    expect(await bookOf(db, 'bank', 'INR', '2025-02-28')).toBe(-R(7_000)) // backdated before the opening
    expect(await bookOf(db, 'bank', 'INR', '2025-03-31')).toBe(R(13_000)) // 20,000 − 7,000
    expect(await bookOf(db, 'bank', 'INR', '2025-12-31')).toBe(R(33_000)) // + 30,000 − 10,000
    expect((await month('2025-03')).expenses).toBe(0)
    expect((await month('2025-02')).expenses).toBe(R(7_000))
    expect((await month('2024-04', '2025-03')).expenses).toBe(R(7_000))
    expect((await inr('2025-12-31')).net).toBe(R(44_000)) // 33,000 + 11,000 valued
    expect(await verifyRollups(db)).toBe(true)
    const saved = (await db.rows('moneyTransactions').get(rent.id))!
    expect(saved.revision).toBe(1)
    expect(saved.history[0].date).toBe('2025-03-15')
  })
})

describe('G · Indian financial-year boundaries', () => {
  it('31 March and 1 April fall in different financial years', async () => {
    expect(financialYear('2026-03-31')).toBe('FY2025-26')
    expect(financialYear('2026-04-01')).toBe('FY2026-27')
    expect(financialYearRange('FY2026-27')).toEqual({ from: '2026-04-01', to: '2027-03-31' })
    await account('bank', 'Savings account')
    await post('2026-03-31', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(1_000) }]))
    await post('2026-04-01', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(2_000) }]))
    expect((await month('2025-04', '2026-03')).income).toBe(R(1_000))
    expect((await month('2026-04', '2027-03')).income).toBe(R(2_000))
  })
})

describe('H · import undo conflicts', () => {
  const statement = (n: number) => Array.from({ length: n }, (_, i) => ({ ...blankTransaction('2026-09-0' + (i + 1)), ...compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: R(100 * (i + 1)) }]), payee: 'Fictional shop ' + i, tags: ['statement'] }))
  async function imported() {
    await account('bank', 'Savings account')
    await post('2026-08-01', compose.opening('bank', 'INR', R(10_000), false))
    const result = await commit(db, 'moneyTransactions', await preview(db, 'moneyTransactions', statement(3)))
    return { result, rows: await db.rows('moneyTransactions').filter((t) => t.tags.includes('statement')).toArray() }
  }
  it('refuses when an imported transaction was edited later, and keeps the edit', async () => {
    const { result } = await imported()
    const row = (await db.rows('moneyTransactions').filter((t) => t.payee === 'Fictional shop 1').first())!
    await saveTransaction(db, { ...row, payee: 'Fictional shop 1 (edited)' }, row.updated)
    await expect(undo(db, result.id)).rejects.toThrow('edited or removed after import')
    expect(await db.rows('moneyTransactions').count()).toBe(4)
    expect((await db.rows('moneyTransactions').get(row.id))!.payee).toBe('Fictional shop 1 (edited)')
    expect(await bookOf(db, 'bank', 'INR', '2026-09-30')).toBe(R(10_000 - 600))
  })
  it('refuses when a later reversal depends on an imported transaction', async () => {
    const { result } = await imported()
    const row = (await db.rows('moneyTransactions').filter((t) => t.payee === 'Fictional shop 0').first())!
    const { reversal } = await import('./ledger')
    await saveTransaction(db, reversal(row, '2026-09-20'))
    await expect(undo(db, result.id)).rejects.toThrow('may reference this batch')
    expect(await db.rows('moneyTransactions').count()).toBe(5)
    expect(await verifyRollups(db)).toBe(true)
  })
  it('refuses after a later reconciliation of the account', async () => {
    const { result } = await imported()
    const { reconcile } = await import('./ledger')
    await reconcile(db, 'bank', '2026-09-30', R(10_000 - 600), false)
    await expect(undo(db, result.id)).rejects.toThrow('reconciled after this import')
    expect(await db.rows('moneyTransactions').count()).toBe(4)
  })
  it('undoes cleanly when nothing depends on the batch', async () => {
    const { result } = await imported()
    await undo(db, result.id)
    expect(await db.rows('moneyTransactions').count()).toBe(1)
    expect(await bookOf(db, 'bank', 'INR', '2026-09-30')).toBe(R(10_000))
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('recurring schedules never post or duplicate on their own', () => {
  it('one transaction per occurrence; voiding frees the slot', async () => {
    await account('card', 'Credit card')
    await saveRecord(db, 'moneyRecurring', { ...stamp('music'), title: 'Fictional music', kind: 'Subscription', direction: 'Outgoing', amount: R(119), currency: 'INR', accountId: 'card', categoryId: 'cat-subscriptions', cadence: 'Monthly', start: '2026-01-28', active: true, skipped: [] })
    expect(await db.rows('moneyTransactions').count()).toBe(0) // a schedule creates nothing
    const pay = (occurrence: string) => post(occurrence, compose.expense('card', 'INR', [{ categoryId: 'cat-subscriptions', amount: R(119) }]), { recurringId: 'music', occurrence })
    const first = await pay('2026-02-28')
    await expect(pay('2026-02-28')).rejects.toThrow('already recorded')
    await pay('2026-03-28') // a different occurrence is fine
    // Two rows for one occurrence in the same batch are refused as a whole.
    const dup = (id: string) => ({ ...blankTransaction('2026-04-28'), ...compose.expense('card', 'INR', [{ categoryId: 'cat-subscriptions', amount: R(119) }]), id, recurringId: 'music', occurrence: '2026-04-28', status: 'Posted' as const, revision: 0, history: [] })
    await expect(saveTransactions(db, [dup('a'), dup('b')] as never)).rejects.toThrow('already recorded')
    expect(await db.rows('moneyTransactions').count()).toBe(2)
    await setVoid(db, first.id, first.updated, true)
    await pay('2026-02-28') // the voided one no longer occupies the occurrence
    const fresh = (await db.rows('moneyTransactions').get(first.id))!
    await expect(setVoid(db, fresh.id, fresh.updated, false)).rejects.toThrow('already recorded') // nor can it be restored over the new one
    expect((await month('2026-02', '2026-03')).expenses).toBe(R(238))
  })
})

describe('projections and returns', () => {
  it('compound growth with monthly contributions matches hand calculations', () => {
    // No contributions: 1,00,000 at 12% a year for 2 years = 1,00,000 × 1.12² = 1,25,440.
    expect(project({ start: 100_000, monthly: 0, annualReturn: 12, years: 2 }).at(-1)!.value).toBe(125_440)
    // Zero return: start + 12 × 24 contributions.
    expect(project({ start: 1_000, monthly: 500, annualReturn: 0, years: 2 }).at(-1)).toMatchObject({ value: 13_000, contributed: 13_000 })
    // ₹50,000 a month at 10% effective for 10 years, end-of-month: monthly rate i = 1.1^(1/12) − 1,
    // FV = 50,000 × ((1+i)^120 − 1) / i = 50,000 × 199.8638... = 99,93,193 (rounded).
    expect(project({ start: 0, monthly: 50_000, annualReturn: 10, years: 10 }).at(-1)!.value).toBe(9_993_193)
    // Inflation-adjusted value divides by (1 + inflation)^years: 1,25,440 / 1.06² = 1,11,641.
    expect(project({ start: 100_000, monthly: 0, annualReturn: 12, years: 2, inflation: 6 }).at(-1)!.real).toBe(111_641)
    expect(futureCost(100_000, 6, 10)).toBe(179_085) // 1.06^10 = 1.790848
    // Extreme but valid: 40 years at 30% stays finite.
    expect(Number.isFinite(project({ start: 1, monthly: 1, annualReturn: 30, years: 40 }).at(-1)!.value)).toBe(true)
  })
  it('financial independence uses inflated expenses and the withdrawal rate', () => {
    // Already independent: 1,00,00,000 ≥ 3,00,000 / 4% = 75,00,000 at year 0.
    expect(independence({ corpus: 10_000_000, monthly: 0, annualReturn: 0, annualExpenses: 300_000, inflation: 0, withdrawal: 4 })).toMatchObject({ year: 0, needed: 7_500_000 })
    // Zero return, no inflation: 12,00,000 a year saved against a 30,00,000 target needs 3 years.
    expect(independence({ corpus: 0, monthly: 100_000, annualReturn: 0, annualExpenses: 120_000, inflation: 0, withdrawal: 4 })).toMatchObject({ year: 3, have: 3_600_000 })
    // Never reachable within 80 years.
    expect(independence({ corpus: 0, monthly: 0, annualReturn: 0, annualExpenses: 120_000, inflation: 0, withdrawal: 4 })).toBeUndefined()
  })
  it('rejects invalid calculator inputs instead of returning nonsense', () => {
    expect(() => project({ start: 0, monthly: 100, annualReturn: Number.NaN, years: 5 })).toThrow()
    expect(() => project({ start: 0, monthly: 100, annualReturn: -100, years: 5 })).toThrow()
    expect(() => project({ start: -1, monthly: 100, annualReturn: 5, years: 5 })).toThrow()
    expect(() => project({ start: 0, monthly: 100, annualReturn: 5, years: -1 })).toThrow()
    expect(() => independence({ corpus: 0, monthly: 100, annualReturn: 5, annualExpenses: 1000, inflation: 2, withdrawal: 0 })).toThrow()
    expect(() => futureCost(100, Number.POSITIVE_INFINITY, 2)).toThrow()
  })
  it('loan amortization keeps exact paise and ends at zero', () => {
    // 1,20,000 at 0% over 12 months = 10,000 a month.
    const flat = amortize(R(120_000), '0', 12, '2026-01-01')
    expect(flat.every((r) => r.payment === R(10_000))).toBe(true)
    const rows = amortize(R(500_000), '9.5', 60, '2026-01-01')
    expect(rows.at(-1)!.balance).toBe(0)
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(R(500_000))
    expect(rows.every((r) => Number.isInteger(r.interest))).toBe(true)
  })
  it('XIRR returns a rate only when the flows support one', () => {
    // −1,000 on day 0 and +1,100 exactly 365 days later is 10%.
    const r = xirr([{ date: '2025-01-01', amount: -1000 }, { date: '2026-01-01', amount: 1100 }])
    expect(r.status).toBe('ok')
    if (r.status === 'ok') expect(r.rate).toBeCloseTo(0.1, 6)
    expect(xirr([{ date: '2025-01-01', amount: -1000 }]).status).toBe('insufficient')
    expect(xirr([{ date: '2025-01-01', amount: -1000 }, { date: '2025-01-03', amount: 1001 }]).status).toBe('insufficient')
    expect(xirr([{ date: '2025-01-01', amount: -1000 }, { date: '2025-06-01', amount: 2500 }, { date: '2026-01-01', amount: -1600 }]).status).toBe('ambiguous')
    // A 1,000,000× return in a year is beyond the searched range (−99.99% to 1,000%).
    expect(xirr([{ date: '2025-01-01', amount: -1 }, { date: '2026-01-01', amount: 1_000_000 }]).status).toBe('no-convergence')
  })
})
