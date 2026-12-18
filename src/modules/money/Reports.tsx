import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { shift } from '../../core/dates'
import { add, addMonths, financialYear, financialYearRange, format, monthOf, months, negate } from '../../core/money'
import { isLiability } from '../../core/money-schema'
import { milestones, netWorthSeries, position, savingsRate, summarize, type Position } from './analysis'
import { Amount, Bars, Empty, Stat, href, useCatalogue, useMoney, type Catalogue } from './ui'

export default function Reports({ room }: { room: 'machine' | 'reports' }) {
  const catalogue = useCatalogue()
  if (!catalogue) return <p className="route-loading">Opening reports…</p>
  return room === 'machine' ? <Machine /> : <Summaries catalogue={catalogue} />
}

// ---- Financial Time Machine and Personal Balance Sheet ------------------------------------
function Machine() {
  const { db, today } = useMoney()
  const [date, setDate] = useState(today)
  const [compare, setCompare] = useState('')
  const data = useLiveQuery(async () => {
    const first = await db.rows('moneyTransactions').orderBy('[date+id]').first()
    const from = first ? monthOf(first.date) : monthOf(today)
    const start = months(from, today).length > 240 ? addMonths(monthOf(today), -239) : from
    const [at, other, series, goals, packages] = await Promise.all([
      position(db, date, { archived: true }), compare ? position(db, compare, { archived: true }) : undefined, first ? netWorthSeries(db, start, today) : [],
      db.rows('moneyGoals').toArray(), db.rows('moneyCompensation').where('effective').belowOrEqual(date).toArray(),
    ])
    const pkg = packages.filter((p) => !p.end || p.end >= date).sort((a, b) => b.effective.localeCompare(a.effective))[0]
    const allocated = goals.map((g) => ({ g, saved: add(0, ...g.allocations.filter((a) => a.date <= date).map((a) => a.amount)) })).filter((x) => x.saved)
    return { at, other, series, pkg, allocated, first: first?.date }
  }, [db, date, compare, today])
  if (!data) return <p role="status">Travelling…</p>
  const jumps: [string, string][] = [['Today', today], ['A year ago', shift(today, -365)], ['Start of this financial year', financialYearRange(financialYear(today)).from], ['Five years ago', shift(today, -1826)]]
  return (
    <>
      <h1>The Financial Time Machine</h1>
      <p className="mo-note">Your recorded position at the end of any day, using the effective dates of transactions and only the valuations documented on or before that day. Entries you backdated later are included.</p>
      <div className="mo-row mo-filters">
        <label>Visit<input type="date" value={date} max="9999-12-31" onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        {jumps.map(([label, d]) => <button type="button" key={label} onClick={() => setDate(d)}>{label}</button>)}
        <label>Compare with<input type="date" value={compare} onChange={(e) => setCompare(e.target.value)} /></label>
      </div>
      {!data.at.recorded && <Empty>Nothing was recorded on or before {date}{data.first ? '. Your earliest entry is ' + data.first : ''}.</Empty>}
      {data.at.recorded && <div className={data.other ? 'mo-columns' : ''}><BalanceSheet pos={data.at} />{data.other && <BalanceSheet pos={data.other} />}</div>}
      {data.pkg && <p>Compensation in effect: <Link to={href('salary/' + data.pkg.id)}>{data.pkg.employer}</Link> from {data.pkg.effective}, stated CTC <Amount value={data.pkg.ctc} currency={data.pkg.currency} />.</p>}
      {data.allocated.length > 0 && <section className="mo-card"><h2>Goals funded by then</h2><ul className="mo-list">{data.allocated.map(({ g, saved }) => <li key={g.id}><Link to={href('goals/' + g.id)}>{g.title}</Link><Amount value={saved} currency={g.currency} /></li>)}</ul></section>}
      {data.series.length > 1 && <NetWorth series={data.series} />}
      {data.series.length > 0 && <section className="mo-card"><h2>Milestones</h2><ul className="mo-list">{milestones(data.series).map((m) => <li key={m.label}><span><b>{m.label}</b><small>{format(m.amount, 'INR', { whole: true })} documented net worth</small></span><span>{m.month ? 'Reached by the end of ' + m.month : 'Not yet reached'}</span></li>)}</ul><p className="mo-note">Based on month-end recorded values only.</p></section>}
    </>
  )
}
export function BalanceSheet({ pos }: { pos: Position }) {
  return (
    <section className="mo-card mo-sheet">
      <h2>Personal Balance Sheet · {pos.date}</h2>
      {[...pos.totals].map(([currency, t]) => {
        const rows = pos.accounts.filter((a) => a.account.currency === currency)
        const assets = rows.filter((a) => !isLiability(a.account.kind) && (a.value || a.book)), debts = rows.filter((a) => isLiability(a.account.kind) && a.book)
        return <div key={currency}>
          {pos.totals.size > 1 && <h3>{currency}</h3>}
          <table className="mo-table"><caption>Assets</caption><tbody>{assets.map((a) => <tr key={a.account.id}><td><Link to={href('accounts/' + a.account.id)}>{a.account.name}</Link><small>{a.account.kind}{a.basis !== 'Book balance' ? ' · ' + a.basis.toLowerCase() + (a.latest ? ' ' + a.latest.date : '') : ''}</small></td><td className="mo-num"><Amount value={a.value} currency={currency} /></td></tr>)}<tr className="mo-total"><th scope="row">Total assets</th><td className="mo-num"><Amount value={t.assets} currency={currency} /></td></tr></tbody></table>
          <table className="mo-table"><caption>Liabilities</caption><tbody>{debts.length ? debts.map((a) => <tr key={a.account.id}><td>{a.account.name}<small>{a.account.kind}</small></td><td className="mo-num"><Amount value={negate(a.book)} currency={currency} /></td></tr>) : <tr><td>None recorded</td><td /></tr>}<tr className="mo-total"><th scope="row">Total liabilities</th><td className="mo-num"><Amount value={t.liabilities} currency={currency} /></td></tr></tbody></table>
          <p className="mo-net">Net worth <Amount value={t.net} currency={currency} /></p>
        </div>
      })}
    </section>
  )
}
function NetWorth({ series }: { series: Awaited<ReturnType<typeof netWorthSeries>> }) {
  const { discreet } = useMoney()
  const values = series.map((s) => s.totals.get('INR')?.net ?? 0)
  const min = Math.min(0, ...values), max = Math.max(1, ...values)
  const x = (i: number) => 40 + (i / Math.max(1, values.length - 1)) * 640, y = (v: number) => 190 - ((v - min) / (max - min || 1)) * 170
  return (
    <figure className="mo-card">
      <h2>Net worth over time (INR, month ends)</h2>
      <svg viewBox="0 0 700 210" role="img" aria-label={'Net worth from ' + series[0].month + ' to ' + series.at(-1)!.month}>
        <line x1="40" x2="680" y1={y(0)} y2={y(0)} stroke="#b9b29c" />
        <polyline fill="none" stroke="#24553f" strokeWidth="2.5" points={values.map((v, i) => x(i) + ',' + y(v)).join(' ')} />
        <text x="40" y="205" fontSize="12">{series[0].month}</text><text x="680" y="205" fontSize="12" textAnchor="end">{series.at(-1)!.month}</text>
        {!discreet && <text x="44" y="16" fontSize="12">{format(max, 'INR', { whole: true })}</text>}
      </svg>
      <figcaption>Uses documented valuations at each month end. Months before a valuation show assets at book value.</figcaption>
    </figure>
  )
}

