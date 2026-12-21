import { WorldMural } from '../../atlas/WorldMural'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { add, monthOf } from '../../core/money'
import { shift } from '../../core/dates'
import { blankTransaction, saveTransaction } from './ledger'
import { occurrences, position, savingsRate, summarize } from './analysis'
import * as compose from './compose'
import { Amount, AccountSelect, CategorySelect, Empty, Problem, Stat, describe, headline, href, message, toMinor, useCatalogue, useMoney, type Catalogue } from './ui'

export function QuickCapture({ catalogue, compact }: { catalogue: Catalogue; compact?: boolean }) {
  const { db, today } = useMoney()
  const lastAccount = catalogue.accounts.find((a) => !a.archived && ['Savings account', 'Digital wallet', 'Credit card', 'Cash', 'Current account'].includes(a.kind))?.id ?? ''
  const [form, setForm] = useState({ direction: 'Spent', amount: '', payee: '', categoryId: 'cat-food', accountId: lastAccount, date: today })
  const [error, setError] = useState(''), [saved, setSaved] = useState('')
  const put = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setSaved('')
    try {
      const account = catalogue.account.get(form.accountId)
      if (!account) throw Error('Choose an account.')
      if (!form.categoryId) throw Error('Choose a category.')
      const amount = toMinor(form.amount, account.currency)
      const line = [{ categoryId: form.categoryId, amount }]
      const c = form.direction === 'Spent' ? compose.expense(account.id, account.currency, line) : compose.income(account.id, account.currency, line)
      await saveTransaction(db, { ...blankTransaction(form.date), ...c, payee: form.payee })
      setSaved((form.direction === 'Spent' ? 'Expense' : 'Income') + ' recorded.')
      setForm((f) => ({ ...f, amount: '', payee: '' }))
    } catch (err) { setError(message(err)) }
  }
  const kind = form.direction === 'Spent' ? 'expense' : 'income'
  return (
    <form className={'mo-capture' + (compact ? ' mo-capture-compact' : '')} onSubmit={submit} aria-label="Quick financial capture">
      <fieldset className="mo-toggle"><legend>Direction</legend>{['Spent', 'Received'].map((d) => <label key={d}><input type="radio" name="direction" checked={form.direction === d} onChange={() => setForm((f) => ({ ...f, direction: d, categoryId: d === 'Spent' ? 'cat-food' : 'cat-salary' }))} />{d}</label>)}</fieldset>
      <label>Amount<input inputMode="decimal" required value={form.amount} onChange={(e) => put('amount', e.target.value)} placeholder="₹ 0.00" /></label>
      <label>{form.direction === 'Spent' ? 'Merchant or purpose' : 'Source'}<input value={form.payee} onChange={(e) => put('payee', e.target.value)} /></label>
      <CategorySelect label="Category" value={form.categoryId} onChange={(v) => put('categoryId', v)} categories={catalogue.categories} kind={kind} />
      <AccountSelect label="Account" value={form.accountId} onChange={(v) => put('accountId', v)} accounts={catalogue.accounts} />
      <label>Date<input type="date" required value={form.date} onChange={(e) => put('date', e.target.value)} /></label>
      <button className="mo-primary">Record</button>
      <Link to={href('ledger/new')}>Transfer, split or other entry…</Link>
      <Problem error={error} />
      {saved && <p role="status" className="mo-ok">{saved}</p>}
    </form>
  )
}

