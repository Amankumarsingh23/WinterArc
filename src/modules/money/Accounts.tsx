import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { newId, stampRow } from '../../core/identity'
import { currencies, currencyCode } from '../../core/money'
import { accountKinds, holdingKinds, isLiability, valuedKinds } from '../../core/money-schema'
import { blankTransaction, deleteRecord, reconcile, saveRecord, saveTransaction, type Account } from './ledger'
import { amortize, position } from './analysis'
import * as compose from './compose'
import { Amount, AmountInput, Empty, Problem, Stat, href, message, optionalMinor, toMinor, toText, useCatalogue, useMoney, type Catalogue } from './ui'

export default function Accounts({ id }: { id?: string }) {
  const catalogue = useCatalogue()
  if (!catalogue) return <p className="route-loading">Opening accounts…</p>
  if (id === 'new') return <><h1>Add an account</h1><AccountEditor /></>
  if (id) return <AccountDetail id={id} catalogue={catalogue} />
  return <AccountList catalogue={catalogue} />
}

function AccountList({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const pos = useLiveQuery(() => position(db, today, { archived: true }), [db, today])
  const value = new Map(pos?.accounts.map((a) => [a.account.id, a]))
  const groups = [['Assets', (a: Account) => !isLiability(a.kind) && !a.archived], ['Liabilities', (a: Account) => isLiability(a.kind) && !a.archived], ['Archived', (a: Account) => a.archived]] as const
  return (
    <>
      <div className="mo-head"><h1>Accounts</h1><div className="mo-row"><Link className="mo-primary" to={href('accounts/new')}>＋ Add account</Link><Link to="/settings/studio?dataset=moneyAccounts">Import / export catalogue</Link></div></div>
      <p className="mo-note">MoneyOS never asks for or stores banking passwords, PINs, OTPs, or full card or account numbers. Keep at most the last four characters for recognition.</p>
      {!catalogue.accounts.length && <Empty>No accounts yet.</Empty>}
      {groups.map(([label, test]) => {
        const rows = catalogue.accounts.filter(test)
        return rows.length ? <section key={label} className="mo-card"><h2>{label}</h2><ul className="mo-list">{rows.map((a) => {
          const v = value.get(a.id)
          return <li key={a.id}><span><Link to={href('accounts/' + a.id)}><b>{a.name}</b></Link><small>{a.kind}{a.institution ? ' · ' + a.institution : ''}{a.mask ? ' · ··' + a.mask : ''}{a.reconciliations.length ? ' · reconciled through ' + a.reconciliations.at(-1)!.date : ''}</small></span>
            <span>{v ? <><Amount value={isLiability(a.kind) ? -v.book : v.value} currency={a.currency} />{v.basis !== 'Book balance' && <small> · {v.basis.toLowerCase()}</small>}</> : <Amount value={undefined} />}</span></li>
        })}</ul></section> : null
      })}
    </>
  )
}

export function AccountEditor({ existing, done }: { existing?: Account; done?: () => void }) {
  const { db, today } = useMoney()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: existing?.name ?? '', kind: existing?.kind ?? 'Savings account', currency: existing?.currency ?? 'INR', institution: existing?.institution ?? '', mask: existing?.mask ?? '', opened: existing?.opened ?? '', interestRate: existing?.interestRate ?? '', maturity: existing?.maturity ?? '', creditLimit: toText(existing?.creditLimit, existing?.currency), notes: existing?.notes ?? '', openingDate: today, opening: '' })
  const [error, setError] = useState('')
  const put = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const currency = form.currency.trim().toUpperCase()
      if (!currencyCode.test(currency)) throw Error('Use a three-letter currency code such as INR.')
      const row = await saveRecord(db, 'moneyAccounts', {
        ...(existing ?? stampRow()), reconciliations: existing?.reconciliations ?? [], archived: existing?.archived ?? false,
        name: form.name, kind: form.kind, currency, institution: form.institution.trim() || undefined, mask: form.mask.trim() || undefined, opened: form.opened || undefined,
        interestRate: form.interestRate.trim() || undefined, maturity: form.maturity || undefined, creditLimit: optionalMinor(form.creditLimit, currency), notes: form.notes || undefined,
      }, existing?.updated)
      if (!existing && form.opening.trim()) {
        const amount = toMinor(form.opening, currency)
        if (amount) await saveTransaction(db, { ...blankTransaction(form.openingDate), ...compose.opening(row.id, currency, amount, isLiability(row.kind)), payee: 'Opening balance' })
      }
      if (done) done()
      else navigate(href('accounts/' + row.id), { replace: true })
    } catch (err) { setError(message(err)) }
  }
  const liability = isLiability(form.kind as Account['kind'])
  return (
    <form className="mo-card mo-form" onSubmit={submit}>
      <div className="mo-grid">
        <label>Account name<input required value={form.name} onChange={(e) => put('name', e.target.value)} placeholder="e.g. Fictional Salary Account" /></label>
        <label>Kind<select value={form.kind} onChange={(e) => put('kind', e.target.value)}>{accountKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Currency<input list="mo-currencies" required maxLength={3} value={form.currency} onChange={(e) => put('currency', e.target.value.toUpperCase())} /></label>
        <datalist id="mo-currencies">{Object.keys(currencies).map((c) => <option key={c} value={c} />)}</datalist>
        <label>Institution (optional)<input value={form.institution} onChange={(e) => put('institution', e.target.value)} /></label>
        <label>Last four characters (optional)<input maxLength={4} pattern="[A-Za-z0-9]{1,4}" value={form.mask} onChange={(e) => put('mask', e.target.value)} /></label>
        <label>Opened (optional)<input type="date" value={form.opened} onChange={(e) => put('opened', e.target.value)} /></label>
        {(form.kind === 'Loan' || form.kind === 'Fixed or recurring deposit' || form.kind === 'Retirement (EPF, PPF, NPS)') && <><label>Interest rate % (optional)<input inputMode="decimal" value={form.interestRate} onChange={(e) => put('interestRate', e.target.value)} /></label><label>Maturity or end (optional)<input type="date" value={form.maturity} onChange={(e) => put('maturity', e.target.value)} /></label></>}
        {form.kind === 'Credit card' && <AmountInput label="Credit limit (optional)" value={form.creditLimit} onChange={(v) => put('creditLimit', v)} currency={form.currency} />}
      </div>
      {!existing && <fieldset className="mo-lines"><legend>Opening balance (optional)</legend><p className="mo-note">Recorded as an explicit Opening balance entry in the ledger, not as editable account metadata.</p><div className="mo-grid"><AmountInput label={liability ? 'Amount owed' : 'Balance'} value={form.opening} onChange={(v) => put('opening', v)} currency={form.currency} /><label>As of<input type="date" value={form.openingDate} onChange={(e) => put('openingDate', e.target.value)} /></label></div></fieldset>}
      <label>Private notes<textarea rows={2} value={form.notes} onChange={(e) => put('notes', e.target.value)} /></label>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">{existing ? 'Save account' : 'Add account'}</button>{done ? <button type="button" onClick={done}>Cancel</button> : <Link to={href('accounts')}>Cancel</Link>}</div>
    </form>
  )
}

