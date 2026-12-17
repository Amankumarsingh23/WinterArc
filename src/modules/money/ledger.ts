import { z } from 'zod'
import { schemas, type Row, type WinterDB } from '../../core/database'
import { newId } from '../../core/identity'
import { add, monthOf, negate } from '../../core/money'
import { derive, isLiability, refTables, type MoneyKey, type Posting, type Rollup, type Transaction } from '../../core/money-schema'
import { checkTransaction, type Lookup } from '../../core/money-rules'
import { contribute, rollupsOf, subjectOf, type Delta } from '../../core/money-rollups'

export const root = '/atlas/money'
export type Account = Row<'moneyAccounts'>
export type Category = Row<'moneyCategories'>
export type Holding = Row<'moneyHoldings'>
export type Valuation = Row<'moneyValuations'>
export type { Transaction, Posting }

const now = () => new Date().toISOString()
/** A version stamp strictly later than the previous one, so optimistic checks never collide within a millisecond. */
export const bump = (previous?: string) => {
  const t = Date.now()
  return new Date(previous && Date.parse(previous) >= t ? Date.parse(previous) + 1 : t).toISOString()
}
const seedTime = '2026-01-01T00:00:00.000Z'
const category = (id: string, name: string, kind: Category['kind'], role?: Category['role'], parent?: string): Category =>
  ({ id: 'cat-' + id, created: seedTime, updated: seedTime, name, kind, role, parent: parent && 'cat-' + parent, archived: false })
/** Customizable Indian-oriented defaults with stable IDs so imports and merges agree. */
export const defaultCategories: Category[] = [
  category('rent', 'Rent & housing', 'expense'), category('groceries', 'Groceries', 'expense'), category('food', 'Food & dining', 'expense'),
  category('transport', 'Transport & fuel', 'expense'), category('education', 'Education & courses', 'expense'), category('family', 'Family support', 'expense'),
  category('health', 'Healthcare', 'expense'), category('utilities', 'Utilities & bills', 'expense'), category('mobile', 'Mobile & internet', 'expense', undefined, 'utilities'),
  category('travel', 'Travel', 'expense'), category('subscriptions', 'Subscriptions', 'expense'), category('entertainment', 'Entertainment', 'expense'),
  category('gifts', 'Gifts given', 'expense'), category('shopping', 'Shopping', 'expense'), category('personal', 'Personal care', 'expense'),
  category('insurance', 'Insurance premiums', 'expense'), category('hobbies', 'Hobbies & creative work', 'expense'), category('fitness', 'Fitness & sport', 'expense'),
  category('books', 'Books & media', 'expense'), category('misc', 'Miscellaneous', 'expense'),
  category('interest-paid', 'Interest paid', 'expense', 'interest-paid'), category('fees', 'Fees & charges', 'expense', 'fee'), category('tax', 'Income tax & other taxes', 'expense', 'tax'),
  category('salary', 'Salary', 'income'), category('bonus', 'Bonus & incentives', 'income'), category('reimbursement', 'Reimbursements', 'income'),
  category('other-income', 'Freelance & other income', 'income'), category('gifts-received', 'Gifts received', 'income'), category('tax-refund', 'Tax refunds', 'income'),
  category('interest', 'Interest earned', 'income', 'interest-earned'), category('dividends', 'Dividends', 'income', 'dividend'),
  category('gains', 'Realized gains and losses', 'income', 'realized-gain'),
  category('opening', 'Opening balances', 'equity', 'opening'), category('adjustment', 'Balance adjustments', 'equity', 'adjustment'), category('conversion', 'Currency conversion', 'equity', 'conversion'),
]
export const systemCategory = { opening: 'cat-opening', adjustment: 'cat-adjustment', conversion: 'cat-conversion', gains: 'cat-gains', interestPaid: 'cat-interest-paid', fees: 'cat-fees', tax: 'cat-tax', salary: 'cat-salary', misc: 'cat-misc', otherIncome: 'cat-other-income' }

