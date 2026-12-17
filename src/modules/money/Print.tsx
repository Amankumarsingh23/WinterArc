import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { add, format, negate } from '../../core/money'
import { milestones, netWorthSeries, position, savingsRate, summarize } from './analysis'
import { href, useMoney } from './ui'

/** Printable keepsakes and the Financial Chronicle. Amounts and private writing are opt-in. */
export default function Print() {
  const { db, today } = useMoney()
  const [params] = useSearchParams()
  const kind = params.get('kind') ?? 'chronicle'
  const year = /^\d{4}$/.test(params.get('year') ?? '') ? params.get('year')! : today.slice(0, 4)
  const [amounts, setAmounts] = useState(false)
  const [writing, setWriting] = useState(false)
  const data = useLiveQuery(async () => {
    const entry = params.get('id') ? await db.rows('moneyJournal').get(params.get('id')!) : undefined
    const transaction = entry?.transactionId ? await db.rows('moneyTransactions').get(entry.transactionId) : undefined
    if (kind !== 'chronicle') return { entry, transaction }
    const end = year + '-12-31' > today ? today : year + '-12-31'
    const [summary, pos, journal, series, records] = await Promise.all([
      summarize(db, year + '-01', year + '-12'), position(db, end), db.rows('moneyJournal').where('date').between(year + '-01-01', year + '-12-31', true, true).toArray(),
      netWorthSeries(db, year + '-01', end.slice(0, 7)), db.rows('moneyTransactions').where('[date+id]').between([year + '-01-01', ''], [year + '-12-31', '￿'], true, true).filter((t) => t.status === 'Posted').count(),
    ])
    return { entry, transaction, summary: summary.get('INR'), net: pos.totals.get('INR'), journal, reached: milestones(series).filter((m) => m.month?.startsWith(year)), records }
  }, [db, kind, year, params])
  if (!data) return <p className="route-loading">Preparing…</p>
  const money = (v: number | undefined) => (v === undefined ? 'Not recorded' : amounts ? format(v) : 'Amount withheld')
  const body = (text: string) => text.split('\n').map((l, i) => <p key={i}>{l || ' '}</p>)
  return (
    <div className="mo-print">
      <div className="mo-print-controls" role="group" aria-label="Print options">
        <Link to={href(kind === 'chronicle' ? 'journal' : 'journal/' + (data.entry?.id ?? ''))}>← Back</Link>
        <label><input type="checkbox" checked={amounts} onChange={(e) => setAmounts(e.target.checked)} /> Include amounts</label>
        <label><input type="checkbox" checked={writing} onChange={(e) => setWriting(e.target.checked)} /> Include private writing</label>
        <button onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      {kind === 'first-salary' || kind === 'letter' ? data.entry ? (
        <article className="mo-keepsake">
          <small>{kind === 'first-salary' ? 'A KEEPSAKE FROM THE FINANCIAL CHRONICLE' : 'AN ANNUAL FINANCIAL LETTER'}</small>
          <h1>{data.entry.title}</h1>
          <p className="mo-keepsake-date">{new Date(data.entry.date + 'T12:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
          {data.transaction && <p className="mo-keepsake-amount">{money(add(0, ...data.transaction.postings.filter((p) => p.accountId && p.amount > 0).map((p) => p.amount)))}</p>}
          {writing ? <div className="mo-prose">{body(data.entry.body)}</div> : <p className="mo-withheld">Private writing withheld. Select “Include private writing” to print it.</p>}
        </article>
      ) : <p>This keepsake is unavailable.</p> : (
        <article className="mo-chronicle">
          <small>THE FINANCIAL CHRONICLE</small>
          <h1>{year}</h1>
          <p>{data.records?.toLocaleString('en-IN')} financial records kept during the year.</p>
          <h2>The year in figures</h2>
          {data.summary ? <dl><dt>Income</dt><dd>{money(data.summary.income)}</dd><dt>Spending</dt><dd>{money(data.summary.expenses)}</dd><dt>Difference</dt><dd>{money(add(data.summary.income, negate(data.summary.expenses)))}</dd><dt>Savings rate</dt><dd>{amounts ? (savingsRate(data.summary) === undefined ? 'No income recorded' : Math.round(savingsRate(data.summary)! * 100) + '%') : 'Withheld'}</dd><dt>Recorded net worth at year end</dt><dd>{money(data.net?.net)}</dd></dl> : <p>No income or spending recorded this year.</p>}
          <h2>Milestones</h2>
          {data.reached?.length ? <ul>{data.reached.map((m) => <li key={m.label}>{m.label}, by the end of {m.month}</li>)}</ul> : <p>No net-worth milestones were crossed this year.</p>}
          <h2>Keepsakes and letters</h2>
          {data.journal?.length ? data.journal.map((j) => <section key={j.id}><h3>{j.title}</h3><small>{j.kind} · {j.date}</small>{writing ? <div className="mo-prose">{body(j.body)}</div> : null}</section>) : <p>No keepsakes this year.</p>}
          {!writing && <p className="mo-withheld">Private writing withheld.</p>}
          <footer>Actual records only. Plans and projections are not included.</footer>
        </article>
      )}
    </div>
  )
}
