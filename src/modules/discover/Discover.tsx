import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom'
import { Compass, Network, Search as SearchIcon } from 'lucide-react'
import { useWorld } from '../../core/practice-ui'
import { discoveryWorlds, parseRef, type World } from './records'
import { indexStats, search, warm, type Hit, type SearchResult, type Sort } from './search'
import { Marked, Toggle, WorldMark, root, useChanges, when } from './ui'
import { ConnectionMap } from './MapView'
import { liveParams } from '../../core/live-params'
import './discover.css'

const PAGE = 20
const sorts: [Sort, string][] = [['relevance', 'Most relevant'], ['newest', 'Newest first'], ['oldest', 'Oldest first'], ['title', 'Title A–Z']]
const examples = ['distributed systems', 'Pune', '"first salary"', 'graphs']
// MoneyOS never joins general search, so it is not offered as a filter.
const searchWorlds = discoveryWorlds.filter((w) => (w as string) !== 'MoneyOS')

export default function Discover() {
  return (
    <div className="cx">
      <header className="cx-bar">
        <Link to="/atlas" className="cx-home"><Compass size={17} aria-hidden="true" /> Atlas</Link>
        <nav aria-label="Connected Discovery">
          <NavLink end to={root}><SearchIcon size={16} aria-hidden="true" /> Search</NavLink>
          <NavLink to={root + '/map'}><Network size={16} aria-hidden="true" /> Connection Map</NavLink>
        </nav>
      </header>
      <main className="cx-main">
        <Routes>
          <Route index element={<SearchPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="*" element={<p>This page does not exist. <Link to={root}>Return to Discovery</Link></p>} />
        </Routes>
      </main>
    </div>
  )
}

function SearchPage() {
  const { db } = useWorld()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const world = (params.get('world') ?? '') as World | ''
  const type = params.get('type') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const sort = (params.get('sort') ?? 'relevance') as Sort
  const personal = params.get('scope') === 'personal'
  const archived = params.get('archived') === '1'
  const grouped = params.get('view') === 'grouped'
  const [text, setText] = useState(q)
  const [result, setResult] = useState<SearchResult>()
  const [hits, setHits] = useState<Hit[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(0)
  const changes = useChanges(db)
  const set = (next: Record<string, string>) => {
    const p = liveParams()
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p, { replace: true })
  }
  // Typing updates the address after a short pause; each search ignores responses to older requests.
  useEffect(() => {
    if (text === q) return
    const timer = window.setTimeout(() => set({ q: text }), 220)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  useEffect(() => {
    void warm(db).catch(() => undefined)
  }, [db])
  const filters = useMemo(() => ({ query: q, worlds: world ? [world] : undefined, types: type ? [type] : undefined, from: from || undefined, to: to || undefined, sort, scope: personal ? 'personal' as const : 'general' as const, archived }), [q, world, type, from, to, sort, personal, archived])
  useEffect(() => {
    const id = ++request.current
    setBusy(true)
    search(db, { ...filters, limit: PAGE }).then((r) => {
      if (id !== request.current) return
      setResult(r)
      setHits(r.hits)
      setError('')
      setBusy(false)
    }, (e: unknown) => {
      if (id !== request.current) return
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    })
  }, [db, filters, changes])
  async function more() {
    const id = ++request.current
    setBusy(true)
    const r = await search(db, { ...filters, offset: hits.length, limit: PAGE })
    if (id !== request.current) return
    setHits((h) => [...h, ...r.hits])
    setResult(r)
    setBusy(false)
  }
  const active = !!(q.trim() || world || type || from || to)
  const groups = useMemo(() => {
    const map = new Map<World, Hit[]>()
    for (const h of hits) map.set(h.world, [...(map.get(h.world) ?? []), h])
    return [...map]
  }, [hits])
  const remaining = (result?.total ?? 0) - hits.length
  return (
    <>
      <section className="cx-hero">
        <p className="cx-kicker">Connected Discovery</p>
        <h1>Search your universe</h1>
        <p>Find a book, concept, note, project, journey or memory across every Atlas world, then follow what it is connected to. Matching is exact and word-based: it does not guess or use AI.</p>
        <form role="search" className="cx-search" onSubmit={(e) => { e.preventDefault(); set({ q: text }) }}>
          <SearchIcon size={22} aria-hidden="true" />
          <input type="search" aria-label="Search Atlas" placeholder="Search titles, tags, notes and details" value={text} autoFocus onChange={(e) => setText(e.target.value)} />
          <button type="submit">Search</button>
        </form>
        <p className="cx-hint">Use quotation marks for an exact phrase. Every word must match.</p>
      </section>
      <section className="cx-filters" aria-label="Filters">
        <label>World
          <select value={world} onChange={(e) => set({ world: e.target.value, type: '' })}>
            <option value="">All worlds</option>
            {searchWorlds.map((w) => {
              const count = result?.worlds.find((x) => x.world === w)?.count
              return <option key={w} value={w}>{w}{active && count ? ' (' + count + ')' : ''}</option>
            })}
          </select>
        </label>
        <label>Record type
          <select value={type} onChange={(e) => set({ type: e.target.value })}>
            <option value="">All types</option>
            {(result?.types ?? []).map((t) => <option key={t.type} value={t.type}>{t.type} ({t.count})</option>)}
            {type && !result?.types.some((t) => t.type === type) && <option value={type}>{type}</option>}
          </select>
        </label>
        <label>From<input type="date" value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value })} /></label>
        <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => set({ to: e.target.value })} /></label>
        <label>Order
          <select value={sort} onChange={(e) => set({ sort: e.target.value === 'relevance' ? '' : e.target.value })}>
            {sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <div className="cx-checks">
          <Toggle checked={personal} onChange={(on) => set({ scope: on ? 'personal' : '' })}>Include personal worlds</Toggle>
          <Toggle checked={archived} onChange={(on) => set({ archived: on ? '1' : '' })}>Include archived records</Toggle>
          <Toggle checked={grouped} onChange={(on) => set({ view: on ? 'grouped' : '' })}>Group by world</Toggle>
        </div>
        {(world || type || from || to || personal || archived || sort !== 'relevance') && <button type="button" className="cx-link" onClick={() => { const now = liveParams().get('q'); setParams(now ? { q: now } : {}, { replace: true }) }}>Clear filters</button>}
      </section>
      {personal && <p className="cx-note">Personal worlds (Career, Inner Circle, Life Admin, Time Capsule, Journal and your calendar) contribute titles only. Private people and moments, confidential career records, sealed letters and sensitive administrative records are never searched.</p>}
      <section className="cx-results" aria-labelledby="cx-results-title" aria-busy={busy}>
        <h2 id="cx-results-title" className="cx-visually-hidden">Results</h2>
        <p role="status" className="cx-status">
          {error ? 'Search failed: ' + error : !active ? '' : busy && !result ? 'Searching…' : result ? (result.total === 1 ? '1 record' : result.total.toLocaleString('en-IN') + ' records') + (q.trim() ? ' for “' + q.trim() + '”' : '') : ''}
        </p>
        {!active && <Welcome onPick={(v) => { setText(v); set({ q: v }) }} />}
        {active && result && !result.total && !busy && (
          <div className="cx-empty">
            <h3>Nothing recorded in Atlas matches this yet.</h3>
            <p>Try fewer or shorter words, check the spelling, remove a filter{personal ? '' : ' or include personal worlds'}. Search looks at titles, tags, details and the text of knowledge records; it never guesses meaning.</p>
          </div>
        )}
        {grouped
          ? groups.map(([w, list]) => (
              <section key={w} className="cx-group" aria-label={w}>
                <h3><WorldMark world={w} /> <small>{list.length} shown</small></h3>
                <ol className="cx-list">{list.map((h) => <Result key={h.key} hit={h} />)}</ol>
              </section>
            ))
          : <ol className="cx-list">{hits.map((h) => <Result key={h.key} hit={h} />)}</ol>}
        {remaining > 0 && <button type="button" className="cx-more" disabled={busy} onClick={() => void more()}>Show more results ({remaining.toLocaleString('en-IN')} remaining)</button>}
      </section>
      <PrivateWorlds q={q} />
      <AboutIndex />
    </>
  )
}

