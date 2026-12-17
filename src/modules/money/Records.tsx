import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Row } from '../../core/database'
import { newId, stampRow } from '../../core/identity'
import { add, financialYear, financialYearRange, monthOf } from '../../core/money'
import { categoryKinds, journalKinds } from '../../core/money-schema'
import { deleteRecord, rebuildRollups, saveRecord, verifyRollups } from './ledger'
import { summarize } from './analysis'
import { Amount, AmountInput, Empty, Problem, Stat, href, message, optionalMinor, toMinor, toText, useCatalogue, useMoney, type Catalogue } from './ui'

export default function Records({ room, id }: { room: 'tax' | 'journal' | 'settings'; id?: string }) {
  const catalogue = useCatalogue()
  if (!catalogue) return <p className="route-loading">Opening records…</p>
  if (room === 'tax') return <><TaxYear catalogue={catalogue} /><Policies /></>
  if (room === 'settings') return <Settings catalogue={catalogue} />
  if (id === 'new') return <><h1>Add to the Financial Chronicle</h1><JournalEditor /></>
  if (id) return <JournalDetail id={id} />
  return <Chronicle />
}

// ---- Financial year organizer --------------------------------------------------------------
const checklist = ['Collect Form 16 or salary certificates', 'Download the annual information statement', 'Gather investment and deduction proofs', 'Collect interest certificates', 'Collect rent receipts, if applicable', 'Collect health insurance premium receipts', 'Check tax credited against your records', 'Record tax payments and refunds in the ledger', 'Note the filing acknowledgement and where it is kept']
function TaxYear({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const [fy, setFy] = useState(financialYear(today))
  const range = /^FY\d{4}-\d{2}$/.test(fy) ? financialYearRange(fy) : undefined
  const data = useLiveQuery(async () => range ? { record: await db.rows('moneyTaxYears').get(fy), summary: (await summarize(db, monthOf(range.from), monthOf(range.to))).get('INR') } : undefined, [db, fy])
  const [error, setError] = useState('')
  const [deduction, setDeduction] = useState({ label: '', amount: '', note: '' })
  const record: Row<'moneyTaxYears'> = data?.record ?? { ...stampRow(fy), regime: undefined, checklist: checklist.map((label) => ({ id: newId(), label, done: false })), deductions: [], notes: undefined }
  const save = async (patch: Partial<Row<'moneyTaxYears'>>) => { setError(''); try { await saveRecord(db, 'moneyTaxYears', { ...record, ...patch }, data?.record?.updated); return true } catch (e) { setError(message(e)); return false } }
  // Notes are edited locally and saved once, when the field loses focus, rather than on every keystroke.
  const [regime, setRegime] = useState<{ fy: string; text: string } | undefined>()
  const regimeText = regime?.fy === fy ? regime.text : record.regime ?? ''
  const s = data?.summary
  const role = (r: string) => catalogue.categories.filter((c) => c.role === r).map((c) => c.id)
  const pick = (ids: string[], sign = 1) => (s ? add(0, ...ids.map((id) => sign * (s.byCategory.get(id) ?? s.byIncome.get(id) ?? 0))) : 0)
  return (
    <section className="mo-card">
      <div className="mo-head"><h1>Financial year organizer</h1><label>Financial year<input value={fy} onChange={(e) => setFy(e.target.value)} /></label></div>
      <p className="mo-note">A manual summary and document checklist. MoneyOS does not calculate tax, file returns or claim compliance, and it hardcodes no tax rules. Consult current official guidance or a qualified professional.</p>
      {!range ? <p role="alert">Use the form FY2027-28.</p> : !data ? null : <>
        <p>{range.from} to {range.to}</p>
        <div className="mo-stat-group">
          <Stat label="Salary recorded (gross)"><Amount value={pick(['cat-salary', 'cat-bonus'])} /></Stat>
          <Stat label="Interest and dividends"><Amount value={pick([...role('interest-earned'), ...role('dividend')])} /></Stat>
          <Stat label="Taxes recorded" note="Withheld or paid, in tax categories"><Amount value={pick(role('tax'))} /></Stat>
          <Stat label="Tax refunds"><Amount value={pick(['cat-tax-refund'])} /></Stat>
        </div>
        <label>Regime or notes for this year (your own words)<input value={regimeText} onChange={(e) => setRegime({ fy, text: e.target.value })} onBlur={() => { if (regime?.fy === fy && regime.text !== (record.regime ?? '')) void save({ regime: regime.text.trim() || undefined }).then((ok) => ok && setRegime(undefined)) }} /></label>
        <fieldset className="mo-lines"><legend>Document checklist</legend>
          {record.checklist.map((item, i) => <label key={item.id} className="mo-check"><input type="checkbox" checked={item.done} onChange={(e) => save({ checklist: record.checklist.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)) })} />{item.label}</label>)}
          <button type="button" onClick={() => { const label = window.prompt('Checklist item'); if (label?.trim()) void save({ checklist: [...record.checklist, { id: newId(), label: label.trim(), done: false }] }) }}>Add item</button>
        </fieldset>
        <fieldset className="mo-lines"><legend>Deductions and declarations you claimed</legend>
          {record.deductions.length ? <ul className="mo-list">{record.deductions.map((d) => <li key={d.id}><span><b>{d.label}</b>{d.note && <small>{d.note}</small>}</span><Amount value={d.amount} /><button type="button" onClick={() => save({ deductions: record.deductions.filter((x) => x.id !== d.id) })}>Remove</button></li>)}</ul> : <p>None recorded.</p>}
          <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); try { if (await save({ deductions: [...record.deductions, { id: newId(), label: deduction.label, amount: toMinor(deduction.amount), note: deduction.note || undefined }] })) setDeduction({ label: '', amount: '', note: '' }) } catch (err) { setError(message(err)) } }}>
            <label>Section or description<input required value={deduction.label} onChange={(e) => setDeduction({ ...deduction, label: e.target.value })} /></label>
            <AmountInput label="Amount" required value={deduction.amount} onChange={(v) => setDeduction({ ...deduction, amount: v })} />
            <label>Note<input value={deduction.note} onChange={(e) => setDeduction({ ...deduction, note: e.target.value })} /></label>
            <button>Add</button>
          </form>
        </fieldset>
      </>}
      <Problem error={error} />
    </section>
  )
}