function AccountDetail({ id, catalogue }: { id: string; catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const navigate = useNavigate()
  const account = catalogue.account.get(id)
  const pos = useLiveQuery(async () => (await position(db, today, { archived: true })).accounts.find((a) => a.account.id === id), [db, today, id])
  const valuations = useLiveQuery(() => db.rows('moneyValuations').where('accountId').equals(id).reverse().sortBy('date'), [db, id])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [rec, setRec] = useState({ date: today, statement: '', adjust: false })
  const [result, setResult] = useState<{ recorded: number; difference: number } | null>(null)
  if (!account) return <Empty action={<Link to={href('accounts')}>All accounts</Link>}>This account is unavailable.</Empty>
  if (editing) return <><h1>Edit {account.name}</h1><AccountEditor existing={account} done={() => setEditing(false)} /></>
  const liability = isLiability(account.kind)
  const act = (work: () => Promise<unknown>) => async () => { setError(''); try { await work() } catch (e) { setError(message(e)) } }
  return (
    <>
      <div className="mo-head"><div><small>{account.kind}{account.institution ? ' · ' + account.institution : ''}{account.mask ? ' · ··' + account.mask : ''}</small><h1>{account.name}</h1></div>
        <div className="mo-row"><Link className="mo-primary" to={href('ledger/new') + '?account=' + id}>＋ Transaction</Link><Link to={href('ledger') + '?account=' + id}>Account ledger</Link><button onClick={() => setEditing(true)}>Edit</button>
          <button onClick={act(() => saveRecord(db, 'moneyAccounts', { ...account, archived: !account.archived }, account.updated))}>{account.archived ? 'Restore' : 'Archive'}</button>
          <button onClick={act(async () => { if (window.confirm('Delete this account? Only accounts with no records can be deleted.')) { await deleteRecord(db, 'moneyAccounts', id); navigate(href('accounts')) } })}>Delete</button></div></div>
      <Problem error={error} />
      <div className="mo-stat-group">
        <Stat label={liability ? 'Amount owed' : 'Book balance'}>{pos ? <Amount value={liability ? -pos.book : pos.book} currency={account.currency} /> : 'Reading…'}</Stat>
        {!liability && pos && pos.basis !== 'Book balance' && <Stat label="Recorded value" note={pos.basis + (pos.latest ? ' · ' + pos.latest.date + ' · ' + pos.latest.source : '')}><Amount value={pos.value} currency={account.currency} /></Stat>}
        {account.kind === 'Credit card' && account.creditLimit !== undefined && pos && <Stat label="Available credit"><Amount value={account.creditLimit + pos.book} currency={account.currency} /></Stat>}
      </div>
      <section className="mo-card">
        <h2>Reconcile with a statement</h2>
        <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); setError(''); try { setResult(await reconcile(db, id, rec.date, toMinor(rec.statement, account.currency), rec.adjust)) } catch (err) { setError(message(err)) } }}>
          <label>Statement date<input type="date" required value={rec.date} onChange={(e) => setRec({ ...rec, date: e.target.value })} /></label>
          <AmountInput label={liability ? 'Statement amount owed' : 'Statement balance'} required value={rec.statement} onChange={(v) => setRec({ ...rec, statement: v })} currency={account.currency} />
          <label className="mo-check"><input type="checkbox" checked={rec.adjust} onChange={(e) => setRec({ ...rec, adjust: e.target.checked })} />Post an explicit balance adjustment for any difference</label>
          <button>Compare</button>
        </form>
        {result && <p role="status">Recorded {liability ? 'owed' : 'balance'}: <Amount value={result.recorded} currency={account.currency} />. Difference: <Amount value={result.difference} currency={account.currency} sign />.{result.difference ? (rec.adjust ? ' An adjustment was recorded.' : ' Look for missing or duplicated transactions before adjusting.') : ' Everything agrees.'}</p>}
        {account.reconciliations.length > 0 && <details><summary>Reconciliation history ({account.reconciliations.length})</summary><ul>{[...account.reconciliations].reverse().slice(0, 50).map((r) => <li key={r.id}>{r.date}: statement <Amount value={r.statement} currency={account.currency} />, recorded <Amount value={r.recorded} currency={account.currency} />{r.adjustmentId && <> · <Link to={href('ledger/' + r.adjustmentId)}>adjustment</Link></>}</li>)}</ul></details>}
      </section>
      {valuedKinds.includes(account.kind) && <Holdings account={account} holdings={pos?.holdings ?? []} />}
      {valuedKinds.includes(account.kind) && <section className="mo-card"><h2>Documented valuations</h2>
        <ValuationForm account={account} catalogue={catalogue} />
        {valuations?.length ? <ul className="mo-list">{valuations.slice(0, 60).map((v) => <li key={v.id}><span><b>{v.date}</b><small>{v.holdingId ? catalogue.holdings.find((h) => h.id === v.holdingId)?.name + ' · ' : ''}{v.source}{v.price ? ' · price ' + v.price : ''}</small></span><Amount value={v.value} currency={v.currency} /><button onClick={act(() => deleteRecord(db, 'moneyValuations', v.id))}>Remove</button></li>)}</ul> : <p>No valuations recorded. Until you add one, this account is shown at book value (what you put in).</p>}
      </section>}
      {account.kind === 'Loan' && <LoanSchedule account={account} />}
    </>
  )
}

