import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { newId } from '../../core/identity'
import { add, decimal, decimalText, negate, plain, share } from '../../core/money'
import { isLiability, refTables, valuedKinds, type Posting, type TransactionType } from '../../core/money-schema'
import { blankTransaction, bookOf, saveTransaction, type Transaction, type TransactionInput } from './ledger'
import * as compose from './compose'
import { AccountSelect, Amount, AmountInput, CategorySelect, Problem, href, message, toMinor, optionalMinor, toText, useMoney, type Catalogue } from './ui'

type Line = { categoryId: string; amount: string; memo?: string }
type Leg = { target: string; amount: string; currency: string; holdingId?: string; units?: string; memo?: string }
const simpleTypes: TransactionType[] = ['Expense', 'Income', 'Transfer', 'Refund', 'Investment purchase', 'Investment sale', 'Loan received', 'Loan repayment', 'Opening balance', 'Currency conversion']
type Form = {
  type: TransactionType | 'Advanced'; date: string; payee: string; description: string; tags: string; notes: string; receipts: string; arcId: string
  recurringId: string; occurrence: string; compensationId: string; refs: { table: (typeof refTables)[number]; id: string }[]
  account: string; to: string; lines: Line[]; deductions: Line[]; retained: { accountId: string; amount: string }[]
  amount: string; fee: string; interest: string; holdingId: string; units: string; cost: string; toAmount: string; rate: string; legs: Leg[]
}
const emptyLine = (categoryId = ''): Line => ({ categoryId, amount: '' })

/** Turns a stored transaction back into the simplest form that represents it exactly. */
function decompose(t: Transaction, c: Catalogue): Partial<Form> {
  const accounts = t.postings.filter((p) => p.accountId), cats = t.postings.filter((p) => p.categoryId)
  const cur = t.postings[0].currency
  const line = (p: Posting, sign: 1 | -1): Line => ({ categoryId: p.categoryId!, amount: plain(sign * p.amount, p.currency), memo: p.memo })
  if (t.type === 'Expense' && accounts.length === 1 && cats.every((p) => p.amount > 0)) return { type: 'Expense', account: accounts[0].accountId, lines: cats.map((p) => line(p, 1)) }
  if (t.type === 'Refund' && accounts.length === 1) return { type: 'Refund', account: accounts[0].accountId, lines: cats.map((p) => line(p, -1)) }
  if (t.type === 'Income' && accounts.length >= 1 && accounts[0].amount > 0) {
    const earned = cats.filter((p) => c.category.get(p.categoryId!)?.kind === 'income'), deductions = cats.filter((p) => c.category.get(p.categoryId!)?.kind === 'expense')
    if (earned.every((p) => p.amount < 0) && deductions.every((p) => p.amount > 0) && accounts.every((p) => p.amount > 0))
      return { type: 'Income', account: accounts[0].accountId, lines: earned.map((p) => line(p, -1)), deductions: deductions.map((p) => line(p, 1)), retained: accounts.slice(1).map((p) => ({ accountId: p.accountId!, amount: plain(p.amount, cur) })) }
  }
  if (t.type === 'Transfer' && accounts.length === 2 && cats.length <= 1) {
    const from = accounts.find((p) => p.amount < 0), to = accounts.find((p) => p.amount > 0)
    if (from && to) return { type: 'Transfer', account: from.accountId, to: to.accountId, amount: plain(to.amount, cur), fee: cats[0] ? plain(cats[0].amount, cur) : '' }
  }
  if (t.type === 'Opening balance' && accounts.length === 1) {
    const a = c.account.get(accounts[0].accountId!)
    return { type: 'Opening balance', account: accounts[0].accountId, amount: plain(a && isLiability(a.kind) ? -accounts[0].amount : accounts[0].amount, cur) }
  }
  return { type: 'Advanced' }
}
function legsOf(t: Transaction): Leg[] {
  return t.postings.map((p) => ({ target: p.accountId ? 'a:' + p.accountId : 'c:' + p.categoryId, amount: plain(p.amount, p.currency), currency: p.currency, holdingId: p.holdingId, units: p.units, memo: p.memo }))
}

