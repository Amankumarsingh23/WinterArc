import type { Row, WinterDB } from '../../core/database'
import { add, addMonths, decimal, decimalText, financialYear, financialYearRange, lastDay, monthOf, months, negate } from '../../core/money'
import { isLiability, liquidKinds, investmentKinds, type Transaction } from '../../core/money-schema'
import { bookOf, booksAt, type Account, type Books, type Holding, type Valuation } from './ledger'
import { rollupsOf } from '../../core/money-rollups'
import type { Rollup } from '../../core/money-schema'

// ---- Positions and net worth ----------------------------------------------------------------
export type Basis = 'Book balance' | 'Valuation' | 'Valuation + later activity' | 'Holding valuations'
export type HoldingPosition = { holding: Holding; units: string; cost: number; value: number; valued: boolean; latest?: Valuation; realized: number; income: number }
export type AccountPosition = { account: Account; book: number; value: number; basis: Basis; latest?: Valuation; holdings: HoldingPosition[] }
export type Totals = { assets: number; liabilities: number; net: number; liquid: number; investments: number; cost: number }
export type Position = { date: string; accounts: AccountPosition[]; totals: Map<string, Totals>; recorded: boolean }

const get = (books: Books, subject: string, currency: string) => books.get(subject)?.get(currency) ?? 0
function latestBy(rows: Valuation[], key: (v: Valuation) => string, date: string) {
  const out = new Map<string, Valuation>()
  for (const v of rows) {
    if (v.date > date) continue
    const k = key(v), old = out.get(k)
    if (!old || v.date > old.date || (v.date === old.date && v.updated > old.updated)) out.set(k, v)
  }
  return out
}
type Inputs = { accounts: Account[]; holdings: Holding[]; valuations: Valuation[]; valuationBooks: Map<string, number> }
async function inputs(db: WinterDB, date: string): Promise<Inputs> {
  const [accounts, holdings, valuations] = await Promise.all([db.rows('moneyAccounts').toArray(), db.rows('moneyHoldings').toArray(), db.rows('moneyValuations').where('date').belowOrEqual(date).toArray()])
  const currency = new Map(accounts.map((a) => [a.id, a.currency]))
  const valuationBooks = new Map<string, number>()
  // Book value at each valuation date lets later activity be added on top of the documented value.
  for (const v of valuations) valuationBooks.set(v.id, await bookOf(db, v.holdingId ? 'h:' + v.holdingId : v.accountId, currency.get(v.accountId) ?? v.currency, v.date))
  return { accounts, holdings, valuations, valuationBooks }
}
function assemble(date: string, books: Books, input: Inputs, details: Map<string, { units: string; realized: number; income: number }>, archived: boolean) {
  const byHolding = latestBy(input.valuations.filter((v) => v.holdingId), (v) => v.holdingId!, date)
  const byAccount = latestBy(input.valuations.filter((v) => !v.holdingId), (v) => v.accountId, date)
  const totals = new Map<string, Totals>()
  const accounts: AccountPosition[] = []
  for (const account of input.accounts) {
    const c = account.currency
    const book = get(books, account.id, c)
    const hp: HoldingPosition[] = input.holdings.filter((h) => h.accountId === account.id).map((h) => {
      const cost = get(books, 'h:' + h.id, c), latest = byHolding.get(h.id)
      const value = latest ? add(latest.value, cost, negate(input.valuationBooks.get(latest.id) ?? 0)) : cost
      return { holding: h, cost, value, valued: Boolean(latest), latest, ...(details.get(h.id) ?? { units: '0', realized: 0, income: 0 }) }
    })
    let value = book, basis: Basis = 'Book balance', latest: Valuation | undefined
    if (hp.some((h) => h.valued)) {
      basis = 'Holding valuations'
      value = add(book, ...hp.map((h) => add(h.value, negate(h.cost))))
    } else if ((latest = byAccount.get(account.id))) {
      const since = add(book, negate(input.valuationBooks.get(latest.id) ?? 0))
      value = add(latest.value, since)
      basis = since ? 'Valuation + later activity' : 'Valuation'
    }
    const active = books.has(account.id) || Boolean(latest) || hp.some((h) => h.valued)
    if (!active && ((account.archived && !archived) || (account.opened && account.opened > date))) continue
    accounts.push({ account, book, value, basis, latest, holdings: hp })
    const t = totals.get(c) ?? { assets: 0, liabilities: 0, net: 0, liquid: 0, investments: 0, cost: 0 }
    if (isLiability(account.kind)) t.liabilities = add(t.liabilities, negate(book))
    else {
      t.assets = add(t.assets, value)
      if (liquidKinds.includes(account.kind)) t.liquid = add(t.liquid, value)
      if (investmentKinds.includes(account.kind)) { t.investments = add(t.investments, value); t.cost = add(t.cost, book) }
    }
    t.net = add(t.assets, negate(t.liabilities))
    totals.set(c, t)
  }
  return { accounts, totals, recorded: books.size > 0 || byAccount.size > 0 || byHolding.size > 0 }
}
/**
 * Documented position at the end of `date`. Market values come only from dated valuations on or
 * before that date; later activity is added at book value. Without a valuation, assets show at book.
 * Different currencies are never summed.
 */