function Holdings({ account, holdings }: { account: Account; holdings: NonNullable<Awaited<ReturnType<typeof position>>['accounts'][number]['holdings']> }) {
  const { db } = useMoney()
  const [form, setForm] = useState({ name: '', kind: 'Mutual fund / SIP', symbol: '', unit: 'units' })
  const [error, setError] = useState('')
  return (
    <section className="mo-card"><h2>Holdings</h2>
      {holdings.length ? <table className="mo-table"><thead><tr><th scope="col">Holding</th><th scope="col" className="mo-num">Units</th><th scope="col" className="mo-num">Invested (cost)</th><th scope="col" className="mo-num">Recorded value</th><th scope="col">Valuation</th></tr></thead>
        <tbody>{holdings.map((h) => <tr key={h.holding.id}><td>{h.holding.name}<small>{h.holding.kind}{h.holding.symbol ? ' · ' + h.holding.symbol : ''}</small></td><td className="mo-num">{h.units}</td><td className="mo-num"><Amount value={h.cost} currency={account.currency} /></td><td className="mo-num">{h.valued ? <Amount value={h.value} currency={account.currency} /> : 'No valuation'}</td><td>{h.latest ? h.latest.date + ' · ' + h.latest.source : '—'}</td></tr>)}</tbody></table> : <p>No holdings yet. Add one to track units and valuations inside this account; its money is never counted twice.</p>}
      <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); setError(''); try { await saveRecord(db, 'moneyHoldings', { ...stampRow(), accountId: account.id, name: form.name, kind: form.kind, symbol: form.symbol || undefined, unit: form.unit || undefined, archived: false }); setForm({ ...form, name: '', symbol: '' }) } catch (err) { setError(message(err)) } }}>
        <label>Holding name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Kind<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{holdingKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Symbol or scheme code (optional)<input value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} /></label>
        <label>Unit<input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
        <button>Add holding</button>
      </form>
      <Problem error={error} />
    </section>
  )
}

