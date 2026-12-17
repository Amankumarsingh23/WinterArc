import { z } from 'zod'
import { add, currencyCode, decimal, decimalPattern } from './money'

const id = z.string().min(1).max(255)
const short = z.string().trim().min(1).max(240)
const prose = z.string().max(20000).optional()
const day = z.iso.date()
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
export const minor = z.number().int().refine(Number.isSafeInteger, 'Amount exceeds the exact range.')
const nonnegative = minor.refine((v) => v >= 0, 'Use zero or more.')
const currency = z.string().regex(currencyCode, 'Use a three-letter currency code.')
const quantity = z.string().regex(decimalPattern, 'Use a decimal with up to 8 places.')

export const accountKinds = ['Savings account', 'Current account', 'Cash', 'Digital wallet', 'Credit card', 'Brokerage / demat', 'Mutual funds', 'Fixed or recurring deposit', 'Retirement (EPF, PPF, NPS)', 'Loan', 'Property', 'Other asset', 'Other liability'] as const
export type AccountKind = (typeof accountKinds)[number]
export const liabilityKinds: readonly AccountKind[] = ['Credit card', 'Loan', 'Other liability']
export const liquidKinds: readonly AccountKind[] = ['Savings account', 'Current account', 'Cash', 'Digital wallet']
export const investmentKinds: readonly AccountKind[] = ['Brokerage / demat', 'Mutual funds', 'Fixed or recurring deposit', 'Retirement (EPF, PPF, NPS)']
export const valuedKinds: readonly AccountKind[] = [...investmentKinds, 'Property', 'Other asset']
export const isLiability = (kind: AccountKind) => liabilityKinds.includes(kind)

export const categoryKinds = ['expense', 'income', 'equity'] as const
export const roles = ['opening', 'adjustment', 'conversion', 'realized-gain', 'interest-earned', 'dividend', 'interest-paid', 'fee', 'tax'] as const
export type Role = (typeof roles)[number]

export const transactionTypes = ['Expense', 'Income', 'Transfer', 'Refund', 'Reversal', 'Opening balance', 'Balance adjustment', 'Investment purchase', 'Investment sale', 'Loan received', 'Loan repayment', 'Currency conversion'] as const
export type TransactionType = (typeof transactionTypes)[number]
export const holdingKinds = ['Mutual fund / SIP', 'Stock', 'ETF', 'Fixed deposit', 'Recurring deposit', 'PPF', 'EPF', 'VPF', 'NPS', 'Government bond or scheme', 'Gold', 'Property', 'Other'] as const
export const refTables = ['arcs', 'journeys', 'places', 'hobbies', 'creativeProjects', 'books', 'media', 'vitalityEntries', 'brainEntries', 'lifeEntries', 'dreams'] as const
export const componentKinds = ['Fixed pay', 'Variable pay', 'Joining bonus', 'Retention bonus', 'Employer contribution', 'Benefit', 'Employee deduction', 'Tax withholding', 'Reimbursement'] as const
export const ctcKinds: readonly (typeof componentKinds)[number][] = ['Fixed pay', 'Variable pay', 'Joining bonus', 'Retention bonus', 'Employer contribution', 'Benefit']
export const cadences = ['Weekly', 'Monthly', 'Quarterly', 'Half-yearly', 'Yearly'] as const
export const goalTemplates = ['Emergency fund', 'Family support', 'Education', 'Travel', 'Home ownership', 'Major purchase', 'Retirement', 'Other'] as const
export const journalKinds = ['First salary', 'Annual letter', 'Milestone', 'Family commitment', 'Reflection'] as const

export const posting = z.object({
  id,
  accountId: id.optional(),
  categoryId: id.optional(),
  holdingId: id.optional(),
  units: quantity.optional(),
  amount: minor.refine((v) => v !== 0, 'Posting amounts cannot be zero.'),
  currency,
  memo: z.string().max(500).optional(),
}).refine((p) => Boolean(p.accountId) !== Boolean(p.categoryId), 'Each posting needs exactly one account or category.')
  .refine((p) => !p.units || Boolean(p.holdingId), 'Units need a holding.')
export type Posting = z.infer<typeof posting>

