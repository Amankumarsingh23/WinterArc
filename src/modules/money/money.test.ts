import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore, validateData } from '../../core/backup'
import { add, convert, decimal, decimalText, financialYear, financialYearRange, format, parseAmount, plain, share, valueOf } from '../../core/money'
import { balanced } from '../../core/money-schema'
import * as compose from './compose'
import { blankTransaction, bookOf, deleteVoided, ensureCategories, page, reconcile, reversal, saveRecord, saveTransaction, setVoid, systemCategory, verifyRollups, rebuildRollups, removeTransactions, type TransactionInput } from './ledger'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { amortize, chronicle, chroniclePeriod, flowsFor, independence, milestones, netWorthSeries, occurrences, position, project, summarize, savingsRate, xirr } from './analysis'

let db = new WinterDB(), demo = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await demo.delete()
  db = new WinterDB(); demo = new WinterDB(true)
})
const time = '2027-01-01T00:00:00.000Z'
const stamp = (id: string) => ({ id, created: time, updated: time })
const rupees = (n: number) => n * 100
const account = (id: string, kind: string, extra: Record<string, unknown> = {}) =>
  saveRecord(db, 'moneyAccounts', { ...stamp(id), name: id, kind, currency: 'INR', archived: false, reconciliations: [], ...extra })
async function post(date: string, c: compose.Composed, extra: Partial<TransactionInput> = {}) {
  return saveTransaction(db, { ...blankTransaction(date), ...c, ...extra })
}
async function seed() {
  await account('bank', 'Savings account')
  await account('card', 'Credit card')
  await account('wallet', 'Digital wallet')
  await account('funds', 'Mutual funds')
  await account('loan', 'Loan')
  await saveRecord(db, 'moneyHoldings', { ...stamp('index'), accountId: 'funds', name: 'Fictional Index Fund', kind: 'Mutual fund / SIP', archived: false })
}
const book = (subject: string, date = '2099-12-31') => bookOf(db, subject, 'INR', date)

describe('exact money arithmetic', () => {
  it('parses Indian and international formats exactly and formats lakh grouping', () => {
    expect(parseAmount('1,23,456.78')).toBe(12345678)
    expect(parseAmount('₹ 1,234,567.8')).toBe(123456780)
    expect(parseAmount('Rs. 99')).toBe(9900)
    expect(parseAmount('(500.25)')).toBe(-50025)
    expect(parseAmount('1,200.00 Dr')).toBe(-120000)
    expect(parseAmount('-0.1')).toBe(-10)
    expect(() => parseAmount('1.234')).toThrow('decimal places')
    expect(() => parseAmount('12abc')).toThrow('not a valid amount')
    expect(parseAmount('1.230')).toBe(123)
    expect(format(12345678)).toBe('₹1,23,456.78')
    expect(format(100_00_000_00)).toBe('₹1,00,00,000.00')
    expect(format(-5)).toBe('−₹0.05')
    expect(format(123456789, 'USD')).toBe('$1,234,567.89')
    expect(format(1234, 'JPY')).toBe('¥1,234')
    expect(plain(-120000)).toBe('-1200.00')
    // 0.1 + 0.2 style errors cannot occur with minor units.
    expect(add(10, 20)).toBe(30)
    expect(() => add(Number.MAX_SAFE_INTEGER, 1)).toThrow('exact range')
    expect(() => add(1.5)).toThrow('whole number')
  })
  it('handles fractional units, valuations and recorded conversions with BigInt decimals', () => {
    expect(decimalText(decimal('0.1') + decimal('0.2'))).toBe('0.3')
    expect(valueOf('123.456', '45.6789')).toBe(563933) // 5,639.3343 → ₹5,639.33
    expect(share(100000, '1', '3')).toBe(33333)
    expect(convert(10000, 'USD', 'INR', '83.25')).toBe(832500)
    expect(() => decimal('1.123456789')).toThrow('8 places')
  })
  it('places dates in Indian financial years', () => {
    expect(financialYear('2027-03-31')).toBe('FY2026-27')
    expect(financialYear('2027-04-01')).toBe('FY2027-28')
    expect(financialYearRange('FY2099-00')).toEqual({ from: '2099-04-01', to: '2100-03-31' })
  })
})

