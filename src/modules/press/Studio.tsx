import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { type World } from '../../core/practice-ui'
import { departmentIds, discardedWhenExcluded, formats, modes, periodSchema, tones } from '../../core/press-schema'
import { useDraft, type Draft } from './draft'
import { homeOf } from './pieces'
import { departmentTitle, editionLabel, periodText, plainDate, precedingPeriod, purposeById, type Department } from './purposes'
import { collect, departmentTitles, type Edition, type Report } from './reporting'
import { issuePath, pressRoot, previousPeriod, reportCutoff, sectionsFor } from './repository'
import Layout from './StudioLayout'
import Review from './StudioReview'
import Stories from './StudioStories'
import Writing from './StudioWriting'
import './studio.css'

const Inspect = lazy(() => import('./Inspect'))

export type Stage = 'edition' | 'evidence' | 'departments' | 'photographs' | 'writing' | 'layout' | 'review'
const stages: [Stage, string][] = [
  ['edition', 'Edition'], ['evidence', 'Evidence'], ['departments', 'Departments'], ['photographs', 'Stories and photographs'], ['writing', 'Writing'], ['layout', 'Layout'], ['review', 'Review and publish'],
]
export type StudioProps = World & { draft: Draft; row: Edition; edit: Draft['edit']; go: (stage: Stage) => void; correcting: boolean }
export const titleOf = (row: Edition, id: Department) => (row.layoutVersion === 2 ? id === 'historical' ? 'Historical comparison' : departmentTitle(id, row.period, departmentTitles[id]) : departmentTitles[id])
export function move<T>(rows: readonly T[], index: number, shift: number) {
  const result = [...rows]
  const [item] = result.splice(index, 1)
  result.splice(index + shift, 0, item)
  return result
}

/** Departments read for an edition. Those that stay out unless included are not read at all until then. */
const wanted = (row: Edition) => departmentIds.filter((id) => !discardedWhenExcluded.includes(id) || row.sections.includes(id))
type Changed = { label: string; before: number | null; after: number | null }

function useGathering({ db, today, draft }: Pick<StudioProps, 'db' | 'today'> & { draft: Draft }) {
  const [busy, set] = useState(false)
  const [error, fail] = useState('')
  const [changed, note] = useState<Changed[]>()
  const { edit, latest } = draft
  /** Counts again. Only figures and sources are replaced: no headline, article, caption, choice or layout is touched. */
  const gather = useCallback(async (patch: Partial<Pick<Edition, 'period' | 'comparison'>> = {}) => {
    set(true)
    fail('')
    try {
      const asked = { ...latest.current, ...patch }
      const reportedThrough = reportCutoff(asked.period, today)
      const reports = await collect(db, asked.period, asked.zone, asked.comparison, today, wanted(asked))
      const before = new Map(latest.current.reports.flatMap((r) => r.metrics.map((m) => [r.id + m.key, m] as const)))
      note(before.size && !patch.period ? reports.flatMap((r) => r.metrics.flatMap((m) => {
        const old = before.get(r.id + m.key)
        return old && old.value !== m.value ? [{ label: m.label, before: old.value, after: m.value }] : []
      })) : undefined)
      edit((row) => ({ ...row, ...patch, reportedThrough, reports }))
    } catch {
      fail('The records could not be gathered. Your writing has not changed.')
    } finally {
      set(false)
    }
  }, [db, today, edit, latest])
  return { gather, busy, error, changed }
}
export type Gathering = ReturnType<typeof useGathering>

