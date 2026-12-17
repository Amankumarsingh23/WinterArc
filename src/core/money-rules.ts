import { add, decimal, decimalText } from './money'
import { balanced, isLiability, valuedKinds, type AccountKind, type Posting, type Role, type Transaction } from './money-schema'

export type Lookup = {
  account: (id: string) => { kind: AccountKind; currency: string } | undefined
  category: (id: string) => { kind: 'expense' | 'income' | 'equity'; role?: Role } | undefined
  holding: (id: string) => { accountId: string } | undefined
  transaction: (id: string) => Pick<Transaction, 'postings' | 'status' | 'reverses'> | undefined
}

/** A canonical signature for comparing a reversal with the negation of its original. */
function signature(postings: Posting[], sign: 1 | -1) {
  return postings
    .map((p) => [p.accountId ?? '', p.categoryId ?? '', p.holdingId ?? '', p.units ? decimalText(decimal(p.units) * BigInt(sign)) : '', p.amount * sign, p.currency].join('|'))
    .sort()
    .join('\n')
}

/**
 * Enforces transaction semantics beyond balancing. Throws a readable error on the first violation.
 * Sign convention: positive amounts increase assets and expenses; negative amounts increase
 * liabilities and income. A liability balance owed is therefore the negated posting sum.
 */
export function checkTransaction(t: Transaction, lookup: Lookup) {
  if (!balanced(t.postings)) throw Error('Postings must balance to zero in each currency.')
  const accounts: (Posting & { kind: AccountKind })[] = []
  const categories: (Posting & { kind: string; role?: Role })[] = []
  for (const p of t.postings) {
    if (p.accountId) {
      const account = lookup.account(p.accountId)
      if (!account) throw Error('A posting refers to a missing account.')
      if (account.currency !== p.currency) throw Error('A posting must use its account’s currency.')
      if (p.holdingId) {
        if (lookup.holding(p.holdingId)?.accountId !== p.accountId) throw Error('A holding must belong to the posting’s account.')
        if (!valuedKinds.includes(account.kind)) throw Error('Holdings belong to investment, property or other asset accounts.')
      }
      if (p.units && (decimal(p.units) > 0n) !== (p.amount > 0)) throw Error('Units and amount must move in the same direction.')
      accounts.push({ ...p, kind: account.kind })
    } else {
      const category = lookup.category(p.categoryId!)
      if (!category) throw Error('A posting refers to a missing category.')
      if (p.holdingId && !lookup.holding(p.holdingId)) throw Error('A posting refers to a missing holding.')
      if (p.units) throw Error('Only account postings carry units.')
      categories.push({ ...p, kind: category.kind, role: category.role })
    }
  }
  const currencies = new Set(t.postings.map((p) => p.currency))
  if (t.type !== 'Currency conversion' && currencies.size > 1) throw Error('Use a currency conversion to move between currencies.')
  if (t.type !== 'Currency conversion' && t.rate) throw Error('Only currency conversions record a rate.')
  if (t.type !== 'Reversal' && t.reverses) throw Error('Only a reversal refers to an original transaction.')
  if (!accounts.length) throw Error('Choose at least one account.')
  const total = (rows: Posting[]) => add(...rows.map((p) => p.amount))
  const only = (allowed: (c: (typeof categories)[number]) => boolean, message: string) => {
    if (categories.some((c) => !allowed(c))) throw Error(message)
  }
  const fees = (c: { role?: Role }) => c.role === 'fee' || c.role === 'tax'
  switch (t.type) {
    case 'Expense': {
      const spent = categories.filter((c) => c.kind === 'expense')
      if (!spent.length || total(spent) <= 0) throw Error('An expense needs expense categories with a positive total.')
      only((c) => c.kind === 'expense', 'An expense uses expense categories only.')
      break
    }
    case 'Income': {
      const earned = categories.filter((c) => c.kind === 'income')
      if (!earned.length || total(earned) >= 0) throw Error('Income needs income categories with a positive total received.')
      only((c) => c.kind !== 'equity', 'Income uses income categories and optional deductions.')
      break
    }
    case 'Refund':
      if (!categories.length || total(categories) >= 0) throw Error('A refund returns money against expense categories.')
      only((c) => c.kind === 'expense' && categories.every((x) => x.amount < 0), 'A refund reduces expense categories only.')
      break
    case 'Transfer':
      if (new Set(accounts.map((p) => p.accountId)).size < 2) throw Error('A transfer moves money between two different accounts.')
      only(fees, 'A transfer can include only fees or taxes; it is not income or spending.')
      break
    case 'Opening balance':
    case 'Balance adjustment': {
      const role = t.type === 'Opening balance' ? 'opening' : 'adjustment'
      if (accounts.length !== 1 || !categories.length) throw Error('This entry needs exactly one account.')
      only((c) => c.role === role, 'Use the ' + (role === 'opening' ? 'Opening balances' : 'Balance adjustments') + ' category.')
      break
    }
    case 'Investment purchase':
      if (!accounts.some((p) => valuedKinds.includes(p.kind) && p.amount > 0)) throw Error('A purchase adds to an investment, property or asset account.')
      only(fees, 'A purchase can include only fees or taxes; it is not consumption spending.')
      break
    case 'Investment sale':
      if (!accounts.some((p) => valuedKinds.includes(p.kind) && p.amount < 0)) throw Error('A sale reduces an investment, property or asset account.')
      only((c) => c.role === 'realized-gain' || fees(c), 'Record the gain or loss in Realized gains, and any fees or taxes.')
      break
    case 'Loan received':
      if (!accounts.some((p) => isLiability(p.kind) && p.kind !== 'Credit card' && p.amount < 0)) throw Error('A loan received increases a loan or liability account.')
      only(fees, 'Loan proceeds can include only fees or taxes.')
      break
    case 'Loan repayment':
      if (!accounts.some((p) => isLiability(p.kind) && p.kind !== 'Credit card' && p.amount > 0)) throw Error('Record the principal repaid against the loan account.')
      only((c) => c.role === 'interest-paid' || fees(c), 'Separate interest, fees and taxes from the principal.')
      break
    case 'Currency conversion': {
      if (currencies.size !== 2 || !t.rate || !currencies.has(t.rate.base) || !currencies.has(t.rate.quote)) throw Error('A conversion moves between two currencies and records the rate used.')
      only((c) => c.role === 'conversion' || fees(c), 'Use the Currency conversion category to balance each currency.')
      break
    }
    case 'Reversal': {
      const original = t.reverses ? lookup.transaction(t.reverses) : undefined
      if (!original) throw Error('A reversal must refer to an existing transaction.')
      if (original.reverses) throw Error('Reverse the original transaction rather than a reversal.')
      if (signature(t.postings, 1) !== signature(original.postings, -1)) throw Error('A reversal must exactly negate the original postings.')
      break
    }
  }
}