describe('ledger semantics', () => {
  it('keeps transfers and card repayments out of income and spending', async () => {
    await seed()
    await post('2027-01-01', compose.opening('bank', 'INR', rupees(100000), false))
    await post('2027-01-05', compose.expense('card', 'INR', [{ categoryId: 'cat-food', amount: rupees(1200) }]))
    await post('2027-01-20', compose.transfer('bank', 'card', 'INR', rupees(1200)))
    await post('2027-01-21', compose.transfer('bank', 'wallet', 'INR', rupees(500)))
    const s = (await summarize(db, '2027-01', '2027-01')).get('INR')!
    expect(s.expenses).toBe(rupees(1200))
    expect(s.income).toBe(0)
    expect(await book('card')).toBe(0)
    expect(await book('bank')).toBe(rupees(100000 - 1200 - 500))
    expect(await book('wallet')).toBe(rupees(500))
    const p = await position(db, '2027-01-31')
    expect(p.totals.get('INR')).toMatchObject({ assets: rupees(98800), liabilities: 0, net: rupees(98800), liquid: rupees(98800) })
  })
  it('splits expenses, refunds them and reverses mistakes without deleting history', async () => {
    await seed()
    await post('2027-01-01', compose.opening('bank', 'INR', rupees(10000), false))
    const split = await post('2027-01-02', compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: rupees(800) }, { categoryId: 'cat-personal', amount: rupees(200) }]), { payee: 'Fictional Mart' })
    expect(split.postings).toHaveLength(3)
    await post('2027-01-03', compose.refund('bank', 'INR', [{ categoryId: 'cat-groceries', amount: rupees(100) }]))
    const wrong = await post('2027-01-04', compose.expense('bank', 'INR', [{ categoryId: 'cat-travel', amount: rupees(999) }]))
    const undo = await saveTransaction(db, reversal(wrong, '2027-01-05'))
    expect(undo.reverses).toBe(wrong.id)
    await expect(saveTransaction(db, reversal(wrong, '2027-01-06'))).rejects.toThrow('already been reversed')
    await expect(setVoid(db, wrong.id, wrong.updated, true)).rejects.toThrow('Void its reversal first')
    const s = (await summarize(db, '2027-01', '2027-01')).get('INR')!
    expect(s.byCategory.get('cat-groceries')).toBe(rupees(700))
    expect(s.byCategory.get('cat-travel') ?? 0).toBe(0)
    expect(await book('bank')).toBe(rupees(10000 - 1000 + 100))
    await expect(saveTransaction(db, { ...reversal(split, '2027-01-07'), postings: reversal(split, '2027-01-07').postings.slice(1).concat({ ...split.postings[0], id: 'x', amount: 1 }) })).rejects.toThrow()
  })
  it('separates loan principal from interest and investments from consumption', async () => {
    await seed()
    await post('2027-01-01', compose.loanReceived('loan', 'bank', 'INR', rupees(500000)))
    await post('2027-02-01', compose.repayment('bank', 'loan', 'INR', rupees(9000), rupees(4000), rupees(50)))
    await post('2027-02-02', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: rupees(10000), holdingId: 'index', units: '100.125' }))
    await post('2027-03-02', compose.sale({ from: 'funds', to: 'bank', currency: 'INR', proceeds: rupees(6000), cost: rupees(5000), holdingId: 'index', units: '50.0625', fees: rupees(10) }))
    expect(await book('loan')).toBe(-rupees(491000))
    const feb = (await summarize(db, '2027-02', '2027-02')).get('INR')!
    expect(feb.expenses).toBe(rupees(4050)) // interest and fee only; principal and investment are not spending
    expect(feb.byCategory.get(systemCategory.interestPaid)).toBe(rupees(4000))
    expect(feb.contributions).toBe(rupees(10000))
    const mar = (await summarize(db, '2027-03', '2027-03')).get('INR')!
    expect(mar.income).toBe(0) // realized gains are reported separately from income
    const pos = await position(db, '2027-03-31')
    const h = pos.accounts.find((a) => a.account.id === 'funds')!.holdings[0]
    expect(h).toMatchObject({ units: '50.0625', cost: rupees(5000), realized: rupees(1000), valued: false })
    expect(pos.totals.get('INR')!.liabilities).toBe(rupees(491000))
    // Rule enforcement
    await expect(post('2027-03-03', { type: 'Expense', postings: compose.transfer('bank', 'wallet', 'INR', 100).postings })).rejects.toThrow('expense categories')
    await expect(post('2027-03-03', { type: 'Loan repayment', postings: compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: 100 }]).postings })).rejects.toThrow('principal')
  })
  it('refuses unbalanced, mixed-currency and secret-bearing input', async () => {
    await seed()
    await account('usd', 'Savings account', { currency: 'USD' })
    const bad = { ...blankTransaction('2027-01-01'), postings: [{ id: 'a', accountId: 'bank', amount: 100, currency: 'INR' }, { id: 'b', categoryId: 'cat-food', amount: -99, currency: 'INR' }] }
    await expect(saveTransaction(db, bad)).rejects.toThrow('balance')
    await expect(post('2027-01-02', { type: 'Transfer', postings: [{ id: 'a', accountId: 'bank', amount: -100, currency: 'INR' }, { id: 'b', accountId: 'usd', amount: 100, currency: 'INR' }] })).rejects.toThrow('currency')
    await expect(post('2027-01-02', { type: 'Transfer', postings: [...compose.conversion({ accountId: 'bank', currency: 'INR', amount: 8325 }, { accountId: 'usd', currency: 'USD', amount: 100 }, '83.25').postings] })).rejects.toThrow('currency conversion')
    const fx = await post('2027-01-02', compose.conversion({ accountId: 'bank', currency: 'INR', amount: 8325 }, { accountId: 'usd', currency: 'USD', amount: 100 }, '83.25'))
    expect(balanced(fx.postings)).toBe(true)
    const p = await position(db, '2027-01-31')
    expect([...p.totals.keys()].sort()).toEqual(['INR', 'USD']) // never summed across currencies
    await expect(account('leak', 'Credit card', { mask: '4111111111111111' })).rejects.toThrow('last four')
  })
  it('keeps backdated corrections, history and reconciliation exact', async () => {
    await seed()
    await post('2027-01-01', compose.opening('bank', 'INR', rupees(1000), false))
    const tea = await post('2027-03-10', compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: rupees(20) }]))
    // Backdate and correct the amount; reports move with the effective date.
    const fixed = await saveTransaction(db, { ...tea, ...compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: rupees(25) }]), date: '2027-02-10' }, tea.updated)
    expect(fixed.history).toHaveLength(1)
    expect(fixed.revision).toBe(1)
    expect(fixed.created).toBe(tea.created)
    await expect(saveTransaction(db, { ...fixed }, tea.updated)).rejects.toThrow('changed elsewhere')
    expect((await summarize(db, '2027-03', '2027-03')).get('INR')?.expenses ?? 0).toBe(0)
    expect((await summarize(db, '2027-02', '2027-02')).get('INR')!.expenses).toBe(rupees(25))
    expect(await book('bank', '2027-02-09')).toBe(rupees(1000))
    expect(await book('bank', '2027-02-10')).toBe(rupees(975))
    const result = await reconcile(db, 'bank', '2027-02-28', rupees(970), true)
    expect(result.difference).toBe(-rupees(5))
    expect(await book('bank', '2027-02-28')).toBe(rupees(970))
    const card = await reconcile(db, 'card', '2027-02-28', 0, false)
    expect(card.difference).toBe(0)
    expect((await db.rows('moneyAccounts').get('bank'))!.reconciliations).toHaveLength(1)
    // Void, then delete only once nothing refers to it.
    const current = (await db.rows('moneyTransactions').get(fixed.id))!
    await expect(deleteVoided(db, current.id)).rejects.toThrow('Void')
    await setVoid(db, current.id, current.updated, true)
    expect(await book('bank', '2027-02-28')).toBe(rupees(995)) // voided spending no longer counts; the ₹5 adjustment remains
    await deleteVoided(db, current.id)
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('invariants', () => {
  it('rollups always equal a recomputation and every transaction balances (randomized)', async () => {
    await seed()
    let seedValue = 42
    const random = () => (seedValue = (seedValue * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
    const pick = <T,>(xs: T[]) => xs[Math.floor(random() * xs.length)]
    const ids: string[] = []
    for (let i = 0; i < 160; i++) {
      const amount = 1 + Math.floor(random() * 5_000_000)
      const date = '2026-' + String(1 + Math.floor(random() * 12)).padStart(2, '0') + '-' + String(1 + Math.floor(random() * 28)).padStart(2, '0')
      const roll = random()
      if (ids.length && roll < 0.15) {
        const id = pick(ids), row = (await db.rows('moneyTransactions').get(id))!
        if (random() < 0.5) await setVoid(db, id, row.updated, row.status === 'Posted').catch(() => undefined)
        else await saveTransaction(db, { ...row, date }, row.updated).catch(() => undefined)
        continue
      }
      const c = roll < 0.45 ? compose.expense(pick(['bank', 'card', 'wallet']), 'INR', [{ categoryId: pick(['cat-food', 'cat-rent', 'cat-travel']), amount }])
        : roll < 0.65 ? compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount }])
          : roll < 0.85 ? compose.transfer('bank', pick(['card', 'wallet', 'funds']), 'INR', amount)
            : compose.repayment('bank', 'loan', 'INR', amount, Math.floor(amount / 10))
      ids.push((await post(date, c)).id)
    }
    expect(await verifyRollups(db)).toBe(true)
    const rows = await db.rows('moneyTransactions').toArray()
    expect(rows.every((t) => balanced(t.postings))).toBe(true)
    // Assets − liabilities equals equity: the sum over every account equals minus the sum over categories.
    const books = new Map<string, number>()
    for (const t of rows) if (t.status === 'Posted') for (const p of t.postings) books.set(p.accountId ? 'a' : 'c', add(books.get(p.accountId ? 'a' : 'c') ?? 0, p.amount))
    expect(add(books.get('a') ?? 0, books.get('c') ?? 0)).toBe(0)
    // Point-in-time balances from rollups agree with brute force for an arbitrary date.
    const brute = add(0, ...rows.filter((t) => t.status === 'Posted' && t.date <= '2026-07-14').flatMap((t) => t.postings.filter((p) => p.accountId === 'bank').map((p) => p.amount)))
    expect(await book('bank', '2026-07-14')).toBe(brute)
    await db.moneyRollups.clear()
    expect(await verifyRollups(db)).toBe(false)
    await rebuildRollups(db)
    expect(await verifyRollups(db)).toBe(true)
  })
})

