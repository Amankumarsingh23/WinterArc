import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Row } from '../../core/database'
import { newId, stampRow } from '../../core/identity'
import { add, addMonths, format, monthOf, negate } from '../../core/money'
import { cadences, goalTemplates, isLiability } from '../../core/money-schema'
import { deleteRecord, overAllocated, saveRecord } from './ledger'
import { futureCost, independence, occurrences, project, summarize } from './analysis'
import { AccountSelect, Amount, AmountInput, CategorySelect, Empty, Problem, Stat, href, message, toMinor, toText, useCatalogue, useMoney, type Catalogue } from './ui'

type Budget = Row<'moneyBudgets'>
type Goal = Row<'moneyGoals'>
type Rule = Row<'moneyRecurring'>

export default function Plans({ room, id }: { room: 'plans' | 'goals' | 'planner'; id?: string }) {
  const catalogue = useCatalogue()
  if (!catalogue) return <p className="route-loading">Opening plans…</p>
  if (room === 'planner') return <Planner />
  if (room === 'goals') return id === 'new' ? <><h1>Plan a goal</h1><GoalEditor /></> : id ? <GoalDetail id={id} catalogue={catalogue} /> : <Goals />
  return <><Budgets catalogue={catalogue} /><Recurring catalogue={catalogue} /></>
}

