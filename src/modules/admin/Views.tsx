import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { auditOutcomes, itemStates, runStatuses } from '../../core/admin-schema'
import { builtIns } from './templates'
import {
  collections, installTemplate, instantiate, label, machine, progress, refHref, renewals, save, search, setItem, shiftDays, slugOf, startAudit, unknownExpiry,
  when, wrapped, type Admin, type Renewal, type Run,
} from './repository'
import { Area, Badge, Empty, href, message, OnePick, Problem, RecordPick, Section, Text, Ticks, useAdmin, When, type Tick } from './ui'
import { liveParams } from '../../core/live-params'

const monthName = (d: string) => new Date(d + 'T12:00:00Z').toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The Renewal Observatory: every documented renewal date, each read from its own record. */
export function Observatory() {
  const { db, today } = useAdmin()
  const [params, setParams] = useSearchParams()
  const span = Number(params.get('days') ?? 365), world = params.get('world') ?? ''
  const data = useLiveQuery(async () => ({ list: await renewals(db, shiftDays(today, -90), shiftDays(today, span)), unknown: await unknownExpiry(db, 30) }), [db, today, span])
  if (!data) return <p role="status">Looking ahead…</p>
  const list = data.list.filter((r) => !world || r.world === world)
  const months = new Map<string, Renewal[]>()
  for (const r of list) months.set(r.date.slice(0, 7), [...(months.get(r.date.slice(0, 7)) ?? []), r])
  return (
    <div className="la-observatory">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>The Renewal Observatory</h1></div></header>
      <p className="la-lede">Expiry and renewal dates from documents, warranties, memberships, leases and maintenance, with insurance and subscriptions from MoneyOS and credentials from Career Chronicle. Each date comes from its own record; your reminder date is shown beside it, never instead of it.</p>
      <div className="la-filters">
        <label>Look ahead<select value={span} onChange={(e) => setParams(() => { const p = liveParams(); p.set('days', e.target.value); return p }, { replace: true })}>{[30, 90, 365, 730].map((d) => <option key={d} value={d}>{d === 730 ? 'Two years' : d === 365 ? 'A year' : d + ' days'}</option>)}</select></label>
        <label>From<select value={world} onChange={(e) => setParams(() => { const p = liveParams(); if (e.target.value) p.set('world', e.target.value); else p.delete('world'); return p }, { replace: true })}><option value="">Every world</option><option>Life Admin</option><option>MoneyOS</option><option>Career Chronicle</option></select></label>
      </div>
      {months.size ? [...months].map(([m, rows]) => (
        <section key={m} className="la-card la-month"><h2>{monthName(m + '-01')}</h2>
          <ul className="la-renewals">{rows.map((r) => <li key={r.key} className={r.date < today ? 'la-past' : ''}>
            <span className="la-kind">{r.kind}</span> <Link to={r.href}>{r.title}</Link> <small className="la-world">{r.world}</small>
            <small className="la-when">{r.approximate ? 'About ' : ''}{r.date} · {when(r.date, today)} · reminder {r.remind}{r.chosen ? ' (your date)' : ' (' + r.lead + ' days before)'}{r.muted ? ' · muted' : ''}</small>
          </li>)}</ul>
        </section>
      )) : <Empty>No renewal dates in this period.</Empty>}
      <Section title="Expiry not recorded">
        <p className="la-note">These are not assumed to be valid or to have no expiry. Add a date when you can, or confirm that the document does not expire.</p>
        {data.unknown.rows.length ? <ul>{data.unknown.rows.map((d) => <li key={d.id}><Link to={href('documents/' + d.id)}>{d.name}</Link></li>)}</ul> : <Empty>Every active document has an expiry date or is marked as not expiring.</Empty>}
      </Section>
      <p className="la-note">Reminders appear when you open Atlas. Atlas cannot send notifications while it is closed.</p>
    </div>
  )
}