describe('valuations, wealth and planning', () => {
  it('uses only documented valuations and never back-fills historical prices', async () => {
    await seed()
    await post('2026-01-10', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: rupees(100000), holdingId: 'index', units: '1000' }))
    expect((await position(db, '2026-06-30')).accounts.find((a) => a.account.id === 'funds')).toMatchObject({ basis: 'Book balance', value: rupees(100000) })
    await saveRecord(db, 'moneyValuations', { ...stamp('v1'), date: '2026-06-30', accountId: 'funds', holdingId: 'index', value: rupees(112000), currency: 'INR', price: '112', source: 'Fictional statement' })
    await post('2026-07-10', compose.purchase({ from: 'bank', to: 'funds', currency: 'INR', amount: rupees(10000), holdingId: 'index', units: '90' }))
    const before = (await position(db, '2026-05-31')).accounts.find((a) => a.account.id === 'funds')!
    expect(before.value).toBe(rupees(100000)) // the later valuation is not applied backwards
    const after = (await position(db, '2026-07-31')).accounts.find((a) => a.account.id === 'funds')!
    expect(after).toMatchObject({ basis: 'Holding valuations', value: rupees(122000) })
    expect(after.holdings[0]).toMatchObject({ units: '1090', cost: rupees(110000), latest: { date: '2026-06-30', source: 'Fictional statement' } })
    await expect(saveRecord(db, 'moneyValuations', { ...stamp('v2'), date: '2026-06-30', accountId: 'loan', value: 1, currency: 'INR', source: 'x' })).rejects.toThrow('Liabilities')
    const flows = await flowsFor(db, { accountId: 'funds', holdingId: 'index' }, '2026-07-31', after.holdings[0].value)
    const r = xirr(flows)
    expect(r.status).toBe('ok')
    if (r.status === 'ok') expect(r.rate).toBeGreaterThan(0.1)
    expect(xirr([{ date: '2026-01-01', amount: -100 }])).toMatchObject({ status: 'insufficient' })
    expect(xirr([{ date: '2020-01-01', amount: -100 }, { date: '2021-01-01', amount: 230 }, { date: '2022-01-01', amount: -132 }])).toMatchObject({ status: 'ambiguous' })
    const series = await netWorthSeries(db, '2026-01', '2026-07')
    expect(series.map((s) => s.totals.get('INR')!.net)).toEqual([0, 0, 0, 0, 0, rupees(12000), rupees(12000)])
    const net = (month: string, n: number) => ({ month, totals: new Map([['INR', { assets: n, liabilities: 0, net: n, liquid: 0, investments: 0, cost: 0 }]]) })
    expect(milestones([net('2026-05', rupees(100000) - 1), net('2026-06', rupees(100000)), net('2026-07', rupees(90000))]).map((m) => m.month)).toEqual(['2026-06', undefined, undefined])
  })
  it('projects hypothetical growth, loans, recurring expectations and budgets honestly', async () => {
    // The illustrative MoneyOS prototype: ₹50,000/month, 10% effective annual return, 10 years.
    expect(project({ start: 0, monthly: 50000, annualReturn: 10, years: 10 }).at(-1)).toMatchObject({ contributed: 6000000, value: 9993193 })
    expect(independence({ corpus: 0, monthly: 100000, annualReturn: 10, annualExpenses: 1200000, inflation: 6, withdrawal: 4 })?.year).toBeGreaterThan(10)
    const schedule = amortize(rupees(500000), '9.5', 60, '2027-01-01')
    expect(add(...schedule.map((r) => r.principal))).toBe(rupees(500000))
    expect(schedule.at(-1)!.balance).toBe(0)
    expect(schedule[0].interest).toBe(395833)
    await seed()
    const rule = await saveRecord(db, 'moneyRecurring', { ...stamp('rent'), title: 'Fictional rent', kind: 'Bill', direction: 'Outgoing', amount: rupees(20000), currency: 'INR', accountId: 'bank', categoryId: 'cat-rent', cadence: 'Monthly', start: '2027-01-31', active: true, skipped: ['2027-03-31'] })
    expect(occurrences(rule, '2027-01-01', '2027-05-31')).toEqual(['2027-01-31', '2027-02-28', '2027-04-30', '2027-05-31'])
    expect(await db.rows('moneyTransactions').count()).toBe(0) // schedules never invent transactions
    await saveRecord(db, 'moneyBudgets', { ...stamp('b1'), period: '2027-01', currency: 'INR', lines: [{ categoryId: 'cat-food', planned: rupees(5000), rollover: false }] })
    await expect(saveRecord(db, 'moneyBudgets', { ...stamp('b2'), period: '2027-01', currency: 'INR', lines: [] })).rejects.toThrow('already exists')
    await expect(saveRecord(db, 'moneyBudgets', { ...stamp('b3'), period: '2027-02', currency: 'INR', lines: [{ categoryId: 'cat-salary', planned: 1, rollover: false }] })).rejects.toThrow('expense categories')
    expect(savingsRate({ income: 0, expenses: 10 })).toBeUndefined()
  })
  it('prints the year that Reports shows: financial or calendar, with milestones crossed in it', async () => {
    await seed()
    // Income ₹60,000 in March 2027 (FY2026-27) and ₹50,000 in April 2027 (FY2027-28); ₹4,000 spent in January 2028.
    await post('2027-03-31', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: rupees(60000) }]))
    await post('2027-04-01', compose.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: rupees(50000) }]))
    await post('2028-01-10', compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: rupees(4000) }]))
    const today = '2028-06-01'
    const fy = chroniclePeriod('FY2027-28', today)
    expect(fy).toEqual({ label: 'FY2027-28', from: '2027-04-01', to: '2028-03-31', financial: true })
    const book = await chronicle(db, fy, today)
    expect(book.summary).toMatchObject({ income: rupees(50000), expenses: rupees(4000) })
    expect(book.records).toBe(2)
    expect(book.net?.net).toBe(rupees(106000))
    // Net worth passed ₹1,00,000 in April 2027: crossed in FY2027-28, and not crossed again in calendar 2028.
    expect(book.reached.map((m) => m.month)).toEqual(['2027-04'])
    const calendar = await chronicle(db, chroniclePeriod('2027', today), today)
    expect(calendar.summary).toMatchObject({ income: rupees(110000), expenses: 0 })
    expect(calendar.records).toBe(2)
    expect((await chronicle(db, chroniclePeriod('2028', today), today)).reached).toEqual([])
    // A label whose years do not follow each other is not a financial year.
    expect(chroniclePeriod('FY2027-30', today)).toMatchObject({ label: '2028', financial: false })
  })
  it('prevents the same balance funding two goals', async () => {
    await seed()
    await post('2026-01-01', compose.opening('bank', 'INR', rupees(1000), false))
    const goal = (id: string, amount: number) => ({ ...stamp(id), title: id, template: 'Travel', target: rupees(5000), currency: 'INR', priority: 2, status: 'Active', accountIds: [], allocations: [{ id: id + 'a', date: '2027-01-02', accountId: 'bank', amount }] })
    await saveRecord(db, 'moneyGoals', goal('trip', rupees(700)))
    await expect(saveRecord(db, 'moneyGoals', goal('bike', rupees(400)))).rejects.toThrow('only one goal')
    await saveRecord(db, 'moneyGoals', goal('bike', rupees(300)))
  })
})