export default function Treasury() {
  const { db, today, layout } = useMoney()
  const catalogue = useCatalogue()
  const data = useLiveQuery(async () => {
    const month = monthOf(today)
    const [pos, summary, recent, rules, goals] = await Promise.all([
      position(db, today),
      summarize(db, month, month),
      db.rows('moneyTransactions').where('[date+id]').below([shift(today, 1), '']).reverse().filter((t) => t.status === 'Posted').limit(8).toArray(),
      db.rows('moneyRecurring').toArray(),
      db.rows('moneyGoals').toArray(),
    ])
    const horizon = shift(today, 30)
    const confirmed = new Set((await db.rows('moneyTransactions').where('recurringId').anyOf(rules.map((r) => r.id)).toArray()).map((t) => t.recurringId + '|' + t.occurrence))
    const due = rules.filter((r) => r.active).flatMap((r) => occurrences(r, shift(today, -7), horizon).filter((d) => !confirmed.has(r.id + '|' + d)).map((date) => ({ r, date }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8)
    return { pos, summary, recent, due, goals: goals.filter((g) => g.status === 'Active').sort((a, b) => a.priority - b.priority).slice(0, 4) }
  }, [db, today])
  if (!catalogue || !data) return <p className="route-loading">Opening the Treasury…</p>
  const { pos, summary, recent, due, goals } = data
  const hasAccounts = catalogue.accounts.length > 0
  const currencies = [...pos.totals.keys()]
  const month = summary.get('INR') ?? [...summary.values()][0]
  const monthCurrency = summary.has('INR') ? 'INR' : [...summary.keys()][0] ?? 'INR'
  const rate = month && savingsRate(month)
  return (
    <>
      <section className="mo-hero">
        <div>
          <small>ATLAS · MONEYOS · {layout === 'Garden' ? 'THE WEALTH GARDEN' : 'THE PRIVATE TREASURY'}</small>
          <h1>{layout === 'Garden' ? 'The Wealth Garden' : 'The Treasury'}</h1>
          <p>Your documented position on {today}. Figures come only from records you have entered.</p>
        </div>
        <WorldMural world="money"><Art garden={layout === 'Garden'} /></WorldMural>
      </section>
      {!hasAccounts ? (
        <Empty action={<div className="mo-row"><Link className="mo-primary" to={href('accounts/new')}>Add your first account</Link><Link to={href('import')}>Import a statement</Link></div>}>
          No financial records yet. Nothing is shown as zero until you record it. Start with an account and its opening balance; MoneyOS never invents transactions or balances.
        </Empty>
      ) : (
        <>
          <div className="mo-stats">
            {currencies.length ? currencies.map((c) => {
              const t = pos.totals.get(c)!
              return <div key={c} className="mo-stat-group">
                <Stat label={'Net worth' + (currencies.length > 1 ? ' · ' + c : '')}><Amount value={t.net} currency={c} /></Stat>
                <Stat label="Recorded assets"><Amount value={t.assets} currency={c} /></Stat>
                <Stat label="Recorded liabilities"><Amount value={t.liabilities} currency={c} /></Stat>
                <Stat label="Available liquid funds"><Amount value={t.liquid} currency={c} /></Stat>
              </div>
            }) : <Stat label="Net worth"><Amount value={undefined} /></Stat>}
            {currencies.length > 1 && <p className="mo-note">Currencies are shown separately. Record a conversion rate in Settings to compare them.</p>}
          </div>
          <div className="mo-columns">
            <section className="mo-card">
              <h2>This month</h2>
              {month ? <div className="mo-stat-group">
                <Stat label="Income"><Amount value={month.income} currency={monthCurrency} /></Stat>
                <Stat label="Expenses"><Amount value={month.expenses} currency={monthCurrency} /></Stat>
                <Stat label="Added to investments" note="Net transfers into investment, deposit and retirement accounts"><Amount value={month.contributions} currency={monthCurrency} /></Stat>
                <Stat label="Savings rate">{rate === undefined ? 'Not recorded' : Math.round(rate * 100) + '%'}</Stat>
              </div> : <p>Nothing recorded this month yet.</p>}
              <Link to={href('reports')}>Where my money went →</Link>
            </section>
            <section className="mo-card">
              <h2>Quick capture</h2>
              <QuickCapture catalogue={catalogue} compact />
            </section>
          </div>
          <div className="mo-columns">
            <section className="mo-card">
              <h2>Upcoming obligations</h2>
              {due.length ? <ul className="mo-list">{due.map(({ r, date }) => <li key={r.id + date}><span><b>{r.title}</b><small>{date < today ? 'Expected ' + date + ' · not yet recorded' : 'Expected ' + date}</small></span><Amount value={r.amount} currency={r.currency} /><Link to={href('ledger/new') + '?recurring=' + encodeURIComponent(r.id) + '&date=' + date}>Record</Link></li>)}</ul>
                : <p>No expected payments in the next 30 days. <Link to={href('plans')}>Add a recurring schedule</Link></p>}
              <p className="mo-note">Expected items stay expected until you record the actual payment.</p>
            </section>
            <section className="mo-card">
              <h2>Dream Fund</h2>
              {goals.length ? <ul className="mo-list">{goals.map((g) => {
                const saved = add(0, ...g.allocations.map((a) => a.amount))
                return <li key={g.id}><span><Link to={href('goals/' + g.id)}><b>{g.title}</b></Link><progress max={g.target} value={Math.min(saved, g.target)} aria-label={g.title + ' progress'} /></span><span><Amount value={saved} currency={g.currency} /> of <Amount value={g.target} currency={g.currency} /></span></li>
              })}</ul> : <p>No active goals. <Link to={href('goals/new')}>Plan one</Link></p>}
            </section>
          </div>
          <section className="mo-card">
            <h2>Recent transactions</h2>
            {recent.length ? <ul className="mo-list">{recent.map((t) => {
              const d = describe(t, catalogue), h = headline(t, catalogue)
              return <li key={t.id}><span><Link to={href('ledger/' + t.id)}><b>{d.title}</b></Link><small>{t.date} · {t.type}{d.categories ? ' · ' + d.categories : ''}</small></span><Amount value={h.amount} currency={h.currency} sign={!h.neutral} /></li>
            })}</ul> : <p>No transactions yet.</p>}
            <Link to={href('ledger')}>Open the ledger →</Link>
          </section>
        </>
      )}
    </>
  )
}

function Art({ garden }: { garden: boolean }) {
  return garden ? (
    <svg className="mo-art" viewBox="0 0 320 160" aria-hidden="true">
      <rect width="320" height="160" fill="#e9eedf" />
      <path d="M0 132Q80 112 160 126T320 118V160H0Z" fill="#46684f" />
      {[60, 120, 180, 240].map((x, i) => <g key={x}><path d={`M${x} 130V${100 - i * 14}`} stroke="#2e4a37" strokeWidth="4" /><circle cx={x} cy={96 - i * 14} r={10 + i * 5} fill={['#8fae7c', '#6f9a63', '#4d7c4b', '#355f3a'][i]} /></g>)}
      <circle cx="276" cy="36" r="18" fill="#c9a454" />
    </svg>
  ) : (
    <svg className="mo-art" viewBox="0 0 320 160" aria-hidden="true">
      <rect width="320" height="160" fill="#1f3d34" />
      <rect x="48" y="26" width="150" height="110" rx="3" fill="#f6f0df" />
      <path d="M123 26V136M60 48H112M60 62H112M60 76H104M134 48H186M134 62H180M134 76H186M60 98H186" stroke="#26415a" strokeWidth="2.5" />
      <g fill="#c9a454" stroke="#7d6328" strokeWidth="2"><ellipse cx="250" cy="128" rx="30" ry="8" /><ellipse cx="250" cy="116" rx="30" ry="8" /><ellipse cx="250" cy="104" rx="30" ry="8" /><ellipse cx="250" cy="92" rx="30" ry="8" /></g>
    </svg>
  )
}