type RefTable = (typeof refTables)[number]
const ledgerTables = ['moneyTransactions', 'moneyRollups', 'moneyAccounts', 'moneyCategories', 'moneyHoldings', 'moneyRecurring', 'moneyCompensation', 'moneyJournal', ...refTables] as const

/** Seeds default categories once, inside the caller's write transaction. Never creates transactions. */
export async function ensureCategories(db: WinterDB) {
  const existing = new Set(await db.rows('moneyCategories').toCollection().primaryKeys())
  const missing = defaultCategories.filter((c) => !existing.has(c.id))
  // Only seed into an empty catalogue so deleted or renamed defaults stay as the owner left them.
  if (missing.length === defaultCategories.length) await db.rows('moneyCategories').bulkPut(missing)
}

type Context = Lookup & { load: (ids: string[]) => Promise<void> }
async function context(db: WinterDB): Promise<Context> {
  const [accounts, categories, holdings] = await Promise.all([db.rows('moneyAccounts').toArray(), db.rows('moneyCategories').toArray(), db.rows('moneyHoldings').toArray()])
  const a = new Map(accounts.map((r) => [r.id, r])), c = new Map(categories.map((r) => [r.id, r])), h = new Map(holdings.map((r) => [r.id, r]))
  const t = new Map<string, Transaction>()
  return {
    account: (id) => a.get(id),
    category: (id) => c.get(id),
    holding: (id) => h.get(id),
    transaction: (id) => t.get(id),
    load: async (ids) => {
      for (const row of await db.rows('moneyTransactions').bulkGet(ids.filter((id) => !t.has(id)))) if (row) t.set(row.id, row)
    },
  }
}

// ---- Derived monthly rollups ------------------------------------------------------------
export { subjectOf }
async function flush(db: WinterDB, delta: Delta) {
  const ids = [...delta.keys()]
  const current = await db.moneyRollups.bulkGet(ids)
  const put: Rollup[] = [], remove: string[] = []
  ids.forEach((id, i) => {
    const change = delta.get(id)!, row = current[i]
    const next = { ...change, sum: add(row?.sum ?? 0, change.sum), count: (row?.count ?? 0) + change.count }
    if (next.count < 0) throw Error('Ledger rollups are inconsistent. Rebuild them from Settings.')
    if (next.count === 0) remove.push(id)
    else put.push(next)
  })
  await db.moneyRollups.bulkDelete(remove)
  await db.moneyRollups.bulkPut(put)
}
/** Recomputes every rollup from canonical transactions (after restore, upgrade or for verification). */
export async function rebuildRollups(db: WinterDB, rows?: Transaction[]) {
  const next = rollupsOf(rows ?? (await db.rows('moneyTransactions').toArray()))
  await db.moneyRollups.clear()
  await db.moneyRollups.bulkPut(next)
}
/** Returns true when stored rollups exactly equal a recomputation from canonical records. */
export async function verifyRollups(db: WinterDB) {
  const delta: Delta = new Map()
  await db.rows('moneyTransactions').each((t) => contribute(delta, t, 1))
  const stored = await db.moneyRollups.toArray()
  const expected = [...delta.values()].filter((r) => r.count)
  const key = (r: Rollup) => [r.id, r.sum, r.count].join('|')
  return JSON.stringify(stored.map(key).sort()) === JSON.stringify(expected.map(key).sort())
}

// ---- Transactions -----------------------------------------------------------------------
export type TransactionInput = Omit<Transaction, 'accounts' | 'categories' | 'holdings' | 'accountDays' | 'terms' | 'history' | 'revision' | 'status'> &
  Partial<Pick<Transaction, 'history' | 'revision' | 'status'>>

