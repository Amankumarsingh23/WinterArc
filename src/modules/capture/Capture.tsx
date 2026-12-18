import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Compass, Inbox, Layers, NotebookPen, Star, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useWorld } from '../../core/practice-ui'
import type { World } from '../discover/records'
import { actionById, worldNames, type ActionDescriptor } from './catalogue'
import { CaptureForm } from './CaptureForm'
import { describe, type Draft, type Prepared } from './engine'
import { runBatch, type BatchResult } from './batch'
import { inboxItems, setInboxState, type InboxItem, type InboxStatus } from './inbox'
import { lostMarkers, restoreMarkers } from './processing'
import { newId } from '../../core/identity'
import { readPreferences, starters, toggleFavourite, writePreferences, type CapturePreferences } from './preferences'
import { matchAction, valuesFromInbox, visibleActions, type Visible } from './visible'
import './capture.css'

const root = '/atlas/capture'

export default function Capture() {
  return (
    <div className="cap-page">
      <header className="cap-bar">
        <Link to="/atlas" className="cap-home"><Compass size={17} aria-hidden="true" /> Atlas</Link>
        <nav aria-label="Universal Capture">
          <NavLink end to={root}><NotebookPen size={16} aria-hidden="true" /> Capture</NavLink>
          <NavLink to={root + '/inbox'}><Inbox size={16} aria-hidden="true" /> Inbox</NavLink>
          <NavLink to={root + '/batch'}><Layers size={16} aria-hidden="true" /> Batch</NavLink>
          <NavLink to={root + '/templates'}><Star size={16} aria-hidden="true" /> Templates</NavLink>
        </nav>
      </header>
      <main className="cap-main">
        <Routes>
          <Route index element={<Notebook />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="batch" element={<BatchPage />} />
          <Route path="templates" element={<Templates />} />
          <Route path="*" element={<p>This page does not exist. <Link to={root}>Return to Universal Capture</Link></p>} />
        </Routes>
      </main>
    </div>
  )
}

function useVisible() {
  const { db } = useWorld()
  const [visible, setVisible] = useState<Visible>()
  useEffect(() => {
    let live = true
    void visibleActions(db).then((v) => live && setVisible(v))
    return () => { live = false }
  }, [db])
  return visible
}
function usePreferences(): [CapturePreferences, (p: CapturePreferences) => void] {
  const [prefs, setPrefs] = useState(readPreferences)
  return [prefs, (p) => { writePreferences(p); setPrefs(p) }]
}

/** World-grouped catalogue: every action in a few words, grouped by the world that owns the record. */
function Catalogue({ visible, chosen, choose, prefs }: { visible?: Visible; chosen?: string; choose: (a: ActionDescriptor) => void; prefs: CapturePreferences }) {
  const [query, setQuery] = useState('')
  const groups = useMemo(() => {
    const map = new Map<string, ActionDescriptor[]>()
    if (!visible) return map
    const pinned = [...prefs.favourites, ...prefs.recents].map((id) => visible.actions.find((a) => a.id === id)).filter(Boolean) as ActionDescriptor[]
    if (!query.trim() && pinned.length) map.set('Favourites and recent', [...new Set(pinned)])
    for (const a of visible.actions) {
      if (query.trim() && !matchAction(query, a)) continue
      const name = a.id === 'inbox.capture' ? 'Atlas Inbox' : worldNames[a.world]
      map.set(name, [...(map.get(name) ?? []), a])
    }
    return map
  }, [visible, query, prefs])
  const shortcuts = visible?.shortcuts.filter((s) => !query.trim() || matchAction(query, s)) ?? []
  return (
    <section className="cap-catalogue" aria-label="Capture catalogue">
      <input type="search" aria-label="Find an action" placeholder="Find an action" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!visible && <p role="status">Loading actions…</p>}
      {[...groups].map(([name, list]) => (
        <div key={name} className="cap-world">
          <h3>{name}</h3>
          <ul>{list.map((a) => (
            <li key={a.id}><button type="button" aria-current={chosen === a.id || undefined} onClick={() => choose(a)}>{a.title}{prefs.favourites.includes(a.id) && <Star size={12} aria-label="Favourite" fill="currentColor" />}</button></li>
          ))}</ul>
        </div>
      ))}
      {shortcuts.length > 0 && (
        <div className="cap-world">
          <h3>In the full editors</h3>
          <ul>{shortcuts.map((s) => <li key={s.id}><Link to={s.href} title={s.reason}>{s.title} <ArrowUpRight size={13} aria-hidden="true" /></Link></li>)}</ul>
        </div>
      )}
      {visible && !groups.size && !shortcuts.length && <p role="status">Nothing matches.</p>}
    </section>
  )
}

