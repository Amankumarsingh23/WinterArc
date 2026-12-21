import type { Retrospective } from './model'
import { amountOf } from './words'

const closed = ['Career', 'Inner Circle', 'MoneyOS', 'Life Admin']
export const inDrawer = (world: string) => closed.includes(world)
/** A figure in words. Money is kept in minor units, and each currency says how many it has. */
export function amountWords(f: Retrospective['figures'][number]): string {
  if (f.value === null || f.state === 'none' || f.state === 'unmeasured') return '–'
  if (f.currency) { const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: f.currency }); return money.format(f.value / 10 ** (money.resolvedOptions().maximumFractionDigits ?? 2)) }
  return f.unit === 'minutes' ? (f.value >= 60 ? amountOf(Math.round(f.value / 6) / 10, 'hour') : amountOf(f.value, 'minute')) : f.value.toLocaleString('en-IN')
}
export const ledger = (r: Retrospective) => r.figures.filter((f) => inDrawer(f.world) && f.state !== 'none').map((f) => ({ ...f, amount: amountWords(f) }))