export async function position(db: WinterDB, date: string, options: { archived?: boolean } = {}): Promise<Position> {
  const [input, books] = await Promise.all([inputs(db, date), booksAt(db, date)])
  return { date, ...assemble(date, books, input, await holdingDetails(db, input.holdings, date), Boolean(options.archived)) }
}
/** Units held, realized gains and attributed income per holding up to `date`. */
async function holdingDetails(db: WinterDB, holdings: Holding[], date: string) {
  const out = new Map<string, { units: string; realized: number; income: number }>()
  const roles = new Map((await db.rows('moneyCategories').toArray()).map((c) => [c.id, c.role]))
  for (const h of holdings) {
    let units = 0n, realized = 0, income = 0
    await db.rows('moneyTransactions').where('holdings').equals(h.id).each((t) => {
      if (t.status !== 'Posted' || t.date > date) return
      for (const p of t.postings) {
        if (p.holdingId !== h.id) continue
        if (p.units && p.accountId) units += decimal(p.units)
        const role = p.categoryId && roles.get(p.categoryId)
        if (role === 'realized-gain') realized = add(realized, negate(p.amount))
        if (role === 'dividend' || role === 'interest-earned') income = add(income, negate(p.amount))
      }
    })
    out.set(h.id, { units: decimalText(units), realized, income })
  }
  return out
}
/** Month-end net worth per currency in one pass over cumulative rollups and documented valuations. */
export async function netWorthSeries(db: WinterDB, from: string, to: string) {
  const input = await inputs(db, to)
  const rollups = await db.moneyRollups.where('month').belowOrEqual(monthOf(to)).toArray()
  rollups.sort((a, b) => a.month.localeCompare(b.month))
  const books: Books = new Map()
  const out: { month: string; totals: Map<string, Totals> }[] = []
  let i = 0
  for (const month of months(from, to)) {
    while (i < rollups.length && rollups[i].month <= month) {
      const r = rollups[i++]
      const row = books.get(r.subject) ?? new Map<string, number>()
      row.set(r.currency, add(row.get(r.currency) ?? 0, r.sum))
      books.set(r.subject, row)
    }
    out.push({ month, totals: assemble(lastDay(month), books, input, new Map(), true).totals })
  }
  return out
}

// ---- Period summaries from rollups -------------------------------------------------------
export type Summary = { income: number; expenses: number; byCategory: Map<string, number>; byIncome: Map<string, number>; contributions: number; count: number }
/** Income, spending and investment additions for whole months in [fromMonth, toMonth], per currency. */
export async function summarize(db: WinterDB, fromMonth: string, toMonth: string) {
  return classify(db, await db.moneyRollups.where('month').between(fromMonth, toMonth, true, true).toArray())
}
/**
 * The same summary for individual days in [from, to], computed from that range's posted
 * transactions with the rollup arithmetic used everywhere else in MoneyOS. Used by the Day Machine
 * only after an explicit local reveal; it reads the indexed date range, never the whole ledger.
 */