type MoneyData = {
  moneyAccounts: { id: string; kind: AccountKind; currency: string }[]
  moneyCategories: { id: string; kind: 'expense' | 'income' | 'equity'; role?: Role; parent?: string }[]
  moneyTransactions: Transaction[]
  moneyHoldings: { id: string; accountId: string }[]
  moneyValuations: { accountId: string; holdingId?: string; currency: string }[]
  moneyBudgets: { period: string; currency: string; lines: { categoryId: string }[] }[]
  moneyRecurring: { accountId: string; toAccountId?: string; categoryId?: string; currency: string }[]
  moneyGoals: { currency: string; accountIds: string[]; allocations: { accountId: string }[] }[]
  moneyCompensation: { id: string }[]
  moneyJournal: { transactionId?: string }[]
}
/** Validates MoneyOS relationships and accounting rules across a whole workspace (backup and merge). */
export function validateMoney(data: MoneyData) {
  const accounts = new Map(data.moneyAccounts.map((r) => [r.id, r]))
  const categories = new Map(data.moneyCategories.map((r) => [r.id, r]))
  const holdings = new Map(data.moneyHoldings.map((r) => [r.id, r]))
  const transactions = new Map(data.moneyTransactions.map((r) => [r.id, r]))
  const lookup: Lookup = { account: (id) => accounts.get(id), category: (id) => categories.get(id), holding: (id) => holdings.get(id), transaction: (id) => transactions.get(id) }
  const fail = (message: string) => { throw Error('MoneyOS: ' + message) }
  if (data.moneyCategories.some((c) => c.parent && !categories.has(c.parent))) fail('a category references a missing parent.')
  if (data.moneyHoldings.some((h) => !accounts.has(h.accountId))) fail('a holding references a missing account.')
  if (data.moneyValuations.some((v) => accounts.get(v.accountId)?.currency !== v.currency || (v.holdingId && holdings.get(v.holdingId)?.accountId !== v.accountId))) fail('a valuation references a missing account or holding.')
  const compensation = new Set(data.moneyCompensation.map((c) => c.id))
  const reversed = new Set<string>()
  for (const t of data.moneyTransactions) {
    try { checkTransaction(t, lookup) } catch (e) { fail('transaction ' + t.date + ' · ' + (e as Error).message) }
    if (t.compensationId && !compensation.has(t.compensationId)) fail('a salary transaction references missing compensation.')
    if (t.reverses && t.status === 'Posted') {
      if (reversed.has(t.reverses)) fail('a transaction is reversed twice.')
      reversed.add(t.reverses)
    }
  }
  if (data.moneyRecurring.some((r) => accounts.get(r.accountId)?.currency !== r.currency || (r.toAccountId && !accounts.has(r.toAccountId)) || (r.categoryId && !categories.has(r.categoryId)))) fail('a recurring schedule references a missing account or category.')
  if (data.moneyGoals.some((g) => [...g.accountIds, ...g.allocations.map((a) => a.accountId)].some((id) => !accounts.has(id)))) fail('a goal references a missing account.')
  if (data.moneyBudgets.some((b) => b.lines.some((l) => categories.get(l.categoryId)?.kind !== 'expense'))) fail('a budget references a missing expense category.')
  if (new Set(data.moneyBudgets.map((b) => b.period + '|' + b.currency)).size !== data.moneyBudgets.length) fail('two budgets share a period and currency.')
  if (data.moneyJournal.some((j) => j.transactionId && !transactions.has(j.transactionId))) fail('a keepsake references a missing transaction.')
}
