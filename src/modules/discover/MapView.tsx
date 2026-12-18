import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, type SetURLSearchParams } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { neighbourhood, type ConnectionMap as Map_, type MapNode } from './graph'
import { discoveryWorlds, refKey, type Ref, type World } from './records'
import { Toggle, WorldMark, root, useChanges, worldTone } from './ui'
import { liveParams } from '../../core/live-params'

const R1 = 250
const R2 = 390
const clip = (v: string, n = 24) => (v.length > n ? v.slice(0, n - 1) + '…' : v)

/** Deterministic radial layout: direct connections on one ring, second steps beside their parent. */
function layout(map: Map_) {
  const at = new Map<string, { x: number; y: number }>()
  at.set(map.centre, { x: 0, y: 0 })
  const first = map.nodes.filter((n) => n.depth === 1)
  const slot = (Math.PI * 2) / Math.max(1, first.length)
  first.forEach((n, i) => {
    const a = -Math.PI / 2 + i * slot
    at.set(n.key, { x: Math.cos(a) * R1, y: Math.sin(a) * R1 })
  })
  const children = new Map<string, MapNode[]>()
  for (const n of map.nodes.filter((x) => x.depth === 2)) {
    const parent = map.edges.map((e) => (e.from === n.key ? e.to : e.to === n.key ? e.from : '')).find((k) => first.some((f) => f.key === k)) ?? first[0]?.key ?? map.centre
    children.set(parent, [...(children.get(parent) ?? []), n])
  }
  for (const [parent, list] of children) {
    const index = first.findIndex((f) => f.key === parent)
    const base = -Math.PI / 2 + Math.max(0, index) * slot
    list.forEach((n, i) => {
      const a = base + (list.length === 1 ? 0 : (i / (list.length - 1) - 0.5) * slot * 0.85)
      at.set(n.key, { x: Math.cos(a) * R2, y: Math.sin(a) * R2 })
    })
  }
  return at
}