function EditionStage({ row, edit, arcs, gathering }: StudioProps & { gathering: Gathering }) {
  const free = row.kind === 'Custom' || row.kind === 'Special'
  const first = !row.comparison ? 'None' : JSON.stringify(row.comparison) === JSON.stringify(precedingPeriod(row.period)) ? 'Period before' : JSON.stringify(row.comparison) === JSON.stringify(previousPeriod(row.period, 1)) ? 'A year ago' : 'Custom'
  const [from, setFrom] = useState(row.period.from), [to, setTo] = useState(row.period.to), [arcId, setArc] = useState(row.period.arcId ?? '')
  const [comparison, compare] = useState(first)
  const [other, setOther] = useState(row.comparison ?? precedingPeriod(row.period))
  const [error, fail] = useState('')
  const apply = () => {
    fail('')
    const period = periodSchema.safeParse({ from, to, arcId: arcId || undefined })
    if (!period.success) return fail('Choose a first and a last day, in that order.')
    const then = periodSchema.safeParse(comparison === 'Custom' ? { from: other.from, to: other.to, arcId: arcId || undefined } : comparison === 'A year ago' ? previousPeriod(period.data, 1) : precedingPeriod(period.data))
    if (comparison !== 'None' && !then.success) return fail('Choose a first and a last day for the comparison, in that order.')
    void gathering.gather({ period: period.data, comparison: comparison === 'None' ? undefined : then.data })
  }
  return (
    <>
      <h2>Edition</h2>
      <p><strong>{editionLabel(row)}</strong> · {periodText(row.period)}. {purposeById(row.purpose)?.note}</p>
      <div className="press-filters">
        <label>Edition format
          <select value={row.format} onChange={(e) => edit({ format: e.target.value as Edition['format'] })}>{formats.map((f) => <option key={f}>{f}</option>)}</select>
        </label>
        <label>Editorial tone
          <select value={row.tone ?? 'Literary'} onChange={(e) => edit({ tone: e.target.value as Edition['tone'] })}>{tones.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label>Publication mode
          <select value={row.mode} onChange={(e) => edit({ mode: e.target.value as Edition['mode'] })}>{modes.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
      </div>
      <p className="st-note">Brief prints the least from each department, Collector the most. The tone guides an outside assistant and reminds you; it changes no text by itself.</p>
      <fieldset>
        <legend>Reporting period</legend>
        {free && (
          <div className="press-filters">
            <label>First day<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>Last day<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
        )}
        <div className="press-filters">
          <label>Arc filter
            <select value={arcId} onChange={(e) => setArc(e.target.value)}>
              <option value="">All associated and unassociated activity</option>
              {arcs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label>Historical comparison
            <select value={comparison} onChange={(e) => compare(e.target.value)}>{['None', 'Period before', 'A year ago', 'Custom'].map((v) => <option key={v}>{v}</option>)}</select>
          </label>
        </div>
        {comparison === 'Custom' && (
          <div className="press-filters">
            <label>Comparison from<input type="date" value={other.from} onChange={(e) => setOther({ ...other, from: e.target.value })} /></label>
            <label>Comparison through<input type="date" value={other.to} onChange={(e) => setOther({ ...other, to: e.target.value })} /></label>
          </div>
        )}
        <button type="button" disabled={gathering.busy} onClick={apply}>Use this period and gather again</button>
        {error && <p role="alert">{error}</p>}
        {comparison !== 'None' && !row.sections.includes('historical') && <p className="st-note">The comparison is printed only when its department is in the edition. Add “Historical comparison” under Departments.</p>}
      </fieldset>
    </>
  )
}

const statusText: Record<Report['status'], string> = { recorded: 'Recorded', empty: 'Nothing recorded', unavailable: 'Could not be read' }
function EvidenceStage(props: StudioProps & { gathering: Gathering }) {
  const { row, edit, gathering: g } = props
  const reports = row.reports.filter((r) => row.sections.includes(r.id) || r.status === 'recorded')
  return (
    <>
      <h2>Evidence</h2>
      <p>Atlas counts what was recorded. {row.reportedThrough && <>This edition reports through {plainDate(row.reportedThrough)}.</>} Gathering again replaces figures and sources only. Your writing stays as it is.</p>
      <div className="press-actions"><button type="button" disabled={g.busy} onClick={() => void g.gather()}>Refresh generated reports</button>{g.busy && <span role="status">Gathering records…</span>}</div>
      {g.error && <p role="alert">{g.error}</p>}
      {g.changed && <div className="st-changed" role="status">{g.changed.length ? <><p>Changed since the last time:</p><ul>{g.changed.map((c, i) => <li key={i}>{c.label}: {c.before ?? 'unrecorded'} → {c.after ?? 'unrecorded'}</li>)}</ul></> : <p>Counted again. Nothing has changed.</p>}</div>}
      {reports.map((r) => (
        <details key={r.id} className="st-desk">
          <summary>{titleOf(row, r.id)} <small>{statusText[r.status]}{row.sections.includes(r.id) ? '' : ' · not in this edition'}</small></summary>
          <p>{r.prose}</p>
          {r.metrics.map((m) => (
            <div className="st-figure" key={m.key}>
              <label className="pw-check"><input type="checkbox" checked={!row.hiddenFigures.includes(m.key)} onChange={(e) => edit((x) => ({ ...x, hiddenFigures: e.target.checked ? x.hiddenFigures.filter((k) => k !== m.key) : [...x.hiddenFigures, m.key] }))} />{'Show ' + m.label}</label>
              <strong>{m.value ?? 'Unrecorded'}</strong>
              {r.id !== 'historical' && r.status === 'recorded' && m.value !== 0 && !row.period.arcId && (
                <Suspense fallback={null}><Inspect db={props.db} row={row} metric={m.key} label={m.label} /></Suspense>
              )}
            </div>
          ))}
          {r.note && <p className="st-note">{r.note}</p>}
        </details>
      ))}
      <p className="st-note">“Unrecorded” means that records exist but none has this measurement. Nothing recorded is not proof that nothing happened.</p>
    </>
  )
}

function DepartmentsStage({ row, edit, db, gathering }: StudioProps & { gathering: Gathering }) {
  const by = new Map(row.reports.map((r) => [r.id, r]))
  const pieces = (id: Department) => row.articles.filter((a) => a.kind && homeOf(a, row.sections) === id).length
  const include = (id: Department) => {
    edit((x) => (x.sections.includes(id) ? x : { ...x, sections: [...x.sections.filter((s) => s !== 'back'), id, ...x.sections.filter((s) => s === 'back')] }))
    // A department left out is never read, so it is read now, for the days this edition already reports.
    if (!by.has(id) && row.reportedThrough && discardedWhenExcluded.includes(id))
      void collect(db, row.period, row.zone, undefined, row.reportedThrough, [id]).then((found) => edit((x) => ({ ...x, reports: [...x.reports.filter((r) => r.id !== id), ...found] })))
  }
  return (
    <>
      <h2>Departments</h2>
      <p>Printed in this order. {row.layoutVersion === 2 && 'A department with nothing to print is left out by itself.'}</p>
      <button type="button" onClick={() => edit({ sections: purposeById(row.purpose) ? [...purposeById(row.purpose)!.sections] : sectionsFor(row.format) })}>Apply suggested departments</button>
      <ol className="st-order">
        {row.sections.map((id, i) => {
          const status = by.get(id)?.status, own = pieces(id)
          return (
            <li key={id}>
              <span>{titleOf(row, id)} <small>{[status ? statusText[status] : '', own ? own + (own === 1 ? ' piece' : ' pieces') : ''].filter(Boolean).join(' · ')}</small></span>
              <span className="st-buttons">
                <button type="button" disabled={!i} aria-label={'Move ' + titleOf(row, id) + ' up'} onClick={() => edit({ sections: move(row.sections, i, -1) })}>Move up</button>
                <button type="button" disabled={i === row.sections.length - 1} aria-label={'Move ' + titleOf(row, id) + ' down'} onClick={() => edit({ sections: move(row.sections, i, 1) })}>Move down</button>
                <button type="button" aria-label={'Exclude ' + titleOf(row, id)} onClick={() => edit({ sections: row.sections.filter((s) => s !== id) })}>Exclude</button>
              </span>
            </li>
          )
        })}
      </ol>
      <div className="press-actions">
        {departmentIds.filter((id) => !row.sections.includes(id)).map((id) => <button type="button" key={id} disabled={gathering.busy} onClick={() => include(id)}>Include {titleOf(row, id)}</button>)}
      </div>
      <label className="pw-check"><input type="checkbox" checked={row.charts} onChange={(e) => edit({ charts: e.target.checked })} />Show print-safe charts</label>
      <label className="pw-check"><input type="checkbox" checked={row.omitZero ?? true} onChange={(e) => edit({ omitZero: e.target.checked })} />Hide figures that are zero</label>
    </>
  )
}

export default function Studio(props: World & { row: Edition }) {
  // Opening the stored version again starts this page afresh.
  const [opening, reopen] = useState(0)
  return <Desk key={opening} {...props} reopen={() => reopen(opening + 1)} />
}
function Desk(props: World & { row: Edition; reopen: () => void }) {
  const { db, today, row: stored, reopen } = props
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const correcting = params.has('correct')
  const draft = useDraft(db, stored, correcting)
  const { row, edit, save, status } = draft
  const gathering = useGathering({ db, today, draft })
  const asked = params.get('stage') as Stage | null
  const stage = stages.some(([id]) => id === asked) ? asked! : 'evidence'
  const top = useRef<HTMLDivElement>(null)
  const go = useCallback((next: Stage) => {
    setParams((old) => { const p = new URLSearchParams(old); p.set('stage', next); return p }, { replace: true })
    top.current?.scrollIntoView({ block: 'start' })
  }, [setParams])
  const rail = useRef<HTMLElement>(null)
  useEffect(() => {
    // On a phone the stages scroll sideways. The current one is kept in view.
    const list = rail.current?.querySelector('ol'), now = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && now) list.scrollLeft = now.offsetLeft - 24
  }, [stage])
  // A new edition gathers its records by itself, once, so a simple paper needs no extra step.
  const started = useRef(false)
  const { gather } = gathering
  const fresh = !stored.published && !stored.reports.length && !stored.reportedThrough
  useEffect(() => {
    if (!fresh || started.current) return
    started.current = true
    void gather()
  }, [fresh, gather])

  if (stored.published && !correcting)
    return (
      <>
        <h1>Editorial Studio</h1>
        <p>This issue has a published snapshot.</p>
        <Link to={issuePath(stored.id)}>Read published issue</Link>
      </>
    )
  const shared: StudioProps = { ...props, draft, row, edit, go, correcting }
  const at = stages.findIndex(([id]) => id === stage)
  return (
    <div className="st" ref={top}>
      <header className="st-head">
        <div>
          <h1>Editorial Studio</h1>
          <p>{row.headline.trim() || 'Untitled edition'} · {row.number} · {correcting ? 'Corrected revision' : 'Draft'}</p>
        </div>
        <p className={'st-status st-' + status.state} role={status.state === 'conflict' || status.state === 'problem' ? 'alert' : 'status'}>{status.message}</p>
        {status.state === 'conflict' && (
          <p><button type="button" onClick={reopen}>Open the stored version</button> <small>Copy anything you want to keep from this page first.</small></p>
        )}
      </header>
      <nav ref={rail} aria-label="Stages of this edition" className="st-stages">
        <ol>{stages.map(([id, label]) => <li key={id}><button type="button" aria-current={id === stage ? 'step' : undefined} onClick={() => go(id)}>{label}</button></li>)}</ol>
      </nav>
      <section className="st-stage" aria-label={stages[at][1]}>
        {stage === 'edition' && <EditionStage {...shared} gathering={gathering} />}
        {stage === 'evidence' && <EvidenceStage {...shared} gathering={gathering} />}
        {stage === 'departments' && <DepartmentsStage {...shared} gathering={gathering} />}
        {stage === 'photographs' && <Stories {...shared} />}
        {stage === 'writing' && <Writing {...shared} />}
        {stage === 'layout' && <Layout {...shared} />}
        {stage === 'review' && <Review {...shared} gathering={gathering.busy} />}
      </section>
      <div className="press-actions st-foot">
        {at > 0 && <button type="button" onClick={() => go(stages[at - 1][0])}>Back to {stages[at - 1][1]}</button>}
        {at < stages.length - 1 && <button type="button" className="press-primary" onClick={() => go(stages[at + 1][0])}>Continue to {stages[at + 1][1]}</button>}
        {!correcting && <button type="button" onClick={() => void save()}>Save now</button>}
        {!correcting && stage !== 'review' && <button type="button" onClick={async () => { if (await save()) navigate(issuePath(row.id)) }}>Preview saved edition</button>}
        <Link to={pressRoot + '/archive'}>Publication archive</Link>
      </div>
    </div>
  )
}