// ---- Budgets ------------------------------------------------------------------------------
function Budgets({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const [period, setPeriodValue] = useState(monthOf(today))
  // The field keeps whatever is typed; the view changes only once it is a valid YYYY or YYYY-MM.
  const [periodText, setPeriodText] = useState(period)
  const setPeriod = (p: string) => { setPeriodValue(p); setPeriodText(p) }
  const annual = period.length === 4
  const data = useLiveQuery(async () => {
    const from = annual ? period + '-01' : period, to = annual ? period + '-12' : period
    const budget = await db.rows('moneyBudgets').where('period').equals(period).filter((b) => b.currency === 'INR').first()
    const previous = annual ? undefined : await db.rows('moneyBudgets').where('period').equals(addMonths(period, -1)).filter((b) => b.currency === 'INR').first()
    const [actual, before] = await Promise.all([summarize(db, from, to), previous ? summarize(db, previous.period, previous.period) : undefined])
    const history = annual ? [] : await Promise.all([-1, -2, -3, -4, -5].map(async (n) => ({ month: addMonths(period, n), s: (await summarize(db, addMonths(period, n), addMonths(period, n))).get('INR') })))
    return { budget, previous, actual: actual.get('INR'), before: before?.get('INR'), history }
  }, [db, period])
  const [editing, setEditing] = useState(false)
  if (!data) return <p>Reading…</p>
  const spent = (id: string) => data.actual?.byCategory.get(id) ?? 0
  // Rollover carries the unspent (or overspent) remainder of last month's line, when that line opted in.
  const carry = (id: string) => {
    const line = data.previous?.lines.find((l) => l.categoryId === id && l.rollover)
    return line ? add(line.planned, negate(data.before?.byCategory.get(id) ?? 0)) : 0
  }
  return (
    <section className="mo-card">
      <div className="mo-head"><h1>Budgets</h1>
        <div className="mo-row"><label>Period<input value={periodText} placeholder="YYYY-MM or YYYY" onChange={(e) => { setPeriodText(e.target.value); if (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(e.target.value)) setPeriodValue(e.target.value) }} /></label>
          <button type="button" onClick={() => setPeriod(annual ? String(Number(period) - 1) : addMonths(period, -1))}>Previous</button><button type="button" onClick={() => setPeriod(annual ? String(Number(period) + 1) : addMonths(period, 1))}>Next</button>
          <button type="button" onClick={() => setPeriod(annual ? monthOf(today) : period.slice(0, 4))}>{annual ? 'Monthly view' : 'Annual view'}</button></div></div>
      <p className="mo-note">A plan for your spending, compared with what you recorded. Over-plan lines are shown plainly, without judgement.</p>
      {editing ? <BudgetEditor period={period} budget={data.budget} catalogue={catalogue} done={() => setEditing(false)} /> : data.budget ? <>
        <table className="mo-table"><thead><tr><th scope="col">Category</th><th scope="col" className="mo-num">Planned</th>{!annual && <th scope="col" className="mo-num">Carried</th>}<th scope="col" className="mo-num">Recorded</th><th scope="col" className="mo-num">Remaining</th></tr></thead>
          <tbody>{data.budget.lines.map((l) => {
            const available = add(l.planned, carry(l.categoryId)), remaining = add(available, negate(spent(l.categoryId)))
            return <tr key={l.categoryId}><td><Link to={href('ledger') + '?category=' + l.categoryId + '&from=' + (annual ? period + '-01-01' : period + '-01') + '&to=' + (annual ? period + '-12-31' : period + '-31')}>{catalogue.category.get(l.categoryId)?.name ?? 'Unavailable'}</Link><meter min={0} max={Math.max(1, available)} value={Math.min(spent(l.categoryId), Math.max(1, available))} aria-label="Share of plan used" /></td><td className="mo-num"><Amount value={l.planned} /></td>{!annual && <td className="mo-num">{l.rollover ? <Amount value={carry(l.categoryId)} /> : '—'}</td>}<td className="mo-num"><Amount value={spent(l.categoryId)} /></td><td className="mo-num"><Amount value={remaining} /></td></tr>
          })}</tbody></table>
        <p>Total planned <Amount value={add(0, ...data.budget.lines.map((l) => l.planned))} />; total recorded spending this period <Amount value={data.actual?.expenses ?? 0} />.</p>
        <button onClick={() => setEditing(true)}>Edit budget</button>
      </> : <Empty action={<button className="mo-primary" onClick={() => setEditing(true)}>Create a {annual ? 'yearly' : 'monthly'} budget</button>}>No budget for {period}.</Empty>}
      {!annual && data.history.some((h) => h.s) && <details><summary>Recent months</summary><table className="mo-table"><thead><tr><th scope="col">Month</th><th scope="col" className="mo-num">Income</th><th scope="col" className="mo-num">Spending</th></tr></thead><tbody>{data.history.map((h) => <tr key={h.month}><td>{h.month}</td><td className="mo-num"><Amount value={h.s?.income} /></td><td className="mo-num"><Amount value={h.s?.expenses} /></td></tr>)}</tbody></table></details>}
    </section>
  )
}
function BudgetEditor({ period, budget, catalogue, done }: { period: string; budget?: Budget; catalogue: Catalogue; done: () => void }) {
  const { db } = useMoney()
  const [lines, setLines] = useState(() => (budget?.lines ?? [{ categoryId: 'cat-rent', planned: 0, rollover: false }, { categoryId: 'cat-groceries', planned: 0, rollover: false }, { categoryId: 'cat-food', planned: 0, rollover: false }, { categoryId: 'cat-transport', planned: 0, rollover: false }]).map((l) => ({ ...l, text: toText(l.planned) })))
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await saveRecord(db, 'moneyBudgets', { ...(budget ?? stampRow()), period, currency: 'INR', lines: lines.filter((l) => l.categoryId).map((l) => ({ categoryId: l.categoryId, planned: toMinor(l.text || '0'), rollover: l.rollover })) }, budget?.updated)
      done()
    } catch (err) { setError(message(err)) }
  }
  return (
    <form className="mo-form" onSubmit={submit}>
      {lines.map((l, i) => <div className="mo-row" key={i}>
        <CategorySelect label={'Category ' + (i + 1)} value={l.categoryId} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, categoryId: v } : x)))} categories={catalogue.categories} kind="expense" roles />
        <AmountInput label="Planned" value={l.text} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, text: v } : x)))} />
        {period.length === 7 && <label className="mo-check"><input type="checkbox" checked={l.rollover} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, rollover: e.target.checked } : x)))} />Roll the remainder into next month</label>}
        <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => setLines([...lines, { categoryId: '', planned: 0, rollover: false, text: '' }])}>Add category</button>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save budget</button><button type="button" onClick={done}>Cancel</button>{budget && <button type="button" onClick={async () => { if (!window.confirm('Delete the budget for ' + period + '? Recorded transactions are not affected.')) return; try { await deleteRecord(db, 'moneyBudgets', budget.id); done() } catch (err) { setError(message(err)) } }}>Delete budget</button>}</div>
    </form>
  )
}