function Notebook() {
  const { db } = useWorld()
  const visible = useVisible()
  const [params, setParams] = useSearchParams()
  const [prefs, setPrefs] = usePreferences()
  const chosen = actionById(params.get('action') ?? '')
  const template = prefs.templates.find((t) => t.id === params.get('template'))
  const allowed = chosen && (!visible || visible.actions.some((a) => a.id === chosen.id))
  const panel = useRef<HTMLElement>(null)
  // In one column the form sits below the catalogue: bring it into view when an action is chosen.
  useEffect(() => {
    if (chosen && window.matchMedia('(max-width: 860px)').matches) panel.current?.scrollIntoView({ block: 'start' })
  }, [chosen])
  return (
    <div className="cap-notebook">
      <div>
        <h1>Universal Capture</h1>
        <p className="cap-lede">Record something in the world that owns it. Every capture is previewed, checked and saved through that world’s own rules.</p>
        <Catalogue visible={visible} chosen={chosen?.id} prefs={prefs} choose={(a) => setParams({ action: a.id })} />
      </div>
      <section ref={panel} className="cap-panel" aria-label="Capture form">
        {chosen && allowed ? (
          <>
            <div className="cap-dialog-tools">
              <button type="button" className="cap-icon" aria-pressed={prefs.favourites.includes(chosen.id)} aria-label={prefs.favourites.includes(chosen.id) ? 'Remove from favourites' : 'Add to favourites'} onClick={() => setPrefs(toggleFavourite(prefs, chosen.id))}>
                <Star size={17} fill={prefs.favourites.includes(chosen.id) ? 'currentColor' : 'none'} />
              </button>
            </div>
            <CaptureForm
              key={chosen.id + (template?.id ?? '')}
              db={db}
              action={chosen}
              initial={template?.values}
              done={() => setPrefs(readPreferences())}
              saveTemplate={(values) => {
                const next = { ...readPreferences() }
                next.templates = [...next.templates, { id: newId(), name: chosen.title, action: chosen.id, values }]
                setPrefs(next)
              }}
            />
          </>
        ) : chosen ? (
          <p className="cap-hint">This world is hidden in your launcher, so its actions are not offered. Show it again in Atlas settings.</p>
        ) : (
          <div className="cap-empty">
            <NotebookPen size={26} aria-hidden="true" />
            <h2>Choose what to capture</h2>
            <p>Not sure where it belongs? <button type="button" className="cap-link" onClick={() => setParams({ action: 'inbox.capture' })}>Capture it to the Atlas Inbox</button> and decide later.</p>
            <p className="cap-hint">Tip: press Ctrl / ⌘ K anywhere and type “capture”.</p>
          </div>
        )}
      </section>
    </div>
  )
}

const statuses: [InboxStatus | 'all', string][] = [['unprocessed', 'Unprocessed'], ['awaiting', 'Awaiting'], ['processed', 'Processed'], ['archived', 'Archived'], ['all', 'All']]