// ---- Insurance ----------------------------------------------------------------------------
function Policies() {
  const { db } = useMoney()
  const policies = useLiveQuery(() => db.rows('moneyPolicies').toArray(), [db])
  const [editing, setEditing] = useState<Row<'moneyPolicies'> | 'new' | null>(null)
  return (
    <section className="mo-card">
      <div className="mo-head"><h2>Insurance policies</h2><button className="mo-primary" onClick={() => setEditing('new')}>＋ Add policy</button></div>
      <p className="mo-note">Record what you need to find a policy and renew it. Policy numbers, nominee details and identity documents are not needed here; note where the documents are kept instead.</p>
      {editing && <PolicyEditor policy={editing === 'new' ? undefined : editing} done={() => setEditing(null)} />}
      {policies?.length ? <ul className="mo-list">{policies.map((p) => <li key={p.id} className={p.active ? '' : 'mo-muted'}><span><b>{p.label}</b><small>{p.kind} · {p.insurer}{p.renewal ? ' · renews ' + p.renewal : ''} · nominee {p.nominee.toLowerCase()}</small></span><span>{p.cover !== undefined && <>Cover <Amount value={p.cover} currency={p.currency} /></>}{p.premium !== undefined && <> · premium <Amount value={p.premium} currency={p.currency} /> {p.frequency.toLowerCase()}</>}</span><button onClick={() => setEditing(p)}>Edit</button></li>)}</ul> : <p>No policies recorded.</p>}
    </section>
  )
}
function PolicyEditor({ policy, done }: { policy?: Row<'moneyPolicies'>; done: () => void }) {
  const { db } = useMoney()
  const [f, setF] = useState({ kind: policy?.kind ?? 'Health', insurer: policy?.insurer ?? '', label: policy?.label ?? '', cover: toText(policy?.cover), premium: toText(policy?.premium), frequency: policy?.frequency ?? 'Yearly', start: policy?.start ?? '', renewal: policy?.renewal ?? '', nominee: policy?.nominee ?? 'Not recorded', documents: policy?.documents ?? '', active: policy?.active ?? true })
  const [error, setError] = useState('')
  const put = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    try { await saveRecord(db, 'moneyPolicies', { ...(policy ?? stampRow()), ...f, currency: 'INR', cover: optionalMinor(f.cover), premium: optionalMinor(f.premium), start: f.start || undefined, renewal: f.renewal || undefined, documents: f.documents || undefined }, policy?.updated); done() } catch (err) { setError(message(err)) }
  }
  return (
    <form className="mo-form mo-inset" onSubmit={submit}>
      <div className="mo-grid">
        <label>Kind<select value={f.kind} onChange={(e) => put('kind', e.target.value)}>{['Health', 'Term life', 'Vehicle', 'Home', 'Travel', 'Personal accident', 'Other'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Insurer<input required value={f.insurer} onChange={(e) => put('insurer', e.target.value)} /></label>
        <label>Policy name<input required value={f.label} onChange={(e) => put('label', e.target.value)} /></label>
        <AmountInput label="Cover (optional)" value={f.cover} onChange={(v) => put('cover', v)} />
        <AmountInput label="Premium (optional)" value={f.premium} onChange={(v) => put('premium', v)} />
        <label>Premium frequency<select value={f.frequency} onChange={(e) => put('frequency', e.target.value)}>{['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'Single'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Start (optional)<input type="date" value={f.start} onChange={(e) => put('start', e.target.value)} /></label>
        <label>Renewal (optional)<input type="date" value={f.renewal} onChange={(e) => put('renewal', e.target.value)} /></label>
        <label>Nomination<select value={f.nominee} onChange={(e) => put('nominee', e.target.value)}>{['Recorded', 'Not recorded', 'Not applicable'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="mo-check"><input type="checkbox" checked={f.active} onChange={(e) => put('active', e.target.checked)} />Active</label>
      </div>
      <label>Where the documents are kept<input value={f.documents} onChange={(e) => put('documents', e.target.value)} /></label>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save policy</button><button type="button" onClick={done}>Cancel</button>{policy && <button type="button" onClick={async () => { await deleteRecord(db, 'moneyPolicies', policy.id); done() }}>Delete</button>}</div>
    </form>
  )
}

// ---- The Financial Chronicle: keepsakes, letters, decisions and lessons --------------------
function Chronicle() {
  const { db } = useMoney()
  const data = useLiveQuery(async () => ({
    entries: await db.rows('moneyJournal').orderBy('date').reverse().toArray(),
    brain: await db.rows('brainEntries').where('tags').equals('money').toArray(),
  }), [db])
  if (!data) return null
  return (
    <>
      <div className="mo-head"><h1>The Financial Chronicle</h1><div className="mo-row"><Link className="mo-primary" to={href('journal/new')}>＋ Keepsake or letter</Link><Link to={href('journal/new') + '?kind=Annual+letter'}>Write this year’s letter</Link><Link to={href('print') + '?kind=chronicle'}>Print the Chronicle</Link></div></div>
      <p className="mo-note">Private by default. Reflections and family commitments appear in prints only when you include them.</p>
      {data.entries.length ? <ul className="mo-list">{data.entries.map((j) => <li key={j.id}><span><Link to={href('journal/' + j.id)}><b>{j.title}</b></Link><small>{j.kind} · {j.date}</small></span></li>)}</ul> : <Empty>Your first salary, annual letters to yourself, milestones and family commitments will gather here.</Empty>}
      <section className="mo-card">
        <h2>Financial decisions & the Book of Financial Lessons</h2>
        <p>Decisions and lessons are kept in Second Brain, tagged <code>money</code>, so they connect with the rest of your thinking.</p>
        <div className="mo-row"><Link to="/atlas/second-brain/capture?kind=decision&tag=money">Record a financial decision</Link><Link to="/atlas/second-brain/capture?kind=lesson&tag=money">Add a financial lesson</Link></div>
        {data.brain.length ? <ul className="mo-list">{data.brain.sort((a, b) => b.created.localeCompare(a.created)).map((b) => <li key={b.id}><span><Link to={'/atlas/second-brain/note/' + b.id}><b>{b.title || b.body.slice(0, 80) || b.kind}</b></Link><small>{b.kind} · {b.created.slice(0, 10)}</small></span></li>)}</ul> : <p>No money-tagged decisions or lessons yet.</p>}
      </section>
    </>
  )
}
function JournalEditor({ entry, done }: { entry?: Row<'moneyJournal'>; done?: () => void }) {
  const { db, today } = useMoney()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const kind = (journalKinds as readonly string[]).includes(params.get('kind') ?? '') ? (params.get('kind') as Row<'moneyJournal'>['kind']) : 'Milestone'
  const transaction = useLiveQuery(async () => { const id = entry?.transactionId ?? params.get('transaction'); return id ? await db.rows('moneyTransactions').get(id) : undefined }, [db, entry, params])
  const [f, setF] = useState({ kind: entry?.kind ?? kind, title: entry?.title ?? (kind === 'Annual letter' ? 'A letter to myself, ' + today.slice(0, 4) : kind === 'First salary' ? 'My first salary' : ''), date: entry?.date ?? today, body: entry?.body ?? (kind === 'First salary' ? 'How it felt:\n\nWhat I did with it:\n\nWho I thought of:\n' : kind === 'Annual letter' ? 'Dear future me,\n\nThis year with money I learned…\n\nNext year I hope…\n' : '') })
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const row = await saveRecord(db, 'moneyJournal', { ...(entry ?? stampRow()), ...f, date: transaction && !entry ? transaction.date : f.date, transactionId: entry?.transactionId ?? transaction?.id }, entry?.updated)
      if (done) done()
      else navigate(href('journal/' + row.id), { replace: true })
    } catch (err) { setError(message(err)) }
  }
  return (
    <form className="mo-card mo-form" onSubmit={submit}>
      {transaction && <p>Linked to <Link to={href('ledger/' + transaction.id)}>{transaction.payee || transaction.type} on {transaction.date}</Link>.</p>}
      <div className="mo-grid">
        <label>Kind<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })}>{journalKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label>Title<input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>Date<input type="date" required value={transaction && !entry ? transaction.date : f.date} disabled={Boolean(transaction && !entry)} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <label>Writing (private)<textarea rows={10} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
      <Problem error={error} />
      <div className="mo-row"><button className="mo-primary">Save</button>{done ? <button type="button" onClick={done}>Cancel</button> : <Link to={href('journal')}>Cancel</Link>}</div>
    </form>
  )
}
function JournalDetail({ id }: { id: string }) {
  const { db } = useMoney()
  const navigate = useNavigate()
  const data = useLiveQuery(async () => { const entry = await db.rows('moneyJournal').get(id); return { entry, transaction: entry?.transactionId ? await db.rows('moneyTransactions').get(entry.transactionId) : undefined } }, [db, id])
  const [editing, setEditing] = useState(false)
  if (!data) return null
  const { entry, transaction } = data
  if (!entry) return <Empty action={<Link to={href('journal')}>The Chronicle</Link>}>This entry is unavailable.</Empty>
  if (editing) return <JournalEditor entry={entry} done={() => setEditing(false)} />
  const received = transaction ? add(0, ...transaction.postings.filter((p) => p.accountId && p.amount > 0).map((p) => p.amount)) : undefined
  return (
    <article className="mo-card mo-letter">
      <small>{entry.kind} · {entry.date}</small>
      <h1>{entry.title}</h1>
      {transaction && <p>Recorded as <Link to={href('ledger/' + transaction.id)}>{transaction.payee || transaction.type}</Link>{received !== undefined && <>: <Amount value={received} currency={transaction.postings[0].currency} /> received</>}.</p>}
      <div className="mo-prose">{entry.body.split('\n').map((line, i) => <p key={i}>{line || ' '}</p>)}</div>
      <div className="mo-row"><button onClick={() => setEditing(true)}>Edit</button>{entry.kind === 'First salary' && <Link to={href('print') + '?kind=first-salary&id=' + entry.id}>Printable keepsake</Link>}{entry.kind === 'Annual letter' && <Link to={href('print') + '?kind=letter&id=' + entry.id}>Print letter</Link>}<button onClick={async () => { if (window.confirm('Delete this entry?')) { await deleteRecord(db, 'moneyJournal', id); navigate(href('journal')) } }}>Delete</button></div>
    </article>
  )
}

// ---- Settings: categories, conversion rates, integrity ------------------------------------
function Settings({ catalogue }: { catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const rates = useLiveQuery(() => db.rows('moneyRates').orderBy('date').reverse().limit(50).toArray(), [db])
  const [category, setCategory] = useState({ name: '', kind: 'expense', parent: '' })
  const [rate, setRate] = useState({ date: today, base: 'USD', quote: 'INR', value: '', source: '' })
  const [error, setError] = useState(''), [status, setStatus] = useState('')
  const act = (work: () => Promise<unknown>) => async () => { setError(''); setStatus(''); try { await work() } catch (e) { setError(message(e)) } }
  return (
    <>
      <h1>MoneyOS settings</h1>
      <section className="mo-card"><h2>Privacy</h2>
        <ul>
          <li>Financial records stay in this browser’s local storage, which is not an encrypted financial vault. Anyone with access to this device profile could read them.</li>
          <li>Discreet mode hides amounts on screen. It does not encrypt, lock or authenticate.</li>
          <li>Atlas Home, search previews, the Life Calendar and The Aman Times never show amounts by default. The newspaper’s Treasury Desk is opt-in and reports counts only.</li>
          <li>Complete workspace backups include every financial record. Store them as carefully as bank statements.</li>
        </ul>
        <div className="mo-row"><Link to="/settings">Workspace backups</Link><Link to="/settings/studio?dataset=moneyTransactions">Export the ledger (Data Studio)</Link></div>
      </section>
      <section className="mo-card"><h2>Categories</h2>
        <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); await act(() => saveRecord(db, 'moneyCategories', { ...stampRow(), name: category.name, kind: category.kind, parent: category.parent || undefined, archived: false }))(); setCategory({ ...category, name: '' }) }}>
          <label>Name<input required value={category.name} onChange={(e) => setCategory({ ...category, name: e.target.value })} /></label>
          <label>Kind<select value={category.kind} onChange={(e) => setCategory({ ...category, kind: e.target.value })}>{categoryKinds.filter((k) => k !== 'equity').map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Within (optional)<select value={category.parent} onChange={(e) => setCategory({ ...category, parent: e.target.value })}><option value="">Top level</option>{catalogue.categories.filter((c) => c.kind === category.kind && !c.parent && !c.role).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <button>Add category</button>
        </form>
        <ul className="mo-list">{catalogue.categories.map((c) => <li key={c.id} className={c.archived ? 'mo-muted' : ''}><span><b>{c.name}</b><small>{c.kind}{c.role ? ' · system (' + c.role + ')' : ''}{c.parent ? ' · within ' + catalogue.category.get(c.parent)?.name : ''}</small></span>
          <span className="mo-row"><button onClick={act(async () => { const name = window.prompt('Rename category', c.name); if (name?.trim()) await saveRecord(db, 'moneyCategories', { ...c, name: name.trim() }, c.updated) })}>Rename</button>{!c.role && <button onClick={act(() => saveRecord(db, 'moneyCategories', { ...c, archived: !c.archived }, c.updated))}>{c.archived ? 'Restore' : 'Archive'}</button>}{!c.role && <button onClick={act(() => deleteRecord(db, 'moneyCategories', c.id))}>Delete</button>}</span></li>)}</ul>
      </section>
      <section className="mo-card"><h2>Recorded conversion rates</h2>
        <p className="mo-note">Different currencies are never added together. Record the rates you actually used or observed; reports may then show an explicitly labelled converted figure.</p>
        <form className="mo-grid" onSubmit={async (e) => { e.preventDefault(); await act(() => saveRecord(db, 'moneyRates', { ...stampRow(), ...rate, base: rate.base.toUpperCase(), quote: rate.quote.toUpperCase() }))(); setRate({ ...rate, value: '' }) }}>
          <label>Date<input type="date" required value={rate.date} onChange={(e) => setRate({ ...rate, date: e.target.value })} /></label>
          <label>1 unit of<input maxLength={3} required value={rate.base} onChange={(e) => setRate({ ...rate, base: e.target.value })} /></label>
          <label>Equals (quote)<input inputMode="decimal" required value={rate.value} onChange={(e) => setRate({ ...rate, value: e.target.value })} /></label>
          <label>Quote currency<input maxLength={3} required value={rate.quote} onChange={(e) => setRate({ ...rate, quote: e.target.value })} /></label>
          <label>Source<input required value={rate.source} onChange={(e) => setRate({ ...rate, source: e.target.value })} /></label>
          <button>Record rate</button>
        </form>
        {rates?.length ? <ul className="mo-list">{rates.map((r) => <li key={r.id}><span>{r.date} · 1 {r.base} = {r.value} {r.quote}</span><small>{r.source}</small><button onClick={act(() => deleteRecord(db, 'moneyRates', r.id))}>Remove</button></li>)}</ul> : <p>No rates recorded.</p>}
      </section>
      <section className="mo-card"><h2>Ledger integrity</h2>
        <p>Balances are calculated from canonical transactions. Monthly rollups are a derived cache that is rebuilt automatically after restores.</p>
        <div className="mo-row"><button onClick={act(async () => setStatus((await verifyRollups(db)) ? 'Verified: every derived total matches the transactions.' : 'Derived totals differ from the transactions. Rebuild them.'))}>Verify totals</button><button onClick={act(async () => { await db.transaction('rw', ['moneyTransactions', 'moneyRollups'], () => rebuildRollups(db)); setStatus('Derived totals rebuilt from transactions.') })}>Rebuild derived totals</button></div>
        {status && <p role="status">{status}</p>}
      </section>
      <Problem error={error} />
    </>
  )
}
