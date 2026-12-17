import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { add, negate } from '../../core/money'
import { valuedKinds } from '../../core/money-schema'
import { flowsFor, position, xirr, type AccountPosition, type Xirr } from './analysis'
import { Amount, Bars, Empty, Stat, href, useMoney } from './ui'

const percent = (r: Xirr) => (r.status === 'ok' ? (r.rate * 100).toFixed(1) + '% a year' : r.reason)
export default function Wealth() {
  const { db, today, layout } = useMoney()
  const data = useLiveQuery(async () => {
    const pos = await position(db, today)
    const accounts = pos.accounts.filter((a) => valuedKinds.includes(a.account.kind))
    const returns = new Map<string, Xirr>()
    for (const a of accounts) {
      for (const h of a.holdings) returns.set(h.holding.id, h.valued ? xirr(await flowsFor(db, { accountId: a.account.id, holdingId: h.holding.id }, today, h.value)) : { status: 'insufficient', reason: 'Add a dated valuation to calculate a return.' })
      if (!a.holdings.length) returns.set(a.account.id, a.basis !== 'Book balance' ? xirr(await flowsFor(db, { accountId: a.account.id }, today, a.value)) : { status: 'insufficient', reason: 'Add a dated valuation to calculate a return.' })
    }
    return { accounts, returns }
  }, [db, today])
  if (!data) return <p className="route-loading">Opening the Wealth Garden…</p>
  const { accounts, returns } = data
  const inr = accounts.filter((a) => a.account.currency === 'INR')
  const invested = add(0, ...inr.map((a) => a.book)), value = add(0, ...inr.map((a) => a.value))
  const realized = add(0, ...inr.flatMap((a) => a.holdings.map((h) => h.realized)))
  const income = add(0, ...inr.flatMap((a) => a.holdings.map((h) => h.income)))
  const byKind = new Map<string, number>()
  for (const a of inr) {
    if (a.holdings.length) for (const h of a.holdings) byKind.set(h.holding.kind, add(byKind.get(h.holding.kind) ?? 0, h.valued ? h.value : h.cost))
    else byKind.set(a.account.kind, add(byKind.get(a.account.kind) ?? 0, a.value))
  }
  const stale = (a: AccountPosition) => [a.latest?.date, ...a.holdings.map((h) => h.latest?.date)].filter(Boolean).sort()[0]
  return (
    <>
      <div className="mo-head"><h1>The Wealth Garden</h1><div className="mo-row"><Link className="mo-primary" to={href('accounts/new')}>＋ Investment or asset account</Link><Link to={href('ledger/new') + '?type=Investment+purchase'}>Record a purchase</Link><Link to="/settings/studio?dataset=moneyValuations">Import valuations</Link></div></div>
      <p className="mo-note">Values come only from valuations you record, with their date and source. MoneyOS fetches no market prices and never fills in historical values with today’s.</p>
      {!accounts.length ? <Empty>No investment, deposit, retirement, property or other asset accounts yet.</Empty> : <>
        <div className="mo-stat-group">
          <Stat label="Invested capital (book)"><Amount value={invested} /></Stat>
          <Stat label="Current recorded value"><Amount value={value} /></Stat>
          <Stat label="Unrealized gain" note="Recorded value minus remaining cost"><Amount value={add(value, negate(invested))} sign /></Stat>
          <Stat label="Realized gains" note="From recorded sales"><Amount value={realized} sign /></Stat>
          <Stat label="Dividends and interest" note="Attributed to holdings"><Amount value={income} /></Stat>
        </div>
        {layout === 'Garden' && <Garden accounts={inr} />}
        <section className="mo-card"><h2>Allocation by kind</h2><Bars rows={[...byKind].sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, value: v }))} /></section>
        {accounts.map((a) => <section key={a.account.id} className="mo-card">
          <div className="mo-head"><div><small>{a.account.kind} · {a.basis}{stale(a) ? ' · oldest valuation ' + stale(a) : ''}</small><h2><Link to={href('accounts/' + a.account.id)}>{a.account.name}</Link></h2></div><Amount value={a.value} currency={a.account.currency} /></div>
          {a.holdings.length ? <table className="mo-table"><thead><tr><th scope="col">Holding</th><th scope="col" className="mo-num">Units</th><th scope="col" className="mo-num">Invested</th><th scope="col" className="mo-num">Recorded value</th><th scope="col" className="mo-num">Unrealized</th><th scope="col">Annualized return (XIRR)</th></tr></thead>
            <tbody>{a.holdings.map((h) => <tr key={h.holding.id}><td>{h.holding.name}<small>{h.latest ? 'Valued ' + h.latest.date + ' · ' + h.latest.source : 'No valuation'}</small></td><td className="mo-num">{h.units}</td><td className="mo-num"><Amount value={h.cost} currency={a.account.currency} /></td><td className="mo-num">{h.valued ? <Amount value={h.value} currency={a.account.currency} /> : '—'}</td><td className="mo-num">{h.valued ? <Amount value={add(h.value, negate(h.cost))} currency={a.account.currency} sign /> : '—'}</td><td>{percent(returns.get(h.holding.id)!)}</td></tr>)}</tbody></table>
            : <p>Invested <Amount value={a.book} currency={a.account.currency} /> · {a.latest ? <>valued {a.latest.date} ({a.latest.source})</> : 'no valuation recorded'} · return: {percent(returns.get(a.account.id)!)}</p>}
        </section>)}
      </>}
    </>
  )
}

/** Organic illustration: each documented holding or account is a plant sized by its share of value. */
function Garden({ accounts }: { accounts: AccountPosition[] }) {
  const plants = accounts.flatMap((a) => (a.holdings.length ? a.holdings.map((h) => ({ id: h.holding.id, name: h.holding.name, value: h.valued ? h.value : h.cost, valued: h.valued })) : [{ id: a.account.id, name: a.account.name, value: a.value, valued: a.basis !== 'Book balance' }])).filter((p) => p.value > 0).slice(0, 14)
  const max = Math.max(1, ...plants.map((p) => p.value))
  return (
    <figure className="mo-card mo-garden">
      <svg viewBox="0 0 700 220" role="img" aria-label={'Garden of ' + plants.length + ' documented holdings'}>
        <rect width="700" height="220" fill="#eef1e4" />
        <path d="M0 190Q175 170 350 186T700 180V220H0Z" fill="#5d7f55" />
        {plants.map((p, i) => {
          const x = 40 + (i * 620) / Math.max(1, plants.length - 1 || 1), h = 30 + 120 * Math.sqrt(p.value / max)
          return <g key={p.id}><path d={`M${x} 188V${188 - h}`} stroke="#2f4b34" strokeWidth="3" /><circle cx={x} cy={188 - h} r={8 + 14 * Math.sqrt(p.value / max)} fill={p.valued ? '#5f8f57' : '#b8c7a4'} stroke="#2f4b34" strokeDasharray={p.valued ? undefined : '3 3'} /><title>{p.name}{p.valued ? '' : ' (at cost, no valuation)'}</title></g>
        })}
      </svg>
      <figcaption>Each plant is a holding. Solid leaves are documented valuations; dashed leaves are shown at cost.</figcaption>
    </figure>
  )
}