export function ConnectionMap({ db, anchor, params, setParams }: { db: WinterDB; anchor: Ref; params: URLSearchParams; setParams: SetURLSearchParams }) {
  const depth = params.get('depth') === '2' ? 2 : 1
  const world = (params.get('world') ?? '') as World | ''
  const personal = params.get('scope') === 'personal'
  const [map, setMap] = useState<Map_ | null>()
  const changes = useChanges(db)
  const request = useRef(0)
  const set = (k: string, v: string) => {
    const p = liveParams()
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }
  useEffect(() => {
    const id = ++request.current
    void neighbourhood(db, anchor, { depth, limit: depth === 2 ? 40 : 24, scope: personal ? 'personal' : 'general', worlds: world ? [world] : undefined }).then((m) => {
      if (id === request.current) setMap(m ?? null)
    })
  }, [db, anchor.table, anchor.id, depth, world, personal, changes]) // eslint-disable-line react-hooks/exhaustive-deps
  const positions = useMemo(() => (map ? layout(map) : new Map()), [map])
  if (map === undefined) return <p role="status">Drawing the map…</p>
  if (map === null)
    return (
      <section className="cx-hero">
        <h1>This record cannot be shown</h1>
        <p>It may have been deleted, or it belongs to a private world{personal ? '' : ' that is not included'}. <Link to={root + '/map'}>Choose another record</Link></p>
      </section>
    )
  const centre = map.nodes[0]
  const nodes = new Map(map.nodes.map((n) => [n.key, n]))
  const recentre = (key: string) => setParams(() => { const n = liveParams(); n.set('ref', key); return n })
  return (
    <>
      <section className="cx-hero cx-map-head">
        <p className="cx-kicker">Connection Map</p>
        <h1>{centre.record.title}</h1>
        <p><WorldMark world={centre.record.world} /> {centre.record.type} · <Link to={centre.record.href!}>Open record</Link></p>
        <div className="cx-filters cx-map-controls">
          <label>Reach
            <select value={String(depth)} onChange={(e) => set('depth', e.target.value === '2' ? '2' : '')}>
              <option value="1">Direct connections</option>
              <option value="2">Two steps (bounded)</option>
            </select>
          </label>
          <label>World
            <select value={world} onChange={(e) => set('world', e.target.value)}>
              <option value="">All worlds</option>
              {discoveryWorlds.filter((w) => (w as string) !== 'MoneyOS').map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </label>
          <div className="cx-checks"><Toggle checked={personal} onChange={(on) => set('scope', on ? 'personal' : '')}>Include personal worlds</Toggle></div>
        </div>
        <p className="cx-hint">Only documented relationships are drawn: links you made and ownership Atlas records (a session belongs to its book). Lines carry no weight or importance. {map.truncated ? 'Some connections are left out to keep the map readable; the list below shows the same records.' : ''}</p>
      </section>
      {map.nodes.length === 1 ? (
        <p className="cx-empty">No documented connections yet. Link records from Second Brain, Life in Chapters, Before 30, Career, Inner Circle or Life Admin, or assign concepts to books, titles and problems.</p>
      ) : (
        <figure className="cx-map">
          <svg viewBox="-520 -440 1040 880" role="group" aria-label={'Map of ' + (map.nodes.length - 1) + ' records connected to ' + centre.record.title}>
            <defs>
              <marker id="cx-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#6d5a3c" /></marker>
            </defs>
            {map.edges.map((e) => {
              const a = positions.get(e.from), b = positions.get(e.to)
              if (!a || !b) return null
              const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
              const end = { x: b.x - (dx / len) * 34, y: b.y - (dy / len) * 34 }
              return (
                <line key={e.from + e.to + e.relation} x1={a.x} y1={a.y} x2={end.x} y2={end.y} className={'cx-edge cx-edge-' + e.origin} markerEnd="url(#cx-arrow)">
                  <title>{nodes.get(e.from)?.record.title} — {e.label} — {nodes.get(e.to)?.record.title}</title>
                </line>
              )
            })}
            {map.nodes.map((n) => {
              const p = positions.get(n.key)
              if (!p) return null
              const tone = n.record.world ? worldTone[n.record.world] : '#555'
              return (
                <a key={n.key} href={'#' + (n.depth === 0 ? n.record.href : root + '/map?ref=' + encodeURIComponent(n.key) + (personal ? '&scope=personal' : ''))} aria-label={(n.depth === 0 ? 'Open ' : 'Centre the map on ') + n.record.title + ', ' + n.record.type + ' in ' + n.record.world} className="cx-node">
                  <circle cx={p.x} cy={p.y} r={n.depth === 0 ? 40 : 28} fill={tone} />
                  <text x={p.x} y={p.y + (n.depth === 0 ? 62 : 48)} textAnchor="middle">{clip(n.record.title)}</text>
                  <text x={p.x} y={p.y + (n.depth === 0 ? 80 : 64)} textAnchor="middle" className="cx-node-type">{clip(n.record.type, 26)}</text>
                  <title>{n.record.title} · {n.record.type} · {n.record.world}</title>
                </a>
              )
            })}
          </svg>
          <figcaption>Colours identify worlds; names are always written. Select a record to centre the map on it.</figcaption>
        </figure>
      )}
      <section className="cx-panel" aria-labelledby="cx-map-list">
        <h2 id="cx-map-list">Connections as a list</h2>
        <ol className="cx-edges">
          {map.edges.map((e) => {
            const from = nodes.get(e.from)!, to = nodes.get(e.to)!
            const other = e.from === refKey(centre.record.canonical) ? to : e.to === refKey(centre.record.canonical) ? from : to
            return (
              <li key={e.from + e.to + e.relation}>
                <Link to={from.record.href!}>{from.record.title}</Link> <span className="cx-rel">{e.label}{e.origin === 'derived' ? ' (recorded)' : ''}</span> <Link to={to.record.href!}>{to.record.title}</Link>
                <small> · <WorldMark world={other.record.world} /> </small>
                {other.key !== map.centre && <button type="button" className="cx-link" onClick={() => recentre(other.key)}>Centre here</button>}
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
