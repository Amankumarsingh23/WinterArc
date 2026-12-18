import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom'
import { BookOpenText, Columns2, Compass, FileSearch, Search } from 'lucide-react'
import { useWorld } from '../../core/practice-ui'
import type { WinterDB } from '../../core/database'
import { search, type Hit } from '../discover/search'
import { WorldMark, useChanges, when } from '../discover/ui'
import { CataloguePage } from './CataloguePage'
import type { World } from './catalogue'
import { ComparePage } from './ComparePage'
import { limits, type EventSelection, type Pick } from './contract'
import { Notice, PeriodPicker, ScopePicker, WorldPicker, deskRoot as root, ready, scopeText, worldsAfter, type PeriodChoice, type ScopeChoice } from './controls'
import { ExportReview } from './ExportReview'
import { buildPacket, type Built, type Reuse } from './packet'
import { periodOf, presets } from './presets'
import { Additions, ChartSection, Events, Figures, Missing, Published, Relationships, same } from './Report'
import { leavesDevice, type Authorization } from './scopes'
import { earliest } from './values'
import '../discover/discover.css'
import './research.css'

export default function ResearchDesk() {
  const { demo } = useWorld()
  return (
    <div className="cx rd">
      <header className="cx-bar">
        <Link to="/atlas" className="cx-home"><Compass size={17} aria-hidden="true" /> Atlas</Link>
        <nav aria-label="The Research Desk">
          <NavLink end to={root}><FileSearch size={16} aria-hidden="true" /> Report</NavLink>
          <NavLink to={root + '/compare'}><Columns2 size={16} aria-hidden="true" /> Compare</NavLink>
          <NavLink to={root + '/figures'}><BookOpenText size={16} aria-hidden="true" /> Definitions</NavLink>
        </nav>
        {demo && <span>Demo workspace</span>}
      </header>
      <main className="cx-main">
        <Routes>
          <Route index element={<ReportPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="figures" element={<CataloguePage />} />
          <Route path="*" element={<p>This page does not exist. <Link to={root}>Return to the Research Desk</Link></p>} />
        </Routes>
      </main>
    </div>
  )
}

/** One prepared request. The scope and any sensitive grant live here, in memory, for this visit only. */
type Prepared = { purpose: string; period: { from: string; to: string }; worlds: World[]; events: EventSelection; plans: boolean; relationships: boolean; auth: Authorization; removed: string[]; excerpts: Pick[]; photos: string[]; records: (Pick & { title: string })[] }

function ReportPage() {
  const { db, today, zone } = useWorld()
  // Only a starting point can come from an address. Scope and sensitive worlds never do.
  const [params] = useSearchParams()
  const start = presets.find((p) => p.id === params.get('preset')) ?? presets[1]
  const linked = { from: params.get('from') ?? '', to: params.get('to') ?? '' }
  const [preset, setPreset] = useState(start.id)
  const [purpose, setPurpose] = useState(start.purpose)
  const [period, setPeriod] = useState<PeriodChoice>(() => (ready(linked) ? { kind: 'custom', period: linked } : { kind: start.period, period: periodOf(start.period, today) }))
  const [auth, setAuth] = useState<Authorization>({ scope: 'local' })
  const [worlds, setWorlds] = useState<World[]>([...start.worlds])
  const [events, setEvents] = useState<EventSelection>(start.events)
  const [plans, setPlans] = useState(false)
  const [relationships, setRelationships] = useState(false)
  const [prepared, setPrepared] = useState<Prepared>()
  const [report, setReport] = useState<{ built: Built; of: Prepared; seen: number }>()
  const [status, setStatus] = useState<{ busy?: boolean; error?: string }>({})
  const [refresh, setRefresh] = useState(0)
  const changes = useChanges(db)
  const latest = useRef(changes)
  latest.current = changes
  const result = useRef<HTMLElement>(null)
  const reuse = useRef<Reuse>({ version: 0 })
  const jump = useRef(false)

  useEffect(() => {
    if (!prepared) return
    let live = true
    setStatus({ busy: true })
    const seen = latest.current
    reuse.current.version = seen
    const { auth: authorization, ...request } = prepared
    buildPacket(db, request, authorization, { zone, today, reuse: reuse.current }).then((built) => {
      if (!live) return
      setReport({ built, of: prepared, seen })
      setStatus({})
    }, (e: unknown) => {
      if (!live) return
      setReport(undefined)
      setStatus({ error: e instanceof Error ? e.message : String(e) })
    })
    return () => { live = false }
  }, [db, prepared, zone, today, refresh])
  useEffect(() => {
    if (!report || !jump.current) return
    jump.current = false
    result.current?.focus({ preventScroll: true })
    result.current?.scrollIntoView({ block: 'start' })
  }, [report])

  // Changing the audience discards the old report: what was chosen for one reader is not carried to another.
  function changeAudience(next: Authorization) {
    setWorlds(worldsAfter(next, auth, worlds))
    setAuth(next)
    reuse.current = { version: 0 }
    setPrepared(undefined)
    setReport(undefined)
    setStatus({})
  }
  async function prepare() {
    const first = period.kind === 'lifetime' ? await earliest(db, worlds) : undefined
    const range = period.kind === 'lifetime' ? { from: first && first < today ? first : today, to: today } : period.period
    if (!ready(range)) return
    jump.current = true
    reuse.current = { version: 0 }
    setReport(undefined)
    setPrepared({ purpose, period: range, worlds, events, plans, relationships, auth, removed: [], excerpts: [], photos: [], records: [] })
  }
  const adjust = (next: Partial<Prepared>) => setPrepared((p) => p && { ...p, ...next })
  const packet = report?.built.packet
  return (
    <>
      <section className="cx-hero">
        <p className="cx-kicker">The Research Desk</p>
        <h1>Gather the evidence</h1>
        <p>Choose a period and what you want to look back on. Atlas counts what you recorded, shows where each figure comes from and says what is missing. It does not interpret.</p>
      </section>
      <form className="rd-form" aria-label="Report" onSubmit={(e) => { e.preventDefault(); void prepare() }}>
        <div className="cx-filters">
          <label>Start from
            <select value={preset} onChange={(e) => {
              const next = presets.find((p) => p.id === e.target.value)!
              setPreset(next.id)
              setPurpose(next.purpose)
              setPeriod({ kind: next.period, period: periodOf(next.period, today) })
              setEvents(next.events)
              // A preset never widens what the chosen audience may see.
              setWorlds(worldsAfter(auth, auth, next.worlds))
            }}>
              {presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <PeriodPicker label="Period" value={period} today={today} onChange={setPeriod} lifetime />
          <label className="rd-grow">Purpose<input type="text" maxLength={200} value={purpose} onChange={(e) => setPurpose(e.target.value)} /></label>
        </div>
        {ready(period.period) && <p className="cx-muted">{when(period.period.from)} to {when(period.period.to)}</p>}
        <ScopePicker auth={auth} onChange={changeAudience} />
        <WorldPicker auth={auth} worlds={worlds} onChange={setWorlds} />
        <div className="cx-filters">
          <label>Events
            <select value={events} onChange={(e) => setEvents(e.target.value as EventSelection)}>
              <option value="milestones">Milestones</option>
              <option value="all">Everything dated (up to {limits.events})</option>
              <option value="none">Figures only</option>
            </select>
          </label>
          <div className="cx-checks">
            <label><input type="checkbox" checked={plans} onChange={(e) => setPlans(e.target.checked)} /> Include plans and occasions</label>
            <label><input type="checkbox" checked={relationships} onChange={(e) => setRelationships(e.target.checked)} /> Include documented connections</label>
          </div>
        </div>
        <button className="rd-button" disabled={status.busy || !worlds.length || (period.kind !== 'lifetime' && !ready(period.period))}>{status.busy ? 'Gathering…' : 'Gather evidence'}</button>
        {!worlds.length && <p className="cx-muted">Choose at least one world.</p>}
      </form>
      <p role="status" className="cx-status">{status.error ? 'The report could not be prepared: ' + status.error : status.busy ? 'Gathering the evidence…' : packet ? 'Report ready.' : ''}</p>
      {report && packet && (
        <article className="rd-report" ref={result} tabIndex={-1} aria-label="Evidence report" aria-busy={!!status.busy}>
          <header>
            <p className="cx-kicker">{scopeText[packet.scope as ScopeChoice][0]}</p>
            <h2>{packet.purpose || 'Evidence report'}</h2>
            <p>{when(packet.period.from)} to {when(packet.period.to)} · {packet.period.days.toLocaleString('en-IN')} {packet.period.days === 1 ? 'day' : 'days'} · {packet.worlds.length === 1 ? '1 world' : packet.worlds.length + ' worlds'}{packet.period.through && ' · counted up to ' + when(packet.period.through)}</p>
            {changes !== report.seen && <p className="cx-note">Records have changed since this report was made. <button type="button" className="cx-link" onClick={() => setRefresh((n) => n + 1)}>Gather again</button></p>}
            {leavesDevice(packet.scope) && report.built.withheld > 0 && <Notice>{report.built.withheld === 1 ? '1 title or note was' : report.built.withheld + ' titles or notes were'} left out because they mention a person, an employer or something that looks like an identifier.</Notice>}
          </header>
          {packet.metrics.every((m) => m.state === 'none') && !packet.events.length && <div className="cx-empty"><h3>Nothing was recorded in this period.</h3><p>Try a longer period or other worlds.</p></div>}
          <Figures db={db} built={report.built} auth={report.of.auth} />
          <ChartSection packet={packet} />
          <Events key={packet.period.from + packet.period.to} built={report.built} removed={report.of.removed.length} onRemove={(key) => adjust({ removed: [...(prepared?.removed ?? []), key] })} onRestore={() => adjust({ removed: [] })} />
          <Relationships packet={packet} />
          <Published packet={packet} />
          <Missing packet={packet} />
          <Records db={db} auth={report.of.auth} worlds={packet.worlds} picked={prepared?.records ?? []} included={packet.records.length} onChange={(records) => adjust({ records })} />
          <Additions db={db} packet={packet} auth={report.of.auth} excerpts={prepared?.excerpts ?? []} photos={prepared?.photos ?? []} onExcerpts={(excerpts) => adjust({ excerpts })} onPhotos={(photos) => adjust({ photos })} />
          <ExportReview packet={packet} />
        </article>
      )}
    </>
  )
}

/** Adds particular records by name, such as the book a report is about. */
function Records({ db, auth, worlds, picked, included, onChange }: { db: WinterDB; auth: Authorization; worlds: readonly World[]; picked: Prepared['records']; included: number; onChange: (next: Prepared['records']) => void }) {
  const [text, setText] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const outward = leavesDevice(auth.scope)
  useEffect(() => {
    if (!text.trim()) return
    let live = true
    const timer = window.setTimeout(() => void search(db, { query: text, worlds: worlds.filter((w) => w !== 'MoneyOS'), scope: outward ? 'general' : 'personal', limit: 8 }).then((r) => live && setHits(r.hits)), 200)
    return () => { live = false; window.clearTimeout(timer) }
  }, [db, text, worlds, outward])
  return (
    <details className="rd-additions">
      <summary><h2>Add particular records</h2> <span>{picked.length ? picked.length + ' added' : 'Optional'}</span></summary>
      <label className="cx-search"><Search size={20} aria-hidden="true" /><input type="search" aria-label="Find a record to add" placeholder="A book, film, concept, journey…" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {text.trim() !== '' && (
        <ul className="cx-pick">
          {hits.map((h) => {
            const pick = { table: h.ref.table, id: h.ref.id, title: h.title }
            return <li key={h.key}><button type="button" className="cx-link" disabled={picked.some((p) => same(p, pick)) || picked.length >= limits.records} onClick={() => onChange([...picked, pick])}><WorldMark world={h.world} /> {h.title}</button></li>
          })}
          {!hits.length && <li className="cx-muted">Nothing in the selected worlds matches.</li>}
        </ul>
      )}
      {picked.length > 0 && <ul className="rd-picked">{picked.map((p) => <li key={p.table + p.id}>{p.title} <button type="button" className="cx-link" onClick={() => onChange(picked.filter((x) => !same(x, p)))}>Remove</button></li>)}</ul>}
      {picked.length > included && <p className="cx-note">{picked.length - included === 1 ? '1 record is' : picked.length - included + ' records are'} left out because this kind of report does not allow {picked.length - included === 1 ? 'it' : 'them'}.</p>}
    </details>
  )
}