// ---- Where My Money Went, Money Wrapped and period summaries -----------------------------
type Period = { label: string; from: string; to: string }
function periods(today: string): Record<string, (v: string) => Period> {
  return {
    Month: (v) => ({ label: v, from: v + '-01', to: v + '-31' }),
    'Calendar year': (v) => ({ label: v, from: v + '-01-01', to: v + '-12-31' }),
    'Financial year': (v) => ({ label: v, ...financialYearRange(v) }),
    Lifetime: () => ({ label: 'Lifetime', from: '1900-01-01', to: today }),
  }
}
function Summaries({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const [kind, setKind] = useState<'Month' | 'Calendar year' | 'Financial year' | 'Lifetime'>('Calendar year')
  const defaults = { Month: monthOf(today), 'Calendar year': today.slice(0, 4), 'Financial year': financialYear(today), Lifetime: '' }
  const [value, setValue] = useState(defaults[kind])
  const valid = kind === 'Lifetime' || (kind === 'Month' ? /^\d{4}-\d{2}$/ : kind === 'Calendar year' ? /^\d{4}$/ : /^FY\d{4}-\d{2}$/).test(value)
  const period = valid ? periods(today)[kind](value) : undefined
  const data = useLiveQuery(async () => {
    if (!period) return undefined
    const summary = (await summarize(db, monthOf(period.from), monthOf(period.to))).get('INR')
    const monthly = kind === 'Month' || kind === 'Lifetime' ? [] : await Promise.all(months(period.from, period.to).map(async (m) => ({ m, s: (await summarize(db, m, m)).get('INR') })))
    // Adventures and family support: scan the period's transactions once (bounded by date).
    const trips = new Map<string, number>()
    let records = 0, family = 0
    await db.rows('moneyTransactions').where('[date+id]').between([period.from, ''], [period.to, '￿'], true, true).each((t) => {
      if (t.status !== 'Posted') return
      records++
      const spent = add(0, ...t.postings.filter((p) => p.categoryId && p.currency === 'INR' && catalogue.category.get(p.categoryId)?.kind === 'expense').map((p) => p.amount))
      for (const r of t.refs) if (r.table === 'journeys') trips.set(r.id, add(trips.get(r.id) ?? 0, spent))
      family = add(family, ...t.postings.filter((p) => p.categoryId === 'cat-family' && p.currency === 'INR').map((p) => p.amount))
    })
    const journeys = await db.rows('journeys').bulkGet([...trips.keys()])
    return { summary, monthly, records, family, trips: [...trips].map(([id, v], i) => ({ id, v, title: journeys[i]?.title ?? 'Unavailable journey' })).sort((a, b) => b.v - a.v) }
  }, [db, kind, value, catalogue])
  const s = data?.summary
  const top = s ? [...s.byCategory].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) : []
  const biggest = data?.monthly.filter((m) => m.s).sort((a, b) => (b.s!.expenses) - (a.s!.expenses))[0]
  const rate = s && savingsRate(s)
  return (
    <>
      <h1>Reports</h1>
      <div className="mo-row mo-filters">
        <label>Period<select value={kind} onChange={(e) => { const k = e.target.value as typeof kind; setKind(k); setValue(defaults[k]) }}>{Object.keys(defaults).map((k) => <option key={k}>{k}</option>)}</select></label>
        {kind !== 'Lifetime' && <label>{kind === 'Financial year' ? 'Financial year (FY2027-28)' : kind === 'Month' ? 'Month (YYYY-MM)' : 'Year'}<input value={value} onChange={(e) => setValue(e.target.value)} /></label>}
        {/* The Chronicle prints whole years: the financial year on screen, or the calendar year the period falls in. */}
        {valid && kind !== 'Lifetime' && <Link to={href('print') + '?kind=chronicle&year=' + (kind === 'Month' ? value.slice(0, 4) : value)}>Printable Financial Chronicle for {kind === 'Financial year' ? 'financial year ' + value : 'calendar year ' + value.slice(0, 4)}</Link>}
        {kind === 'Lifetime' && <Link to={href('print') + '?kind=chronicle&year=' + today.slice(0, 4)}>Printable Financial Chronicle for calendar year {today.slice(0, 4)}</Link>}
      </div>
      <p className="mo-note">Actual records only, in INR. Plans and projections are reported separately in Budgets and the Dream Fund.</p>
      {!valid ? <p role="alert">Enter a period in the format shown.</p> : !data ? <p role="status">Reading…</p> : !s ? <Empty>Nothing recorded in {period!.label}.</Empty> : <>
        <div className="mo-stat-group"><Stat label="Income"><Amount value={s.income} /></Stat><Stat label="Spending"><Amount value={s.expenses} /></Stat><Stat label="Difference"><Amount value={add(s.income, negate(s.expenses))} sign /></Stat><Stat label="Savings rate">{rate === undefined ? 'No income recorded' : Math.round(rate * 100) + '%'}</Stat><Stat label="Added to investments"><Amount value={s.contributions} /></Stat></div>
        <div className="mo-columns">
          <section className="mo-card"><h2>Where my money went</h2>{top.length ? <Bars rows={top.slice(0, 14).map(([id, v]) => ({ label: catalogue.category.get(id)?.name ?? 'Unavailable', value: v, href: href('ledger') + '?category=' + id + '&from=' + period!.from + '&to=' + period!.to }))} /> : <p>No spending recorded.</p>}</section>
          <section className="mo-card"><h2>Where it came from</h2>{s.byIncome.size ? <Bars rows={[...s.byIncome].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: catalogue.category.get(id)?.name ?? 'Unavailable', value: v }))} /> : <p>No income recorded.</p>}</section>
        </div>
        {kind !== 'Month' && <section className="mo-card mo-wrapped"><h2>Money Wrapped · {period!.label}</h2>
          <ul>
            <li><b>{data.records.toLocaleString('en-IN')}</b> financial records kept</li>
            {top[0] && <li>Most went to <b>{catalogue.category.get(top[0][0])?.name}</b>: <Amount value={top[0][1]} /></li>}
            {biggest && <li>The fullest month was <b>{biggest.m}</b>, with <Amount value={biggest.s!.expenses} /> of spending</li>}
            {data.family > 0 && <li>You supported family with <Amount value={data.family} /></li>}
            {data.trips.length > 0 && <li>Adventures cost <Amount value={add(0, ...data.trips.map((t) => t.v))} /> across {data.trips.length} {data.trips.length === 1 ? 'journey' : 'journeys'}</li>}
            {rate !== undefined && <li>You kept <b>{Math.round(rate * 100)}%</b> of what you earned</li>}
          </ul></section>}
        {data.monthly.length > 0 && <section className="mo-card"><h2>Month by month</h2><table className="mo-table"><thead><tr><th scope="col">Month</th><th scope="col" className="mo-num">Income</th><th scope="col" className="mo-num">Spending</th><th scope="col" className="mo-num">Investments added</th></tr></thead><tbody>{data.monthly.map(({ m, s }) => <tr key={m}><td><Link to={href('ledger') + '?from=' + m + '-01&to=' + m + '-31'}>{m}</Link></td><td className="mo-num"><Amount value={s?.income} /></td><td className="mo-num"><Amount value={s?.expenses} /></td><td className="mo-num"><Amount value={s?.contributions} /></td></tr>)}</tbody></table></section>}
        <section className="mo-card"><h2>The cost of my adventures</h2>{data.trips.length ? <Bars rows={data.trips.map((t) => ({ label: t.title, value: t.v, href: '/atlas/explorer/journey/' + encodeURIComponent(t.id) }))} /> : <p>Link expenses to an Explorer journey (under “Connected Atlas records”) to see what each trip cost.</p>}</section>
      </>}
    </>
  )
}