export function TransactionEditor({ catalogue, existing, done }: { catalogue: Catalogue; existing?: Transaction; done?: () => void }) {
  const { db, today, arcs } = useMoney()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const recurring = useLiveQuery(() => db.rows('moneyRecurring').toArray(), [db])
  const compensation = useLiveQuery(() => db.rows('moneyCompensation').orderBy('effective').reverse().toArray(), [db])
  const [form, setForm] = useState<Form>(() => {
    const base: Form = {
      type: 'Expense', date: today, payee: '', description: '', tags: '', notes: '', receipts: '', arcId: '', recurringId: '', occurrence: '', compensationId: '', refs: [],
      account: params.get('account') ?? catalogue.accounts.find((a) => !a.archived && !valuedKinds.includes(a.kind) && !isLiability(a.kind))?.id ?? '', to: '',
      lines: [emptyLine('cat-food')], deductions: [], retained: [], amount: '', fee: '', interest: '', holdingId: '', units: '', cost: '', toAmount: '', rate: '', legs: [],
    }
    if (existing) return { ...base, ...decompose(existing, catalogue), legs: legsOf(existing), date: existing.date, payee: existing.payee ?? '', description: existing.description ?? '', tags: existing.tags.join(', '), notes: existing.notes ?? '', receipts: existing.receipts.join('\n'), arcId: existing.arcId ?? '', recurringId: existing.recurringId ?? '', occurrence: existing.occurrence ?? '', compensationId: existing.compensationId ?? '', refs: existing.refs }
    const type = params.get('type') as TransactionType | null
    return { ...base, type: type && simpleTypes.includes(type) ? type : base.type, date: params.get('date') ?? today }
  })
  const put = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  // Prefill from a recurring schedule only when explicitly opened from an obligation.
  const rule = recurring?.find((r) => r.id === params.get('recurring'))
  useEffect(() => {
    if (!rule || existing) return
    setForm((f) => ({
      ...f, recurringId: rule.id, occurrence: params.get('date') ?? f.date, payee: rule.title,
      type: rule.direction === 'Transfer' ? 'Transfer' : rule.direction === 'Incoming' ? 'Income' : 'Expense', account: rule.accountId, to: rule.toAccountId ?? '',
      lines: [{ categoryId: rule.categoryId ?? '', amount: plain(rule.amount, rule.currency) }], amount: plain(rule.amount, rule.currency),
    }))
  }, [rule, existing, params])
  const [error, setError] = useState('')
  const account = catalogue.account.get(form.account), currency = account?.currency ?? 'INR'
  const holdings = catalogue.holdings.filter((h) => h.accountId === (form.type === 'Investment sale' ? form.account : form.to) && !h.archived)
  // Average-cost suggestion for sales; the person can override it with their own cost basis.
  const suggestion = useLiveQuery(async () => {
    if (form.type !== 'Investment sale' || !form.holdingId || !form.units) return undefined
    try {
      const rows = await db.rows('moneyTransactions').where('holdings').equals(form.holdingId).toArray()
      let held = 0n
      for (const t of rows) if (t.status === 'Posted' && t.date <= form.date && t.id !== existing?.id) for (const p of t.postings) if (p.holdingId === form.holdingId && p.accountId && p.units) held += decimal(p.units)
      if (held <= 0n) return undefined
      const cost = await bookOf(db, 'h:' + form.holdingId, currency, form.date)
      return { held: decimalText(held), cost: share(cost, form.units, decimalText(held)) }
    } catch { return undefined }
  }, [db, form.type, form.holdingId, form.units, form.date, currency, existing?.id])

  function postings(): compose.Composed {
    const lines = (rows: Line[], cur = currency) => rows.filter((l) => l.categoryId || l.amount).map((l) => {
      if (!l.categoryId) throw Error('Choose a category for every line.')
      return { categoryId: l.categoryId, amount: toMinor(l.amount, cur), memo: l.memo || undefined }
    })
    if (form.type !== 'Advanced' && !account) throw Error('Choose an account.')
    switch (form.type) {
      case 'Expense': return compose.expense(form.account, currency, lines(form.lines))
      case 'Refund': return compose.refund(form.account, currency, lines(form.lines))
      case 'Income': return compose.income(form.account, currency, lines(form.lines), lines(form.deductions), form.retained.filter((r) => r.accountId).map((r) => ({ accountId: r.accountId, amount: toMinor(r.amount, currency) })))
      case 'Transfer': return compose.transfer(form.account, form.to, currency, toMinor(form.amount, currency), optionalMinor(form.fee, currency))
      case 'Opening balance': return compose.opening(form.account, currency, toMinor(form.amount, currency), isLiability(account!.kind))
      case 'Investment purchase': return compose.purchase({ from: form.account, to: form.to, currency, amount: toMinor(form.amount, currency), holdingId: form.holdingId || undefined, units: form.units || undefined, fees: optionalMinor(form.fee, currency) })
      case 'Investment sale': return compose.sale({ from: form.account, to: form.to, currency, proceeds: toMinor(form.amount, currency), cost: toMinor(form.cost, currency), holdingId: form.holdingId || undefined, units: form.units || undefined, fees: optionalMinor(form.fee, currency) })
      case 'Loan received': return compose.loanReceived(form.account, form.to, currency, toMinor(form.amount, currency), optionalMinor(form.fee, currency))
      case 'Loan repayment': return compose.repayment(form.account, form.to, currency, toMinor(form.amount, currency), optionalMinor(form.interest, currency) ?? 0, optionalMinor(form.fee, currency))
      case 'Currency conversion': {
        const target = catalogue.account.get(form.to)
        if (!target) throw Error('Choose the destination account.')
        if (!form.rate.trim()) throw Error('Record the exchange rate you received.')
        decimal(form.rate)
        return compose.conversion({ accountId: form.account, currency, amount: toMinor(form.amount, currency) }, { accountId: target.id, currency: target.currency, amount: toMinor(form.toAmount, target.currency) }, form.rate.trim())
      }
      case 'Advanced': {
        const legs: Posting[] = form.legs.map((l) => {
          if (!l.target) throw Error('Choose an account or category for every line.')
          const [kind, id] = [l.target.slice(0, 1), l.target.slice(2)]
          const cur = kind === 'a' ? catalogue.account.get(id)?.currency ?? l.currency : l.currency
          return { id: newId(), ...(kind === 'a' ? { accountId: id } : { categoryId: id }), amount: toMinor(l.amount, cur), currency: cur, holdingId: l.holdingId || undefined, units: l.units || undefined, memo: l.memo || undefined }
        })
        return { type: existing && existing.type !== 'Reversal' ? existing.type : 'Expense', postings: legs, rate: existing?.rate }
      }
    }
    throw Error('Choose a transaction type.')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const c = postings()
      const input: TransactionInput = {
        ...(existing ?? blankTransaction(form.date)), ...c, date: form.date, payee: form.payee, description: form.description,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean), notes: form.notes || undefined, receipts: form.receipts.split('\n').map((r) => r.trim()).filter(Boolean),
        arcId: form.arcId || undefined, recurringId: form.recurringId || undefined, occurrence: form.recurringId ? form.occurrence || form.date : undefined,
        compensationId: form.compensationId || undefined, refs: form.refs, reverses: existing?.reverses,
      }
      if (existing?.type === 'Reversal') throw Error('Void a reversal and reverse again instead of editing it.')
      const row = await saveTransaction(db, input, existing?.updated)
      if (done) done()
      else navigate(href('ledger/' + row.id), { replace: true })
    } catch (err) { setError(message(err)) }
  }
  const lineEditor = (key: 'lines' | 'deductions', kind: 'expense' | 'income', label: string) => (
    <fieldset className="mo-lines"><legend>{label}</legend>
      {form[key].map((l, i) => <div className="mo-row" key={i}>
        <CategorySelect label={'Category ' + (i + 1)} value={l.categoryId} onChange={(v) => put(key, form[key].map((x, j) => (j === i ? { ...x, categoryId: v } : x)))} categories={catalogue.categories} kind={kind} roles={key === 'deductions' || kind === 'income'} />
        <AmountInput label={'Amount ' + (i + 1)} currency={currency} value={l.amount} onChange={(v) => put(key, form[key].map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
        <label>Note<input value={l.memo ?? ''} onChange={(e) => put(key, form[key].map((x, j) => (j === i ? { ...x, memo: e.target.value } : x)))} /></label>
        {(form[key].length > 1 || key === 'deductions') && <button type="button" onClick={() => put(key, form[key].filter((_, j) => j !== i))}>Remove</button>}
      </div>)}
      <button type="button" onClick={() => put(key, [...form[key], emptyLine(key === 'deductions' ? 'cat-tax' : '')])}>{key === 'deductions' ? 'Add deduction' : 'Add split line'}</button>
    </fieldset>
  )
  const total = useMemo(() => { try { return add(0, ...form.lines.filter((l) => l.amount).map((l) => toMinor(l.amount, currency))) } catch { return undefined } }, [form.lines, currency])
  const valued = (a: { kind: (typeof valuedKinds)[number] | string }) => valuedKinds.includes(a.kind as (typeof valuedKinds)[number])
  return (
    <form className="mo-card mo-form" onSubmit={submit}>
      <h2>{existing ? 'Correct transaction' : 'Record a transaction'}</h2>
      {existing && <p className="mo-note">Corrections keep the original creation time and add the previous version to this transaction’s history.</p>}
      <div className="mo-grid">
        <label>Type<select value={form.type} onChange={(e) => put('type', e.target.value as Form['type'])} disabled={Boolean(existing) && form.type === 'Advanced'}>{[...simpleTypes, 'Advanced'].map((t) => <option key={t} value={t}>{t === 'Advanced' ? 'Advanced postings' : t}</option>)}</select></label>
        <label>Effective date<input type="date" required value={form.date} onChange={(e) => put('date', e.target.value)} /></label>
        <label>{form.type === 'Income' ? 'Source' : 'Merchant or payee'}<input value={form.payee} onChange={(e) => put('payee', e.target.value)} /></label>
      </div>
      {form.type === 'Expense' || form.type === 'Refund' ? <>
        <AccountSelect label={form.type === 'Refund' ? 'Refunded to' : 'Paid from'} value={form.account} onChange={(v) => put('account', v)} accounts={catalogue.accounts} />
        {lineEditor('lines', 'expense', form.lines.length > 1 ? 'Split across categories' : 'Category')}
        {total !== undefined && form.lines.length > 1 && <p>Total <Amount value={total} currency={currency} /></p>}
      </> : form.type === 'Income' ? <>
        <AccountSelect label="Received into" value={form.account} onChange={(v) => put('account', v)} accounts={catalogue.accounts} />
        {lineEditor('lines', 'income', 'Gross amounts')}
        {lineEditor('deductions', 'expense', 'Deductions withheld (optional: tax, professional tax, insurance)')}
        <fieldset className="mo-lines"><legend>Retained in your own accounts (optional: employee PF, VPF)</legend>
          {form.retained.map((r, i) => <div className="mo-row" key={i}><AccountSelect label="Account" value={r.accountId} onChange={(v) => put('retained', form.retained.map((x, j) => (j === i ? { ...x, accountId: v } : x)))} accounts={catalogue.accounts} filter={(a) => a.currency === currency && !isLiability(a.kind)} /><AmountInput label="Amount" value={r.amount} onChange={(v) => put('retained', form.retained.map((x, j) => (j === i ? { ...x, amount: v } : x)))} /><button type="button" onClick={() => put('retained', form.retained.filter((_, j) => j !== i))}>Remove</button></div>)}
          <button type="button" onClick={() => put('retained', [...form.retained, { accountId: '', amount: '' }])}>Add retained amount</button>
        </fieldset>
        {!!compensation?.length && <label>Compensation package<select value={form.compensationId} onChange={(e) => put('compensationId', e.target.value)}><option value="">Not linked</option>{compensation.map((c) => <option key={c.id} value={c.id}>{c.employer} · from {c.effective}</option>)}</select></label>}
      </> : form.type === 'Advanced' ? <Postings form={form} put={put} catalogue={catalogue} />
        : <div className="mo-grid">
          <AccountSelect label={form.type === 'Loan received' ? 'Loan account' : form.type === 'Investment sale' ? 'Investment account' : form.type === 'Opening balance' ? 'Account' : 'From'} value={form.account} onChange={(v) => put('account', v)} accounts={catalogue.accounts} filter={form.type === 'Loan received' ? (a) => isLiability(a.kind) && a.kind !== 'Credit card' : form.type === 'Investment sale' ? valued : undefined} />
          {form.type !== 'Opening balance' && <AccountSelect label={form.type === 'Loan repayment' ? 'Loan account' : form.type === 'Investment purchase' ? 'Investment account' : 'To'} value={form.to} onChange={(v) => put('to', v)} accounts={catalogue.accounts} filter={form.type === 'Loan repayment' ? (a) => isLiability(a.kind) && a.kind !== 'Credit card' : form.type === 'Investment purchase' ? valued : form.type === 'Currency conversion' ? (a) => a.currency !== currency : (a) => a.currency === currency && a.id !== form.account} />}
          {(form.type === 'Investment purchase' || form.type === 'Investment sale') && <>
            <label>Holding (optional)<select value={form.holdingId} onChange={(e) => put('holdingId', e.target.value)}><option value="">No specific holding</option>{holdings.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
            <label>Units{form.type === 'Investment sale' && suggestion ? ' (held ' + suggestion.held + ')' : ''}<input inputMode="decimal" value={form.units} onChange={(e) => put('units', e.target.value)} placeholder="e.g. 12.345" /></label>
          </>}
          <AmountInput label={form.type === 'Opening balance' ? (account && isLiability(account.kind) ? 'Amount owed' : 'Balance') : form.type === 'Loan repayment' ? 'Principal repaid' : form.type === 'Investment sale' ? 'Sale proceeds' : form.type === 'Currency conversion' ? 'Amount sent (' + currency + ')' : 'Amount'} value={form.amount} onChange={(v) => put('amount', v)} currency={currency} required />
          {form.type === 'Investment sale' && <label>Cost basis of units sold<input inputMode="decimal" required value={form.cost} onChange={(e) => put('cost', e.target.value)} />{suggestion && <button type="button" onClick={() => put('cost', toText(suggestion.cost, currency))}>Use average cost <Amount value={suggestion.cost} currency={currency} /></button>}</label>}
          {form.type === 'Loan repayment' && <AmountInput label="Interest" value={form.interest} onChange={(v) => put('interest', v)} currency={currency} />}
          {form.type === 'Currency conversion' && <><AmountInput label={'Amount received (' + (catalogue.account.get(form.to)?.currency ?? '—') + ')'} value={form.toAmount} onChange={(v) => put('toAmount', v)} currency={catalogue.account.get(form.to)?.currency} required /><label>Rate used ({currency} per 1 {catalogue.account.get(form.to)?.currency ?? 'unit'})<input inputMode="decimal" required value={form.rate} onChange={(e) => put('rate', e.target.value)} /></label></>}
          {['Transfer', 'Investment purchase', 'Investment sale', 'Loan received', 'Loan repayment'].includes(form.type) && <AmountInput label="Fees or charges (optional)" value={form.fee} onChange={(v) => put('fee', v)} currency={currency} />}
        </div>}
      {form.type === 'Transfer' && <p className="mo-note">Transfers between your own accounts, including credit card bill payments, are neither income nor spending.</p>}
      {form.type === 'Investment purchase' && <p className="mo-note">Purchases move money into an asset. They are not counted as consumption spending.</p>}
      <details><summary>Description, tags, receipts and connections</summary>
        <label>Description<input value={form.description} onChange={(e) => put('description', e.target.value)} /></label>
        <label>Tags, separated by commas<input value={form.tags} onChange={(e) => put('tags', e.target.value)} /></label>
        <label>Receipt references (one per line: where the bill or invoice is kept)<textarea rows={2} value={form.receipts} onChange={(e) => put('receipts', e.target.value)} /></label>
        <label>Private notes<textarea rows={2} value={form.notes} onChange={(e) => put('notes', e.target.value)} /></label>
        <div className="mo-grid">
          <label>Arc<select value={form.arcId} onChange={(e) => put('arcId', e.target.value)}><option value="">No arc</option>{arcs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Recurring schedule<select value={form.recurringId} onChange={(e) => put('recurringId', e.target.value)}><option value="">Not recurring</option>{recurring?.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
          {form.recurringId && <label>Occurrence date<input type="date" value={form.occurrence} onChange={(e) => put('occurrence', e.target.value)} /></label>}
        </div>
        <References value={form.refs} onChange={(v) => put('refs', v)} />
      </details>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">{existing ? 'Save correction' : 'Save transaction'}</button>{done ? <button type="button" onClick={done}>Cancel</button> : <Link to={href('ledger')}>Cancel</Link>}</div>
    </form>
  )
}

function Postings({ form, put, catalogue }: { form: Form; put: <K extends keyof Form>(k: K, v: Form[K]) => void; catalogue: Catalogue }) {
  const legs = form.legs
  const set = (i: number, patch: Partial<Leg>) => put('legs', legs.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const totals = new Map<string, number>()
  let readable = true
  for (const l of legs) {
    try { const cur = l.target.startsWith('a:') ? catalogue.account.get(l.target.slice(2))?.currency ?? l.currency : l.currency; totals.set(cur, add(totals.get(cur) ?? 0, l.amount ? toMinor(l.amount, cur) : 0)) } catch { readable = false }
  }
  return (
    <fieldset className="mo-lines"><legend>Postings (positive increases assets or expenses; negative increases liabilities or income)</legend>
      {legs.map((l, i) => {
        const a = l.target.startsWith('a:') ? catalogue.account.get(l.target.slice(2)) : undefined
        return <div className="mo-row" key={i}>
          <label>Line {i + 1}<select value={l.target} onChange={(e) => set(i, { target: e.target.value, holdingId: undefined, units: undefined })}><option value="">Choose</option><optgroup label="Accounts">{catalogue.accounts.map((x) => <option key={x.id} value={'a:' + x.id}>{x.name}</option>)}</optgroup><optgroup label="Categories">{catalogue.categories.map((x) => <option key={x.id} value={'c:' + x.id}>{x.name}</option>)}</optgroup></select></label>
          <label>Signed amount<input inputMode="decimal" value={l.amount} onChange={(e) => set(i, { amount: e.target.value })} /></label>
          {!a && <label>Currency<input value={l.currency} maxLength={3} onChange={(e) => set(i, { currency: e.target.value.toUpperCase() })} /></label>}
          {a && catalogue.holdings.some((h) => h.accountId === a.id) && <><label>Holding<select value={l.holdingId ?? ''} onChange={(e) => set(i, { holdingId: e.target.value || undefined })}><option value="">None</option>{catalogue.holdings.filter((h) => h.accountId === a.id).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label><label>Units<input value={l.units ?? ''} onChange={(e) => set(i, { units: e.target.value || undefined })} /></label></>}
          <button type="button" onClick={() => put('legs', legs.filter((_, j) => j !== i))}>Remove</button>
        </div>
      })}
      <button type="button" onClick={() => put('legs', [...legs, { target: '', amount: '', currency: 'INR' }])}>Add posting</button>
      <p aria-live="polite">{!readable ? 'Check the amounts.' : [...totals].every(([, v]) => v === 0) ? 'Balanced.' : <>Unbalanced by {[...totals].filter(([, v]) => v).map(([c, v]) => <Amount key={c} value={negate(v)} currency={c} />)}</>}</p>
    </fieldset>
  )
}

const refLabels: Record<(typeof refTables)[number], string> = { arcs: 'Arc', journeys: 'Explorer journey', places: 'Explorer place', hobbies: 'Playground hobby', creativeProjects: 'Creative project', books: 'Library book', media: 'Cinema title', vitalityEntries: 'Vitality entry', brainEntries: 'Second Brain', lifeEntries: 'Life in Chapters', dreams: 'Before 30 dream' }
export function References({ value, onChange }: { value: { table: (typeof refTables)[number]; id: string }[]; onChange: (v: { table: (typeof refTables)[number]; id: string }[]) => void }) {
  const { db } = useMoney()
  const [table, setTable] = useState<(typeof refTables)[number]>('journeys')
  const [query, setQuery] = useState('')
  const options = useLiveQuery(async () => {
    const rows = (await db.rows(table).limit(2000).toArray()) as { id: string; title?: string; name?: string; kind?: string; date?: string }[]
    return rows.map((r) => ({ id: r.id, label: r.title || r.name || [r.kind, r.date].filter(Boolean).join(' · ') || r.id })).filter((r) => r.label.toLowerCase().includes(query.toLowerCase())).slice(0, 50)
  }, [db, table, query])
  const names = useLiveQuery(async () => Promise.all(value.map(async (r) => { const row = (await db.rows(r.table).get(r.id)) as { title?: string; name?: string } | undefined; return row?.title || row?.name || 'Unavailable record' })), [db, value])
  return (
    <fieldset className="mo-lines"><legend>Connected Atlas records</legend>
      <ul>{value.map((r, i) => <li key={r.table + r.id}>{refLabels[r.table]} · {names?.[i] ?? '…'} <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</button></li>)}</ul>
      <div className="mo-row">
        <label>World<select value={table} onChange={(e) => setTable(e.target.value as (typeof refTables)[number])}>{refTables.map((t) => <option key={t} value={t}>{refLabels[t]}</option>)}</select></label>
        <label>Find<input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label>Record<select value="" onChange={(e) => e.target.value && !value.some((r) => r.table === table && r.id === e.target.value) && onChange([...value, { table, id: e.target.value }])}><option value="">Link a record</option>{options?.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      </div>
    </fieldset>
  )
}
export { refLabels }