export async function summarizeDays(db: WinterDB, from: string, to: string) {
  return classify(db, rollupsOf(await db.rows('moneyTransactions').where('date').between(from, to, true, true).toArray()))
}
async function classify(db: WinterDB, rollups: Rollup[]) {
  const [categories, accounts] = await Promise.all([db.rows('moneyCategories').toArray(), db.rows('moneyAccounts').toArray()])
  const kind = new Map(categories.map((c) => [c.id, c])), account = new Map(accounts.map((a) => [a.id, a]))
  const out = new Map<string, Summary>()
  const at = (c: string) => out.get(c) ?? (out.set(c, { income: 0, expenses: 0, byCategory: new Map(), byIncome: new Map(), contributions: 0, count: 0 }), out.get(c)!)
  for (const r of rollups) {
    const s = at(r.currency)
    if (r.subject.startsWith('c:')) {
      const c = kind.get(r.subject.slice(2))
      if (c?.kind === 'expense') { s.expenses = add(s.expenses, r.sum); s.byCategory.set(c.id, add(s.byCategory.get(c.id) ?? 0, r.sum)) }
      if (c?.kind === 'income' && c.role !== 'realized-gain') { s.income = add(s.income, negate(r.sum)); s.byIncome.set(c.id, add(s.byIncome.get(c.id) ?? 0, negate(r.sum))) }
    } else if (!r.subject.startsWith('h:')) {
      const a = account.get(r.subject)
      if (a && investmentKinds.includes(a.kind)) s.contributions = add(s.contributions, r.sum)
      s.count += r.count
    }
  }
  return out
}
export const savingsRate = (s: Pick<Summary, 'income' | 'expenses'>) => (s.income > 0 ? (s.income - s.expenses) / s.income : undefined)

// ---- XIRR -----------------------------------------------------------------------------
export type Flow = { date: string; amount: number }
export type Xirr = { status: 'ok'; rate: number } | { status: 'insufficient' | 'ambiguous' | 'no-convergence'; reason: string }
/**
 * Annualized internal rate of return. Returns a reason instead of a number when flows lack both
 * directions, when several sign changes could admit multiple rates, or when no root is found.
 */
export function xirr(flows: Flow[]): Xirr {
  const rows = flows.filter((f) => f.amount !== 0).sort((a, b) => a.date.localeCompare(b.date))
  if (!rows.some((f) => f.amount < 0) || !rows.some((f) => f.amount > 0)) return { status: 'insufficient', reason: 'Needs at least one contribution and one documented value or withdrawal.' }
  if (Date.parse(rows.at(-1)!.date) - Date.parse(rows[0].date) < 86400000 * 7) return { status: 'insufficient', reason: 'The cash flows span less than a week.' }
  let changes = 0
  for (let i = 1; i < rows.length; i++) if (Math.sign(rows[i].amount) !== Math.sign(rows[i - 1].amount)) changes++
  if (changes > 1) return { status: 'ambiguous', reason: 'Money moved in and out more than once, so several rates can fit these flows.' }
  const t0 = Date.parse(rows[0].date)
  const years = rows.map((f) => (Date.parse(f.date) - t0) / (365 * 86400000))
  const npv = (r: number) => rows.reduce((s, f, i) => s + f.amount / Math.pow(1 + r, years[i]), 0)
  let lo = -0.9999, hi = 10
  let flo = npv(lo), fhi = npv(hi)
  if (Math.sign(flo) === Math.sign(fhi)) return { status: 'no-convergence', reason: 'No rate between −99.99% and 1,000% fits these flows.' }
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid)
    if (Math.abs(fm) < 1e-7 || hi - lo < 1e-10) return { status: 'ok', rate: mid }
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm } else { hi = mid; fhi = fm }
  }
  void fhi
  return { status: 'no-convergence', reason: 'The calculation did not converge.' }
}
/** Investor cash flows for a holding (attributed postings) or an account (other-account legs). */
export async function flowsFor(db: WinterDB, subject: { holdingId?: string; accountId: string }, date: string, terminal: number) {
  const rows: Transaction[] = subject.holdingId
    ? await db.rows('moneyTransactions').where('holdings').equals(subject.holdingId).toArray()
    : await db.rows('moneyTransactions').where('accountDays').between(subject.accountId + '|', subject.accountId + '|' + date + '|￿').toArray()
  const flows: Flow[] = []
  for (const t of rows) {
    if (t.status !== 'Posted' || t.date > date) continue
    const amount = subject.holdingId
      ? negate(add(0, ...t.postings.filter((p) => p.holdingId === subject.holdingId).map((p) => p.amount)))
      : add(0, ...t.postings.filter((p) => p.accountId && p.accountId !== subject.accountId).map((p) => p.amount))
    if (amount) flows.push({ date: t.date, amount })
  }
  if (terminal) flows.push({ date, amount: terminal })
  return flows
}

