import { format, parseAmount } from '../../../core/money'
import { refTables } from '../../../core/money-schema'
import { nowIso, line, stamp, str, type HandlerSet, type Values } from '../kernel'
import { expense, income, transfer } from '../../money/compose'
import { saveTransaction, setVoid, type Account, type TransactionInput } from '../../money/ledger'
import type { WinterDB } from '../../../core/database'

const tables = ['moneyTransactions', 'moneyRollups', 'moneyAccounts', 'moneyCategories', 'moneyHoldings', 'moneyRecurring', 'moneyCompensation', 'moneyJournal', ...refTables]

/** Exact minor units in the account's currency. Ambiguous or non-positive amounts are refused, never zeroed. */
function amountIn(v: Values, account: Account) {
  const minor = parseAmount(String(v.amount), account.currency)
  if (!Number.isSafeInteger(minor) || minor <= 0) throw Error('Enter an amount greater than zero.')
  return minor
}
async function usable(db: WinterDB, id: unknown) {
  const account = typeof id === 'string' ? await db.rows('moneyAccounts').get(id) : undefined
  return account && !account.archived ? account : undefined
}

function posting(kind: 'Expense' | 'Income'): HandlerSet[string] {
  return {
    tables,
    async plan(db, { id, values: v }) {
      const account = await usable(db, v.accountId)
      const category = typeof v.categoryId === 'string' ? await db.rows('moneyCategories').get(v.categoryId) : undefined
      if (!account) return { lines: [], blocked: 'Choose an active account.', observed: ['missing'], write: async () => {} }
      if (!category || category.archived || category.kind !== kind.toLowerCase()) return { lines: [], blocked: 'Choose an ' + kind.toLowerCase() + ' category.', observed: ['missing'], write: async () => {} }
      const minor = amountIn(v, account)
      const composed = kind === 'Expense' ? expense(account.id, account.currency, [{ categoryId: category.id, amount: minor }]) : income(account.id, account.currency, [{ categoryId: category.id, amount: minor }])
      const time = nowIso()
      const input: TransactionInput = { id, created: time, updated: time, date: String(v.date), payee: str(v.payee), description: str(v.description), tags: [], receipts: [], refs: [], ...composed }
      const same = await db.rows('moneyTransactions').where('accountDays').between(account.id + '|' + input.date + '|', account.id + '|' + input.date + '|￿').filter((t) => t.status === 'Posted' && t.type === kind && t.postings.some((p) => p.accountId === account.id && Math.abs(p.amount) === minor)).count()
      return {
        lines: [
          ...line('Type', kind),
          ...line('Amount', format(minor, account.currency), { sensitive: true }),
          ...line(kind === 'Expense' ? 'Paid from' : 'Received into', account.name + ' · ' + account.currency),
          ...line('Category', category.name),
          ...line('Date', input.date),
          ...line(kind === 'Expense' ? 'Payee' : 'From', input.payee, { sensitive: true }),
          ...line('Description', input.description, { sensitive: true }),
          ...line('Postings', 'Balanced: ' + account.name + ' ' + (kind === 'Expense' ? '−' : '+') + format(minor, account.currency) + ', ' + category.name + ' ' + (kind === 'Expense' ? '+' : '−') + format(minor, account.currency), { provenance: 'resolved', sensitive: true }),
        ],
        date: input.date,
        notices: same ? ['An ' + kind.toLowerCase() + ' of the same amount is already posted to this account that day. Equal transactions are legitimate; this one is posted as well.'] : [],
        observed: ['account:' + stamp(account), 'category:' + stamp(category)],
        write: async (db) => { await saveTransaction(db, input) },
      }
    },
    undo: async (db, r, row) => { await setVoid(db, r.id, String(row.updated), true) },
  }
}

export const handlers: HandlerSet = {
  'money.expense.create': posting('Expense'),
  'money.income.create': posting('Income'),
  'money.transfer.create': {
    tables,
    async plan(db, { id, values: v }) {
      const from = await usable(db, v.fromId), to = await usable(db, v.toId)
      if (!from || !to) return { lines: [], blocked: 'Choose two active accounts.', observed: ['missing'], write: async () => {} }
      if (from.id === to.id) throw Error('Choose two different accounts.')
      if (from.currency !== to.currency) return { lines: [], blocked: 'These accounts use different currencies. Record a currency conversion in MoneyOS.', observed: ['currency'], write: async () => {} }
      const minor = amountIn(v, from)
      const time = nowIso()
      const input: TransactionInput = { id, created: time, updated: time, date: String(v.date), description: str(v.description), tags: [], receipts: [], refs: [], ...transfer(from.id, to.id, from.currency, minor) }
      return {
        lines: [...line('Type', 'Transfer between your accounts'), ...line('Amount', format(minor, from.currency), { sensitive: true }), ...line('From', from.name), ...line('To', to.name), ...line('Date', input.date), ...line('Description', input.description, { sensitive: true }), ...line('Effect', 'Neither income nor spending', { provenance: 'resolved' })],
        date: input.date,
        observed: ['from:' + stamp(from), 'to:' + stamp(to)],
        write: async (db) => { await saveTransaction(db, input) },
      }
    },
    undo: async (db, r, row) => { await setVoid(db, r.id, String(row.updated), true) },
  },
}