export function blankTransaction(date: string): TransactionInput {
  const time = now()
  return { id: newId(), created: time, updated: time, date, type: 'Expense', tags: [], postings: [], receipts: [], refs: [] }
}
function canonical(input: TransactionInput, before?: Transaction): Transaction {
  const history = before && JSON.stringify([before.date, before.type, before.payee, before.postings]) !== JSON.stringify([input.date, input.type, input.payee, input.postings])
    ? [...before.history, { at: before.updated, date: before.date, type: before.type, payee: before.payee, postings: before.postings }].slice(-20)
    : (before?.history ?? input.history ?? [])
  return schemas.moneyTransactions.parse(derive({
    ...input,
    payee: input.payee?.trim() || undefined,
    description: input.description?.trim() || undefined,
    status: input.status ?? before?.status ?? 'Posted',
    revision: before ? before.revision + 1 : (input.revision ?? 0),
    history,
    created: before?.created ?? input.created,
  }))
}
/**
 * Validates a batch against the ledger. All lookups are gathered first in a few bulk queries and the
 * per-row checks then run synchronously, so long batches never leave the IndexedDB transaction idle.
 */
async function validate(db: WinterDB, ctx: Context, rows: Transaction[], befores: (Transaction | undefined)[]) {
  const unique = (ids: (string | undefined)[]) => [...new Set(ids.filter((id): id is string => Boolean(id)))]
  const reversed = unique(rows.map((t) => t.reverses))
  const fetch = async <K extends RefTable | 'moneyRecurring' | 'moneyCompensation' | 'arcs'>(table: K, ids: string[]) =>
    new Set(ids.length ? (await db.rows(table).bulkGet(ids)).flatMap((r) => (r ? [r.id] : [])) : [])
  const refIds = new Map<RefTable, string[]>()
  rows.forEach((t, i) => t.refs.forEach((ref) => { if (!befores[i]?.refs.some((r) => r.table === ref.table && r.id === ref.id)) refIds.set(ref.table, [...(refIds.get(ref.table) ?? []), ref.id]) }))
  await ctx.load(reversed)
  const schedules = unique(rows.map((t) => (t.recurringId && t.occurrence ? t.recurringId : undefined)))
  const [siblings, confirmed, recurring, compensation, arcs, ...refSets] = await Promise.all([
    reversed.length ? db.rows('moneyTransactions').where('reverses').anyOf(reversed).toArray() : Promise.resolve([] as Transaction[]),
    schedules.length ? db.rows('moneyTransactions').where('recurringId').anyOf(schedules).toArray() : Promise.resolve([] as Transaction[]),
    fetch('moneyRecurring', unique(rows.map((t, i) => (t.recurringId !== befores[i]?.recurringId ? t.recurringId : undefined)))),
    fetch('moneyCompensation', unique(rows.map((t, i) => (t.compensationId !== befores[i]?.compensationId ? t.compensationId : undefined)))),
    fetch('arcs', unique(rows.map((t, i) => (t.arcId !== befores[i]?.arcId ? t.arcId : undefined)))),
    ...[...refIds].map(([table, ids]) => fetch(table, unique(ids))),
  ])
  const refs = new Map([...refIds.keys()].map((table, i) => [table, refSets[i]]))
  // Reversals already posted, overlaid with the batch itself so two rows cannot reverse the same original.
  const posted = new Map<string, Set<string>>()
  const mark = (t: Transaction) => { if (t.reverses && t.status === 'Posted') posted.set(t.reverses, (posted.get(t.reverses) ?? new Set()).add(t.id)) }
  const batch = new Set(rows.map((t) => t.id))
  siblings.filter((t) => !batch.has(t.id)).forEach(mark)
  rows.forEach(mark)
  // Each expected occurrence of a schedule can be confirmed by one posted transaction only.
  const occupied = new Map<string, Set<string>>()
  const occupy = (t: Transaction) => { if (t.recurringId && t.occurrence && t.status === 'Posted') { const k = t.recurringId + '|' + t.occurrence; occupied.set(k, (occupied.get(k) ?? new Set()).add(t.id)) } }
  confirmed.filter((t) => !batch.has(t.id)).forEach(occupy)
  rows.forEach(occupy)
  rows.forEach((t, i) => {
    const before = befores[i]
    checkTransaction(t, ctx)
    if (t.reverses) {
      const original = ctx.transaction(t.reverses)!
      if (original.status !== 'Posted' && t.status === 'Posted') throw Error('The original transaction is void.')
      if (t.status === 'Posted' && (posted.get(t.reverses)?.size ?? 0) > 1) throw Error('This transaction has already been reversed.')
    }
    if (t.recurringId && t.recurringId !== before?.recurringId && !recurring.has(t.recurringId)) throw Error('Missing recurring schedule.')
    if (t.recurringId && t.occurrence && t.status === 'Posted' && (occupied.get(t.recurringId + '|' + t.occurrence)?.size ?? 0) > 1) throw Error('The ' + t.occurrence + ' occurrence of this schedule is already recorded. Open that transaction instead.')
    if (t.compensationId && t.compensationId !== before?.compensationId && !compensation.has(t.compensationId)) throw Error('Missing compensation record.')
    if (t.arcId && t.arcId !== before?.arcId && !arcs.has(t.arcId)) throw Error('Missing arc.')
    for (const ref of t.refs) if (!before?.refs.some((r) => r.table === ref.table && r.id === ref.id) && !refs.get(ref.table)?.has(ref.id)) throw Error('A linked Atlas record is unavailable.')
  })
}