// ---- Recurring obligations --------------------------------------------------------------
function Recurring({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const data = useLiveQuery(async () => {
    const rules = await db.rows('moneyRecurring').toArray()
    const posted = await db.rows('moneyTransactions').where('recurringId').anyOf(rules.map((r) => r.id)).filter((t) => t.status === 'Posted').toArray()
    return { rules, confirmed: new Set(posted.map((t) => t.recurringId + '|' + t.occurrence)) }
  }, [db])
  const rules = data?.rules
  const [editing, setEditing] = useState<Rule | 'new' | null>(null)
  const [error, setError] = useState('')
  if (!rules) return null
  const horizon = String(Number(today.slice(0, 4)) + 2) + today.slice(4)
  return (
    <section className="mo-card">
      <div className="mo-head"><h2>Subscriptions & recurring obligations</h2><button className="mo-primary" onClick={() => setEditing('new')}>＋ Add schedule</button></div>
      <p className="mo-note">Schedules describe what you expect. MoneyOS never records a payment until you confirm it.</p>
      {editing && <RuleEditor rule={editing === 'new' ? undefined : editing} catalogue={catalogue} done={() => setEditing(null)} />}
      {rules.length ? <ul className="mo-list">{rules.map((r) => {
        // The next expected date that has not already been confirmed by a recorded transaction.
        const next = occurrences(r, today, horizon).find((d) => !data!.confirmed.has(r.id + '|' + d))
        return <li key={r.id} className={r.active ? '' : 'mo-muted'}><span><b>{r.title}</b><small>{r.kind} · {r.cadence} · {catalogue.account.get(r.accountId)?.name ?? 'Unavailable'}{r.active ? next ? ' · next ' + next : ' · ended' : ' · paused'}</small></span><Amount value={r.amount} currency={r.currency} />
          <span className="mo-row">{next && r.active && <Link to={href('ledger/new') + '?recurring=' + r.id + '&date=' + next}>Record</Link>}<button onClick={() => setEditing(r)}>Edit</button>{next && <button onClick={async () => { setError(''); try { await saveRecord(db, 'moneyRecurring', { ...r, skipped: [...r.skipped, next].slice(-500) }, r.updated) } catch (e) { setError(message(e)) } }}>Skip {next}</button>}</span></li>
      })}</ul> : <p>No recurring schedules.</p>}
      <Problem error={error} />
    </section>
  )
}
function RuleEditor({ rule, catalogue, done }: { rule?: Rule; catalogue: Catalogue; done: () => void }) {
  const { db, today } = useMoney()
  const [f, setF] = useState({ title: rule?.title ?? '', kind: rule?.kind ?? 'Subscription', direction: rule?.direction ?? 'Outgoing', amount: toText(rule?.amount, rule?.currency), accountId: rule?.accountId ?? '', categoryId: rule?.categoryId ?? 'cat-subscriptions', toAccountId: rule?.toAccountId ?? '', cadence: rule?.cadence ?? 'Monthly', start: rule?.start ?? today, end: rule?.end ?? '', active: rule?.active ?? true, notes: rule?.notes ?? '' })
  const [error, setError] = useState('')
  const put = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))
  const account = catalogue.account.get(f.accountId)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      if (!account) throw Error('Choose an account.')
      await saveRecord(db, 'moneyRecurring', { ...(rule ?? stampRow()), skipped: rule?.skipped ?? [], title: f.title, kind: f.kind, direction: f.direction, amount: toMinor(f.amount, account.currency), currency: account.currency, accountId: f.accountId, categoryId: f.direction === 'Transfer' ? undefined : f.categoryId || undefined, toAccountId: f.direction === 'Transfer' ? f.toAccountId || undefined : undefined, cadence: f.cadence, start: f.start, end: f.end || undefined, active: f.active, notes: f.notes || undefined }, rule?.updated)
      done()
    } catch (err) { setError(message(err)) }
  }
  return (
    <form className="mo-form mo-inset" onSubmit={submit}>
      <div className="mo-grid">
        <label>Title<input required value={f.title} onChange={(e) => put('title', e.target.value)} /></label>
        <label>Kind<select value={f.kind} onChange={(e) => put('kind', e.target.value)}>{['Subscription', 'Bill', 'EMI', 'SIP', 'Insurance premium', 'Salary', 'Family support', 'Other'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Direction<select value={f.direction} onChange={(e) => put('direction', e.target.value)}>{['Outgoing', 'Incoming', 'Transfer'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <AmountInput label="Expected amount" required value={f.amount} onChange={(v) => put('amount', v)} currency={account?.currency} />
        <AccountSelect label={f.direction === 'Incoming' ? 'Received into' : 'Paid from'} value={f.accountId} onChange={(v) => put('accountId', v)} accounts={catalogue.accounts} />
        {f.direction === 'Transfer' ? <AccountSelect label="To account" value={f.toAccountId} onChange={(v) => put('toAccountId', v)} accounts={catalogue.accounts} filter={(a) => a.id !== f.accountId} /> : <CategorySelect label="Category" value={f.categoryId} onChange={(v) => put('categoryId', v)} categories={catalogue.categories} kind={f.direction === 'Incoming' ? 'income' : 'expense'} roles />}
        <label>Cadence<select value={f.cadence} onChange={(e) => put('cadence', e.target.value)}>{cadences.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>First due<input type="date" required value={f.start} onChange={(e) => put('start', e.target.value)} /></label>
        <label>Ends (optional)<input type="date" value={f.end} onChange={(e) => put('end', e.target.value)} /></label>
        <label className="mo-check"><input type="checkbox" checked={f.active} onChange={(e) => put('active', e.target.checked)} />Active</label>
      </div>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save schedule</button><button type="button" onClick={done}>Cancel</button>{rule && <button type="button" onClick={async () => { try { await deleteRecord(db, 'moneyRecurring', rule.id); done() } catch (e) { setError(message(e)) } }}>Delete</button>}</div>
    </form>
  )
}

// ---- Dream Fund -------------------------------------------------------------------------
const saved = (g: Goal) => add(0, ...g.allocations.map((a) => a.amount))
function OverAllocation() {
  const { db, today } = useMoney()
  const over = useLiveQuery(() => overAllocated(db, today), [db, today])
  if (!over?.length) return null
  return <div role="alert" className="mo-alert">{over.map((o) => <p key={o.account.id}>Goals hold <Amount value={o.allocated} currency={o.account.currency} /> from {o.account.name}, but its recorded balance is <Amount value={o.balance} currency={o.account.currency} />. Release some of it so no rupee is counted twice.</p>)}</div>
}
function Goals() {
  const { db } = useMoney()
  const goals = useLiveQuery(() => db.rows('moneyGoals').toArray(), [db])
  if (!goals) return null
  const order = ['Active', 'Paused', 'Reached', 'Archived']
  return (
    <>
      <div className="mo-head"><h1>The Dream Fund</h1><div className="mo-row"><Link className="mo-primary" to={href('goals/new')}>＋ Plan a goal</Link><Link to={href('planner')}>Scenario calculators</Link></div></div>
      <p className="mo-note">Allocations earmark part of an account’s recorded balance. The same rupee can fund only one goal.</p>
      <OverAllocation />
      {goals.length ? <div className="mo-cards">{[...goals].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.priority - b.priority).map((g) => <Link key={g.id} to={href('goals/' + g.id)} className="mo-goal"><small>{g.template} · {g.status}{g.targetDate ? ' · by ' + g.targetDate : ''}</small><b>{g.title}</b><progress max={g.target} value={Math.min(saved(g), g.target)} /><span><Amount value={saved(g)} currency={g.currency} /> of <Amount value={g.target} currency={g.currency} /></span></Link>)}</div>
        : <Empty>No goals yet. Templates cover an emergency fund, family support, education, travel, a home, major purchases and retirement.</Empty>}
    </>
  )
}
function GoalEditor({ goal, done }: { goal?: Goal; done?: () => void }) {
  const { db } = useMoney()
  const navigate = useNavigate()
  const dreams = useLiveQuery(() => db.rows('dreams').toArray(), [db])
  const [f, setF] = useState({ title: goal?.title ?? '', template: goal?.template ?? 'Emergency fund', target: toText(goal?.target), currency: goal?.currency ?? 'INR', targetDate: goal?.targetDate ?? '', priority: String(goal?.priority ?? 2), status: goal?.status ?? 'Active', dreamId: goal?.dreamId ?? '', motivation: goal?.motivation ?? '', reflection: goal?.reflection ?? '' })
  const [error, setError] = useState('')
  const put = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const row = await saveRecord(db, 'moneyGoals', { ...(goal ?? stampRow()), allocations: goal?.allocations ?? [], accountIds: goal?.accountIds ?? [], title: f.title, template: f.template, target: toMinor(f.target, f.currency), currency: f.currency, targetDate: f.targetDate || undefined, priority: Number(f.priority), status: f.status, dreamId: f.dreamId || undefined, motivation: f.motivation || undefined, reflection: f.reflection || undefined }, goal?.updated)
      if (done) done()
      else navigate(href('goals/' + row.id), { replace: true })
    } catch (err) { setError(message(err)) }
  }
  return (
    <form className="mo-card mo-form" onSubmit={submit}>
      <div className="mo-grid">
        <label>Goal<input required value={f.title} onChange={(e) => put('title', e.target.value)} /></label>
        <label>Template<select value={f.template} onChange={(e) => put('template', e.target.value)}>{goalTemplates.map((t) => <option key={t}>{t}</option>)}</select></label>
        <AmountInput label="Target amount" required value={f.target} onChange={(v) => put('target', v)} currency={f.currency} />
        <label>Target date (optional)<input type="date" value={f.targetDate} onChange={(e) => put('targetDate', e.target.value)} /></label>
        <label>Priority<select value={f.priority} onChange={(e) => put('priority', e.target.value)}><option value="1">High</option><option value="2">Medium</option><option value="3">Low</option></select></label>
        <label>Status<select value={f.status} onChange={(e) => put('status', e.target.value)}>{['Active', 'Paused', 'Reached', 'Archived'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Before 30 ambition (optional)<select value={f.dreamId} onChange={(e) => put('dreamId', e.target.value)}><option value="">Not linked</option>{dreams?.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></label>
      </div>
      <label>Why this matters<textarea rows={2} value={f.motivation} onChange={(e) => put('motivation', e.target.value)} /></label>
      <label>Reflections<textarea rows={2} value={f.reflection} onChange={(e) => put('reflection', e.target.value)} /></label>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save goal</button>{done ? <button type="button" onClick={done}>Cancel</button> : <Link to={href('goals')}>Cancel</Link>}</div>
    </form>
  )
}
function GoalDetail({ id, catalogue }: { id: string; catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const goal = useLiveQuery(() => db.rows('moneyGoals').get(id), [db, id])
  const dream = useLiveQuery(async () => (goal?.dreamId ? await db.rows('dreams').get(goal.dreamId) : undefined), [db, goal?.dreamId])
  const [editing, setEditing] = useState(false)
  const [move, setMove] = useState({ accountId: '', amount: '', release: false, note: '' })
  const [error, setError] = useState('')
  const [returnRate, setReturnRate] = useState('7')
  if (goal === undefined) return <p>Opening…</p>
  if (editing) return <GoalEditor goal={goal} done={() => setEditing(false)} />
  const have = saved(goal), left = Math.max(0, goal.target - have)
  const monthsLeft = goal.targetDate ? Math.max(1, (Number(goal.targetDate.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(goal.targetDate.slice(5, 7)) - Number(today.slice(5, 7))) : undefined
  const r = Math.pow(1 + Number(returnRate || 0) / 100, 1 / 12) - 1
  const monthly = monthsLeft ? Math.round(r ? (left * r) / (Math.pow(1 + r, monthsLeft) - 1) : left / monthsLeft) : undefined
  return (
    <>
      <div className="mo-head"><div><small>{goal.template} · {goal.status}</small><h1>{goal.title}</h1></div><button onClick={() => setEditing(true)}>Edit goal</button></div>
      <div className="mo-stat-group"><Stat label="Allocated"><Amount value={have} currency={goal.currency} /></Stat><Stat label="Target"><Amount value={goal.target} currency={goal.currency} /></Stat><Stat label="Still to fund"><Amount value={left} currency={goal.currency} /></Stat>{goal.targetDate && <Stat label="Target date">{goal.targetDate}</Stat>}</div>
      <progress className="mo-wide" max={goal.target} value={Math.min(have, goal.target)} aria-label="Goal progress" />
      {dream && <p>Part of the Before 30 ambition <Link to={'/atlas/before-30/edit/' + dream.id}>{dream.title} ↗</Link></p>}
      {goal.motivation && <blockquote>{goal.motivation}</blockquote>}
      <OverAllocation />
      <section className="mo-card"><h2>Allocate savings</h2>
        <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); setError(''); try { const account = catalogue.account.get(move.accountId); if (!account) throw Error('Choose an account.'); const amount = toMinor(move.amount, account.currency); await saveRecord(db, 'moneyGoals', { ...goal, allocations: [...goal.allocations, { id: newId(), date: today, accountId: account.id, amount: move.release ? negate(amount) : amount, note: move.note || undefined }] }, goal.updated); setMove({ ...move, amount: '', note: '' }) } catch (err) { setError(message(err)) } }}>
          <AccountSelect label="From account" value={move.accountId} onChange={(v) => setMove({ ...move, accountId: v })} accounts={catalogue.accounts} filter={(a) => !isLiability(a.kind) && a.currency === goal.currency} />
          <AmountInput label="Amount" required value={move.amount} onChange={(v) => setMove({ ...move, amount: v })} currency={goal.currency} />
          <label>Note<input value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} /></label>
          <label className="mo-check"><input type="checkbox" checked={move.release} onChange={(e) => setMove({ ...move, release: e.target.checked })} />Release instead of allocate</label>
          <button>{move.release ? 'Release' : 'Allocate'}</button>
        </form>
        <Problem error={error} />
        {goal.allocations.length > 0 && <ul className="mo-list">{[...goal.allocations].reverse().slice(0, 50).map((a) => <li key={a.id}><span>{a.date} · {catalogue.account.get(a.accountId)?.name ?? 'Unavailable'}{a.note ? ' · ' + a.note : ''}</span><Amount value={a.amount} currency={goal.currency} sign /></li>)}</ul>}
      </section>
      {monthsLeft && left > 0 && <section className="mo-card"><h2>What it could take</h2><p className="mo-note">Hypothetical. Assumes the same contribution each month and a constant return; real returns vary and can be negative.</p>
        <label>Assumed annual return %<input inputMode="decimal" value={returnRate} onChange={(e) => setReturnRate(e.target.value)} /></label>
        <p>About <Amount value={monthly} currency={goal.currency} /> a month for {monthsLeft} months.</p></section>}
    </>
  )
}

// ---- The Road to Financial Independence --------------------------------------------------
function Planner() {
  const [f, setF] = useState({ start: '0', monthly: '50000', rate: '10', years: '10', inflation: '6', stepUp: '0', expenses: '1200000', withdrawal: '4', today: '100000' })
  const put = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const labels: Record<keyof typeof f, string> = { start: 'Starting investment (₹)', monthly: 'Monthly investment (₹)', rate: 'Assumed annual return %', years: 'Time horizon (years)', stepUp: 'Yearly increase in contribution %', inflation: 'Assumed inflation %', today: 'Something that costs today (₹)', expenses: 'Annual expenses today (₹)', withdrawal: 'Withdrawal rate %' }
  // Strict parsing: an empty or mistyped field is reported, never silently treated as zero.
  const n = (k: keyof typeof f) => {
    const v = Number(f[k].replace(/,/g, '').trim())
    if (!f[k].trim() || !Number.isFinite(v)) throw Error('Enter a number for “' + labels[k] + '”.')
    return v
  }
  const scenario = (() => {
    try {
      const years = n('years')
      if (!Number.isInteger(years) || years < 1 || years > 60) throw Error('Use a whole number of years from 1 to 60.')
      const rows = project({ start: n('start'), monthly: n('monthly'), annualReturn: n('rate'), years, inflation: n('inflation'), stepUp: n('stepUp') })
      const fi = independence({ corpus: n('start'), monthly: n('monthly'), annualReturn: n('rate'), annualExpenses: n('expenses'), inflation: n('inflation'), withdrawal: n('withdrawal') })
      return { rows, last: rows.at(-1)!, fi, in10: futureCost(n('today'), n('inflation'), 10), in20: futureCost(n('today'), n('inflation'), 20), ok: true as const }
    } catch (e) { return { ok: false as const, error: message(e) } }
  })()
  const rupees = (v: number) => format(Math.round(v) * 100, 'INR', { whole: true }).replace(/\.00$/, '')
  const field = (k: keyof typeof f) => <label key={k}>{labels[k]}<input inputMode="decimal" value={f[k]} onChange={(e) => put(k, e.target.value)} /></label>
  return (
    <>
      <h1>The Road to Financial Independence</h1>
      <p className="mo-note">An interactive scenario using only your assumptions. Projections are hypothetical, not predictions, guarantees or advice. They ignore taxes, fees and the order of returns, and assume end-of-month contributions with a constant effective annual return (converted to a monthly rate as (1 + r)^(1/12) − 1). Results are rounded to whole rupees.</p>
      {!scenario.ok && <p role="alert" className="mo-alert">{scenario.error}</p>}
      <section className="mo-card"><h2>Wealth projection (hypothetical)</h2>
        <div className="mo-grid">{field('start')}{field('monthly')}{field('rate')}{field('years')}{field('stepUp')}{field('inflation')}</div>
        {scenario.ok && <>
          <div className="mo-stat-group"><Stat label="Projected nominal value">{rupees(scenario.last.value)}</Stat><Stat label="Contributions">{rupees(scenario.last.contributed)}</Stat><Stat label="Projected growth">{rupees(scenario.last.value - scenario.last.contributed)}</Stat><Stat label="In today’s money" note={'At ' + f.inflation + '% assumed inflation'}>{rupees(scenario.last.real)}</Stat></div>
          <div className="mo-scroll"><table className="mo-table"><thead><tr><th scope="col">Year</th><th scope="col" className="mo-num">Contributed</th><th scope="col" className="mo-num">Nominal value</th><th scope="col" className="mo-num">Today’s money</th></tr></thead><tbody>{scenario.rows.map((r) => <tr key={r.year}><td>{r.year}</td><td className="mo-num">{rupees(r.contributed)}</td><td className="mo-num">{rupees(r.value)}</td><td className="mo-num">{rupees(r.real)}</td></tr>)}</tbody></table></div>
        </>}
      </section>
      <section className="mo-card"><h2>Purchasing power (hypothetical)</h2><div className="mo-grid">{field('today')}</div>
        {scenario.ok && <p>At {f.inflation}% a year it could cost {rupees(scenario.in10)} in 10 years and {rupees(scenario.in20)} in 20 years.</p>}</section>
      <section className="mo-card"><h2>Financial independence (hypothetical)</h2><div className="mo-grid">{field('expenses')}{field('withdrawal')}</div>
        {scenario.ok && <p>{scenario.fi ? <>Under these assumptions the corpus would reach about {rupees(scenario.fi.needed)} (expenses ÷ withdrawal rate, inflated) in roughly {scenario.fi.year} years.</> : 'These assumptions do not reach independence within 80 years.'}</p>}</section>
    </>
  )
}
