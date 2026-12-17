import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Row } from '../../core/database'
import { newId, stampRow } from '../../core/identity'
import { add, negate } from '../../core/money'
import { componentKinds, ctcKinds } from '../../core/money-schema'
import { deleteRecord, saveRecord } from './ledger'
import { Amount, AmountInput, Bars, Empty, Problem, Stat, href, message, toMinor, toText, useMoney } from './ui'

type Package = Row<'moneyCompensation'>
const ctcOf = (p: Package) => add(0, ...p.components.filter((c) => ctcKinds.includes(c.kind)).map((c) => c.annual))

export default function Salary({ id }: { id?: string }) {
  if (id === 'new') return <><h1>Record a compensation package</h1><PackageEditor /></>
  if (id) return <PackageDetail id={id} />
  return <Journey />
}

function Journey() {
  const { db } = useMoney()
  const data = useLiveQuery(async () => ({
    packages: await db.rows('moneyCompensation').orderBy('effective').toArray(),
    first: await db.rows('moneyJournal').where('kind').equals('First salary').first(),
  }), [db])
  const [compare, setCompare] = useState<[string, string]>(['', ''])
  if (!data) return null
  const { packages, first } = data
  const a = packages.find((p) => p.id === compare[0]), b = packages.find((p) => p.id === compare[1])
  return (
    <>
      <div className="mo-head"><h1>My Salary Journey</h1><Link className="mo-primary" to={href('salary/new')}>＋ Add package or offer</Link></div>
      <p className="mo-note">Packages record what was offered or agreed. Salaries actually received live in the ledger and link back here, so nothing is counted twice.</p>
      <section className="mo-card mo-keepsake-callout"><h2>My First Salary</h2>
        {first ? <p><Link to={href('journal/' + first.id)}>{first.title}</Link> · {first.date} · <Link to={href('print') + '?kind=first-salary&id=' + first.id}>Printable keepsake</Link></p>
          : <p>When your first salary arrives, record it as Income, then choose “Make this my First Salary keepsake” on the transaction to preserve the date, your reflections and what you did with it.</p>}
      </section>
      {packages.length ? <>
        <section className="mo-card"><h2>Annual CTC over time</h2><Bars rows={packages.map((p) => ({ label: p.effective.slice(0, 7) + ' · ' + p.employer + (p.status === 'Offer' ? ' (offer)' : ''), value: p.ctc, href: href('salary/' + p.id) }))} currency={packages[0].currency} /></section>
        <ul className="mo-list">{[...packages].reverse().map((p) => <li key={p.id}><span><Link to={href('salary/' + p.id)}><b>{p.employer}</b></Link><small>{p.role ? p.role + ' · ' : ''}{p.status} · from {p.effective}{p.end ? ' to ' + p.end : ''}</small></span><Amount value={p.ctc} currency={p.currency} /></li>)}</ul>
        {packages.length > 1 && <section className="mo-card"><h2>Compare packages</h2>
          <div className="mo-grid">{[0, 1].map((i) => <label key={i}>{i ? 'With' : 'Compare'}<select value={compare[i]} onChange={(e) => setCompare(i ? [compare[0], e.target.value] : [e.target.value, compare[1]])}><option value="">Choose</option>{packages.map((p) => <option key={p.id} value={p.id}>{p.employer} · {p.effective}</option>)}</select></label>)}</div>
          {a && b && (a.currency !== b.currency ? <p>These packages use different currencies, so they are not compared directly.</p> : <table className="mo-table"><thead><tr><th scope="col">Component</th><th scope="col" className="mo-num">{a.employer}</th><th scope="col" className="mo-num">{b.employer}</th><th scope="col" className="mo-num">Change</th></tr></thead><tbody>
            {[['Stated CTC', a.ctc, b.ctc] as const, ...componentKinds.map((k) => [k, add(0, ...a.components.filter((c) => c.kind === k).map((c) => c.annual)), add(0, ...b.components.filter((c) => c.kind === k).map((c) => c.annual))] as const).filter(([, x, y]) => x || y), ['Expected monthly take-home', a.takeHome ?? 0, b.takeHome ?? 0] as const].map(([label, x, y]) => <tr key={label}><td>{label}</td><td className="mo-num"><Amount value={x} currency={a.currency} /></td><td className="mo-num"><Amount value={y} currency={a.currency} /></td><td className="mo-num"><Amount value={add(y, negate(x))} currency={a.currency} sign />{x ? ' (' + (((y - x) / x) * 100).toFixed(1) + '%)' : ''}</td></tr>)}
          </tbody></table>)}
        </section>}
      </> : <Empty>No compensation recorded yet. Add an offer or package whenever you have one; nothing is assumed about any employer or salary.</Empty>}
    </>
  )
}