/** Creates or corrects one transaction atomically. `version` is the `updated` stamp the editor opened. */
export async function saveTransaction(db: WinterDB, input: TransactionInput, version?: string) {
  return db.transaction('rw', [...ledgerTables], async () => {
    const before = await db.rows('moneyTransactions').get(input.id)
    if (before?.updated !== version) throw Error('This transaction changed elsewhere. Reopen it before saving.')
    const ctx = await context(db)
    const row = canonical({ ...input, updated: bump(before?.updated) }, before)
    await validate(db, ctx, [row], [before])
    const delta: Delta = new Map()
    if (before) contribute(delta, before, -1)
    contribute(delta, row, 1)
    await db.rows('moneyTransactions').put(row)
    await flush(db, delta)
    return row
  })
}
/** Batch insert or replace for imports; joins the caller's transaction and checks every row. */
export async function saveTransactions(db: WinterDB, rows: Transaction[]) {
  return db.transaction('rw', [...ledgerTables], async () => {
    const ctx = await context(db)
    const existing = await db.rows('moneyTransactions').bulkGet(rows.map((r) => r.id))
    const delta: Delta = new Map(), parsed: Transaction[] = []
    for (const input of rows) parsed.push(schemas.moneyTransactions.parse(derive(input)))
    await validate(db, ctx, parsed, existing)
    parsed.forEach((row, i) => {
      if (existing[i]) contribute(delta, existing[i]!, -1)
      contribute(delta, row, 1)
    })
    await db.rows('moneyTransactions').bulkPut(parsed)
    await flush(db, delta)
  })
}
/** Removes transactions (used by import undo) and keeps rollups exact. */
export async function removeTransactions(db: WinterDB, ids: string[]) {
  return db.transaction('rw', [...ledgerTables], async () => {
    const rows = (await db.rows('moneyTransactions').bulkGet(ids)).filter((r): r is Transaction => Boolean(r))
    const delta: Delta = new Map()
    for (const row of rows) contribute(delta, row, -1)
    await db.rows('moneyTransactions').bulkDelete(rows.map((r) => r.id))
    await flush(db, delta)
  })
}
/** Voiding keeps the record (excluded from balances) as an explicit deletion safeguard. */
export async function setVoid(db: WinterDB, id: string, version: string, value: boolean) {
  return db.transaction('rw', [...ledgerTables], async () => {
    const row = await db.rows('moneyTransactions').get(id)
    if (!row || row.updated !== version) throw Error('This transaction changed elsewhere. Reopen it first.')
    if (value && (await db.rows('moneyTransactions').where('reverses').equals(id).filter((r) => r.status === 'Posted').count())) throw Error('Void its reversal first.')
    const next = { ...row, status: value ? ('Void' as const) : ('Posted' as const), updated: bump(row.updated) }
    if (!value) await validate(db, await context(db), [next], [row])
    const delta: Delta = new Map()
    contribute(delta, row, -1)
    contribute(delta, next, 1)
    await db.rows('moneyTransactions').put(next)
    await flush(db, delta)
  })
}
/** Permanently deletes a voided transaction that nothing else refers to. */
export async function deleteVoided(db: WinterDB, id: string) {
  return db.transaction('rw', [...ledgerTables], async () => {
    const row = await db.rows('moneyTransactions').get(id)
    if (!row || row.status !== 'Void') throw Error('Void a transaction before deleting it.')
    if (await db.rows('moneyTransactions').where('reverses').equals(id).count()) throw Error('A reversal refers to this transaction.')
    if (await db.rows('moneyJournal').filter((j) => j.transactionId === id).count()) throw Error('A keepsake refers to this transaction.')
    await db.rows('moneyTransactions').delete(id)
  })
}
/** Creates a reversal that exactly negates the original; the original is kept. */
export function reversal(original: Transaction, date: string): TransactionInput {
  const time = now()
  return {
    id: newId(), created: time, updated: time, date, type: 'Reversal', reverses: original.id,
    payee: original.payee, description: 'Reversal of ' + (original.payee || original.type.toLowerCase()) + ' on ' + original.date,
    tags: original.tags, receipts: [], refs: [],
    postings: original.postings.map((p) => ({ ...p, id: newId(), amount: negate(p.amount), units: p.units && (p.units.startsWith('-') ? p.units.slice(1) : '-' + p.units) })),
    rate: undefined,
  }
}