function Result({ hit }: { hit: Hit }) {
  return (
    <li className="cx-hit" data-world={hit.world}>
      <div className="cx-hit-head">
        <WorldMark world={hit.world} />
        <span className="cx-type">{hit.type}</span>
        {hit.archived && <span className="cx-badge">Archived</span>}
        {hit.personal && <span className="cx-badge">Personal</span>}
      </div>
      <h3><Link to={hit.href}><Marked text={hit.title} ranges={hit.marks.title} /></Link></h3>
      {hit.excerpt && <p className="cx-excerpt"><Marked text={hit.excerpt} ranges={hit.marks.excerpt} /></p>}
      <p className="cx-meta">
        {hit.date && <span>{hit.dated ? hit.dated + ' ' : ''}{when(hit.date)}</span>}
        {hit.why.length > 0 && <span>Matched: {hit.why.join(', ').toLowerCase()}</span>}
        {hit.tags.length > 0 && <span>Tags: {hit.tags.slice(0, 5).join(', ')}</span>}
        <Link to={root + '/map?ref=' + encodeURIComponent(hit.key)} aria-label={'Connections of ' + hit.title}>Connections</Link>
      </p>
    </li>
  )
}

function Welcome({ onPick }: { onPick: (v: string) => void }) {
  return (
    <div className="cx-welcome">
      <h3>Start with a word you remember</h3>
      <p>A title, an author, a place, a concept or a tag. Results come from your own records only, ranked by where the words appear: titles first, then tags, details and text.</p>
      <p className="cx-examples">Examples: {examples.map((e) => <button key={e} type="button" className="cx-chip" onClick={() => onPick(e)}>{e}</button>)}</p>
    </div>
  )
}

