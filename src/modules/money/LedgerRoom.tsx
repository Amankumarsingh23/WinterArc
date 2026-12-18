import { Fragment, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { transactionTypes } from '../../core/money-schema'
import { deleteVoided, page, reversal, saveTransaction, setVoid, type Cursor, type Transaction } from './ledger'
import { TransactionEditor, refLabels } from './Editor'
import { Amount, Empty, Problem, describe, headline, href, message, useCatalogue, useMoney, type Catalogue } from './ui'
import { liveParams } from '../../core/live-params'

export default function Ledger({ id }: { id?: string }) {
  const catalogue = useCatalogue()
  if (!catalogue) return <p className="route-loading">Opening the ledger…</p>
  if (id === 'new') return <><h1>Record a transaction</h1>{catalogue.accounts.length ? <TransactionEditor catalogue={catalogue} /> : <Empty action={<Link className="mo-primary" to={href('accounts/new')}>Add an account</Link>}>Add an account before recording transactions.</Empty>}</>
  if (id) return <Detail id={id} catalogue={catalogue} />
  return <Browse catalogue={catalogue} />
}

function Browse({ catalogue }: { catalogue: Catalogue }) {
  const { db } = useMoney()
  const [params, setParams] = useSearchParams()
  const filter = { accountId: params.get('account') || undefined, categoryId: params.get('category') || undefined, type: params.get('type') || undefined, query: params.get('q') || undefined, from: params.get('from') || undefined, to: params.get('to') || undefined, includeVoid: params.get('void') === '1' }
  const [stack, setStack] = useState<Cursor[]>([undefined])
  const cursor = stack.at(-1)
  const key = params.toString()
  const result = useLiveQuery(() => page(db, filter, cursor, 50), [db, key, cursor])
  const set = (name: string, value: string) => {
    const next = liveParams()
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
    setStack([undefined])
  }
  return (
    <>
      <div className="mo-head"><h1>The Financial Ledger</h1><div className="mo-row"><Link className="mo-primary" to={href('ledger/new')}>＋ Record transaction</Link><Link to={href('import')}>Import statement</Link><Link to={'/settings/studio?dataset=moneyTransactions'}>Data Studio</Link></div></div>
      <form className="mo-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>Search<input type="search" placeholder="Merchant, description or tag" defaultValue={filter.query} onChange={(e) => set('q', e.target.value.trim())} /></label>
        <label>Account<select value={filter.accountId ?? ''} onChange={(e) => set('account', e.target.value)}><option value="">All accounts</option>{catalogue.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Category<select value={filter.categoryId ?? ''} onChange={(e) => set('category', e.target.value)}><option value="">All categories</option>{catalogue.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Type<select value={filter.type ?? ''} onChange={(e) => set('type', e.target.value)}><option value="">All types</option>{transactionTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>From<input type="date" value={filter.from ?? ''} onChange={(e) => set('from', e.target.value)} /></label>
        <label>Through<input type="date" value={filter.to ?? ''} onChange={(e) => set('to', e.target.value)} /></label>
        <label className="mo-check"><input type="checkbox" checked={filter.includeVoid} onChange={(e) => set('void', e.target.checked ? '1' : '')} />Show voided</label>
      </form>
      {!result ? <p role="status">Reading…</p> : result.items.length ? (
        <table className="mo-table mo-ledger">
          <caption className="mo-sr">Transactions, newest first{filter.accountId ? ', amounts relative to ' + catalogue.account.get(filter.accountId)?.name : ''}</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Details</th><th scope="col">Category</th><th scope="col">Account</th><th scope="col" className="mo-num">Amount</th></tr></thead>
          <tbody>{result.items.map((t) => {
            const d = describe(t, catalogue), h = headline(t, catalogue, filter.accountId)
            return <tr key={t.id} className={t.status === 'Void' ? 'mo-void' : ''}>
              <td>{t.date}</td>
              <td><Link to={href('ledger/' + t.id)}>{d.title}</Link><small>{t.type}{t.status === 'Void' ? ' · Void' : ''}{t.tags.length ? ' · ' + t.tags.join(', ') : ''}</small></td>
              <td>{d.categories || '—'}</td><td>{d.accounts}</td>
              <td className="mo-num"><Amount value={h.amount} currency={h.currency} sign={!h.neutral} /></td>
            </tr>
          })}</tbody>
        </table>
      ) : <Empty>No transactions match these filters.</Empty>}
      <div className="mo-row mo-pager">
        <button type="button" disabled={stack.length < 2} onClick={() => setStack(stack.slice(0, -1))}>Newer</button>
        <span>Page {stack.length}</span>
        <button type="button" disabled={!result?.next} onClick={() => result?.next && setStack([...stack, result.next])}>Older</button>
      </div>
    </>
  )
}

function Detail({ id, catalogue }: { id: string; catalogue: Catalogue }) {
  const { db, today } = useMoney()
  const navigate = useNavigate()
  const t = useLiveQuery(() => db.rows('moneyTransactions').get(id), [db, id])
  const related = useLiveQuery(async () => ({
    reversals: await db.rows('moneyTransactions').where('reverses').equals(id).toArray(),
    original: t?.reverses ? await db.rows('moneyTransactions').get(t.reverses) : undefined,
    keepsakes: await db.rows('moneyJournal').filter((j) => j.transactionId === id).toArray(),
    recurring: t?.recurringId ? await db.rows('moneyRecurring').get(t.recurringId) : undefined,
    compensation: t?.compensationId ? await db.rows('moneyCompensation').get(t.compensationId) : undefined,
  }), [db, id, t?.reverses, t?.recurringId, t?.compensationId])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  if (t === undefined && related) return <Empty action={<Link to={href('ledger')}>Return to the ledger</Link>}>This transaction is unavailable.</Empty>
  if (!t || !related) return <p className="route-loading">Opening…</p>
  if (editing) return <TransactionEditor catalogue={catalogue} existing={t} done={() => setEditing(false)} />
  const act = (work: () => Promise<unknown>) => async () => { setError(''); try { await work() } catch (e) { setError(message(e)) } }
  const d = describe(t, catalogue)
  return (
    <article className="mo-card">
      <small>{t.type} · {t.date}{t.status === 'Void' ? ' · VOID' : ''}</small>
      <h1>{d.title}</h1>
      {t.description && t.payee && <p>{t.description}</p>}
      <table className="mo-table">
        <caption>Postings</caption>
        <thead><tr><th scope="col">Account or category</th><th scope="col">Holding</th><th scope="col" className="mo-num">Amount</th></tr></thead>
        <tbody>{t.postings.map((p) => <tr key={p.id}><td>{p.accountId ? <Link to={href('accounts/' + p.accountId)}>{catalogue.account.get(p.accountId)?.name ?? 'Unavailable account'}</Link> : catalogue.category.get(p.categoryId!)?.name ?? 'Unavailable category'}{p.memo && <small>{p.memo}</small>}</td><td>{p.holdingId ? (catalogue.holdings.find((h) => h.id === p.holdingId)?.name ?? '') + (p.units ? ' · ' + p.units + ' units' : '') : ''}</td><td className="mo-num"><Amount value={p.amount} currency={p.currency} /></td></tr>)}</tbody>
      </table>
      {t.rate && <p>Rate recorded: {t.rate.value} {t.rate.quote} per {t.rate.base}</p>}
      <dl className="mo-facts">
        {t.tags.length > 0 && <><dt>Tags</dt><dd>{t.tags.join(', ')}</dd></>}
        {t.receipts.length > 0 && <><dt>Receipts</dt><dd>{t.receipts.join(' · ')}</dd></>}
        {related.recurring && <><dt>Recurring</dt><dd>{related.recurring.title} · occurrence {t.occurrence}</dd></>}
        {related.compensation && <><dt>Compensation</dt><dd><Link to={href('salary/' + related.compensation.id)}>{related.compensation.employer}</Link></dd></>}
        {related.original && <><dt>Reverses</dt><dd><Link to={href('ledger/' + related.original.id)}>{related.original.payee || related.original.type} on {related.original.date}</Link></dd></>}
        {related.reversals.map((r) => <Fragment key={r.id}><dt>Reversed by</dt><dd><Link to={href('ledger/' + r.id)}>{r.date}{r.status === 'Void' ? ' (void)' : ''}</Link></dd></Fragment>)}
        {t.refs.map((r) => <Fragment key={r.table + r.id}><dt>{refLabels[r.table]}</dt><dd><RefLink table={r.table} id={r.id} /></dd></Fragment>)}
        {t.notes && <><dt>Private notes</dt><dd>{t.notes}</dd></>}
        <dt>Entered</dt><dd>{t.created.slice(0, 10)} · revision {t.revision}</dd>
      </dl>
      <Problem error={error} />
      <div className="mo-row">
        {t.status === 'Posted' && t.type !== 'Reversal' && <button className="mo-primary" onClick={() => { setError(''); setEditing(true) }}>Correct</button>}
        {t.status === 'Posted' && t.type !== 'Reversal' && !t.reverses && !related.reversals.some((r) => r.status === 'Posted') && <button onClick={act(async () => { const r = await saveTransaction(db, reversal(t, today)); navigate(href('ledger/' + r.id)) })}>Reverse on {today}</button>}
        <button onClick={act(() => setVoid(db, t.id, t.updated, t.status === 'Posted'))}>{t.status === 'Posted' ? 'Void' : 'Restore'}</button>
        {t.status === 'Void' && <button onClick={act(async () => { if (window.confirm('Permanently delete this voided transaction? This cannot be undone.')) { await deleteVoided(db, t.id); navigate(href('ledger')) } })}>Delete permanently</button>}
        {t.type === 'Income' && !related.keepsakes.length && <Link to={href('journal/new') + '?kind=First+salary&transaction=' + t.id}>Make this my First Salary keepsake</Link>}
      </div>
      {t.history.length > 0 && <details><summary>Correction history ({t.history.length})</summary><ol>{[...t.history].reverse().map((h, i) => <li key={i}>Before {h.at.slice(0, 10)}: {h.type} on {h.date}{h.payee ? ' · ' + h.payee : ''} · {h.postings.map((p) => (p.accountId ? catalogue.account.get(p.accountId)?.name : catalogue.category.get(p.categoryId!)?.name) + ' ').join('/ ')}</li>)}</ol></details>}
    </article>
  )
}
const refRoutes: Record<string, string> = { arcs: '/atlas/arcs/arc/', journeys: '/atlas/explorer/journey/', places: '/atlas/explorer/place/', hobbies: '/atlas/playground/hobbies/', creativeProjects: '/atlas/playground/creativeProjects/', books: '/atlas/library/book/', media: '/atlas/cinema/title/', vitalityEntries: '/atlas/vitality', brainEntries: '/atlas/second-brain/note/', lifeEntries: '/atlas/chapters/entry/', dreams: '/atlas/before-30/edit/' }
function RefLink({ table, id }: { table: keyof typeof refLabels; id: string }) {
  const { db } = useMoney()
  const row = useLiveQuery(async () => ((await db.rows(table).get(id)) as { title?: string; name?: string } | undefined) ?? null, [db, table, id])
  if (row === undefined) return <>…</>
  if (!row) return <>Unavailable record</>
  const route = refRoutes[table]
  return <Link to={route.endsWith('/') ? route + encodeURIComponent(id) : route}>{row.title || row.name || 'Open record'} ↗</Link>
}
export type { Transaction }