describe('paging, privacy and durability', () => {
  it('pages, filters and searches with bounded reads', async () => {
    await seed()
    for (let i = 0; i < 130; i++) await post('2027-01-' + String(1 + (i % 28)).padStart(2, '0'), compose.expense('bank', 'INR', [{ categoryId: i % 2 ? 'cat-food' : 'cat-travel', amount: 100 + i }]), { payee: i % 10 ? 'Fictional Cafe ' + i : 'Fictional Railway' })
    const first = await page(db, {}, undefined, 50)
    expect(first.items).toHaveLength(50)
    const second = await page(db, {}, first.next, 50)
    expect(new Set([...first.items, ...second.items].map((t) => t.id)).size).toBe(100)
    expect(first.items[0].date >= second.items[0].date).toBe(true)
    expect((await page(db, { query: 'railway' }, undefined, 50)).items).toHaveLength(13)
    expect((await page(db, { query: 'cafe 1' }, undefined, 200)).items.length).toBeGreaterThan(0)
    expect((await page(db, { categoryId: 'cat-travel', accountId: 'bank' }, undefined, 500)).items).toHaveLength(65)
    expect((await page(db, { from: '2027-01-27', to: '2027-01-28' }, undefined, 500)).items).toHaveLength(8)
  })
  it('round-trips ZIP v17, rebuilds rollups on restore and rejects broken relationships', async () => {
    await seed()
    await post('2027-01-01', compose.opening('bank', 'INR', rupees(1000), false))
    await post('2027-01-02', compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: rupees(10) }]))
    await saveRecord(db, 'moneyJournal', { ...stamp('first'), kind: 'First salary', date: '2027-07-31', title: 'Fictional first salary', body: 'Private reflection' })
    const backup = await readBackup(await makeBackup(db, time))
    expect(backup.version).toBe(28)
    await restore(demo, backup, 'replace')
    expect(await verifyRollups(demo)).toBe(true)
    expect(await bookOf(demo, 'bank', 'INR', '2027-12-31')).toBe(rupees(990))
    expect(await demo.rows('moneyJournal').get('first')).toMatchObject({ body: 'Private reflection' })
    const broken = structuredClone(backup.data)
    broken.moneyTransactions[1].postings[1].categoryId = 'missing'
    expect(() => validateData(broken)).toThrow('MoneyOS')
    // Restoring merges into the demo workspace without touching the personal one.
    await restore(demo, backup, 'merge')
    expect(await demo.rows('moneyTransactions').count()).toBe(2)
    expect(await verifyRollups(db)).toBe(true)
  })
  it('seeds categories once and never creates transactions on its own', async () => {
    await ensureCategories(db)
    await db.rows('moneyCategories').delete('cat-gifts')
    await db.transaction('rw', db.tables, () => ensureCategories(db))
    expect(await db.rows('moneyCategories').get('cat-gifts')).toBeUndefined()
    expect(await db.rows('moneyTransactions').count()).toBe(0)
    await seed()
    const t = await post('2027-01-02', compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: 1 }]))
    await removeTransactions(db, [t.id])
    expect(await db.moneyRollups.count()).toBe(0)
  })

  it('commits and undoes a 600-row statement batch atomically, reading only same-day rows', async () => {
    await account('bank', 'Savings account')
    // Older history on other dates must not be needed to preview or commit the batch.
    for (let i = 0; i < 40; i++) await post('2026-0' + ((i % 9) + 1) + '-1' + (i % 9), compose.expense('bank', 'INR', [{ categoryId: 'cat-food', amount: 100 + i }]))
    const rows = Array.from({ length: 600 }, (_, i) => ({ ...blankTransaction('2026-11-' + String((i % 28) + 1).padStart(2, '0')), ...compose.expense('bank', 'INR', [{ categoryId: 'cat-groceries', amount: 1000 + i }]), payee: 'Fictional row ' + i, tags: ['statement'] }))
    const plan = await preview(db, 'moneyTransactions', rows)
    expect(plan.filter((d) => d.action === 'Add')).toHaveLength(600)
    const result = await commit(db, 'moneyTransactions', plan)
    expect(result.added).toBe(600)
    expect(await bookOf(db, 'bank', 'INR', '2026-12-31')).toBe(-(40 * 100 + 780) - (600 * 1000 + 179700))
    expect(await verifyRollups(db)).toBe(true)
    // The same statement again is flagged rather than duplicated.
    const again = await preview(db, 'moneyTransactions', rows.map((r) => ({ ...r, id: r.id + '-again' })))
    expect(again.every((d) => d.action === 'Skip')).toBe(true)
    await undo(db, result.id)
    expect(await db.rows('moneyTransactions').count()).toBe(40)
    expect(await verifyRollups(db)).toBe(true)
  })
})