function InboxPage() {
  const { db } = useWorld()
  const visible = useVisible()
  const [params, setParams] = useSearchParams()
  const filter = (params.get('status') ?? 'unprocessed') as InboxStatus | 'all'
  const items = useLiveQuery(() => inboxItems(db, filter), [db, filter])
  const lost = useLiveQuery(() => lostMarkers(db), [db])
  const [processing, setProcessing] = useState<{ item: InboxItem; action?: ActionDescriptor }>()
  const [message, setMessage] = useState('')
  const change = async (id: string, to: 'awaiting' | 'unprocessed' | 'archived') => {
    try { await setInboxState(db, id, to); setMessage('') } catch (e) { setMessage((e as Error).message) }
  }
  if (processing)
    return (
      <div className="cap-process">
        <button type="button" className="cap-link" onClick={() => setProcessing(undefined)}>← Back to the inbox</button>
        <h1>Process an inbox item</h1>
        <blockquote>{processing.item.text || processing.item.title}{processing.item.url && <><br /><a href={processing.item.url} target="_blank" rel="noreferrer noopener">{processing.item.url}</a></>}</blockquote>
        <label className="cap-field">Turn it into
          <select value={processing.action?.id ?? ''} onChange={(e) => setProcessing({ item: processing.item, action: actionById(e.target.value) })}>
            <option value="">Choose an action…</option>
            {visible?.actions.filter((a) => a.id !== 'inbox.capture' && a.handler !== 'memories').map((a) => <option key={a.id} value={a.id}>{worldNames[a.world]} · {a.title}</option>)}
          </select>
        </label>
        {processing.item.intended && <p className="cap-hint">You thought it probably belongs in {worldNames[processing.item.intended as World] ?? processing.item.intended}.</p>}
        {processing.action && (
          <CaptureForm key={processing.action.id} db={db} action={processing.action} inboxId={processing.item.id} initial={valuesFromInbox(processing.action, processing.item)} back={() => setProcessing(undefined)} />
        )}
      </div>
    )
  return (
    <div className="cap-inbox">
      <h1>Atlas Inbox</h1>
      <p className="cap-lede">Unsorted captures from the Atlas Inbox and practical tasks from Life Admin, in one list. Processing turns an item into a record once and remembers what it became.</p>
      <div className="cap-filters" role="group" aria-label="Inbox status">
        {statuses.map(([s, label]) => <button key={s} type="button" aria-pressed={filter === s} onClick={() => setParams(s === 'unprocessed' ? {} : { status: s })}>{label}</button>)}
      </div>
      {message && <p role="alert" className="cap-error">{message}</p>}
      {Boolean(lost?.length) && (
        <div className="cap-hint" role="status">
          <p>{lost!.length === 1 ? 'One item became a record but has' : lost!.length + ' items became records but have'} no processing note. This happens when an older version of Atlas saves a processed item. Atlas will not process {lost!.length === 1 ? 'it' : 'them'} again.</p>
          <button type="button" className="cap-button cap-quiet" onClick={() => void restoreMarkers(db).then((n) => setMessage(n ? '' : 'Nothing needed restoring.'), (e) => setMessage((e as Error).message))}>Restore processing notes</button>
        </div>
      )}
      {items === undefined ? <p role="status">Loading…</p> : !items.length ? (
        <p className="cap-empty-line">Nothing here. <Link to={root + '?action=inbox.capture'}>Capture something to the inbox</Link>.</p>
      ) : (
        <ul className="cap-items">
          {items.map((item) => (
            <li key={item.source + item.id}>
              <div>
                <p className="cap-eyebrow">{item.source} · {item.status === 'awaiting' ? 'Awaiting' : item.status[0].toUpperCase() + item.status.slice(1)}{item.date ? ' · ' + item.date : ''}</p>
                <h3>{item.title}</h3>
                {item.text && item.text !== item.title && <p className="cap-clip">{item.text}</p>}
                {item.result && <p className="cap-hint">Became a record{item.result.href ? <> · <Link to={item.result.href}>Open it</Link></> : ''}.</p>}
              </div>
              <div className="cap-actions">
                {item.source === 'Life Admin' ? (
                  <Link className="cap-button cap-quiet" to={item.href}>Open in Life Admin</Link>
                ) : item.status === 'processed' ? null : (
                  <>
                    <button type="button" className="cap-button" onClick={() => setProcessing({ item, action: item.intended ? visible?.actions.find((a) => a.world === item.intended && a.id !== 'inbox.capture') : undefined })}>Process</button>
                    {item.status !== 'awaiting' && <button type="button" className="cap-button cap-quiet" onClick={() => void change(item.id, 'awaiting')}>Awaiting</button>}
                    {item.status !== 'unprocessed' && <button type="button" className="cap-button cap-quiet" onClick={() => void change(item.id, 'unprocessed')}>Move to unprocessed</button>}
                    {item.status !== 'archived' && <button type="button" className="cap-button cap-quiet" onClick={() => void change(item.id, 'archived')}>Archive</button>}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type Entry = { draft: Draft; prepared: Prepared; result?: BatchResult }

function BatchPage() {
  const { db } = useWorld()
  const visible = useVisible()
  const [entries, setEntries] = useState<Entry[]>([])
  const [adding, setAdding] = useState<ActionDescriptor>()
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set())
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const pending = entries.filter((e) => e.result?.state !== 'saved')
  async function save() {
    setBusy(true)
    try {
      const results = await runBatch(db, pending.map((e) => e.draft), { confirmed, acknowledged })
      setEntries((old) => old.map((e) => ({ ...e, result: results.find((r) => r.draft.id === e.draft.id) ?? e.result })))
    } finally {
      setBusy(false)
    }
  }
  const toggle = (set: Set<string>, id: string) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next }
  return (
    <div className="cap-batch">
      <h1>Several activities</h1>
      <p className="cap-lede">Add a few activities, check them, then save. Each one is saved in its own world on its own, so one problem never undoes the others. Saving again is safe: saved entries are not written twice.</p>
      {entries.length > 0 && (
        <ol className="cap-items">
          {entries.map((e) => {
            const a = describe(e.draft.action)
            return (
              <li key={e.draft.id}>
                <div>
                  <p className="cap-eyebrow">{worldNames[a.world]} · {a.title}</p>
                  <h3>{e.prepared.lines[0]?.value ?? a.title}</h3>
                  <p className="cap-hint">{e.prepared.lines.slice(1, 4).map((l) => l.label + ': ' + l.value).join(' · ')}</p>
                  {e.prepared.confirmation === 'explicit' && e.result?.state !== 'saved' && <label className="cap-check"><input type="checkbox" checked={confirmed.has(e.draft.id)} onChange={() => setConfirmed(toggle(confirmed, e.draft.id))} /> I have checked this entry</label>}
                  {e.prepared.acknowledge && e.result?.state !== 'saved' && <label className="cap-check"><input type="checkbox" checked={acknowledged.has(e.draft.id)} onChange={() => setAcknowledged(toggle(acknowledged, e.draft.id))} /> Add it even though it may be a duplicate</label>}
                  {e.result && (
                    <p className={e.result.state === 'saved' ? 'cap-ok' : 'cap-error'} role="status">
                      {e.result.state === 'saved' ? (e.result.receipt?.status === 'already-saved' ? 'Already saved' : 'Saved') : e.result.state === 'needs-confirmation' ? 'Needs your confirmation' : e.result.state === 'blocked' ? 'Not saved: ' + e.result.message : 'Not saved: ' + e.result.message}
                      {e.result.receipt && <> · <Link to={e.result.receipt.href}>Open</Link></>}
                    </p>
                  )}
                </div>
                {e.result?.state !== 'saved' && <button type="button" className="cap-icon" aria-label={'Remove ' + a.title + ' from the batch'} onClick={() => setEntries(entries.filter((x) => x !== e))}><Trash2 size={16} /></button>}
              </li>
            )
          })}
        </ol>
      )}
      <div className="cap-actions">
        {pending.length > 0 && <button type="button" className="cap-button" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : entries.some((e) => e.result && e.result.state !== 'saved') ? 'Retry unsaved entries' : 'Save ' + pending.length + (pending.length === 1 ? ' entry' : ' entries')}</button>}
        {entries.length > 0 && !pending.length && <button type="button" className="cap-button cap-quiet" onClick={() => { setEntries([]); setConfirmed(new Set()); setAcknowledged(new Set()) }}>Start a new batch</button>}
      </div>
      <section className="cap-panel" aria-label="Add an activity">
        <label className="cap-field">Add an activity
          <select value={adding?.id ?? ''} onChange={(e) => setAdding(actionById(e.target.value))}>
            <option value="">Choose…</option>
            {visible?.actions.filter((a) => a.handler !== 'memories').map((a) => <option key={a.id} value={a.id}>{worldNames[a.world]} · {a.title}</option>)}
          </select>
        </label>
        {adding && <CaptureForm key={adding.id} db={db} action={adding} addToBatch={(draft, prepared) => setEntries((old) => [...old, { draft, prepared }])} />}
      </section>
    </div>
  )
}

function Templates() {
  const [prefs, setPrefs] = usePreferences()
  const navigate = useNavigate()
  return (
    <div className="cap-templates">
      <h1>Templates</h1>
      <p className="cap-lede">A template opens an action with your usual choices filled in. Templates never keep amounts, dates, photographs or private text.</p>
      <h2>Your templates</h2>
      {!prefs.templates.length ? <p className="cap-empty-line">None yet. Use “Save as template” on any capture form.</p> : (
        <ul className="cap-items">
          {prefs.templates.map((t) => {
            const a = actionById(t.action)
            return a ? (
              <li key={t.id}>
                <div>
                  <label className="cap-field">Name<input value={t.name} maxLength={60} onChange={(e) => setPrefs({ ...prefs, templates: prefs.templates.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) })} /></label>
                  <p className="cap-hint">{worldNames[a.world]} · {a.title}{Object.keys(t.values).length ? ' · ' + Object.keys(t.values).map((k) => a.fields.find((f) => f.name === k)?.label ?? k).join(', ') : ''}</p>
                </div>
                <div className="cap-actions">
                  <button type="button" className="cap-button" onClick={() => navigate(root + '?action=' + a.id + '&template=' + t.id)}>Use</button>
                  <button type="button" className="cap-button cap-quiet" onClick={() => setPrefs({ ...prefs, templates: prefs.templates.filter((x) => x.id !== t.id) })}>Delete template</button>
                </div>
              </li>
            ) : null
          })}
        </ul>
      )}
      <h2>Starters</h2>
      <ul className="cap-starters">
        {starters.map((s) => {
          const a = actionById(s.action)!
          return <li key={s.name}><Link to={root + '?action=' + a.id}><strong>{s.name}</strong><small>{worldNames[a.world]}</small></Link></li>
        })}
      </ul>
    </div>
  )
}