/** The Transition Desk: transitions in progress, finished ones kept as history, and the template library. */
export function Desk() {
  const { db } = useAdmin()
  const go = useNavigate()
  const [error, setError] = useState('')
  const data = useLiveQuery(async () => {
    const [runs, templates] = await Promise.all([db.rows('adminRuns').orderBy('updated').reverse().filter((r) => !r.archived).limit(200).toArray(), db.rows('adminTemplates').orderBy('title').filter((t) => !t.archived).toArray()])
    return { runs, templates }
  }, [db])
  if (!data) return <p role="status">Opening the desk…</p>
  const installed = new Set(data.templates.map((t) => t.builtIn).filter(Boolean))
  const starters = builtIns().filter((k) => !installed.has(k.builtIn))
  const group = (s: string[]) => data.runs.filter((r) => s.includes(r.status))
  const runList = (rows: Run[], none: string) => rows.length ? <ul>{rows.map((r) => { const p = progress(r); return <li key={r.id}><Link to={href('runs/' + r.id)}>{r.title}</Link> <small>{r.kind} · {p.done} of {p.of} done{p.skipped ? ' · ' + p.skipped + ' not applicable' : ''}{r.target ? ' · target ' + r.target : ''}{r.completed ? ' · completed ' + r.completed : ''}</small> <Badge status={r.status} /></li> })}</ul> : <Empty>{none}</Empty>
  const start = async (fn: () => Promise<{ id: string }>) => { setError(''); try { const r = await fn(); go(href('runs/' + r.id)) } catch (e) { setError(message(e)) } }
  return (
    <div className="la-deskroom">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>The Transition Desk</h1></div><Link className="la-primary" to={href('checklists/new')}>＋ New template</Link></header>
      <p className="la-lede">Reusable kits for graduation, a first job, a move or a new home. Each time you start one you get an independent checklist: editing the template later never changes it.</p>
      <Problem error={error} />
      <div className="la-columns">
        <Section title="In progress">{runList(group(['Active']), 'Nothing in progress.')}</Section>
        <Section title="Paused">{runList(group(['Paused']), 'Nothing paused.')}</Section>
        <Section title="Completed and cancelled">{runList(group(['Completed', 'Cancelled']), 'Finished transitions are kept here.')}</Section>
      </div>
      <Section title="My templates" more={<Link to={href('checklists')}>Checklist library</Link>}>
        {data.templates.length ? <ul className="la-kits">{data.templates.map((t) => <li key={t.id}><Link to={href('checklists/' + t.id)}>{t.title}</Link> <small>{t.kind} · revision {t.revision}</small> <button type="button" onClick={() => start(() => instantiate(db, t.id))}>Start</button></li>)}</ul> : <Empty>No templates yet. Begin from a starter below.</Empty>}
      </Section>
      {starters.length > 0 && <Section title="Starter kits">
        <p className="la-note">Generic starting points, not legal or employment requirements. Adapt them to your situation.</p>
        <ul className="la-kits">{starters.map((k) => <li key={k.builtIn}><strong>{k.title}</strong> <small>{k.kind} · {k.purpose}</small> <button type="button" onClick={async () => { setError(''); try { await installTemplate(db, k.builtIn) } catch (e) { setError(message(e)) } }}>Add to my templates</button> <button type="button" onClick={() => start(async () => instantiate(db, (await installTemplate(db, k.builtIn)).id))}>Start now</button></li>)}</ul>
      </Section>}
    </div>
  )
}