// ---- Accounts, categories and other records -----------------------------------------------
type Simple = Exclude<MoneyKey, 'moneyTransactions'>
const references: Partial<Record<Simple, [string, string][]>> = {
  moneyHoldings: [['accountId', 'moneyAccounts']],
  moneyValuations: [['accountId', 'moneyAccounts'], ['holdingId', 'moneyHoldings']],
  moneyRecurring: [['accountId', 'moneyAccounts'], ['toAccountId', 'moneyAccounts'], ['categoryId', 'moneyCategories']],
  moneyGoals: [['dreamId', 'dreams']],
  moneyCategories: [['parent', 'moneyCategories']],
  moneyJournal: [['transactionId', 'moneyTransactions'], ['lifeId', 'lifeEntries'], ['brainId', 'brainEntries']],
}
/** Saves a non-ledger record with optimistic versioning and reference checks. */
export async function saveRecord<K extends Simple>(db: WinterDB, table: K, input: Record<string, unknown>, version?: string) {
  const tables = [table, 'moneyAccounts', 'moneyCategories', 'moneyHoldings', 'moneyTransactions', 'moneyRollups', 'moneyGoals', 'dreams', 'lifeEntries', 'brainEntries']
  return db.transaction('rw', [...new Set(tables)], async () => {
    const before = (await db.rows(table).get(String(input.id))) as Record<string, unknown> | undefined
    if (before?.updated !== version) throw Error('This record changed elsewhere. Reopen it before saving.')
    const row = (schemas[table] as z.ZodType).parse({ ...input, created: before?.created ?? input.created, updated: bump(before?.updated as string | undefined) }) as Row<K>
    const record = row as Record<string, unknown>
    for (const [field, target] of references[table] ?? []) {
      const value = record[field]
      if (typeof value === 'string' && value !== before?.[field] && !(await db.table(target).get(value))) throw Error('A linked record is unavailable.')
    }
    if (table === 'moneyAccounts' && before && before.currency !== record.currency && (await db.rows('moneyTransactions').where('accountDays').startsWith(record.id + '|').count()))
      throw Error('An account’s currency cannot change after transactions are recorded.')
    if (table === 'moneyAccounts' && before && before.kind !== record.kind && isLiability(before.kind as Account['kind']) !== isLiability(record.kind as Account['kind']) && (await db.rows('moneyTransactions').where('accountDays').startsWith(record.id + '|').count()))
      throw Error('An account with transactions cannot switch between asset and liability.')
    if (table === 'moneyHoldings' || table === 'moneyValuations') {
      const account = await db.rows('moneyAccounts').get(String(record.accountId))
      if (table === 'moneyValuations') {
        if (account?.currency !== record.currency) throw Error('A valuation uses its account’s currency.')
        if (account && isLiability(account.kind)) throw Error('Liabilities are not valued; record repayments instead.')
        if (record.holdingId && (await db.rows('moneyHoldings').get(String(record.holdingId)))?.accountId !== record.accountId) throw Error('The holding belongs to another account.')
      }
      if (table === 'moneyHoldings' && before && before.accountId !== record.accountId && (await db.rows('moneyTransactions').where('holdings').equals(record.id as string).count())) throw Error('A holding with transactions cannot move accounts.')
    }
    if (table === 'moneyGoals') await checkAllocations(db, row as Row<'moneyGoals'>, before as Row<'moneyGoals'> | undefined)
    if (table === 'moneyBudgets') {
      const budget = row as Row<'moneyBudgets'>
      const clash = await db.rows('moneyBudgets').where('period').equals(budget.period).filter((b) => b.currency === budget.currency && b.id !== budget.id).count()
      if (clash) throw Error('A budget already exists for that period and currency.')
      for (const line of budget.lines) if ((await db.rows('moneyCategories').get(line.categoryId))?.kind !== 'expense') throw Error('Budget lines use expense categories.')
    }
    if (table === 'moneyAccounts' && !before) await ensureCategories(db)
    await db.rows(table).put(row)
    return row
  })
}
/** Deletion is allowed only for records nothing else depends on. */
export async function deleteRecord(db: WinterDB, table: Simple, id: string) {
  return db.transaction('rw', [table, 'moneyTransactions', 'moneyHoldings', 'moneyValuations', 'moneyRecurring', 'moneyGoals', 'moneyBudgets', 'moneyCategories', 'moneyAccounts'], async () => {
    const used = table === 'moneyAccounts'
      ? (await db.rows('moneyTransactions').where('accountDays').startsWith(id + '|').count()) + (await db.rows('moneyHoldings').where('accountId').equals(id).count()) + (await db.rows('moneyValuations').where('accountId').equals(id).count()) + (await db.rows('moneyRecurring').filter((r) => r.accountId === id || r.toAccountId === id).count()) + (await db.rows('moneyGoals').filter((g) => g.accountIds.includes(id) || g.allocations.some((a) => a.accountId === id)).count())
      : table === 'moneyCategories'
        ? (await db.rows('moneyTransactions').where('categories').equals(id).count()) + (await db.rows('moneyBudgets').filter((b) => b.lines.some((l) => l.categoryId === id)).count()) + (await db.rows('moneyRecurring').filter((r) => r.categoryId === id).count()) + (await db.rows('moneyCategories').where('parent').equals(id).count())
        : table === 'moneyHoldings'
          ? (await db.rows('moneyTransactions').where('holdings').equals(id).count()) + (await db.rows('moneyValuations').where('holdingId').equals(id).count())
          : table === 'moneyRecurring'
            ? await db.rows('moneyTransactions').where('recurringId').equals(id).count()
            : table === 'moneyCompensation' ? await db.rows('moneyTransactions').where('compensationId').equals(id).count() : 0
    if (used) throw Error('Records still refer to this. Archive it instead, or remove those references first.')
    await db.rows(table).delete(id)
  })
}