const revision = z.object({ at: z.iso.datetime(), date: day, type: z.enum(transactionTypes), payee: z.string().max(240).optional(), postings: z.array(posting) })
const transactionBase = z.object({
  ...stamp,
  date: day,
  type: z.enum(transactionTypes),
  status: z.enum(['Posted', 'Void']),
  payee: z.string().trim().max(240).optional(),
  description: z.string().max(2000).optional(),
  tags: z.array(short).max(30),
  postings: z.array(posting).min(2).max(100),
  rate: z.object({ base: currency, quote: currency, value: quantity }).optional(),
  reverses: id.optional(),
  recurringId: id.optional(),
  occurrence: day.optional(),
  compensationId: id.optional(),
  receipts: z.array(z.string().trim().min(1).max(500)).max(20),
  refs: z.array(z.object({ table: z.enum(refTables), id })).max(20),
  arcId: id.optional(),
  notes: prose,
  revision: z.number().int().nonnegative(),
  history: z.array(revision).max(20),
  // Derived index fields. They are recomputed by derive() and checked for consistency.
  accounts: z.array(id),
  categories: z.array(id),
  holdings: z.array(id),
  accountDays: z.array(z.string()),
  terms: z.array(z.string()),
})
export type Transaction = z.infer<typeof transactionBase>

/** Search terms derived from payee, description and tags (lower case, prefix-searchable). */
export function terms(t: Pick<Transaction, 'payee' | 'description' | 'tags'>) {
  const words = [t.payee, t.description, ...t.tags].join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u)
  return [...new Set(words.filter((w) => w.length >= 2))].slice(0, 40)
}
export function derive<T extends Omit<Transaction, 'accounts' | 'categories' | 'holdings' | 'accountDays' | 'terms'>>(t: T) {
  const accounts = [...new Set(t.postings.flatMap((p) => (p.accountId ? [p.accountId] : [])))]
  return {
    ...t,
    accounts,
    categories: [...new Set(t.postings.flatMap((p) => (p.categoryId ? [p.categoryId] : [])))],
    holdings: [...new Set(t.postings.flatMap((p) => (p.holdingId ? [p.holdingId] : [])))],
    accountDays: accounts.map((a) => a + '|' + t.date + '|' + t.id),
    terms: terms(t),
  }
}
/** Each currency must balance to zero: the core double-entry invariant. */
export function balanced(postings: Pick<Posting, 'amount' | 'currency'>[]) {
  const totals = new Map<string, number>()
  for (const p of postings) totals.set(p.currency, add(totals.get(p.currency) ?? 0, p.amount))
  return [...totals.values()].every((v) => v === 0)
}