/** Plain account of the in-memory index, computed only when opened. */
function AboutIndex() {
  const { db } = useWorld()
  const [stats, setStats] = useState<{ documents: number; bytes: number }>()
  return (
    <details className="cx-about" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) void indexStats(db).then(setStats) }}>
      <summary>About this search</summary>
      <p>Search keeps a working copy of searchable titles, tags and details in this tab's memory. It is built from your records when you first search, refreshed whenever a record changes here or in another tab, and discarded when you close the tab. Nothing is stored separately or sent anywhere.</p>
      {stats && <p data-documents={stats.documents} data-bytes={stats.bytes}>{stats.documents.toLocaleString('en-IN')} records indexed, using about {(stats.bytes / 1048576).toFixed(1)} MB of memory.</p>}
    </details>
  )
}

/** Worlds that never join general search get their own deliberate entry point instead. */
function PrivateWorlds({ q }: { q: string }) {
  const term = q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''
  return (
    <aside className="cx-private" aria-labelledby="cx-private-title">
      <h2 id="cx-private-title">Search inside a private world</h2>
      <p>Financial records, health measurements and sensitive administrative records are never part of general search. Search them deliberately, inside their own world:</p>
      <ul>
        <li><Link to={'/atlas/money/ledger' + term}>MoneyOS ledger</Link></li>
        <li><Link to={'/atlas/admin/search' + term}>Life Admin</Link></li>
        <li><Link to={'/atlas/circle/people' + term}>Inner Circle people</Link></li>
        <li><Link to={'/atlas/career/achievements' + term}>Career Brag Book</Link></li>
      </ul>
    </aside>
  )
}

function MapPage() {
  const { db } = useWorld()
  const [params, setParams] = useSearchParams()
  const ref = parseRef(params.get('ref') ?? '')
  const [text, setText] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  useEffect(() => {
    if (!text.trim()) return
    let live = true
    const t = window.setTimeout(() => void search(db, { query: text, limit: 8 }).then((r) => live && setHits(r.hits)), 200)
    return () => { live = false; window.clearTimeout(t) }
  }, [db, text])
  if (ref) return <ConnectionMap db={db} anchor={ref} params={params} setParams={setParams} />
  return (
    <section className="cx-hero">
      <p className="cx-kicker">Connection Map</p>
      <h1>Choose a record to explore</h1>
      <p>The map shows one record and the records it is documented to be connected to. It never draws your whole archive at once.</p>
      <label className="cx-search"><SearchIcon size={22} aria-hidden="true" /><input type="search" aria-label="Find a record for the map" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a book, concept, note…" /></label>
      {text.trim() && <ul className="cx-pick">{hits.map((h) => <li key={h.key}><button type="button" className="cx-link" onClick={() => setParams({ ref: h.key })}><WorldMark world={h.world} /> {h.title}</button></li>)}</ul>}
    </section>
  )
}