// ---- Balances ---------------------------------------------------------------------------
export type Books = Map<string, Map<string, number>>
const put = (books: Books, subject: string, currency: string, amount: number) => {
  const row = books.get(subject) ?? new Map<string, number>()
  row.set(currency, add(row.get(currency) ?? 0, amount))
  books.set(subject, row)
}
/** Book balances of every subject (account, c:category, h:holding) at the end of `date`. */
export async function booksAt(db: WinterDB, date: string): Promise<Books> {
  const month = monthOf(date)
  const books: Books = new Map()
  await db.moneyRollups.where('month').below(month).each((r) => put(books, r.subject, r.currency, r.sum))
  await db.rows('moneyTransactions').where('[date+id]').between([month + '-01', ''], [date, '￿'], true, true).each((t) => {
    if (t.status !== 'Posted') return
    for (const p of t.postings) {
      put(books, subjectOf(p), p.currency, p.amount)
      if (p.holdingId && p.accountId) put(books, 'h:' + p.holdingId, p.currency, p.amount)
    }
  })
  return books
}
/** Book balance of one subject at the end of `date`, using rollups plus that month's postings. */
export async function bookOf(db: WinterDB, subject: string, currency: string, date: string) {
  const month = monthOf(date)
  let total = 0
  await db.moneyRollups.where('[subject+month]').between([subject, ''], [subject, month], true, false).each((r) => { if (r.currency === currency) total = add(total, r.sum) })
  const query = subject.startsWith('h:')
    ? db.rows('moneyTransactions').where('holdings').equals(subject.slice(2)).filter((t) => t.date >= month + '-01' && t.date <= date)
    : subject.startsWith('c:')
      ? db.rows('moneyTransactions').where('categories').equals(subject.slice(2)).filter((t) => t.date >= month + '-01' && t.date <= date)
      : db.rows('moneyTransactions').where('accountDays').between(subject + '|' + month + '-01', subject + '|' + date + '|￿', true, true)
  await query.each((t) => {
    if (t.status !== 'Posted') return
    for (const p of t.postings) if (p.currency === currency && (subject.startsWith('h:') ? p.holdingId === subject.slice(2) && p.accountId : subjectOf(p) === subject)) total = add(total, p.amount)
  })
  return total
}
export const owedOf = (amount: number) => negate(amount)