/** One checklist or transition in progress. */
export function RunView({ id }: { id: string }) {
  const { db, today } = useAdmin()
  const run = useLiveQuery(async () => (await db.rows('adminRuns').get(id)) ?? null, [db, id])
  const template = useLiveQuery(async () => (run?.templateId ? (await db.rows('adminTemplates').get(run.templateId)) ?? null : null), [db, run?.templateId])
  const [error, setError] = useState(''), [adding, setAdding] = useState<Record<string, string>>({})
  if (run === undefined) return <p role="status">Opening…</p>
  if (!run) return <><h1>Checklist unavailable</h1><Link to={href('desk')}>Transition Desk</Link></>
  const p = progress(run)
  const act = async (fn: () => Promise<unknown>) => { setError(''); try { await fn() } catch (e) { setError(message(e)) } }
  const patch = (fields: Record<string, unknown>, note: string) => act(() => save(db, 'adminRuns', fields, run, note))
  const items = run.sections.flatMap((s) => s.items)
  return (
    <div className="la-run">
      <header className="la-head"><div><p className="la-kicker"><Link to={href('desk')}>The Transition Desk</Link> · {run.kind}</p><h1 dir="auto">{run.title}</h1></div><Link to={href('print/run/' + run.id)}>Print this checklist</Link></header>
      <p className="la-progress" role="status" aria-label="Progress">{p.done} of {p.of} done{p.skipped ? ' · ' + p.skipped + ' not applicable' : ''}</p>
      <progress max={Math.max(p.of, 1)} value={p.done} aria-label="Checklist progress" />
      {run.purpose && <p className="la-lede">{run.purpose}</p>}
      {template === null && run.templateId && <p className="la-note">The template this began from has been removed. This checklist is unaffected.</p>}
      {template && template.revision !== run.templateRevision && <p className="la-note">The template has changed since this began (revision {run.templateRevision} → {template.revision}). This checklist keeps its own items.</p>}
      <div className="la-grid">
        <label className="la-field">Status<select value={run.status} onChange={(e) => patch({ status: e.target.value, completed: e.target.value === 'Completed' ? run.completed || today : '' }, e.target.value === 'Active' ? 'Resumed' : e.target.value)}>{runStatuses.map((s) => <option key={s}>{s}</option>)}</select></label>
        <When label="Started" value={run.start} onChange={(v) => patch({ start: v }, 'Dates edited')} />
        <When exact label="Target date" value={run.target} onChange={(v) => patch({ target: v }, 'Dates edited')} />
      </div>
      <Problem error={error} />
      {run.sections.map((s) => (
        <section key={s.id} className="la-card la-checklist">
          <h2>{s.title || 'Items'}</h2>
          <ul>{s.items.map((it) => {
            const waiting = it.dependsOn.map((d) => items.find((x) => x.id === d)).filter((d) => d && d.state === 'Open')
            return (
              <li key={it.id} className={'la-item la-' + it.state.replace(' ', '-').toLowerCase()}>
                <label className="la-check"><input type="checkbox" checked={it.state === 'Done'} disabled={it.state === 'Not applicable'} onChange={(e) => act(() => setItem(db, run, it.id, { state: e.target.checked ? 'Done' : 'Open' }, today))} /> <span dir="auto">{it.text}</span></label>
                {it.explanation && <small dir="auto">{it.explanation}</small>}
                {it.materials.length > 0 && <small>Bring: {it.materials.join(', ')}</small>}
                {waiting.length > 0 && <small>After: {waiting.map((w) => w!.text).join('; ')}</small>}
                {it.done && <small>Done {it.done}</small>}
                {it.origin && <small>From the inbox, captured {it.origin.at.slice(0, 10)}</small>}
                <span className="la-row">
                  <select aria-label={'State of ' + it.text} value={it.state} onChange={(e) => act(() => setItem(db, run, it.id, { state: e.target.value as (typeof itemStates)[number] }, today))}>{itemStates.map((x) => <option key={x}>{x}</option>)}</select>
                  <input aria-label={'Due date for ' + it.text} type="date" value={it.due} onChange={(e) => act(() => setItem(db, run, it.id, { due: e.target.value }, today))} />
                </span>
              </li>
            )
          })}</ul>
          <div className="la-row"><input aria-label={'Add an item to ' + (s.title || 'this section')} placeholder="Add an item" value={adding[s.id] ?? ''} onChange={(e) => setAdding({ ...adding, [s.id]: e.target.value })} /><button type="button" onClick={() => { const text = (adding[s.id] ?? '').trim(); if (!text) return; setAdding({ ...adding, [s.id]: '' }); patch({ sections: run.sections.map((x) => (x.id === s.id ? { ...x, items: [...x.items, { id: crypto.randomUUID(), text, explanation: '', materials: [], dependsOn: [], category: '', state: 'Open', done: '', due: '', note: '', documentIds: [], caseIds: [] }] } : x)) }, 'Item added') }}>Add</button></div>
        </section>
      ))}
      <RunLinks run={run} />
    </div>
  )
}
function RunLinks({ run }: { run: Run }) {
  const { db } = useAdmin()
  const [d, setD] = useState({ completion: run.completion, reflection: run.reflection, documentIds: run.documentIds, caseIds: run.caseIds, goalIds: run.goalIds, lifeEntryId: run.lifeEntryId })
  const [error, setError] = useState(''), [saved, setSaved] = useState('')
  return (
    <form className="la-card la-editor" aria-label="Links and reflections" onSubmit={async (e) => { e.preventDefault(); setError(''); try { await save(db, 'adminRuns', d, run, 'Details edited'); setSaved('Saved') } catch (err) { setError(message(err)) } }}>
      <h2>Links and reflections</h2>
      <RecordPick label="Related documents" store="adminDocuments" value={d.documentIds} onChange={(v) => setD({ ...d, documentIds: v })} />
      <RecordPick label="Related cases" store="adminCases" value={d.caseIds} onChange={(v) => setD({ ...d, caseIds: v })} />
      <OnePick legend="MoneyOS goal (optional)" table="moneyGoals" value={d.goalIds[0]} onChange={(v) => setD({ ...d, goalIds: v ? [v] : [] })} />
      <OnePick legend="Life in Chapters entry (optional)" table="lifeEntries" value={d.lifeEntryId} onChange={(v) => setD({ ...d, lifeEntryId: v ?? undefined })} />
      <Area label="Completion notes" value={d.completion} onChange={(v) => setD({ ...d, completion: v })} />
      <Area label="Lessons for next time" value={d.reflection} onChange={(v) => setD({ ...d, reflection: v })} privacy />
      <Problem error={error} />
      {saved && <p role="status" className="la-saved">{saved}</p>}
      <button className="la-primary">Save details</button>
    </form>
  )
}

