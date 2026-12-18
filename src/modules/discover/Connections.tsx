import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Link2, Network, Unlink } from 'lucide-react'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { connections, type Connections as Result } from './graph'
import { addLink, canLink, linkTargets, removeLink } from './links'
import { refKey, specOf, type Ref, type Resolved, type Table } from './records'

const personalWorlds = new Set<string>(['Career', 'Inner Circle', 'Life Admin', 'Time Capsule', 'Journal', 'Personal calendar'])
import { search, type Hit } from './search'
import { WorldMark, root, useChanges, when } from './ui'
import './discover.css'

/**
 * The Connections panel (Phase 6B). Drop it into any record's detail screen: it lists documented
 * relationships in both directions, derived history and, clearly separated, contextual discovery.
 * Nothing is computed until the panel scrolls into view.
 */
export default function Connections({ table, id, title = 'Connections', editable = false }: { table: string; id: string; title?: string; editable?: boolean }) {
  const db = workspace(isDemoWorkspace())
  const anchor: Ref = { table: table as Table, id }
  const box = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined')
  // Inside a personal world the owner is already looking at personal records: include them by default.
  const [personal, setPersonal] = useState(personalWorlds.has(specOf(table)?.world ?? ''))
  const [data, setData] = useState<Result | null>()
  const [status, setStatus] = useState('')
  const changes = useChanges(db)
  const request = useRef(0)
  useEffect(() => {
    if (seen || !box.current) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true)
    }, { rootMargin: '300px' })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [seen])
  useEffect(() => {
    if (!seen) return
    const r = ++request.current
    void connections(db, anchor, personal ? 'personal' : 'general').then((c) => {
      if (r === request.current) setData(c ?? null)
    }, () => r === request.current && setData(null))
  }, [db, seen, table, id, personal, changes]) // eslint-disable-line react-hooks/exhaustive-deps
  const linkable = editable && canLink(anchor)
  async function unlink(to: Ref, label: string) {
    try {
      await removeLink(db, anchor, to)
      setStatus('Removed the link to ' + label + '. The record itself is unchanged.')
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <section ref={box} className="cx-panel cx-connections" aria-labelledby={'cx-conn-' + id}>
      <div className="cx-panel-head">
        <h2 id={'cx-conn-' + id}>{title}</h2>
        <label className="cx-inline"><input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} /> Include personal worlds</label>
      </div>
      {!seen || data === undefined ? (
        <p role="status">Finding connections…</p>
      ) : data === null ? (
        <p className="cx-muted">Connections are not shown for private or unavailable records{personal ? '' : ', or for personal records unless personal worlds are included'}.</p>
      ) : (
        <>
          <h3 className="cx-sub">Documented connections</h3>
          {data.documented.length === 0 ? (
            <p className="cx-muted">No documented connections yet.{linkable ? ' Add one below.' : canLink(anchor) ? ' Add links with this record’s own connection fields.' : ' Records that link here, such as a note citing it or a concept learned from it, will appear here.'}</p>
          ) : (
            data.documented.map((g) => (
              <div key={g.label + g.direction} className="cx-rel-group">
                <h4>{g.label} <small>{g.direction === 'incoming' ? 'links here' : 'linked from here'}</small></h4>
                <ul className="cx-items">
                  {g.items.map((r) => (
                    <li key={refKey(r.canonical)}>
                      <Item r={r} />
                      {linkable && g.direction === 'outgoing' && canLink(anchor, r.ref) && g.relation !== 'during' && (
                        <button type="button" className="cx-link" onClick={() => void unlink(r.ref, r.title)} aria-label={'Remove link to ' + r.title}><Unlink size={14} aria-hidden="true" /> Remove link</button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {data.history.some((h) => h.count) && (
            <>
              <h3 className="cx-sub">History recorded with it</h3>
              <ul className="cx-history">
                {data.history.filter((h) => h.count).map((h) => (
                  <li key={h.label}>
                    <strong>{h.label}</strong> · {h.count.toLocaleString('en-IN')} {h.count === 1 ? 'record' : 'records'}
                    {h.first && <> · {when(h.first)}{h.last && h.last !== h.first ? ' – ' + when(h.last) : ''}</>}
                    {h.items && <ul className="cx-items">{h.items.filter((r) => r.status === 'available').map((r) => <li key={refKey(r.canonical)}><span className="cx-quote">{r.title}</span></li>)}</ul>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {linkable && <Linker anchor={anchor} onDone={setStatus} />}
          {(data.contextual.tags.length > 0 || data.contextual.chapters.length > 0) && (
            <details className="cx-context">
              <summary>Contextual discovery <small>(not documented relationships)</small></summary>
              <p className="cx-muted">These records share an explicitly assigned tag, or a life chapter covers this record’s date. Sharing a tag or a date does not mean they are related.</p>
              {data.contextual.chapters.length > 0 && (
                <>
                  <h4>During the life chapter</h4>
                  <ul className="cx-items">{data.contextual.chapters.map((r) => <li key={refKey(r.canonical)}><Item r={r} /></li>)}</ul>
                </>
              )}
              {data.contextual.tags.length > 0 && (
                <>
                  <h4>Sharing a tag</h4>
                  <ul className="cx-items">
                    {data.contextual.tags.map((t) => (
                      <li key={t.key}><WorldMark world={t.world} /> <Link to={t.href}>{t.title}</Link> <small>· {t.type} · tag {t.shared.join(', ')}</small></li>
                    ))}
                  </ul>
                </>
              )}
            </details>
          )}
          <p className="cx-panel-foot">
            <Link to={root + '/map?ref=' + encodeURIComponent(refKey(data.anchor.canonical)) + (personal ? '&scope=personal' : '')}><Network size={15} aria-hidden="true" /> Open the Connection Map</Link>
          </p>
        </>
      )}
      {status && <p role="status" className="cx-muted">{status}</p>}
    </section>
  )
}

function Item({ r }: { r: Resolved }) {
  return (
    <>
      <WorldMark world={r.world} /> {r.href ? <Link to={r.href}>{r.title}</Link> : r.title} <small>· {r.type}{r.status === 'archived' ? ' · archived' : r.status === 'merged' ? ' · merged into this person' : ''}</small>
    </>
  )
}

/** Adds an explicit link from this record to another, found through Discovery search. */
function Linker({ anchor, onDone }: { anchor: Ref; onDone: (message: string) => void }) {
  const db = workspace(isDemoWorkspace())
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const allowed = linkTargets[anchor.table as keyof typeof linkTargets] ?? []
  useEffect(() => {
    if (!q.trim()) return
    let live = true
    const t = window.setTimeout(() => void search(db, { query: q, limit: 20, scope: 'personal' }).then((r) => {
      if (live) setHits(r.hits.filter((h) => allowed.includes(h.ref.table) && refKey(h.ref) !== refKey(anchor)).slice(0, 8))
    }), 200)
    return () => { live = false; window.clearTimeout(t) }
  }, [db, q]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return <button type="button" className="cx-link cx-add" onClick={() => setOpen(true)}><Link2 size={15} aria-hidden="true" /> Add a connection</button>
  return (
    <div className="cx-linker">
      <label>Find a record to link<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, tag or detail" autoFocus /></label>
      {q.trim() && (
        <ul className="cx-items">
          {hits.map((h) => (
            <li key={h.key}>
              <WorldMark world={h.world} /> {h.title} <small>· {h.type}</small>{' '}
              <button type="button" onClick={() => void addLink(db, anchor, h.ref).then(() => { onDone('Linked to ' + h.title + '.'); setQ(''); setOpen(false) }, (e: unknown) => onDone(e instanceof Error ? e.message : String(e)))}>Link</button>
            </li>
          ))}
          {!hits.length && <li className="cx-muted">No linkable records match.</li>}
        </ul>
      )}
      <button type="button" className="cx-link" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  )
}