// ---- Ledger browsing ---------------------------------------------------------------------
export type Filter = { accountId?: string; categoryId?: string; type?: string; query?: string; from?: string; to?: string; includeVoid?: boolean }
export type Cursor = { date: string; id: string } | undefined
/** Keyset pagination, newest first. Reads at most `size + 1` matching rows. */
export async function page(db: WinterDB, filter: Filter, cursor: Cursor, size = 50) {
  const table = db.rows('moneyTransactions')
  const upper = cursor ?? { date: filter.to ?? '9999-12-31', id: '￿' }
  const lower = filter.from ?? '0000-01-01'
  const words = (filter.query ?? '').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2)
  const keep = (t: Transaction) => {
    if (cursor && (t.date > cursor.date || (t.date === cursor.date && t.id >= cursor.id))) return false
    if (t.date < lower || t.date > (filter.to ?? '9999-12-31')) return false
    if (!filter.includeVoid && t.status === 'Void') return false
    if (filter.type && t.type !== filter.type) return false
    if (filter.accountId && !t.accounts.includes(filter.accountId)) return false
    if (filter.categoryId && !t.categories.includes(filter.categoryId)) return false
    return words.every((w) => t.terms.some((term) => term.startsWith(w)))
  }
  let rows: Transaction[] | undefined
  if (words.length && !filter.accountId) {
    // The term index narrows candidates; small candidate sets are fetched and sorted by date.
    const keys = await table.where('terms').startsWith(words[0]).primaryKeys()
    const unique = [...new Set(keys)]
    if (unique.length <= 3000) {
      rows = (await table.bulkGet(unique)).filter((t): t is Transaction => Boolean(t) && keep(t!))
      rows.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
      rows = rows.slice(0, size + 1)
    }
  }
  if (!rows) {
    const collection = filter.accountId
      ? table.where('accountDays').between(filter.accountId + '|' + lower, filter.accountId + '|' + upper.date + '|' + upper.id, true, !cursor).reverse()
      : table.where('[date+id]').between([lower, ''], [upper.date, upper.id], true, !cursor).reverse()
    rows = await collection.filter(keep).limit(size + 1).toArray()
  }
  const items = rows.slice(0, size)
  return { items, next: rows.length > size ? { date: items.at(-1)!.date, id: items.at(-1)!.id } : undefined }
}