function ValuationForm({ account, catalogue }: { account: Account; catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const [form, setForm] = useState({ date: today, holdingId: '', value: '', price: '', source: '' })
  const [error, setError] = useState('')
  return (
    <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); setError(''); try { await saveRecord(db, 'moneyValuations', { ...stampRow(newId()), date: form.date, accountId: account.id, holdingId: form.holdingId || undefined, value: toMinor(form.value, account.currency), currency: account.currency, price: form.price.trim() || undefined, source: form.source }); setForm({ ...form, value: '', price: '' }) } catch (err) { setError(message(err)) } }}>
      <label>Valuation date<input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
      <label>For<select value={form.holdingId} onChange={(e) => setForm({ ...form, holdingId: e.target.value })}><option value="">Whole account</option>{catalogue.holdings.filter((h) => h.accountId === account.id).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
      <AmountInput label="Total value" required value={form.value} onChange={(v) => setForm({ ...form, value: v })} currency={account.currency} />
      <label>Price per unit (optional)<input inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
      <label>Source<input required value={form.source} placeholder="Statement, app screen, registrar…" onChange={(e) => setForm({ ...form, source: e.target.value })} /></label>
      <button>Record valuation</button>
      <Problem error={error} />
    </form>
  )
}

function LoanSchedule({ account }: { account: Account }) {
  const [form, setForm] = useState({ principal: '', rate: account.interestRate ?? '', months: '60', start: new Date().toISOString().slice(0, 7) + '-01' })
  let rows: ReturnType<typeof amortize> = [], error = ''
  try { if (form.principal) rows = amortize(toMinor(form.principal, account.currency), form.rate || '0', Number(form.months), form.start) } catch (e) { error = message(e) }
  return (
    <section className="mo-card"><h2>Repayment schedule (your assumptions)</h2>
      <p className="mo-note">A reducing-balance projection from the figures you enter. Your lender’s schedule is authoritative; record actual EMIs as Loan repayments that separate principal and interest.</p>
      <div className="mo-grid"><AmountInput label="Principal" value={form.principal} onChange={(v) => setForm({ ...form, principal: v })} currency={account.currency} /><label>Annual rate %<input inputMode="decimal" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} /></label><label>Instalments<input type="number" min={1} max={600} value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })} /></label><label>First instalment<input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label></div>
      <Problem error={error} />
      {rows.length > 0 && <><p>EMI <Amount value={rows[0].payment} currency={account.currency} /> · total interest <Amount value={rows.reduce((s, r) => s + r.interest, 0)} currency={account.currency} /></p>
        <div className="mo-scroll"><table className="mo-table"><thead><tr><th scope="col">#</th><th scope="col">Month</th><th scope="col" className="mo-num">Principal</th><th scope="col" className="mo-num">Interest</th><th scope="col" className="mo-num">Outstanding</th></tr></thead><tbody>{rows.slice(0, 120).map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.month}</td><td className="mo-num"><Amount value={r.principal} currency={account.currency} /></td><td className="mo-num"><Amount value={r.interest} currency={account.currency} /></td><td className="mo-num"><Amount value={r.balance} currency={account.currency} /></td></tr>)}</tbody></table></div></>}
    </section>
  )
}
