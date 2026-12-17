import { add, monthOf } from './money'
import type { Posting, Rollup, Transaction } from './money-schema'

export const subjectOf = (p: Pick<Posting, 'accountId' | 'categoryId'>) => p.accountId ?? 'c:' + p.categoryId
export type Delta = Map<string, Rollup>
/**
 * Adds (sign 1) or removes (sign -1) one transaction's contribution to monthly rollups.
 * Subjects: account ID, `c:` + category ID, and `h:` + holding ID for account postings.
 * Void transactions contribute nothing.
 */
export function contribute(delta: Delta, t: Transaction, sign: 1 | -1) {
  if (t.status !== 'Posted') return
  const month = monthOf(t.date)
  for (const p of t.postings) {
    for (const subject of [subjectOf(p), ...(p.holdingId && p.accountId ? ['h:' + p.holdingId] : [])]) {
      const id = subject + '|' + p.currency + '|' + month
      const row = delta.get(id) ?? { id, subject, currency: p.currency, month, sum: 0, count: 0 }
      row.sum = add(row.sum, sign * p.amount)
      row.count += sign
      delta.set(id, row)
    }
  }
}
export function rollupsOf(rows: Transaction[]) {
  const delta: Delta = new Map()
  for (const t of rows) contribute(delta, t, 1)
  return [...delta.values()].filter((r) => r.count)
}