/** Administrative Time Machine: what dated records show for a past day. */
export function Machine() {
  const { db, today } = useAdmin()
  const [params, setParams] = useSearchParams()
  const at = params.get('at') || shiftDays(today, -365)
  const m = useLiveQuery(() => machine(db, at), [db, at])
  return (
    <div className="la-machine">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>Administrative Time Machine</h1></div></header>
      <p className="la-lede">What your records show for a past day. Only dated evidence counts: current statuses are never applied backwards, and undated records are counted rather than guessed.</p>
      <div className="la-filters"><label>On<input type="date" aria-label="Date to visit" value={at} max={today} onChange={(e) => e.target.value && setParams({ at: e.target.value }, { replace: true })} /></label></div>
      {!m ? <p role="status">Travelling…</p> : <div className="la-columns">
        <Section title="Homes">{m.residences.length ? <ul>{m.residences.map((r) => <li key={r.id}><Link to={href('housing/' + r.id)}>{r.title}</Link> <small>{r.kind}</small></li>)}</ul> : <Empty>No home dated to this day.</Empty>}</Section>
        <Section title="Documents held">{m.documents.length ? <ul>{m.documents.map((d) => <li key={d.doc.id}><Link to={href('documents/' + d.doc.id)}>{d.doc.name}</Link> <small>issued {d.issued} · {d.state}</small></li>)}</ul> : <Empty>No document with an issue date before this day.</Empty>}</Section>
        <Section title="Possessions held">{m.possessions.length ? <ul>{m.possessions.slice(0, 100).map((p) => <li key={p.possession.id}><Link to={href('household/' + p.possession.id)}>{p.possession.name}</Link> <small>{p.status}{p.condition ? ' · ' + p.condition : ''}</small></li>)}</ul> : <Empty>No possession acquired by this day.</Empty>}{m.possessions.length > 100 && <p className="la-note">And {m.possessions.length - 100} more.</p>}</Section>
        <Section title="Cases open">{m.cases.length ? <ul>{m.cases.map((c) => <li key={c.id}><Link to={href('cases/' + c.id)}>{c.title}</Link></li>)}</ul> : <Empty>No case open on this day.</Empty>}</Section>
        <Section title="Memberships">{m.memberships.length ? <ul>{m.memberships.map((x) => <li key={x.id}><Link to={href('memberships/' + x.id)}>{x.organization}</Link></li>)}</ul> : <Empty>None dated to this day.</Empty>}</Section>
        <Section title="Warranties in force">{m.warranties.length ? <ul>{m.warranties.map((w) => <li key={w.id}><Link to={href('warranties/' + w.id)}>{w.title}</Link> <small>until {w.end}</small></li>)}</ul> : <Empty>None dated to this day.</Empty>}</Section>
        <Section title="Transitions under way">{m.runs.length ? <ul>{m.runs.map((r) => <li key={r.id}><Link to={href('runs/' + r.id)}>{r.title}</Link></li>)}</ul> : <Empty>None dated to this day.</Empty>}</Section>
        <Section title="Without dates"><p>{m.undated.documents} documents and {m.undated.possessions} possessions have no dates, so they cannot be placed on this day.</p></Section>
      </div>}
    </div>
  )
}