export const moneySchemas = {
  moneyAccounts: z.object({
    ...stamp,
    name: short,
    kind: z.enum(accountKinds),
    currency,
    institution: z.string().trim().max(240).optional(),
    // Only a short visible suffix such as the last four digits; never full numbers or secrets.
    mask: z.string().regex(/^[A-Za-z0-9]{1,4}$/, 'Store at most the last four characters.').optional(),
    opened: day.optional(),
    archived: z.boolean(),
    interestRate: quantity.optional(),
    maturity: day.optional(),
    creditLimit: nonnegative.optional(),
    notes: prose,
    reconciliations: z.array(z.object({ id, date: day, statement: minor, recorded: minor, at: z.iso.datetime(), adjustmentId: id.optional() })).max(1000),
  }),
  moneyCategories: z.object({
    ...stamp,
    name: short,
    kind: z.enum(categoryKinds),
    role: z.enum(roles).optional(),
    parent: id.optional(),
    archived: z.boolean(),
  }).refine((c) => c.parent !== c.id, 'A category cannot be its own parent.'),
  moneyTransactions: transactionBase
    .refine((t) => balanced(t.postings), 'Postings must balance to zero in each currency.')
    .refine((t) => JSON.stringify(derive(t)) === JSON.stringify(t), 'Derived ledger indexes are inconsistent.')
    .refine((t) => new Set(t.postings.map((p) => p.id)).size === t.postings.length, 'Posting IDs must be unique.'),
  moneyHoldings: z.object({ ...stamp, accountId: id, name: short, kind: z.enum(holdingKinds), symbol: z.string().trim().max(40).optional(), unit: z.string().trim().max(40).optional(), archived: z.boolean(), notes: prose }),
  moneyValuations: z.object({ ...stamp, date: day, accountId: id, holdingId: id.optional(), value: nonnegative, currency, price: quantity.optional(), source: short, notes: prose }),
  moneyRates: z.object({ ...stamp, date: day, base: currency, quote: currency, value: quantity.refine((v) => decimal(v) > 0n, 'Use a positive rate.'), source: short })
    .refine((r) => r.base !== r.quote, 'Choose two different currencies.'),
  moneyBudgets: z.object({
    ...stamp,
    period: z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'Use YYYY or YYYY-MM.'),
    currency,
    lines: z.array(z.object({ categoryId: id, planned: nonnegative, rollover: z.boolean() })).max(200),
    notes: prose,
  }).refine((b) => new Set(b.lines.map((l) => l.categoryId)).size === b.lines.length, 'Plan each category once.'),
  moneyRecurring: z.object({
    ...stamp,
    title: short,
    kind: z.enum(['Subscription', 'Bill', 'EMI', 'SIP', 'Insurance premium', 'Salary', 'Family support', 'Other']),
    direction: z.enum(['Outgoing', 'Incoming', 'Transfer']),
    amount: nonnegative.refine((v) => v > 0, 'Enter an expected amount.'),
    currency,
    accountId: id,
    categoryId: id.optional(),
    toAccountId: id.optional(),
    cadence: z.enum(cadences),
    start: day,
    end: day.optional(),
    active: z.boolean(),
    skipped: z.array(day).max(500),
    notes: prose,
  }).refine((r) => !r.end || r.end >= r.start, 'The end date is before the start.')
    .refine((r) => (r.direction === 'Transfer' ? Boolean(r.toAccountId) && r.toAccountId !== r.accountId : Boolean(r.categoryId)), 'Choose a category, or a different destination account for transfers.'),
  moneyGoals: z.object({
    ...stamp,
    title: short,
    template: z.enum(goalTemplates),
    target: nonnegative.refine((v) => v > 0, 'Enter a target amount.'),
    currency,
    targetDate: day.optional(),
    priority: z.number().int().min(1).max(3),
    status: z.enum(['Active', 'Reached', 'Paused', 'Archived']),
    dreamId: id.optional(),
    accountIds: z.array(id).max(20),
    motivation: prose,
    reflection: prose,
    allocations: z.array(z.object({ id, date: day, accountId: id, amount: minor.refine((v) => v !== 0), note: z.string().max(500).optional() })).max(5000),
  }),
  moneyCompensation: z.object({
    ...stamp,
    employer: short,
    role: z.string().trim().max(240).optional(),
    status: z.enum(['Offer', 'Accepted', 'Current', 'Past']),
    effective: day,
    end: day.optional(),
    currency,
    ctc: nonnegative,
    components: z.array(z.object({ id, label: short, kind: z.enum(componentKinds), annual: nonnegative })).max(60),
    takeHome: nonnegative.optional(),
    notes: prose,
  }).refine((c) => !c.end || c.end >= c.effective, 'The end date is before the effective date.'),
  moneyPolicies: z.object({
    ...stamp,
    kind: z.enum(['Health', 'Term life', 'Vehicle', 'Home', 'Travel', 'Personal accident', 'Other']),
    insurer: short,
    label: short,
    cover: nonnegative.optional(),
    premium: nonnegative.optional(),
    currency,
    frequency: z.enum(['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'Single']),
    start: day.optional(),
    renewal: day.optional(),
    nominee: z.enum(['Recorded', 'Not recorded', 'Not applicable']),
    documents: z.string().max(2000).optional(),
    active: z.boolean(),
    notes: prose,
  }),
  moneyTaxYears: z.object({
    ...stamp,
    id: z.string().regex(/^FY\d{4}-\d{2}$/),
    regime: z.string().trim().max(240).optional(),
    checklist: z.array(z.object({ id, label: short, done: z.boolean() })).max(100),
    deductions: z.array(z.object({ id, label: short, amount: nonnegative, note: z.string().max(500).optional() })).max(100),
    notes: prose,
  }).refine((t) => Number(t.id.slice(7)) === (Number(t.id.slice(2, 6)) + 1) % 100, 'Use a financial year such as FY2027-28.'),
  moneyJournal: z.object({
    ...stamp,
    kind: z.enum(journalKinds),
    date: day,
    title: short,
    body: z.string().max(50000),
    transactionId: id.optional(),
    lifeId: id.optional(),
    brainId: id.optional(),
  }),
}
export type MoneyKey = keyof typeof moneySchemas
export const moneyKeys = Object.keys(moneySchemas) as MoneyKey[]

/** Rollup rows are derived from posted transactions and never edited directly. */
export type Rollup = { id: string; subject: string; currency: string; month: string; sum: number; count: number }