// ---- Loans --------------------------------------------------------------------------------
export type Installment = { n: number; month: string; payment: number; interest: number; principal: number; balance: number }
/** Reducing-balance schedule in exact minor units. The final instalment absorbs rounding. */
export function amortize(principal: number, annualRate: string, count: number, start: string, payment?: number): Installment[] {
  if (principal <= 0 || count < 1 || count > 600) throw Error('Enter a positive principal and up to 600 instalments.')
  const r = Number(decimal(annualRate)) / 1e8 / 1200
  const emi = payment ?? Math.round(r ? (principal * r) / (1 - Math.pow(1 + r, -count)) : principal / count)
  const rows: Installment[] = []
  let balance = principal
  for (let n = 1; n <= count && balance > 0; n++) {
    const interest = Math.round(balance * r)
    let principalPart = emi - interest
    if (n === count || principalPart >= balance) principalPart = balance
    if (principalPart <= 0) throw Error('The payment does not cover the interest.')
    balance = add(balance, negate(principalPart))
    rows.push({ n, month: addMonths(monthOf(start), n - 1), payment: add(principalPart, interest), interest, principal: principalPart, balance })
  }
  return rows
}

// ---- Hypothetical projections (floating point, clearly labelled, never authoritative) --------
export type Projection = { year: number; contributed: number; value: number; real: number }
/** Rejects inputs that would make a hypothetical calculation meaningless (NaN, infinities, impossible rates). */
function assumptions(values: Record<string, number | undefined>, rates: string[] = []) {
  for (const [name, v] of Object.entries(values)) {
    if (v === undefined) continue
    if (!Number.isFinite(v)) throw Error('Enter a number for ' + name + '.')
    if (rates.includes(name) ? v <= -100 : v < 0) throw Error(rates.includes(name) ? 'Use a ' + name + ' above −100%.' : 'Use zero or more for ' + name + '.')
  }
}
/**
 * Hypothetical growth. Contributions are made at the end of each month; the annual return is an
 * effective rate converted to a monthly rate as (1 + r)^(1/12) − 1; an optional step-up raises the
 * monthly contribution once a year. Values are rounded to whole units of the input only for display.
 */
export function project(input: { start: number; monthly: number; annualReturn: number; years: number; inflation?: number; stepUp?: number }) {
  assumptions({ start: input.start, monthly: input.monthly, years: input.years, 'annual return': input.annualReturn, inflation: input.inflation, 'step-up': input.stepUp }, ['annual return', 'inflation', 'step-up'])
  const monthlyRate = Math.pow(1 + input.annualReturn / 100, 1 / 12) - 1
  const rows: Projection[] = []
  let value = input.start, contributed = input.start, monthly = input.monthly
  for (let year = 1; year <= Math.min(input.years, 80); year++) {
    for (let m = 0; m < 12; m++) { value = value * (1 + monthlyRate) + monthly; contributed += monthly }
    rows.push({ year, contributed: Math.round(contributed), value: Math.round(value), real: Math.round(value / Math.pow(1 + (input.inflation ?? 0) / 100, year)) })
    monthly *= 1 + (input.stepUp ?? 0) / 100
  }
  return rows
}
export function futureCost(today: number, inflation: number, years: number) {
  assumptions({ cost: today, years, inflation }, ['inflation'])
  return Math.round(today * Math.pow(1 + inflation / 100, years))
}
/** Years until a corpus reaches annual expenses ÷ withdrawal rate, under stated assumptions. */
export function independence(input: { corpus: number; monthly: number; annualReturn: number; annualExpenses: number; inflation: number; withdrawal: number }) {
  assumptions({ corpus: input.corpus, monthly: input.monthly, 'annual expenses': input.annualExpenses, 'annual return': input.annualReturn, inflation: input.inflation, withdrawal: input.withdrawal }, ['annual return', 'inflation'])
  if (input.withdrawal <= 0 || input.withdrawal > 100) throw Error('Use a withdrawal rate between 0% and 100%.')
  for (let year = 0; year <= 80; year++) {
    const needed = (input.annualExpenses * Math.pow(1 + input.inflation / 100, year)) / (input.withdrawal / 100)
    const have = year ? project({ start: input.corpus, monthly: input.monthly, annualReturn: input.annualReturn, years: year }).at(-1)!.value : input.corpus
    if (have >= needed) return { year, needed: Math.round(needed), have }
  }
  return undefined
}