/** Life Admin Wrapped: what got done in a year. Counts describe records; nothing is scored. */
export function Wrapped() {
  const { db, today } = useAdmin()
  const [params, setParams] = useSearchParams()
  const year = Number(params.get('year') ?? today.slice(0, 4))
  const w = useLiveQuery(() => wrapped(db, year), [db, year])
  const years = Array.from({ length: 12 }, (_, i) => Number(today.slice(0, 4)) - i)
  const block = (title: string, rows: { id: string; text: string; to: string }[]) => <Section key={title} title={title + ' · ' + rows.length}>{rows.length ? <ul>{rows.slice(0, 40).map((r) => <li key={r.id}><Link to={r.to}>{r.text}</Link></li>)}</ul> : <Empty>None this year.</Empty>}</Section>
  return (
    <div className="la-wrapped">
      <header className="la-head"><div><p className="la-kicker">Life Admin Wrapped</p><h1>The practical year of {year}</h1></div><Link to={href('print/wrapped?year=' + year)}>Print</Link></header>
      <div className="la-filters"><label>Year<select value={year} onChange={(e) => setParams({ year: e.target.value }, { replace: true })}>{years.map((y) => <option key={y}>{y}</option>)}</select></label></div>
      <p className="la-lede">The quiet work that kept a life running. Nothing here is a score.</p>
      {!w ? <p role="status">Gathering the year…</p> : <div className="la-columns">
        {block('Cases resolved', w.cases.map((c) => ({ id: c.id, text: c.title, to: href('cases/' + c.id) })))}
        {block('Transitions completed', w.runs.map((r) => ({ id: r.id, text: r.title, to: href('runs/' + r.id) })))}
        {block('Maintenance and repairs', w.service.map((s) => ({ id: s.id, text: s.title, to: href('service/' + s.id) })))}
        {block('Documents renewed', w.renewed.map((d) => ({ id: d.id, text: d.name, to: href('documents/' + d.id) })))}
        {block('Documents issued', w.issued.map((d) => ({ id: d.id, text: d.name, to: href('documents/' + d.id) })))}
        {block('Possessions acquired', w.acquired.map((p) => ({ id: p.id, text: p.name, to: href('household/' + p.id) })))}
        {block('Possessions parted with', w.retired.map((p) => ({ id: p.id, text: p.name, to: href('household/' + p.id) })))}
        {block('Appointments kept', w.appointments.map((a) => ({ id: a.id, text: a.purpose, to: href('appointments/' + a.id) })))}
        {block('Memberships renewed', w.memberships.map((m) => ({ id: m.id, text: m.organization, to: href('memberships/' + m.id) })))}
        {block('Annual review', w.audits.map((a) => ({ id: a.id, text: a.title, to: href('audits/' + a.id) })))}
      </div>}
    </div>
  )
}

export function Audits() {
  const { db, today } = useAdmin()
  const go = useNavigate()
  const [year, setYear] = useState(Number(today.slice(0, 4))), [error, setError] = useState('')
  const audits = useLiveQuery(() => db.rows('adminAudits').orderBy('year').reverse().toArray(), [db])
  return (
    <div className="la-audits">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>The Annual Life Audit</h1></div></header>
      <p className="la-lede">A voluntary yearly look at documents, renewals, open cases, maintenance, memberships, emergency references and backups. There is no score: each item is simply reviewed, needs action, does not apply, or is unknown.</p>
      <section className="la-card"><h2>Start a review</h2><div className="la-row"><label>Year<input type="number" aria-label="Review year" min={1900} max={9999} value={year} onChange={(e) => setYear(Number(e.target.value))} /></label><button type="button" className="la-primary" onClick={async () => { setError(''); try { const a = await startAudit(db, year, today); go(href('audits/' + a.id)) } catch (e) { setError(message(e)) } }}>Start the review</button></div><Problem error={error} /></section>
      <Section title="Past reviews">{audits?.length ? <ul>{audits.map((a) => <li key={a.id}><Link to={href('audits/' + a.id)}>{a.title}</Link> <Badge status={a.archived ? 'Archived' : a.status} /></li>)}</ul> : <Empty>No reviews yet.</Empty>}</Section>
    </div>
  )
}