function PackageEditor({ existing, done }: { existing?: Package; done?: () => void }) {
  const { db, today } = useMoney()
  const navigate = useNavigate()
  const [f, setF] = useState({ employer: existing?.employer ?? '', role: existing?.role ?? '', status: existing?.status ?? 'Offer', effective: existing?.effective ?? today, end: existing?.end ?? '', currency: existing?.currency ?? 'INR', ctc: toText(existing?.ctc, existing?.currency), takeHome: toText(existing?.takeHome, existing?.currency), notes: existing?.notes ?? '' })
  const [components, setComponents] = useState(() => (existing?.components ?? [{ id: newId(), label: 'Base salary', kind: 'Fixed pay' as const, annual: 0 }]).map((c) => ({ ...c, text: toText(c.annual, existing?.currency) })))
  const [error, setError] = useState('')
  const put = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const row = await saveRecord(db, 'moneyCompensation', { ...(existing ?? stampRow()), employer: f.employer, role: f.role || undefined, status: f.status, effective: f.effective, end: f.end || undefined, currency: f.currency, ctc: toMinor(f.ctc, f.currency), takeHome: f.takeHome.trim() ? toMinor(f.takeHome, f.currency) : undefined, notes: f.notes || undefined, components: components.filter((c) => c.label.trim()).map((c) => ({ id: c.id, label: c.label, kind: c.kind, annual: toMinor(c.text || '0', f.currency) })) }, existing?.updated)
      if (done) done()
      else navigate(href('salary/' + row.id), { replace: true })
    } catch (err) { setError(message(err)) }
  }
  const sum = (() => { try { return add(0, ...components.filter((c) => ctcKinds.includes(c.kind) && c.text).map((c) => toMinor(c.text, f.currency))) } catch { return undefined } })()
  return (
    <form className="mo-card mo-form" onSubmit={submit}>
      <div className="mo-grid">
        <label>Employer<input required value={f.employer} onChange={(e) => put('employer', e.target.value)} /></label>
        <label>Role (optional)<input value={f.role} onChange={(e) => put('role', e.target.value)} /></label>
        <label>Status<select value={f.status} onChange={(e) => put('status', e.target.value)}>{['Offer', 'Accepted', 'Current', 'Past'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Effective from<input type="date" required value={f.effective} onChange={(e) => put('effective', e.target.value)} /></label>
        <label>Until (optional)<input type="date" value={f.end} onChange={(e) => put('end', e.target.value)} /></label>
        <label>Currency<input maxLength={3} value={f.currency} onChange={(e) => put('currency', e.target.value.toUpperCase())} /></label>
        <AmountInput label="Stated annual CTC" required value={f.ctc} onChange={(v) => put('ctc', v)} currency={f.currency} />
        <AmountInput label="Expected monthly take-home (optional)" value={f.takeHome} onChange={(v) => put('takeHome', v)} currency={f.currency} />
      </div>
      <fieldset className="mo-lines"><legend>Components (annual)</legend>
        {components.map((c, i) => <div className="mo-row" key={c.id}>
          <label>Label<input value={c.label} onChange={(e) => setComponents(components.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /></label>
          <label>Kind<select value={c.kind} onChange={(e) => setComponents(components.map((x, j) => (j === i ? { ...x, kind: e.target.value as typeof c.kind } : x)))}>{componentKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
          <AmountInput label="Annual amount" value={c.text} onChange={(v) => setComponents(components.map((x, j) => (j === i ? { ...x, text: v } : x)))} currency={f.currency} />
          <button type="button" onClick={() => setComponents(components.filter((_, j) => j !== i))}>Remove</button>
        </div>)}
        <button type="button" onClick={() => setComponents([...components, { id: newId(), label: '', kind: 'Variable pay', annual: 0, text: '' }])}>Add component</button>
        {sum !== undefined && <p>CTC components add up to <Amount value={sum} currency={f.currency} />{f.ctc && (() => { try { return toMinor(f.ctc, f.currency) !== sum ? ' — different from the stated CTC; both are kept as entered.' : ' — matches the stated CTC.' } catch { return '' } })()}</p>}
      </fieldset>
      <label>Private notes<textarea rows={2} value={f.notes} onChange={(e) => put('notes', e.target.value)} /></label>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save package</button>{done ? <button type="button" onClick={done}>Cancel</button> : <Link to={href('salary')}>Cancel</Link>}</div>
    </form>
  )
}

function PackageDetail({ id }: { id: string }) {
  const { db } = useMoney()
  const navigate = useNavigate()
  const data = useLiveQuery(async () => {
    const p = await db.rows('moneyCompensation').get(id)
    const received = await db.rows('moneyTransactions').where('compensationId').equals(id).filter((t) => t.status === 'Posted').sortBy('date')
    const categories = new Map((await db.rows('moneyCategories').toArray()).map((c) => [c.id, c]))
    return { p, received, categories }
  }, [db, id])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  if (!data) return null
  const { p, received, categories } = data
  if (!p) return <Empty action={<Link to={href('salary')}>Salary Journey</Link>}>This package is unavailable.</Empty>
  if (editing) return <PackageEditor existing={p} done={() => setEditing(false)} />
  const gross = add(0, ...received.flatMap((t) => t.postings.filter((x) => x.categoryId && categories.get(x.categoryId)?.kind === 'income').map((x) => negate(x.amount))))
  const net = add(0, ...received.flatMap((t) => t.postings.filter((x) => x.accountId && x.amount > 0).map((x) => x.amount)))
  return (
    <>
      <div className="mo-head"><div><small>{p.status} · from {p.effective}{p.end ? ' to ' + p.end : ''}</small><h1>{p.employer}</h1>{p.role && <p>{p.role}</p>}</div><div className="mo-row"><button onClick={() => setEditing(true)}>Edit</button><button onClick={async () => { try { await deleteRecord(db, 'moneyCompensation', id); navigate(href('salary')) } catch (e) { setError(message(e)) } }}>Delete</button></div></div>
      <Problem error={error} />
      <div className="mo-stat-group"><Stat label="Stated CTC (expected)"><Amount value={p.ctc} currency={p.currency} /></Stat><Stat label="Components in CTC"><Amount value={ctcOf(p)} currency={p.currency} /></Stat><Stat label="Expected monthly take-home"><Amount value={p.takeHome} currency={p.currency} /></Stat></div>
      <table className="mo-table"><thead><tr><th scope="col">Component</th><th scope="col">Kind</th><th scope="col" className="mo-num">Annual</th></tr></thead><tbody>{p.components.map((c) => <tr key={c.id}><td>{c.label}</td><td>{c.kind}{!ctcKinds.includes(c.kind) ? ' · outside CTC' : ''}</td><td className="mo-num"><Amount value={c.annual} currency={p.currency} /></td></tr>)}</tbody></table>
      <section className="mo-card"><h2>Actually received</h2>
        {received.length ? <><div className="mo-stat-group"><Stat label="Gross recorded"><Amount value={gross} currency={p.currency} /></Stat><Stat label="Net into your accounts"><Amount value={net} currency={p.currency} /></Stat><Stat label="Salary entries">{received.length}</Stat></div>
          <ul className="mo-list">{[...received].reverse().slice(0, 24).map((t) => <li key={t.id}><Link to={href('ledger/' + t.id)}>{t.date} · {t.payee || 'Salary'}</Link></li>)}</ul></>
          : <p>No salary entries are linked yet. When recording Income, choose this package under “Compensation package”.</p>}
      </section>
    </>
  )
}
