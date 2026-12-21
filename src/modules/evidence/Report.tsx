import { lazy, Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import type { WinterDB } from '../../core/database'
import { usePicture } from '../../core/attachments'
import { attachmentKey } from '../memories/repository'
import { WorldMark, when } from '../discover/ui'
import { metricById, type World } from './catalogue'
import { limits, type EventEvidence, type EvidencePacket, type Pick } from './contract'
import { Notice } from './controls'
import { drill, drillPage, type Evidence } from './drill'
import { amount, figure } from './export'
import type { Built } from './packet'
import type { Authorization } from './scopes'
import { leavesDevice } from './scopes'
import { excerptChoices, photoChoices } from './selection'

const Charts = lazy(() => import('./Charts'))
const idOf = (ref: string) => ref.slice(0, ref.lastIndexOf('@'))
export const same = (a: Pick, b: Pick) => a.table === b.table && a.id === b.id
/** The days that have been counted. Evidence never looks past today. */
export const countedRange = (p: EvidencePacket['period']) => ({ from: p.from, to: p.through ?? p.to })

export function Figures({ db, built, auth }: { db: WinterDB; built: Built; auth: Authorization }) {
  const { packet } = built
  const [open, setOpen] = useState('')
  const range = countedRange(packet.period)
  return (
    <section aria-labelledby="rd-figures">
      <h2 id="rd-figures">Figures</h2>
      <p className="cx-muted">Choose a figure to see the records behind it.</p>
      <div className="rd-figures">
        {packet.worlds.map((world) => {
          const own = packet.metrics.filter((m) => m.world === world && m.state !== 'none')
          if (!own.length) return null
          return (
            <section key={world} aria-label={world}>
              <h3><WorldMark world={world} /></h3>
              <ul>
                {own.map((m) => {
                  const key = m.metric + (m.currency ?? '')
                  const shown = open === key
                  return (
                    <li key={key} data-metric={idOf(m.metric)}>
                      <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? '' : key)}>
                        <span>{m.name}{m.currency ? ' (' + m.currency + ')' : ''}</span>
                        <b>{m.state === 'unmeasured' ? 'not measured' : amount(m.value, m.unit, m.currency)}</b>
                      </button>
                      {m.state === 'partial' && <small>{figure(m).replace(/^.*\(/, '').replace(/\)$/, '')}</small>}
                      {shown && <Behind db={db} id={idOf(m.metric)} range={range} zone={packet.period.zone} auth={auth} unit={m.unit} currency={m.currency} />}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </section>
  )
}

/** The canonical records one figure counted, a page at a time. Read again from the same tables, never stored. */
export function Behind({ db, id, range, zone, auth, unit, currency }: { db: WinterDB; id: string; range: { from: string; to: string }; zone: string; auth: Authorization; unit: EvidencePacket['metrics'][number]['unit']; currency?: string }) {
  const [page, setPage] = useState(0)
  const [evidence, setEvidence] = useState<Evidence>()
  const [error, setError] = useState('')
  const definition = metricById(id)
  const { from, to } = range
  useEffect(() => {
    let live = true
    drill(db, id, { from, to }, zone, auth, page).then((r) => live && setEvidence(r), (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)))
    return () => { live = false }
  }, [db, id, from, to, zone, auth, page])
  if (error) return <p role="alert">{error}</p>
  if (!evidence) return <p className="cx-muted">Finding the records…</p>
  const pages = Math.ceil(evidence.total / drillPage)
  return (
    <div className="rd-behind">
      <p className="cx-muted">{definition?.meaning} {definition?.limitations}</p>
      <p><strong>{evidence.total === 1 ? '1 record' : evidence.total.toLocaleString('en-IN') + ' records'}</strong>{evidence.missing ? ', ' + evidence.missing.toLocaleString('en-IN') + ' without this measurement' : ''}. Calculated just now, as {id}@{definition?.version}.</p>
      {evidence.link && <p><Link to={evidence.link.href}>{evidence.link.label}</Link></p>}
      {evidence.items.length > 0 && (
        <ul>
          {evidence.items.map((item, i) => {
            const target = item.record.href ? item.record : item.parent?.href ? item.parent : undefined
            const title = item.parent?.title ?? item.record.title
            return (
              <li key={item.record.ref.table + item.record.ref.id + i}>
                <span className="cx-muted">{when(item.date)}</span>{' '}
                {target ? <Link to={target.href!}>{title}</Link> : title}
                {item.amount !== undefined && <> · {amount(item.amount, unit, currency)}</>}
                {item.missing && <em> · not measured</em>}
              </li>
            )
          })}
        </ul>
      )}
      {pages > 1 && (
        <p className="rd-row">
          <button type="button" className="cx-link" disabled={!page} onClick={() => setPage(page - 1)}>Newer</button>
          <span>Page {page + 1} of {pages.toLocaleString('en-IN')}</span>
          <button type="button" className="cx-link" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Older</button>
        </p>
      )}
    </div>
  )
}

export function ChartSection({ packet }: { packet: EvidencePacket }) {
  return (
    <section aria-labelledby="rd-charts">
      <h2 id="rd-charts">Over the period</h2>
      <Suspense fallback={<p className="cx-muted">Drawing the charts…</p>}><Charts packet={packet} /></Suspense>
    </section>
  )
}

export function Missing({ packet }: { packet: EvidencePacket }) {
  const silent = packet.missing.filter((m) => m.reason === 'none')
  const other = packet.missing.filter((m) => m.reason !== 'none')
  return (
    <section aria-labelledby="rd-missing" className="rd-missing">
      <h2 id="rd-missing">What is missing</h2>
      {!packet.missing.length && <p>Every selected world has records for this period, and none lacks a measurement.</p>}
      {other.length > 0 && <ul>{other.map((m) => <li key={m.world + m.about}><WorldMark world={m.world} /> <strong>{m.about}.</strong> {m.note}</li>)}</ul>}
      {silent.length > 0 && <p>Nothing recorded in {silent.map((m) => m.world).join(', ')}. That is not evidence that nothing happened.</p>}
      {packet.truncation.map((t) => <p key={t.section}>Only {t.included} of {t.available.toLocaleString('en-IN')} {t.section} are included in this report.</p>)}
      <details className="cx-about"><summary>Limits of this report</summary><ul>{packet.limitations.map((l) => <li key={l}>{l}</li>)}</ul></details>
    </section>
  )
}

const PAGE = 25
export function Events({ built, removed, onRemove, onRestore }: { built: Built; removed: number; onRemove: (key: string) => void; onRestore: () => void }) {
  const { packet, keys } = built
  const [shown, setShown] = useState(PAGE)
  const rows = packet.events.map((event, i) => ({ event, key: keys[i] }))
  const happened = rows.filter((r) => r.event.occurrence === 'actual'), planned = rows.filter((r) => r.event.occurrence !== 'actual')
  const item = ({ event, key }: { event: EventEvidence; key: string }) => (
    <li key={key}>
      <span className="rd-date">{when(event.date)}{event.precision !== 'day' && <small> ({event.precision} only)</small>}</span>
      <WorldMark world={event.world} />
      <span>{event.kind}{event.title && <>: {event.source ? <Link to={event.source.href}>{event.title}</Link> : <strong>{event.title}</strong>}</>}{!event.title && event.source && <> · <Link to={event.source.href}>Open</Link></>}{event.nature === 'self-assessed' && <small> · your own assessment</small>}</span>
      <button type="button" className="rd-remove" aria-label={'Leave out ' + event.kind + (event.title ? ': ' + event.title : '') + ', ' + when(event.date)} onClick={() => onRemove(key)}><X size={15} aria-hidden="true" /></button>
    </li>
  )
  return (
    <section aria-labelledby="rd-events">
      <h2 id="rd-events">Events</h2>
      {packet.filters.events === 'none' ? <p className="cx-muted">This report has figures only.</p> : !rows.length ? <p className="cx-muted">No {packet.filters.events === 'milestones' ? 'milestones' : 'events'} in this period.</p> : null}
      {happened.length > 0 && <ol className="rd-events">{happened.slice(0, shown).map(item)}</ol>}
      {happened.length > shown && <button type="button" className="cx-more" onClick={() => setShown(shown + 100)}>Show more ({happened.length - shown} remaining)</button>}
      {planned.length > 0 && <><h3>Plans and occasions</h3><p className="cx-muted">Not things that happened.</p><ol className="rd-events">{planned.slice(0, shown).map(item)}</ol></>}
      {removed > 0 && <p>{removed === 1 ? '1 event' : removed + ' events'} left out by you. The figures still count {removed === 1 ? 'it' : 'them'}. <button type="button" className="cx-link" onClick={onRestore}>Put back</button></p>}
    </section>
  )
}

export function Relationships({ packet }: { packet: EvidencePacket }) {
  if (!packet.relationships.length) return null
  return (
    <section aria-labelledby="rd-relations">
      <h2 id="rd-relations">Documented connections</h2>
      <ul className="rd-relations">{packet.relationships.map((r, i) => <li key={i}><WorldMark world={r.from.world} /> {r.from.title} <em>{r.relation.toLowerCase()}</em> {r.to.title} <WorldMark world={r.to.world} /></li>)}</ul>
    </section>
  )
}

export function Published({ packet }: { packet: EvidencePacket }) {
  if (!packet.published.length) return null
  return (
    <section aria-labelledby="rd-published">
      <h2 id="rd-published">As printed in The Aman Times</h2>
      <p className="cx-muted">Frozen on the day of publication. These figures can differ from today’s if you have edited records since.</p>
      {packet.published.map((p) => (
        <details key={p.number + p.published} className="cx-about">
          <summary>{p.title} · {p.number}{p.revision ? ' · revision ' + p.revision : ''} · {when(p.published)}</summary>
          <ul>{p.figures.map((f) => <li key={f.name}>{f.name}: {f.value === null ? 'not recorded' : f.value.toLocaleString('en-IN')}</li>)}</ul>
          {p.source && <Link to={p.source.href}>Open the newspaper</Link>}
        </details>
      ))}
    </section>
  )
}

/** Words and photographs are added one at a time. Nothing is ticked at first. */
export function Additions({ db, packet, auth, excerpts, photos, onExcerpts, onPhotos }: {
  db: WinterDB; packet: EvidencePacket; auth: Authorization; excerpts: readonly Pick[]; photos: readonly string[]
  onExcerpts: (next: Pick[]) => void; onPhotos: (next: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const { from, to } = countedRange(packet.period)
  const worlds = packet.worlds.join('|')
  const choices = useLiveQuery(async () => {
    if (!open) return
    const own = worlds.split('|') as World[]
    const [words, pictures] = await Promise.all([excerptChoices(db, { from, to }, packet.period.zone, auth.scope, own), own.includes('Memory Lane') ? photoChoices(db, { from, to }, auth.scope) : []])
    return { words, pictures }
  }, [db, open, from, to, worlds, auth.scope, packet.period.zone])
  const outward = leavesDevice(auth.scope)
  return (
    <details className="rd-additions" onToggle={(e) => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open) }}>
      <summary><h2>Add your own words{outward ? '' : ' and photographs'}</h2> <span>{excerpts.length + photos.length ? excerpts.length + photos.length + ' added' : 'Optional'}</span></summary>
      {open && !choices && <p className="cx-muted">Looking…</p>}
      {choices && (
        <>
          <h3>Notes, quotations and reflections</h3>
          {outward && <Notice>You are choosing text that may leave this device. Second Brain notes are offered here one by one, although that world is otherwise left out.</Notice>}
          {!choices.words.length && <p className="cx-muted">None in this period{outward ? ' that this kind of report allows' : ' in the selected worlds'}.</p>}
          <ul className="rd-choices">
            {choices.words.map((c) => {
              const on = excerpts.some((x) => same(x, c.pick))
              return (
                <li key={c.pick.table + c.pick.id}><label>
                  <input type="checkbox" checked={on} disabled={!on && excerpts.length >= limits.excerpts} onChange={(e) => onExcerpts(e.target.checked ? [...excerpts, c.pick] : excerpts.filter((x) => !same(x, c.pick)))} />
                  <span><strong>{c.label}</strong> <small>{when(c.date)}</small><br />{c.preview}{c.preview.length >= 140 && '…'}</span>
                </label></li>
              )
            })}
          </ul>
          {choices.pictures.length > 0 && (
            <>
              <h3>Photographs</h3>
              <p className="cx-muted">A report refers to a photograph by its date and caption. The picture stays in Memory Lane.</p>
              <ul className="rd-photos">
                {choices.pictures.map((p) => {
                  const on = photos.includes(p.id)
                  return <li key={p.id}><label><Thumb db={db} id={p.id} /><span><input type="checkbox" checked={on} disabled={!on && photos.length >= limits.attachments} onChange={(e) => onPhotos(e.target.checked ? [...photos, p.id] : photos.filter((x) => x !== p.id))} /> {p.caption || 'Photograph'} <small>{when(p.date)}</small></span></label></li>
                })}
              </ul>
            </>
          )}
        </>
      )}
    </details>
  )
}
function Thumb({ db, id }: { db: WinterDB; id: string }) {
  const url = usePicture(db, attachmentKey(id), true)
  return url ? <img src={url} alt="" loading="lazy" /> : <i aria-hidden="true" />
}
