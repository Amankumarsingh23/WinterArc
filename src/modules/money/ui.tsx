import { createContext, useContext, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import type { World } from '../../core/practice-ui'
import { add, format, negate, parseAmount, plain } from '../../core/money'
import { isLiability } from '../../core/money-schema'
import { root, type Account, type Category, type Transaction } from './ledger'

export type Money = World & { discreet: boolean; layout: string }
export const MoneyContext = createContext<Money | null>(null)
export const useMoney = () => useContext(MoneyContext)!
export const href = (path = '') => root + (path ? '/' + path : '')

/** Every monetary figure goes through Amount so discreet mode masks it consistently. */
export function Amount({ value, currency = 'INR', sign, className }: { value: number | undefined; currency?: string; sign?: boolean; className?: string }) {
  const { discreet } = useMoney()
  if (value === undefined) return <span className={'mo-amount mo-missing ' + (className ?? '')}>Not recorded</span>
  const tone = value < 0 ? ' mo-neg' : sign && value > 0 ? ' mo-pos' : ''
  return <span className={'mo-amount' + tone + ' ' + (className ?? '')}>{discreet ? (value < 0 ? '−' : '') + format(0, currency).replace(/[\d.,]+$/, '') + '••••' : format(value, currency, { sign })}</span>
}
export function Totals({ map, pick }: { map: Map<string, number>; pick?: string }) {
  if (!map.size) return <Amount value={undefined} />
  return <>{[...map].filter(([c]) => !pick || c === pick).map(([c, v], i) => <span key={c}>{i ? ' · ' : ''}<Amount value={v} currency={c} /></span>)}</>
}
export function message(e: unknown) {
  return e instanceof ZodError ? e.issues.map((i) => (i.path.length ? i.path.join('.') + ': ' : '') + i.message).join(' · ') : e instanceof Error ? e.message : String(e)
}
export function useCatalogue() {
  const { db } = useMoney()
  return useLiveQuery(async () => {
    const [accounts, categories, holdings] = await Promise.all([db.rows('moneyAccounts').toArray(), db.rows('moneyCategories').toArray(), db.rows('moneyHoldings').toArray()])
    accounts.sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name))
    categories.sort((a, b) => a.name.localeCompare(b.name))
    return { accounts, categories, holdings, account: new Map(accounts.map((a) => [a.id, a])), category: new Map(categories.map((c) => [c.id, c])) }
  }, [db])
}
export type Catalogue = NonNullable<ReturnType<typeof useCatalogue>>

/** The single figure that best describes a transaction in a list. */
export function headline(t: Transaction, catalogue: Catalogue, accountId?: string) {
  if (accountId) return { amount: add(0, ...t.postings.filter((p) => p.accountId === accountId).map((p) => p.amount)), currency: t.postings.find((p) => p.accountId === accountId)?.currency ?? 'INR', neutral: false }
  const currency = t.postings[0].currency
  const cats = (kind: Category['kind']) => t.postings.filter((p) => p.categoryId && catalogue.category.get(p.categoryId)?.kind === kind && p.currency === currency)
  if (t.type === 'Expense') return { amount: negate(add(0, ...cats('expense').map((p) => p.amount))), currency, neutral: false }
  if (t.type === 'Income' || t.type === 'Refund') return { amount: negate(add(0, ...[...cats('income'), ...(t.type === 'Refund' ? cats('expense') : [])].map((p) => p.amount))), currency, neutral: false }
  return { amount: add(0, ...t.postings.filter((p) => p.accountId && p.amount > 0 && p.currency === currency).map((p) => p.amount)), currency, neutral: true }
}
export function describe(t: Transaction, catalogue: Catalogue) {
  const names = (ids: string[], map: Map<string, { name: string }>) => ids.map((id) => map.get(id)?.name ?? 'Unavailable').join(', ')
  return { title: t.payee || t.description || t.type, accounts: names(t.accounts, catalogue.account), categories: names(t.categories.filter((c) => !c.startsWith('cat-opening')), catalogue.category) }
}

export function AmountInput({ label, value, onChange, currency = 'INR', required, name }: { label: string; value: string; onChange: (v: string) => void; currency?: string; required?: boolean; name?: string }) {
  return <label>{label}<input inputMode="decimal" name={name} required={required} value={value} placeholder={currency === 'INR' ? '₹ 0.00' : currency + ' 0.00'} onChange={(e) => onChange(e.target.value)} /></label>
}
export const toMinor = (text: string, currency = 'INR') => parseAmount(text, currency)
export const optionalMinor = (text: string, currency = 'INR') => (text.trim() ? parseAmount(text, currency) : undefined)
export const toText = (minor: number | undefined, currency = 'INR') => (minor === undefined ? '' : plain(minor, currency))

export function AccountSelect({ label, value, onChange, accounts, filter, empty = 'Choose an account' }: { label: string; value: string; onChange: (v: string) => void; accounts: Account[]; filter?: (a: Account) => boolean; empty?: string }) {
  const list = accounts.filter((a) => (!a.archived || a.id === value) && (!filter || filter(a)))
  return <label>{label}<select value={value} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>{list.map((a) => <option key={a.id} value={a.id}>{a.name}{a.mask ? ' ··' + a.mask : ''} · {a.currency}</option>)}</select></label>
}
export function CategorySelect({ label, value, onChange, categories, kind, roles }: { label: string; value: string; onChange: (v: string) => void; categories: Category[]; kind?: Category['kind'] | Category['kind'][]; roles?: boolean }) {
  const kinds = kind ? [kind].flat() : ['expense', 'income', 'equity']
  const list = categories.filter((c) => kinds.includes(c.kind) && (!c.archived || c.id === value) && (roles || !c.role || c.id === value))
  const parent = new Map(categories.map((c) => [c.id, c.name]))
  return <label>{label}<select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Choose a category</option>{list.map((c) => <option key={c.id} value={c.id}>{c.parent ? parent.get(c.parent) + ' › ' : ''}{c.name}</option>)}</select></label>
}
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mo-empty"><p>{children}</p>{action}</div>
}
export function Stat({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return <div className="mo-stat"><small>{label}</small><b>{children}</b>{note && <span>{note}</span>}</div>
}
/** Accessible horizontal bars; values are shown as text beside each bar (or masked). */
export function Bars({ rows, currency = 'INR' }: { rows: { label: string; value: number; href?: string }[]; currency?: string }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)))
  return <ul className="mo-bars">{rows.map((r) => <li key={r.label}><span>{r.href ? <Link to={r.href}>{r.label}</Link> : r.label}</span><span className="mo-bar" aria-hidden="true"><i style={{ width: Math.max(2, (Math.abs(r.value) / max) * 100) + '%' }} /></span><Amount value={r.value} currency={currency} /></li>)}</ul>
}
export function useStored<T extends string>(key: string, initial: T) {
  const [value, set] = useState<T>(() => { try { return (localStorage.getItem(key) as T) || initial } catch { return initial } })
  return [value, (next: T) => { set(next); try { localStorage.setItem(key, next) } catch { /* optional */ } }] as const
}
export const ownedLabel = (a: Account) => (isLiability(a.kind) ? 'Owed' : 'Balance')
export function Problem({ error }: { error: string }) {
  return error ? <p role="alert" className="mo-alert">{error}</p> : null
}
