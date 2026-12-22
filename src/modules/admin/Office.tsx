import { WorldMural } from '../../atlas/WorldMural'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { deadlines } from '../../core/admin-schema'
import { collections, label, office, progress, save, slugOf, when, type Attention } from './repository'
import { Badge, Empty, href, message, Problem, Section, useAdmin } from './ui'

const monthName = (d: string) => new Date(d + 'T12:00:00Z').toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const drawers: [keyof typeof collections | 'observatory' | 'desk', string][] = [
  ['inbox', 'Things to sort'], ['documents', 'Where documents are'], ['observatory', 'Renewal dates'], ['cases', 'Applications and requests'],
  ['appointments', 'Appointments and deadlines'], ['household', 'Possessions'], ['service', 'Maintenance history'], ['warranties', 'Warranties'],
  ['housing', 'Homes and leases'], ['memberships', 'Memberships'], ['desk', 'Life transitions'], ['handbook', 'How I do things'], ['emergency', 'Emergency references'], ['audits', 'Annual reviews'],
]

/** The Steward's Office. Three layouts compose the same records differently; none of them scores anything. */
export default function Office() {
  const { db, today, layout, demo } = useAdmin()
  const data = useLiveQuery(() => office(db, today), [db, today])
  if (!data) return <p role="status">Opening the office…</p>
  const jump = (id: string) => () => document.getElementById(id)?.scrollIntoView({ block: 'start' })
  const board = (
    <section className="la-board" aria-label="Life Readiness Board">
      <button type="button" onClick={jump('attention')}><strong>{data.attention.length}</strong><span>Needs attention</span></button>
      <button type="button" onClick={jump('upcoming')}><strong>{data.upcoming.length}</strong><span>Coming up</span></button>
      <button type="button" onClick={jump('waiting')}><strong>{data.waitingCount}</strong><span>Waiting on others</span></button>
      <Link to={href('inbox')}><strong>{data.inboxCount}</strong><span>In the inbox</span></Link>
    </section>
  )
  const items = (list: Attention[], none: string) => list.length ? <ul className="la-dates">{list.slice(0, 10).map((a) => <li key={a.key}><span className="la-kind">{a.kind}</span> <Link to={a.href}>{a.title}</Link><small>{when(a.date, today)}{a.note ? ' · ' + a.note : ''}</small></li>)}</ul> : <Empty>{none}</Empty>
  const cards = {
    attention: <Section key="a" title="Needs attention" className="la-attention" more={<Link to={href('observatory')}>All renewals</Link>}><span id="attention" />{items(data.attention, 'Nothing needs attention. Everything recorded is in hand.')}</Section>,
    upcoming: <Section key="u" title="Coming up"><span id="upcoming" />{items(data.upcoming, 'No dates in the next four months.')}</Section>,
    waiting: <Section key="w" title="Waiting on others" more={<Link to={href('cases')}>All cases</Link>}><span id="waiting" />{data.waiting.length || data.pendingDocs.length ? <ul>{data.waiting.map((c) => <li key={c.id}><Link to={href('cases/' + c.id)}>{c.title}</Link> <Badge status={c.status} />{c.expected && <small> · expected {c.expected}</small>}</li>)}{data.pendingDocs.map((d) => <li key={d.id}><Link to={href('documents/' + d.id)}>{d.name}</Link> <Badge status={d.status} /></li>)}</ul> : <Empty>No applications or requests waiting.</Empty>}</Section>,
    kits: <Section key="k" title="Transitions in progress" more={<Link to={href('desk')}>Transition Desk</Link>}>{data.runs.length ? <ul>{data.runs.map((r) => { const p = progress(r); return <li key={r.id}><Link to={href('runs/' + r.id)}>{r.title}</Link><small> · {p.done} of {p.of} done{r.target ? ' · target ' + r.target : ''}</small></li> })}</ul> : <Empty>Start a transition kit when a move, a new job or graduation is coming.</Empty>}</Section>,
    maintenance: <Section key="m" title="Household maintenance" more={<Link to={href('household')}>Registry</Link>}>{data.maintenance.length ? <ul>{data.maintenance.map((m) => <li key={m.key}><Link to={m.href}>{m.title}</Link><small> · {when(m.date, today)}</small></li>)}</ul> : <Empty>No maintenance due in the next month.</Empty>}</Section>,
    recent: <Section key="r" title="Recent activity">{data.recent.length ? <ul>{data.recent.map(({ key, row }) => <li key={row.id}><Link to={href(slugOf(key) + '/' + row.id)}>{label(key, row)}</Link><small> · {collections[slugOf(key)].one} · {row.updated.slice(0, 10)}</small></li>)}</ul> : <Empty>Nothing recorded yet.</Empty>}</Section>,
    unknown: data.unknown.rows.length ? <Section key="x" title="Expiry not recorded"><p className="la-note">These documents may or may not expire. Add the date when you next see them, or mark them as not expiring.</p><ul>{data.unknown.rows.map((d) => <li key={d.id}><Link to={href('documents/' + d.id)}>{d.name}</Link></li>)}</ul></Section> : null,
  }
  if (layout === 'Compact')
    return <div className="la-compact"><h1 className="la-compact-title">Life Admin{demo ? ' · demo' : ''}</h1><Capture />{board}<Find />{cards.attention}{cards.upcoming}{cards.waiting}</div>
  if (layout === 'Life Almanac') {
    const months = new Map<string, Attention[]>()
    for (const a of data.upcoming) { const m = a.date.slice(0, 7); months.set(m, [...(months.get(m) ?? []), a]) }
    return (
      <div className="la-almanac">
        <header className="la-almanac-head"><p className="la-kicker">The Life Almanac{demo ? ' · demo workspace' : ''}</p><h1>The practical side of life, indexed</h1>{board}</header>
        <div className="la-almanac-grid">
          <nav className="la-index" aria-label="Almanac index"><h2>Index</h2><ol>{[...drawers].sort((a, b) => a[1].localeCompare(b[1])).map(([slug, l]) => <li key={slug}><Link to={href(slug)}>{l}</Link></li>)}</ol></nav>
          <div>
            {cards.attention}
            <section className="la-card la-timeline" aria-label="Timeline"><header><h2>The months ahead</h2></header>{months.size ? [...months].map(([m, list]) => <div key={m} className="la-month"><h3>{monthName(m + '-01')}</h3><ul>{list.map((a) => <li key={a.key}><time>{a.date.slice(8)}</time> <span className="la-kind">{a.kind}</span> <Link to={a.href}>{a.title}</Link></li>)}</ul></div>) : <Empty>No dates ahead.</Empty>}</section>
            <div className="la-columns">{cards.waiting}{cards.kits}{cards.maintenance}{cards.unknown}</div>
            <Capture />
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="la-office">
      <header className="la-desk"><p className="la-kicker">The Steward’s Office{demo ? ' · demo workspace' : ''}</p><h1>What needs a little care</h1><p>Documents, renewals, the household and the paperwork of a life, kept calmly in one place.</p></header>
<WorldMural world="admin" wide />
      {board}
      <Capture />
      <div className="la-columns">{cards.attention}{cards.upcoming}{cards.waiting}{cards.kits}{cards.maintenance}{cards.unknown}{cards.recent}</div>
      <section className="la-drawers" aria-label="Drawers">{drawers.map(([slug, l]) => <Link key={slug} to={href(slug)} className="la-drawer"><span className="la-handle" aria-hidden="true" />{l}</Link>)}</section>
    </div>
  )
}

function Find() {
  const go = useNavigate()
  const [q, setQ] = useState('')
  return <form className="la-filters" role="search" onSubmit={(e) => { e.preventDefault(); go(href('search?q=' + encodeURIComponent(q))) }}><input aria-label="Search Life Admin" placeholder="Search documents, cases, possessions…" value={q} onChange={(e) => setQ(e.target.value)} /><button type="submit">Search</button></form>
}

/** Capture first, sort later. Nothing needs a category to be kept. */
export function Capture() {
  const { db } = useAdmin()
  const go = useNavigate()
  const [title, setTitle] = useState(''), [due, setDue] = useState(''), [deadline, setDeadline] = useState<(typeof deadlines)[number]>('None')
  const [error, setError] = useState(''), [done, setDone] = useState('')
  return (
    <form className="la-capture" aria-label="Quick capture" onSubmit={async (e) => {
      e.preventDefault(); setError('')
      try {
        const row = await save(db, 'adminInbox', { title, due, deadline: due ? deadline : 'None' }, undefined, 'Captured')
        setTitle(''); setDue(''); setDeadline('None'); setDone(row.id)
      } catch (err) { setError(message(err)) }
    }}>
      <h2>Capture something practical</h2>
      <div className="la-row">
        <input aria-label="What needs doing" placeholder="Renew the rental agreement, return the router…" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <input aria-label="By when (optional)" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        {due && <select aria-label="Kind of date" value={deadline} onChange={(e) => setDeadline(e.target.value as never)}>{deadlines.map((d) => <option key={d} value={d}>{d === 'None' ? 'Just a reminder' : d}</option>)}</select>}
        <button className="la-primary">Capture</button>
      </div>
      <Problem error={error} />
      {done && <p role="status">Captured in the inbox. <button type="button" className="la-link" onClick={() => go(href('inbox/' + done))}>Sort it now</button></p>}
    </form>
  )
}
