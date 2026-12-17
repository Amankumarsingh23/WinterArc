import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { stampRow } from '../../core/identity'
import { add, negate, parseAmount } from '../../core/money'
import { isLiability } from '../../core/money-schema'
import { parsedTable } from '../studio/formats'
import { preview, type Decision } from '../studio/engine'
import { commit, history, undo } from '../studio/journal'
import { bookOf } from './ledger'
import * as compose from './compose'
import { AccountSelect, Amount, CategorySelect, Empty, Problem, Stat, href, message, useCatalogue, useMoney } from './ui'

export const dateFormats = ['DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY', 'DD MMM YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY'] as const
const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
/** Parses a statement date in an explicitly chosen format; never guesses between day and month order. */
export function statementDate(text: string, format: (typeof dateFormats)[number]) {
  const t = text.trim()
  let d: number, m: number, y: number
  const parts = t.split(/[/.\-\s]+/)
  if (parts.length !== 3) throw Error('“' + text + '” is not a ' + format + ' date.')
  if (format === 'YYYY-MM-DD') [y, m, d] = parts.map(Number)
  else if (format === 'MM/DD/YYYY') [m, d, y] = parts.map(Number)
  else if (format === 'DD MMM YYYY') { d = Number(parts[0]); m = monthNames.indexOf(parts[1].slice(0, 3).toLowerCase()) + 1; y = Number(parts[2]) }
  else [d, m, y] = parts.map(Number)
  if (y < 100) y += 2000
  const iso = String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0')
  const check = new Date(iso + 'T00:00:00Z')
  if (!m || !d || Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== iso) throw Error('“' + text + '” is not a valid ' + format + ' date.')
  return iso
}
type Mapping = { date: string; description: string; debit: string; credit: string; amount: string; balance: string; reference: string }
type Row = { line: number; date: string; description: string; amount: number; balance?: number; reference?: string }
/** Converts mapped statement rows into signed amounts (positive = money into the account). */
export function statementRows(rows: Record<string, unknown>[], map: Mapping, format: (typeof dateFormats)[number], currency: string, positiveIsIn: boolean) {
  const out: Row[] = [], errors: string[] = []
  rows.forEach((r, i) => {
    const cell = (k: string) => (k ? String(r[k] ?? '').trim() : '')
    try {
      if (!cell(map.date)) throw Error('missing date')
      const date = statementDate(cell(map.date), format)
      let amount: number
      if (map.amount) { amount = parseAmount(cell(map.amount), currency); if (!positiveIsIn) amount = negate(amount) }
      else {
        const debit = cell(map.debit) ? Math.abs(parseAmount(cell(map.debit), currency)) : 0
        const credit = cell(map.credit) ? Math.abs(parseAmount(cell(map.credit), currency)) : 0
        if (debit && credit) throw Error('both debit and credit are filled')
        amount = credit ? credit : negate(debit)
      }
      if (!amount) throw Error('zero amount')
      out.push({ line: i + 2, date, description: cell(map.description).replace(/\s+/g, ' '), amount, balance: cell(map.balance) ? parseAmount(cell(map.balance), currency) : undefined, reference: cell(map.reference) || undefined })
    } catch (e) { errors.push('Row ' + (i + 2) + ': ' + message(e)) }
  })
  return { rows: out, errors }
}
/** Running-balance check in either statement order. Returns implied opening and closing balances. */
export function runningBalance(rows: Row[]) {
  const withBalance = rows.filter((r) => r.balance !== undefined)
  if (withBalance.length !== rows.length || rows.length < 2) return undefined
  const fits = (list: Row[]) => list.every((r, i) => !i || add(list[i - 1].balance!, r.amount) === r.balance)
  const ordered = fits(rows) ? rows : fits([...rows].reverse()) ? [...rows].reverse() : undefined
  if (!ordered) return { consistent: false as const }
  return { consistent: true as const, opening: add(ordered[0].balance!, negate(ordered[0].amount)), closing: ordered.at(-1)!.balance!, last: ordered.at(-1)!.date }
}