// ---- Reconciliation and goals ---------------------------------------------------------------
/** Records a statement comparison. With `adjust`, posts an explicit Balance adjustment for the difference. */
export async function reconcile(db: WinterDB, accountId: string, date: string, statementBalance: number, adjust: boolean) {
  return db.transaction('rw', [...ledgerTables, 'moneyGoals', 'moneyValuations'], async () => {
    const account = await db.rows('moneyAccounts').get(accountId)
    if (!account) throw Error('Missing account.')
    await ensureCategories(db)
    // Statements show the amount owed on a liability as a positive number.
    const recorded = isLiability(account.kind) ? owedOf(await bookOf(db, accountId, account.currency, date)) : await bookOf(db, accountId, account.currency, date)
    const difference = add(statementBalance, negate(recorded))
    let adjustmentId: string | undefined
    if (adjust && difference) {
      if (!(await db.rows('moneyCategories').get(systemCategory.adjustment))) throw Error('Restore the Balance adjustments category first.')
      const time = now(), signed = isLiability(account.kind) ? negate(difference) : difference
      const row = await saveTransaction(db, {
        id: newId(), created: time, updated: time, date, type: 'Balance adjustment', payee: 'Reconciliation', description: 'Statement balance adjustment', tags: [], receipts: [], refs: [],
        postings: [{ id: newId(), accountId, amount: signed, currency: account.currency }, { id: newId(), categoryId: systemCategory.adjustment, amount: negate(signed), currency: account.currency }],
      })
      adjustmentId = row.id
    }
    const entry = { id: newId(), date, statement: statementBalance, recorded: adjust && difference ? statementBalance : recorded, at: now(), adjustmentId }
    await db.rows('moneyAccounts').put({ ...account, updated: bump(account.updated), reconciliations: [...account.reconciliations, entry].slice(-1000) })
    return { recorded, difference, adjustmentId }
  })
}
/**
 * Accounts whose goal allocations exceed the recorded balance on a date, for example after spending.
 * Allocations are earmarks, so the remedy is to release some; nothing is changed automatically.
 */
export async function overAllocated(db: WinterDB, date: string) {
  const goals = await db.rows('moneyGoals').toArray()
  const totals = new Map<string, number>()
  for (const g of goals) for (const a of g.allocations) totals.set(a.accountId, add(totals.get(a.accountId) ?? 0, a.amount))
  const out: { account: Account; allocated: number; balance: number }[] = []
  for (const [accountId, allocated] of totals) {
    const account = await db.rows('moneyAccounts').get(accountId)
    if (!account || allocated <= 0) continue
    const balance = await bookOf(db, accountId, account.currency, date)
    if (allocated > balance) out.push({ account, allocated, balance })
  }
  return out
}
/** Allocations earmark account balances for goals; the same rupee cannot be earmarked twice. */
async function checkAllocations(db: WinterDB, goal: Row<'moneyGoals'>, previous?: Row<'moneyGoals'>) {
  const others = await db.rows('moneyGoals').filter((g) => g.id !== goal.id).toArray()
  const total = (rows: Row<'moneyGoals'>['allocations'], accountId: string) => add(0, ...rows.filter((a) => a.accountId === accountId).map((a) => a.amount))
  const today = new Date().toISOString().slice(0, 10)
  for (const accountId of new Set(goal.allocations.map((a) => a.accountId))) {
    const account = await db.rows('moneyAccounts').get(accountId)
    if (!account) throw Error('An allocation refers to a missing account.')
    if (account.currency !== goal.currency) throw Error('Allocate from accounts in the goal’s currency.')
    if (isLiability(account.kind)) throw Error('Allocate from asset accounts.')
    const mine = total(goal.allocations, accountId)
    if (mine < 0) throw Error('Releases exceed what was allocated from ' + account.name + '.')
    if (mine <= total(previous?.allocations ?? [], accountId)) continue
    const elsewhere = add(0, ...others.map((g) => total(g.allocations, accountId)))
    if (add(elsewhere, mine) > (await bookOf(db, accountId, account.currency, today)))
      throw Error('Allocations from ' + account.name + ' would exceed its recorded balance. Each rupee can fund only one goal.')
  }
}