// ---- Recurring obligations ---------------------------------------------------------------
const step = { Weekly: 0, Monthly: 1, Quarterly: 3, 'Half-yearly': 6, Yearly: 12 } as const
/** Expected dates between from and to. Expected items never become transactions automatically. */
export function occurrences(r: Row<'moneyRecurring'>, from: string, to: string) {
  const out: string[] = []
  const end = r.end && r.end < to ? r.end : to
  const day = Number(r.start.slice(8, 10))
  for (let i = 0; i < 2000; i++) {
    let date: string
    if (r.cadence === 'Weekly') date = new Date(Date.parse(r.start) + i * 7 * 86400000).toISOString().slice(0, 10)
    else {
      const month = addMonths(monthOf(r.start), i * step[r.cadence])
      const last = lastDay(month)
      date = Number(last.slice(8)) < day ? last : month + '-' + String(day).padStart(2, '0')
    }
    if (date > end) break
    if (date >= from && !r.skipped.includes(date)) out.push(date)
  }
  return out
}

// ---- Milestones ------------------------------------------------------------------------
export const thresholds = [{ label: 'The First Lakh', amount: 1_00_000_00 }, { label: 'Ten Lakhs', amount: 10_00_000_00 }, { label: 'The First Crore', amount: 1_00_00_000_00 }]
/** First month-end where documented INR net worth reached each threshold. */
export function milestones(series: { month: string; totals: Map<string, Totals> }[]) {
  return thresholds.map((t) => ({ ...t, month: series.find((s) => (s.totals.get('INR')?.net ?? 0) >= t.amount)?.month }))
}

// ---- The printable Financial Chronicle ------------------------------------------------------
/** The year a Chronicle covers: a financial year (FY2027-28, 1 April to 31 March) or a calendar year. */
export function chroniclePeriod(requested: string, today: string) {
  if (/^FY\d{4}-\d{2}$/.test(requested) && financialYear(requested.slice(2, 6) + '-04-01') === requested)
    return { label: requested, ...financialYearRange(requested), financial: true }
  const year = /^\d{4}$/.test(requested) ? requested : today.slice(0, 4)
  return { label: year, from: year + '-01-01', to: year + '-12-31', financial: false }
}
/** Everything a Chronicle prints, from the same calculations the Reports page uses for that period. */
export async function chronicle(db: WinterDB, { from, to }: { from: string; to: string }, today: string) {
  const end = to > today ? today : to
  const [summary, pos, journal, series, records] = await Promise.all([
    summarize(db, monthOf(from), monthOf(to)), position(db, end), db.rows('moneyJournal').where('date').between(from, to, true, true).toArray(),
    // One month earlier than the year, so a milestone already held before it is not "crossed" in it.
    netWorthSeries(db, addMonths(monthOf(from), -1), monthOf(end)),
    db.rows('moneyTransactions').where('[date+id]').between([from, ''], [to, '\uffff'], true, true).filter((t) => t.status === 'Posted').count(),
  ])
  return { summary: summary.get('INR'), net: pos.totals.get('INR'), journal, reached: milestones(series).filter((m) => m.month && m.month >= monthOf(from)), records }
}