export default function Import() {
  const { db } = useMoney()
  const catalogue = useCatalogue()
  const [text, setText] = useState('')
  const [accountId, setAccountId] = useState('')
  const [format, setFormat] = useState<(typeof dateFormats)[number]>('DD/MM/YYYY')
  const [map, setMap] = useState<Mapping>({ date: '', description: '', debit: '', credit: '', amount: '', balance: '', reference: '' })
  const [positiveIsIn, setPositiveIsIn] = useState(true)
  const [spend, setSpend] = useState('cat-misc'), [earn, setEarn] = useState('cat-other-income'), [counter, setCounter] = useState('')
  const [plan, setPlan] = useState<Decision[] | null>(null)
  const [overrides, setOverrides] = useState<Record<number, string>>({})
  const [offset, setOffset] = useState(0)
  const [error, setError] = useState(''), [done, setDone] = useState('')
  const batches = useLiveQuery(async () => (await history(db)).filter((b) => b.dataset === 'moneyTransactions'), [db])
  const table = useMemo(() => { try { return text.trim() ? { rows: parsedTable(text.replace(/^\uFEFF/, '')), error: '' } : undefined } catch (e) { return { rows: [], error: message(e) } } }, [text])
  const headers = table?.rows.length ? Object.keys(table.rows[0]) : []
  const account = catalogue?.account.get(accountId)
  const parsed = useMemo(() => (table && account && map.date && (map.amount || map.debit || map.credit) ? statementRows(table.rows, map, format, account.currency, positiveIsIn) : undefined), [table, account, map, format, positiveIsIn])
  const balance = parsed && runningBalance(parsed.rows)
  const recorded = useLiveQuery(async () => (account && balance?.consistent ? await bookOf(db, account.id, account.currency, balance.last) : undefined), [db, account, balance && balance.consistent && balance.last])
  if (!catalogue) return null
  function inputs() {
    if (!parsed || !account) throw Error('Choose an account and map the date and amount columns.')
    return parsed.rows.map((r, i) => {
      const category = overrides[i] ?? (r.amount < 0 ? spend : earn)
      const c = counter && category === 'transfer'
        ? (r.amount < 0 ? compose.transfer(account.id, counter, account.currency, negate(r.amount)) : compose.transfer(counter, account.id, account.currency, r.amount))
        : r.amount < 0 ? compose.expense(account.id, account.currency, [{ categoryId: category, amount: negate(r.amount) }]) : compose.income(account.id, account.currency, [{ categoryId: category, amount: r.amount }])
      // The statement account's posting comes first so duplicate detection compares that account.
      const postings = [...c.postings].sort((a, b) => Number(b.accountId === account.id) - Number(a.accountId === account.id))
      return { ...stampRow(), date: r.date, type: c.type, payee: r.description.slice(0, 240) || undefined, description: [r.description.length > 240 ? r.description : '', r.reference ? 'Ref ' + r.reference : ''].filter(Boolean).join(' · ') || undefined, tags: ['statement'], postings, receipts: [], refs: [] }
    })
  }
  async function review() {
    setError(''); setDone('')
    try { setPlan(await preview(db, 'moneyTransactions', inputs())); setOffset(0) } catch (e) { setError(message(e)) }
  }
  async function apply() {
    if (!plan) return
    setError('')
    try {
      const result = await commit(db, 'moneyTransactions', plan)
      setDone(result.added + ' transactions added, ' + result.skipped + ' skipped. You can undo this batch below until later changes depend on it.')
      setPlan(null)
    } catch (e) { setError(message(e)) }
  }
  const selected = plan?.filter((d) => d.action !== 'Skip').length ?? 0
  const totals = parsed && { debits: add(0, ...parsed.rows.filter((r) => r.amount < 0).map((r) => negate(r.amount))), credits: add(0, ...parsed.rows.filter((r) => r.amount > 0).map((r) => r.amount)) }
  const mapField = (k: keyof Mapping, label: string) => <label key={k}>{label}<select value={map[k]} onChange={(e) => { setMap({ ...map, [k]: e.target.value }); setPlan(null) }}><option value="">Not in this file</option>{headers.map((h) => <option key={h} value={h}>{h}</option>)}</select></label>
  return (
    <>
      <h1>Import a bank or card statement</h1>
      <p className="mo-note">Statements are read on this device only; nothing is uploaded. Matching dates and amounts are flagged as possible duplicates and start on Skip, but are never assumed to be the same transaction. Successful imports can be undone from the Data Studio journal.</p>
      <section className="mo-card mo-form">
        <h2>1 · Statement</h2>
        <AccountSelect label="Statement account" value={accountId} onChange={(v) => { setAccountId(v); setPlan(null) }} accounts={catalogue.accounts} />
        <label>CSV or TSV file<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { if (file.size > 10 * 1024 * 1024) setError('Maximum 10 MiB.'); else { setText(await file.text()); setPlan(null) } } }} /></label>
        <details><summary>Or paste the statement text</summary><textarea rows={6} value={text} onChange={(e) => { setText(e.target.value); setPlan(null) }} aria-label="Statement text" /></details>
        {table?.error && <p role="alert" className="mo-alert">{table.error}</p>}
      </section>
      {headers.length > 0 && account && <section className="mo-card mo-form">
        <h2>2 · Columns and formats</h2>
        <div className="mo-grid">{mapField('date', 'Date')}{mapField('description', 'Description')}{mapField('debit', 'Debit (money out)')}{mapField('credit', 'Credit (money in)')}{mapField('amount', 'Single signed amount')}{mapField('balance', 'Running balance (optional)')}{mapField('reference', 'Reference (optional)')}
          <label>Date format<select value={format} onChange={(e) => { setFormat(e.target.value as typeof format); setPlan(null) }}>{dateFormats.map((f) => <option key={f}>{f}</option>)}</select></label>
          {map.amount && <label>Positive amounts mean<select value={positiveIsIn ? 'in' : 'out'} onChange={(e) => { setPositiveIsIn(e.target.value === 'in'); setPlan(null) }}><option value="in">Money in</option><option value="out">Money out (common for card statements)</option></select></label>}
        </div>
        <p className="mo-note">Amounts may use Indian (1,23,456.78) or international grouping, ₹ or Rs., parentheses, or Cr/Dr suffixes.</p>
        <div className="mo-grid">
          <CategorySelect label="Default category for money out" value={spend} onChange={setSpend} categories={catalogue.categories} kind="expense" roles />
          <CategorySelect label="Default category for money in" value={earn} onChange={setEarn} categories={catalogue.categories} kind="income" roles />
          <AccountSelect label="Transfers are with (optional, e.g. the bank that pays this card)" value={counter} onChange={setCounter} accounts={catalogue.accounts} filter={(a) => a.id !== accountId && a.currency === account.currency} empty="No transfer account" />
        </div>
        {parsed && <>
          {parsed.errors.length > 0 && <div role="alert" className="mo-alert"><p>{parsed.errors.length} rows could not be read and will not be imported:</p><ul>{parsed.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul></div>}
          <div className="mo-stat-group"><Stat label="Rows read">{parsed.rows.length}</Stat><Stat label="Total money out"><Amount value={totals!.debits} currency={account.currency} /></Stat><Stat label="Total money in"><Amount value={totals!.credits} currency={account.currency} /></Stat><Stat label="Net change"><Amount value={add(totals!.credits, negate(totals!.debits))} currency={account.currency} sign /></Stat></div>
          {balance && (balance.consistent ? <p>Running balance checks out: implied opening <Amount value={balance.opening} currency={account.currency} />, closing <Amount value={balance.closing} currency={account.currency} /> on {balance.last}.{recorded !== undefined && <> MoneyOS currently records <Amount value={isLiability(account.kind) ? negate(recorded) : recorded} currency={account.currency} /> on that date; after importing the selected rows, compare again with <Link to={href('accounts/' + account.id)}>Reconcile</Link>.</>}</p> : <p role="alert" className="mo-alert">The running balance column does not match the amounts in either order. Check the debit/credit mapping and sign before importing.</p>)}
          <button className="mo-primary" onClick={review} disabled={!parsed.rows.length}>Preview import</button>
        </>}
      </section>}
      {plan && account && <section className="mo-card">
        <h2>3 · Review</h2>
        <p>{plan.filter((d) => d.message === 'New').length} new · {plan.filter((d) => d.message.includes('uplicate') || d.message.includes('match')).length} possible duplicates (start on Skip) · {plan.filter((d) => d.message.startsWith('Blocked')).length} blocked</p>
        <div className="mo-row"><button type="button" onClick={() => setPlan(plan.map((d) => (d.add && d.action === 'Skip' && !d.message.startsWith('Blocked') ? { ...d, action: 'Add' } : d)))}>Add all possible duplicates too</button><button type="button" onClick={() => setPlan(plan.map((d) => (d.message === 'New' ? d : { ...d, action: 'Skip' })))}>Skip all possible duplicates</button></div>
        <table className="mo-table"><thead><tr><th scope="col">Row</th><th scope="col">Date</th><th scope="col">Description</th><th scope="col" className="mo-num">Amount</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Import?</th></tr></thead>
          <tbody>{plan.slice(offset, offset + 25).map((d, k) => {
            const i = offset + k, row = parsed!.rows[i]
            return <tr key={i} className={d.action === 'Skip' ? 'mo-muted' : ''}><td>{row.line}</td><td>{row.date}</td><td>{row.description}</td><td className="mo-num"><Amount value={row.amount} currency={account.currency} sign /></td>
              <td><select aria-label={'Category for row ' + row.line} value={overrides[i] ?? (row.amount < 0 ? spend : earn)} onChange={(e) => { setOverrides({ ...overrides, [i]: e.target.value }); setPlan(null) }}>{counter && <option value="transfer">Transfer with {catalogue.account.get(counter)?.name}</option>}{catalogue.categories.filter((c) => c.kind === (row.amount < 0 ? 'expense' : 'income')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td>
              <td>{d.message}</td>
              <td>{d.message.startsWith('Blocked') ? '—' : <label className="mo-check"><input type="checkbox" checked={d.action !== 'Skip'} disabled={!d.add} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, action: e.target.checked ? 'Add' : 'Skip' } : x)))} />Add</label>}</td></tr>
          })}</tbody></table>
        <div className="mo-row mo-pager"><button disabled={!offset} onClick={() => setOffset(offset - 25)}>Previous</button><span>{offset + 1}–{Math.min(offset + 25, plan.length)} of {plan.length}</span><button disabled={offset + 25 >= plan.length} onClick={() => setOffset(offset + 25)}>Next</button></div>
        <p>Changing a category returns to the column step so the preview can be rebuilt.</p>
        <button className="mo-primary" disabled={!selected} onClick={apply}>Import {selected} transactions into {account.name}</button>
      </section>}
      <Problem error={error} />
      {done && <p role="status" className="mo-ok">{done}</p>}
      <section className="mo-card"><h2>Recent ledger imports</h2>
        {batches?.length ? <ul className="mo-list">{batches.map((b) => <li key={b.id}><span>{b.at.slice(0, 16).replace('T', ' ')} · {b.added} added · {b.skipped} skipped</span><button onClick={async () => { setError(''); try { await undo(db, b.id); setDone('Import undone.') } catch (e) { setError(message(e)) } }}>Undo</button></li>)}</ul> : <Empty>No ledger imports yet.</Empty>}
      </section>
    </>
  )
}
