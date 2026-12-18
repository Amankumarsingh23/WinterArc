import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { add, format, negate } from '../../core/money'
import { chronicle, chroniclePeriod, savingsRate } from './analysis'
import { href, useMoney } from './ui'

/** Printable keepsakes and the Financial Chronicle. Amounts and private writing are opt-in. */
export default function Print() {
  const { db, today } = useMoney()
  const [params] = useSearchParams()
  const kind = params.get('kind') ?? 'chronicle'
  const { label: year, from, to, financial } = chroniclePeriod(params.get('year') ?? '', today)
  const [amounts, setAmounts] = useState(false)
  const [writing, setWriting] = useState(false)
  const data = useLiveQuery(async () => {
    const entry = params.get('id') ? await db.rows('moneyJournal').get(params.get('id')!) : undefined
    const transaction = entry?.transactionId ? await db.rows('moneyTransactions').get(entry.transactionId) : undefined
    return { entry, transaction, book: kind === 'chronicle' ? await chronicle(db, { from, to }, today) : undefined }
  }, [db, kind, from, to, today, params])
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
          {financial && <p className="mo-keepsake-date">Financial year · {from} to {to}</p>}
          <p>{data.book?.records?.toLocaleString('en-IN')} financial records kept during the year.</p>
          <h2>The year in figures</h2>
          {data.book?.summary ? <dl><dt>Income</dt><dd>{money(data.book?.summary.income)}</dd><dt>Spending</dt><dd>{money(data.book?.summary.expenses)}</dd><dt>Difference</dt><dd>{money(add(data.book?.summary.income, negate(data.book?.summary.expenses)))}</dd><dt>Savings rate</dt><dd>{amounts ? (savingsRate(data.book?.summary) === undefined ? 'No income recorded' : Math.round(savingsRate(data.book?.summary)! * 100) + '%') : 'Withheld'}</dd><dt>Recorded net worth at year end</dt><dd>{money(data.book?.net?.net)}</dd></dl> : <p>No income or spending recorded this year.</p>}
          <h2>Milestones</h2>
          {data.book?.reached?.length ? <ul>{data.book?.reached.map((m) => <li key={m.label}>{m.label}, by the end of {m.month}</li>)}</ul> : <p>No net-worth milestones were crossed this year.</p>}
          <h2>Keepsakes and letters</h2>
          {data.book?.journal?.length ? data.book?.journal.map((j) => <section key={j.id}><h3>{j.title}</h3><small>{j.kind} · {j.date}</small>{writing ? <div className="mo-prose">{body(j.body)}</div> : null}</section>) : <p>No keepsakes this year.</p>}
          {!writing && <p className="mo-withheld">Private writing withheld.</p>}
          <footer>Actual records only. Plans and projections are not included.</footer>
        </article>
      )}
    </div>
  )
}