export function AuditView({ id }: { id: string }) {
  const { db, today } = useAdmin()
  const audit = useLiveQuery(async () => (await db.rows('adminAudits').get(id)) ?? null, [db, id])
  const [error, setError] = useState('')
  if (audit === undefined) return <p role="status">Opening…</p>
  if (!audit) return <><h1>Review unavailable</h1><Link to={href('audits')}>Annual Life Audit</Link></>
  const patch = async (fields: Record<string, unknown>, note: string) => { setError(''); try { await save(db, 'adminAudits', fields, audit, note) } catch (e) { setError(message(e)) } }
  const sections = (fn: (s: Admin<'adminAudits'>['sections'][number]) => Admin<'adminAudits'>['sections'][number]) => audit.sections.map(fn)
  return (
    <div className="la-audit">
      <header className="la-head"><div><p className="la-kicker"><Link to={href('audits')}>The Annual Life Audit</Link></p><h1>{audit.title}</h1></div><Link to={href('print/audit/' + audit.id)}>Print this review</Link></header>
      <p><Badge status={audit.status} /> Started {audit.started}{audit.completed ? ' · completed ' + audit.completed : ''}</p>
      <Problem error={error} />
      {audit.sections.map((s) => (
        <section key={s.id} className="la-card" aria-label={s.title}>
          <h2>{s.title}</h2>
          {s.items.length ? <ul className="la-review">{s.items.map((it) => <li key={it.id}>
            <span dir="auto">{it.ref ? <Link to={refHref(it.ref.table, it.ref.id)}>{it.label}</Link> : it.label}</span>
            <select aria-label={'Outcome for ' + it.label} value={it.outcome} onChange={(e) => patch({ sections: sections((x) => (x.id === s.id ? { ...x, items: x.items.map((y) => (y.id === it.id ? { ...y, outcome: e.target.value as (typeof auditOutcomes)[number] } : y)) } : x)) }, 'Reviewed')}>{auditOutcomes.map((o) => <option key={o}>{o}</option>)}</select>
          </li>)}</ul> : <>
            <p className="la-note">{s.confirmedNone ? 'Confirmed: nothing here to review this year.' : 'Nothing recorded. That is not the same as nothing to review.'}</p>
            <label className="la-check"><input type="checkbox" checked={s.confirmedNone} onChange={(e) => patch({ sections: sections((x) => (x.id === s.id ? { ...x, confirmedNone: e.target.checked } : x)) }, 'Confirmed none')} /> I have checked: there is genuinely nothing here</label>
          </>}
        </section>
      ))}
      <AuditNotes audit={audit} />
      {audit.status !== 'Completed' && <button type="button" className="la-primary" onClick={() => patch({ status: 'Completed', completed: today }, 'Completed')}>Complete the review</button>}
    </div>
  )
}
function AuditNotes({ audit }: { audit: Admin<'adminAudits'> }) {
  const { db } = useAdmin()
  const [goals, setGoals] = useState<Tick[]>(audit.goals), [reflection, setReflection] = useState(audit.reflection), [error, setError] = useState(''), [saved, setSaved] = useState('')
  return (
    <section className="la-card">
      <h2>Goals and reflections</h2>
      <Ticks legend="Administrative goals for the year ahead" value={goals} onChange={setGoals} placeholder="Add a goal" />
      <Area label="Reflection" value={reflection} onChange={setReflection} privacy />
      <Problem error={error} />
      {saved && <p role="status" className="la-saved">{saved}</p>}
      <button type="button" onClick={async () => { setError(''); try { await save(db, 'adminAudits', { goals, reflection }, audit, 'Notes edited'); setSaved('Saved') } catch (e) { setError(message(e)) } }}>Save goals and reflection</button>
    </section>
  )
}

export function Search() {
  const { db } = useAdmin()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const rows = useLiveQuery(() => search(db, q), [db, q])
  return (
    <div className="la-search">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>Search</h1></div></header>
      <div className="la-filters" role="search"><Text label="Search Life Admin" value={q} onChange={(v) => setParams(v ? { q: v } : {}, { replace: true })} placeholder="Names, issuers, brands, organizations…" /></div>
      <p className="la-note">Searches names, issuers, brands, organizations and handbook text. Storage locations, masked references and notes are not searchable.</p>
      {!q ? null : !rows ? <p role="status">Searching…</p> : rows.length ? <ul className="la-list">{rows.map(({ key, row }) => <li key={key + row.id}><Link to={href(slugOf(key) + '/' + row.id)}><small>{collections[slugOf(key)].one}</small><strong>{label(key, row)}</strong></Link></li>)}</ul> : <Empty>Nothing matches.</Empty>}
    </div>
  )
}
