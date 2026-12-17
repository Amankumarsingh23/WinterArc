import { newId } from '../../core/identity'
import { add, decimal, negate } from '../../core/money'
import type { Posting, TransactionType } from '../../core/money-schema'
import { systemCategory } from './ledger'

// Builders turn everyday intentions into balanced postings. Positive amounts here are always
// the natural magnitude the person enters; signs are applied by each builder.
type Line = { categoryId: string; amount: number; memo?: string; holdingId?: string }
const p = (fields: Omit<Posting, 'id'>): Posting => ({ id: newId(), ...fields })
const positive = (n: number) => {
  if (!Number.isSafeInteger(n) || n <= 0) throw Error('Enter amounts greater than zero.')
  return n
}
const total = (lines: Line[]) => add(...lines.map((l) => positive(l.amount)))
export type Composed = { type: TransactionType; postings: Posting[]; rate?: { base: string; quote: string; value: string } }

/** Spending from one account across one or more categories (a split expense when several). */
export function expense(accountId: string, currency: string, lines: Line[]): Composed {
  return { type: 'Expense', postings: [p({ accountId, amount: negate(total(lines)), currency }), ...lines.map((l) => p({ categoryId: l.categoryId, amount: l.amount, currency, memo: l.memo }))] }
}
/** Money received into an account. Deductions (tax withheld, employee PF to a retirement account) are optional. */
export function income(accountId: string, currency: string, earned: Line[], deductions: Line[] = [], retained: { accountId: string; amount: number }[] = []): Composed {
  const gross = total(earned), withheld = deductions.length ? total(deductions) : 0
  const kept = add(0, ...retained.map((r) => positive(r.amount)))
  const net = add(gross, negate(withheld), negate(kept))
  if (net < 0) throw Error('Deductions exceed the gross amount.')
  return {
    type: 'Income',
    postings: [
      ...(net ? [p({ accountId, amount: net, currency })] : []),
      ...retained.map((r) => p({ accountId: r.accountId, amount: r.amount, currency })),
      ...earned.map((l) => p({ categoryId: l.categoryId, amount: negate(l.amount), currency, memo: l.memo, holdingId: l.holdingId })),
      ...deductions.map((l) => p({ categoryId: l.categoryId, amount: l.amount, currency, memo: l.memo })),
    ],
  }
}
export function refund(accountId: string, currency: string, lines: Line[]): Composed {
  return { type: 'Refund', postings: [p({ accountId, amount: total(lines), currency }), ...lines.map((l) => p({ categoryId: l.categoryId, amount: negate(l.amount), currency, memo: l.memo }))] }
}
/** Between own accounts, including paying a credit card bill. Neither income nor spending. */
export function transfer(from: string, to: string, currency: string, amount: number, fee = 0): Composed {
  return {
    type: 'Transfer',
    postings: [p({ accountId: from, amount: negate(add(positive(amount), fee)), currency }), p({ accountId: to, amount, currency }), ...(fee ? [p({ categoryId: systemCategory.fees, amount: fee, currency })] : [])],
  }
}
/** Opening balance. For a liability, `amount` is the amount owed. */
export function opening(accountId: string, currency: string, amount: number, liability: boolean): Composed {
  const signed = liability ? negate(amount) : amount
  if (!signed) throw Error('Enter a nonzero opening balance.')
  return { type: 'Opening balance', postings: [p({ accountId, amount: signed, currency }), p({ categoryId: systemCategory.opening, amount: negate(signed), currency })] }
}
export function purchase(input: { from: string; to: string; currency: string; amount: number; holdingId?: string; units?: string; fees?: number }): Composed {
  const fees = input.fees ?? 0
  if (input.units && decimal(input.units) <= 0n) throw Error('Enter the units bought.')
  return {
    type: 'Investment purchase',
    postings: [
      p({ accountId: input.from, amount: negate(add(positive(input.amount), fees)), currency: input.currency }),
      p({ accountId: input.to, amount: input.amount, currency: input.currency, holdingId: input.holdingId, units: input.units }),
      ...(fees ? [p({ categoryId: systemCategory.fees, amount: fees, currency: input.currency, holdingId: input.holdingId })] : []),
    ],
  }
}
/** A sale removes the units' cost basis and records the realized gain or loss separately. */
export function sale(input: { from: string; to: string; currency: string; proceeds: number; cost: number; holdingId?: string; units?: string; fees?: number }): Composed {
  const fees = input.fees ?? 0, gain = add(input.proceeds, negate(input.cost))
  if (input.units && decimal(input.units) <= 0n) throw Error('Enter the units sold.')
  return {
    type: 'Investment sale',
    postings: [
      p({ accountId: input.to, amount: add(positive(input.proceeds), negate(fees)), currency: input.currency }),
      p({ accountId: input.from, amount: negate(positive(input.cost)), currency: input.currency, holdingId: input.holdingId, units: input.units && '-' + input.units }),
      ...(gain ? [p({ categoryId: systemCategory.gains, amount: negate(gain), currency: input.currency, holdingId: input.holdingId })] : []),
      ...(fees ? [p({ categoryId: systemCategory.fees, amount: fees, currency: input.currency, holdingId: input.holdingId })] : []),
    ].filter((x) => x.amount !== 0),
  }
}
export function loanReceived(loan: string, to: string, currency: string, amount: number, fee = 0): Composed {
  return { type: 'Loan received', postings: [p({ accountId: loan, amount: negate(positive(amount)), currency }), p({ accountId: to, amount: add(amount, negate(fee)), currency }), ...(fee ? [p({ categoryId: systemCategory.fees, amount: fee, currency })] : [])] }
}
/** An EMI split into principal (reduces the loan), interest and fees (expenses). */
export function repayment(from: string, loan: string, currency: string, principal: number, interest: number, fee = 0): Composed {
  return {
    type: 'Loan repayment',
    postings: [
      p({ accountId: from, amount: negate(add(positive(principal), interest, fee)), currency }),
      p({ accountId: loan, amount: principal, currency }),
      ...(interest ? [p({ categoryId: systemCategory.interestPaid, amount: interest, currency })] : []),
      ...(fee ? [p({ categoryId: systemCategory.fees, amount: fee, currency })] : []),
    ],
  }
}
/** Moves money between currencies at an explicitly recorded rate (quote per one base unit). */
export function conversion(from: { accountId: string; currency: string; amount: number }, to: { accountId: string; currency: string; amount: number }, rate: string): Composed {
  if (from.currency === to.currency) throw Error('Choose accounts in different currencies.')
  return {
    type: 'Currency conversion',
    rate: { base: to.currency, quote: from.currency, value: rate },
    postings: [
      p({ accountId: from.accountId, amount: negate(positive(from.amount)), currency: from.currency }),
      p({ categoryId: systemCategory.conversion, amount: from.amount, currency: from.currency }),
      p({ accountId: to.accountId, amount: positive(to.amount), currency: to.currency }),
      p({ categoryId: systemCategory.conversion, amount: negate(to.amount), currency: to.currency }),
    ],
  }
}
