import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Row } from '../../core/database'
import { newId } from '../../core/identity'
import { sortKey, weigh, achievementCategories, credentialStatuses, experienceTypes, goalStatuses, hallKinds, journalKinds, opportunityStatuses, resumeSections, roleChanges, storyCategories, structures, type CareerKey, careerRefTables } from '../../core/career-schema'
import { achievementPage, collections, compensation, dateOf, label, remove, save, Conflict, type Career, type Slug } from './repository'
import { link, save as saveCircle, sharedWith } from '../circle/repository'
import { Area, CareerPick, Empty, Flag, href, List as Words, message, Metrics, Pick, Problem, Refs, Section, Text, useCareer, When } from './ui'
import { liveParams } from '../../core/live-params'

const size = 24
const blank: { [K in CareerKey]: () => Record<string, unknown> } = {
  careerExperiences: () => ({ type: 'Employment', organization: '', roles: [{ id: newId(), title: '', team: '', change: 'Started', start: '', end: '', responsibilities: '' }] }),
  careerAchievements: () => ({ title: '', category: 'Technical contribution', structure: 'STAR' }),
  careerProjects: () => ({ title: '' }),
  careerCredentials: () => ({ name: '' }),
  careerGoals: () => ({ title: '' }),
  careerOpportunities: () => ({ organization: '', role: '' }),
  careerDecisions: () => ({ title: '', alternatives: [{ id: newId(), name: 'Option A', notes: '' }, { id: newId(), name: 'Option B', notes: '' }], criteria: [] }),
  careerReviews: () => ({ kind: 'Performance review', title: '' }),
  careerResumes: () => ({ title: '', order: [...resumeSections] }),
  careerStories: () => ({ title: '', structure: 'STAR' }),
  careerJournal: () => ({ kind: 'Reflection', title: '' }),
}

/** Paginated collection with search and filters. Brag Book searches use the term index. */
export function Collection({ slug }: { slug: Slug }) {
  const { db, layout } = useCareer()
  const { key, label: title, one } = collections[slug]
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '', category = params.get('category') ?? '', drafts = params.get('drafts') === '1', from = params.get('from') ?? '', to = params.get('to') ?? ''
  const page = Number(params.get('page') ?? 0)
  const update = (patch: Record<string, string>) => setParams(() => { const p = liveParams(); for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k); if (!('page' in patch)) p.delete('page'); return p }, { replace: true })
  const result = useLiveQuery(async () => {
    if (key === 'careerAchievements' && !from && !to) return achievementPage(db, { q, category, drafts, offset: page * size, size })
    const t = db.rows(key)
    const needle = q.trim().toLowerCase()
    const rows = await t.orderBy('updated').reverse().filter((r) => {
      const d = dateOf(key, r as Career)
      return (!needle || JSON.stringify(r).toLowerCase().includes(needle)) &&
        (!category || (r as Record<string, unknown>).category === category || (r as Record<string, unknown>).status === category || (r as Record<string, unknown>).kind === category || (r as Record<string, unknown>).type === category) &&
        (!drafts || (r as { draft?: boolean }).draft === true) && (!from || (!!d && sortKey(d) >= from)) && (!to || (!!d && sortKey(d) <= to))
    }).offset(page * size).limit(size + 1).toArray()
    return { rows: rows.slice(0, size), more: rows.length > size }
  }, [db, key, q, category, drafts, page, from, to])
  const filterOptions: readonly string[] = key === 'careerAchievements' ? achievementCategories : key === 'careerOpportunities' ? opportunityStatuses : key === 'careerGoals' ? goalStatuses : key === 'careerCredentials' ? credentialStatuses : key === 'careerExperiences' ? experienceTypes : key === 'careerJournal' ? journalKinds : key === 'careerReviews' ? ['Performance review', 'Promotion portfolio'] : []
  return (
    <div className="cc-collection">
      <header className="cc-head">
        <div><p className="cc-kicker">{layout === 'Archive' ? 'Catalogue' : 'Career Chronicle'}</p><h1>{title}</h1></div>
        <Link className="cc-primary" to={href(slug + '/new')}>＋ New {one}</Link>
      </header>
      {slug === 'achievements' && <p className="cc-lede">Record wins while they are fresh. Drafts are welcome; enrich them before reviews, promotions and interviews.</p>}
      <div className="cc-filters" role="search">
        <input aria-label={'Search ' + title} placeholder="Search" value={q} onChange={(e) => update({ q: e.target.value })} />
        {!!filterOptions.length && <select aria-label="Filter" value={category} onChange={(e) => update({ category: e.target.value })}><option value="">All</option>{filterOptions.map((o) => <option key={o}>{o}</option>)}</select>}
        <label>From<input type="date" value={from} onChange={(e) => update({ from: e.target.value })} /></label>
        <label>Through<input type="date" value={to} onChange={(e) => update({ to: e.target.value })} /></label>
        {key === 'careerAchievements' && <label className="cc-check"><input type="checkbox" checked={drafts} onChange={(e) => update({ drafts: e.target.checked ? '1' : '' })} /> Drafts to enrich</label>}
        {key === 'careerAchievements' && <Link to={href('print/brag?' + new URLSearchParams({ from, to }).toString())}>Print Brag Book</Link>}
      </div>
      {!result ? <p role="status">Opening the archive…</p> : !result.rows.length ? <Empty>{q || category || from || to || drafts ? 'Nothing matches these filters.' : 'Nothing recorded here yet.'}</Empty> : (
        <ul className={'cc-list' + (layout === 'Compact' ? ' cc-dense' : '')}>
          {result.rows.map((r) => {
            const row = r as Career, rec = r as Record<string, unknown>
            return (
              <li key={row.id} className={rec.archived ? 'cc-archived' : ''}>
                <Link to={href(slug + '/' + row.id)}>
                  <small>{[dateOf(key, row) || 'Undated', rec.category ?? rec.status ?? rec.kind ?? rec.type, rec.draft ? 'Draft' : '', rec.archived ? 'Archived' : ''].filter(Boolean).join(' · ')}</small>
                  <strong>{label(key, row)}</strong>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <nav className="cc-pager" aria-label="Pages">
        {page > 0 && <button type="button" onClick={() => update({ page: String(page - 1) })}>Newer</button>}
        {result?.more && <button type="button" onClick={() => update({ page: String(page + 1) })}>Older</button>}
      </nav>
    </div>
  )
}

/** Records that show the cross-world Connections panel (Phase 6B). */
const connected = new Set<string>(['careerProjects', 'careerAchievements', 'careerExperiences', 'careerCredentials', 'careerGoals', 'careerStories'])
export function Record({ slug, id }: { slug: Slug; id: string }) {
  const { db } = useCareer()
  const key = collections[slug].key
  // Results carry the ID they were read for: a live query briefly returns the previous route's result.
  const result = useLiveQuery(async () => ({ id, row: id === 'new' ? null : ((await db.rows(key).get(id)) ?? (false as const)) }), [db, key, id])
  const stored = result?.id === id ? result.row : undefined
  if (stored === undefined) return <p role="status">Opening…</p>
  if (stored === false) return <><h1>Record unavailable</h1><Link to={href(slug)}>Back to {collections[slug].label}</Link></>
  return (
    <>
      <Editor key={slug + id} slug={slug} row={stored ?? undefined} />
      {stored && connected.has(key) && <ConnectionsPanel table={key} id={(stored as { id: string }).id} />}
    </>
  )
}

function Editor({ slug, row: opened }: { slug: Slug; row?: Career }) {
  // The version being edited. Saving against it detects changes made in another tab.
  const [row, setRow] = useState(opened)
  const { db } = useCareer()
  const go = useNavigate()
  const [params] = useSearchParams()
  const { key, one } = collections[slug]
  const [d, setD] = useState<Record<string, unknown>>(() => row ? structuredClone(row) as Record<string, unknown> : { ...blank[key](), ...(params.get('title') ? { title: params.get('title') } : {}), ...(params.get('achievement') ? { achievementId: params.get('achievement') } : {}) })
  const [error, setError] = useState('')
  const location = useLocation()
  const [saved, setSaved] = useState((location.state as { saved?: boolean } | null)?.saved ? 'Saved' : '')
  const [confirm, setConfirm] = useState(false)
  const s = (k: string) => (d[k] as string | undefined) ?? ''
  const b = (k: string) => Boolean(d[k])
  const a = <T,>(k: string) => (d[k] as T[] | undefined) ?? []
  const set = (k: string) => (v: unknown) => setD((x) => ({ ...x, [k]: v }))
  const one_ = (k: string) => ({ value: d[k] ? [String(d[k])] : [], onChange: (v: string[]) => set(k)(v[0]) })
  const many = (k: string) => ({ value: a<string>(k), onChange: set(k) as (v: string[]) => void, multi: true })
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const next = await save(db, key, d, row, row ? 'Edited' : 'Created')
      setRow(next)
      setD(structuredClone(next) as Record<string, unknown>)
      setSaved('Saved')
      if (!row) go(href(slug + '/' + next.id), { replace: true, state: { saved: true } })
    } catch (err) { setError(err instanceof Conflict ? err.message : message(err)) }
  }
  async function archive() {
    if (!row) return
    try { const next = await save(db, key, { archived: !(row as { archived: boolean }).archived }, row, (row as { archived: boolean }).archived ? 'Restored from archive' : 'Archived'); setRow(next); setD(structuredClone(next) as Record<string, unknown>) } catch (err) { setError(message(err)) }
  }
  const body = (() => {
    switch (key) {
      case 'careerExperiences': return <Experience d={d} s={s} b={b} set={set} />
      case 'careerAchievements': return <>
        <Text label="Achievement" required value={s('title')} onChange={set('title')} />
        <div className="cc-grid">
          <When label="Effective date" value={s('date')} onChange={set('date')} />
          <Pick label="Category" value={s('category') as never} options={achievementCategories} onChange={set('category')} />
          <Pick label="Structure" value={s('structure') as never} options={structures} onChange={set('structure')} />
          <Pick label="Hall of Achievements" value={s('hall') as never} options={hallKinds} onChange={set('hall')} />
        </div>
        <Flag label="Draft — enrich later" value={b('draft')} onChange={set('draft')} />
        <div className="cc-grid"><CareerPick table="careerExperiences" label="Role or organization" {...one_('experienceId')} /><CareerPick table="careerProjects" label="Project" {...one_('projectId')} /></div>
        {s('structure') === 'Free form' ? <Area label="What happened" rows={5} value={s('action')} onChange={set('action')} /> : <>
          <Area label={s('structure') === 'CAR' ? 'Challenge or context' : 'Situation'} value={s('situation')} onChange={set('situation')} />
          {s('structure') === 'STAR' && <Area label="Task or responsibility" value={s('task')} onChange={set('task')} />}
          <Area label="Action I took" value={s('action')} onChange={set('action')} />
        </>}
        <Area label="Result or outcome" value={s('result')} onChange={set('result')} />
        <Area label="Qualitative impact" value={s('qualitative')} onChange={set('qualitative')} />
        <Metrics value={a('metrics')} onChange={set('metrics')} />
        <div className="cc-grid"><Words label="Skills" value={a('skills')} onChange={set('skills')} /><Words label="Tags" value={a('tags')} onChange={set('tags')} /></div>
        <Area label="Evidence" hint="Public links or a note of where permitted evidence lives. Never paste confidential material." value={s('evidence')} onChange={set('evidence')} privacy />
        <Area label="Feedback and recognition" value={s('feedback')} onChange={set('feedback')} privacy />
        <Area label="Private reflection" value={s('reflection')} onChange={set('reflection')} privacy />
        <Refs value={a('refs')} onChange={set('refs')} tables={['skills', 'skillEvidence', 'brainEntries', 'lifeEntries', 'dreams', 'memories', 'problems', 'moneyJournal']} />
        {row && <p><Link to={href('stories/new?achievement=' + row.id + '&title=' + encodeURIComponent(s('title')))}>Turn into an interview story</Link> · <Link to={href('print/postcard/' + row.id)}>Milestone postcard</Link></p>}
      </>
      case 'careerProjects': return <>
        <Text label="Project name" required value={s('title')} onChange={set('title')} />
        <div className="cc-grid">
          <Pick label="Collaboration" value={s('collaboration') as never || 'Individual'} options={['Individual', 'Collaborative']} onChange={set('collaboration')} />
          <Pick label="Status" value={s('status') as never || 'Active'} options={['Idea', 'Active', 'Paused', 'Completed', 'Archived']} onChange={set('status')} />
          <When label="Started" value={s('start')} onChange={set('start')} /><When label="Completed" value={s('end')} onChange={set('end')} />
        </div>
        <CareerPick table="careerExperiences" label="Professional experience" {...one_('experienceId')} />
        <Area label="Description" value={s('description')} onChange={set('description')} />
        <Area label="My responsibilities" value={s('responsibilities')} onChange={set('responsibilities')} />
        <Area label="My individual contribution" value={s('contribution')} onChange={set('contribution')} hint="What you personally did." />
        {s('collaboration') === 'Collaborative' && <Area label="Team outcome" value={s('teamOutcome')} onChange={set('teamOutcome')} hint="What the team achieved together." />}
        <div className="cc-grid"><Words label="Skills" value={a('skills')} onChange={set('skills')} /><Words label="Technologies and tools" value={a('tools')} onChange={set('tools')} /></div>
        <Area label="Challenges" value={s('challenges')} onChange={set('challenges')} /><Area label="Outcomes" value={s('outcomes')} onChange={set('outcomes')} /><Area label="Lessons" value={s('lessons')} onChange={set('lessons')} />
        <Metrics value={a('metrics')} onChange={set('metrics')} />
        <Words label="Public links" hint="Public repositories or portfolio pages only." value={a('links')} onChange={set('links')} />
        <Area label="Private reflection" value={s('reflection')} onChange={set('reflection')} privacy />
        <Refs value={a('refs')} onChange={set('refs')} tables={['creativeProjects', 'skills', 'expeditions', 'memories', 'photoCollections', 'brainEntries', 'problems']} />
      </>
      case 'careerCredentials': return <>
        <Text label="Credential" required value={s('name')} onChange={set('name')} />
        <div className="cc-grid">
          <Text label="Issuing organization" value={s('issuer')} onChange={set('issuer')} />
          <Pick label="Type" value={s('type') as never || 'Certification'} options={['Certification', 'License', 'Degree', 'Course', 'Membership', 'Other']} onChange={set('type')} />
          <Pick label="Status" value={s('status') as never || 'Earned'} options={credentialStatuses} onChange={set('status')} />
          <When label="Issued" value={s('issued')} onChange={set('issued')} /><When exact label="Expires" value={s('expires')} onChange={set('expires')} />
        </div>
        <Text label="Public verification link" type="url" value={s('verification')} onChange={set('verification')} hint="Never store credential numbers or passwords." />
        <Words label="Related skills" value={a('skills')} onChange={set('skills')} />
        <Area label="Renewal plan" value={s('renewal')} onChange={set('renewal')} />
        <Flag label="Show the expiry date in Life Calendar" value={b('calendar')} onChange={set('calendar')} />
        <Area label="Private reflection" value={s('reflection')} onChange={set('reflection')} privacy />
      </>
      case 'careerGoals': return <Goal d={d} s={s} a={a} set={set} many={many} />
      case 'careerOpportunities': return <Opportunity d={d} s={s} b={b} a={a} set={set} one_={one_} many={many} />
      case 'careerDecisions': return <Decision d={d} s={s} a={a} set={set} one_={one_} />
      case 'careerReviews': return <Review d={d} s={s} a={a} set={set} row={row} />
      case 'careerResumes': return <Resume d={d} s={s} b={b} a={a} set={set} many={many} row={row} />
      case 'careerStories': return <Story d={d} s={s} a={a} set={set} one_={one_} />
      case 'careerJournal': return <>
        <div className="cc-grid"><Pick label="Kind" value={s('kind') as never} options={journalKinds} onChange={set('kind')} /><When label="Date" value={s('date')} onChange={set('date')} /></div>
        <Text label={s('kind') === 'Person' ? 'Name or how you remember them' : 'Title'} required value={s('title')} onChange={set('title')} />
        {s('kind') === 'Person' && <><Pick label="Relationship" value={s('relationship') as never} options={['', 'Mentor', 'Manager', 'Colleague', 'Collaborator', 'Mentee', 'Other']} onChange={set('relationship')} /><p className="cc-note">Keep only role context and what you learned. No contact details or personal information about others.</p></>}
        {s('kind') === 'Person' && row && <InnerCircle entry={row} name={s('title')} />}
        <CareerPick table="careerExperiences" label="Experience" {...one_('experienceId')} />
        <Area label={s('kind') === 'Person' ? 'Role context and lessons' : 'Writing'} rows={8} value={s('body')} onChange={set('body')} privacy />
        <Flag label="Include in retrospective exports (Wrapped, autobiography)" value={b('includeInExports')} onChange={set('includeInExports')} />
        <Refs value={a('refs')} onChange={set('refs')} tables={['brainEntries', 'lifeEntries', 'envelopes', 'memories', 'calendarEvents', 'arcs']} />
      </>
    }
  })()
  return (
    <form className="cc-editor" onSubmit={submit} aria-label={(row ? 'Edit ' : 'New ') + one}>
      <header className="cc-head">
        <div><p className="cc-kicker"><Link to={href(slug)}>{collections[slug].label}</Link></p><h1>{row ? label(key, row) : 'New ' + one}</h1></div>
        <button className="cc-primary">Save {one}</button>
      </header>
      <details className="cc-warning"><summary>Keep this archive personal and permitted</summary>Do not store proprietary source code, internal datasets, customer or client information, confidential financials, restricted research, credentials, security-sensitive architecture, non-public employer documents or anything your employment agreement prohibits. Write sanitized personal reflections and keep only public evidence. This browser storage is not encrypted and is not an enterprise vault.</details>
      {body}
      <Problem error={error} />
      {saved && <p role="status" className="cc-saved">{saved}</p>}
      <footer className="cc-actions">
        <button className="cc-primary">Save {one}</button>
        {row && <button type="button" onClick={archive}>{(row as { archived: boolean }).archived ? 'Restore from archive' : 'Archive'}</button>}
        {row && (confirm ? <button type="button" className="cc-danger" onClick={async () => { await remove(db, key, row.id); go(href(slug)) }}>Confirm permanent deletion</button> : <button type="button" onClick={() => setConfirm(true)}>Delete…</button>)}
      </footer>
      {row && (row as { history: { at: string; note: string }[] }).history.length > 0 && (
        <details className="cc-history"><summary>Earlier versions ({(row as { history: unknown[] }).history.length})</summary>
          <ol>{[...(row as { history: { at: string; note: string; data: string }[] }).history].reverse().map((h) => <li key={h.at}><time>{h.at.slice(0, 16).replace('T', ' ')}</time> · {h.note} · {label(key, JSON.parse(h.data))}</li>)}</ol>
        </details>
      )}
    </form>
  )
}

type P = { d: Record<string, unknown>; s: (k: string) => string; set: (k: string) => (v: unknown) => void; b?: (k: string) => boolean; a?: <T>(k: string) => T[] }
type Role = Row<'careerExperiences'>['roles'][number]
function Experience({ d, s, b, set }: P & { b: (k: string) => boolean }) {
  const roles = (d.roles as Role[] | undefined) ?? []
  const { db } = useCareer()
  const refs = (d.refs as { table: string; id: string }[] | undefined) ?? []
  const [show, setShow] = useState(false)
  const comp = useLiveQuery(() => (show ? compensation(db, refs.filter((r) => r.table === 'moneyCompensation').map((r) => r.id)) : Promise.resolve([])), [db, show, JSON.stringify(refs)])
  const role = (i: number, patch: Partial<Role>) => set('roles')(roles.map((r, j) => (i === j ? { ...r, ...patch } : r)))
  return <>
    <div className="cc-grid">
      <Text label="Organization" required value={s('organization')} onChange={set('organization')} />
      <Pick label="Experience type" value={s('type') as never} options={experienceTypes} onChange={set('type')} />
      {s('type') === 'Other' && <Text label="Describe the type" value={s('customType')} onChange={set('customType')} />}
      <Text label="Location" value={s('location')} onChange={set('location')} />
      <Pick label="Work mode" value={s('workMode') as never} options={['', 'On-site', 'Remote', 'Hybrid']} onChange={set('workMode')} />
      <When label="Started" value={s('start')} onChange={set('start')} /><When label="Ended" value={s('end')} onChange={set('end')} />
    </div>
    <Flag label="Dates are approximate" value={b('approximate')} onChange={set('approximate')} />
    <Flag label="This is current" value={b('current')} onChange={set('current')} />
    <fieldset className="cc-rows">
      <legend>Role periods <small>a promotion adds a new period; earlier titles are kept</small></legend>
      {roles.map((r, i) => (
        <div key={r.id} className="cc-grid cc-role">
          <Text label={'Role ' + (i + 1)} value={r.title} onChange={(v) => role(i, { title: v })} />
          <Text label="Team or department" value={r.team} onChange={(v) => role(i, { team: v })} />
          <Pick label="Change" value={r.change} options={roleChanges} onChange={(v) => role(i, { change: v })} />
          <When label="From" value={r.start} onChange={(v) => role(i, { start: v })} /><When label="Until" value={r.end} onChange={(v) => role(i, { end: v })} />
          <Area label="Responsibilities in this role" value={r.responsibilities} onChange={(v) => role(i, { responsibilities: v })} />
        </div>
      ))}
      <button type="button" onClick={() => set('roles')([...roles, { id: newId(), title: '', team: roles[roles.length - 1]?.team ?? '', change: roles.length ? 'Promotion' : 'Started', start: '', end: '', responsibilities: '' }])}>＋ Add a role period (promotion or move)</button>
    </fieldset>
    <Area label="Responsibilities" value={s('responsibilities')} onChange={set('responsibilities')} />
    <Words label="Skills" value={(d.skills as string[]) ?? []} onChange={set('skills')} />
    <Area label="Shareable summary" hint="Used in résumés and the autobiography." value={s('shareable')} onChange={set('shareable')} />
    <Area label="Private reflection" value={s('reflection')} onChange={set('reflection')} privacy />
    <Refs value={refs as never} onChange={set('refs')} tables={['moneyCompensation', 'lifeEntries', 'memories', 'photoCollections', 'arcs', 'brainEntries', 'skills']} />
    <Section title="Compensation from MoneyOS" more={<button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show linked compensation'}</button>}>
      <p className="cc-note">MoneyOS is the only record of compensation. Link a MoneyOS compensation entry above; nothing financial is copied here and none of it appears in résumés or shared documents.</p>
      {show && (comp?.length ? <ul>{comp.map(({ record: c, received }) => <li key={c.id}><Link to={'/atlas/money/salary/' + c.id}>{[c.role, c.employer].filter(Boolean).join(' · ')}</Link> · {c.status === 'Offer' ? 'Offered (not income)' : c.status === 'Accepted' ? 'Accepted, not yet received' : c.status} · from {c.effective} · {received} posted salary transactions in the ledger</li>)}</ul> : <Empty>No MoneyOS compensation linked.</Empty>)}
    </Section>
  </>
}

function Goal({ s, a, set, many }: P & { a: <T>(k: string) => T[]; many: (k: string) => { value: string[]; onChange: (v: string[]) => void; multi: boolean } }) {
  type M = { id: string; title: string; done: boolean; date: string }
  const ms = a<M>('milestones')
  return <>
    <Text label="Goal" required value={s('title')} onChange={set('title')} />
    <div className="cc-grid"><Pick label="Status" value={(s('status') || 'Active') as never} options={goalStatuses} onChange={set('status')} /><When label="Target (optional)" value={s('target')} onChange={set('target')} /></div>
    <p className="cc-note">Goals may change. Changing course or setting a goal aside is part of the record, not a failure.</p>
    <Area label="Motivation" value={s('motivation')} onChange={set('motivation')} />
    <fieldset className="cc-rows"><legend>Milestones</legend>
      {ms.map((m, i) => <div key={m.id} className="cc-row"><input type="checkbox" aria-label={'Done: ' + m.title} checked={m.done} onChange={(e) => set('milestones')(ms.map((x, j) => (i === j ? { ...x, done: e.target.checked } : x)))} /><input aria-label="Milestone" value={m.title} onChange={(e) => set('milestones')(ms.map((x, j) => (i === j ? { ...x, title: e.target.value } : x)))} /><input aria-label="Milestone date" placeholder="YYYY-MM" value={m.date} onChange={(e) => set('milestones')(ms.map((x, j) => (i === j ? { ...x, date: e.target.value } : x)))} /></div>)}
      <button type="button" onClick={() => set('milestones')([...ms, { id: newId(), title: 'Milestone', done: false, date: '' }])}>＋ Add milestone</button>
    </fieldset>
    <Words label="Related skills" value={a('skills')} onChange={set('skills')} />
    <CareerPick table="careerProjects" label="Related projects" {...many('projectIds')} />
    <CareerPick table="careerAchievements" label="Evidence of progress" {...many('evidenceIds')} />
    <Refs value={a('refs')} onChange={set('refs')} tables={['skills', 'expeditions', 'skillEvidence', 'dreams', 'arcs', 'books']} />
    <Area label="Reflection" value={s('reflection')} onChange={set('reflection')} privacy />
  </>
}

function Opportunity({ s, b, a, set, one_, many }: P & { b: (k: string) => boolean; a: <T>(k: string) => T[]; one_: (k: string) => { value: string[]; onChange: (v: string[]) => void }; many: (k: string) => { value: string[]; onChange: (v: string[]) => void; multi: boolean } }) {
  type St = { id: string; name: string; date: string; outcome: 'Upcoming' | 'Done' | 'Passed' | 'Not progressed' | 'Cancelled'; notes: string }
  const stages = a<St>('stages')
  const { db } = useCareer()
  const offers = useLiveQuery(() => db.rows('moneyCompensation').toArray(), [db])
  const st = (i: number, patch: Partial<St>) => set('stages')(stages.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  return <>
    <div className="cc-grid">
      <Text label="Organization" required value={s('organization')} onChange={set('organization')} />
      <Text label="Role" required value={s('role')} onChange={set('role')} />
      <Text label="Source" value={s('source')} onChange={set('source')} />
      <When label="Applied" value={s('applied')} onChange={set('applied')} />
      <Text label="Location" value={s('location')} onChange={set('location')} />
      <Pick label="Status" value={(s('status') || 'Considering') as never} options={opportunityStatuses} onChange={set('status')} />
      <When exact label="Follow up on" value={s('followUp')} onChange={set('followUp')} />
    </div>
    <Flag label="Historical application (past, not current)" value={b('historical')} onChange={set('historical')} />
    <fieldset className="cc-rows"><legend>Interview stages <small>name them as your process does</small></legend>
      {stages.map((x, i) => <div key={x.id} className="cc-grid"><Text label="Stage" value={x.name} onChange={(v) => st(i, { name: v })} /><Text label="Date" type="date" value={x.date} onChange={(v) => st(i, { date: v })} /><Pick label="Outcome" value={x.outcome} options={['Upcoming', 'Done', 'Passed', 'Not progressed', 'Cancelled']} onChange={(v) => st(i, { outcome: v })} /><Text label="Notes" value={x.notes} onChange={(v) => st(i, { notes: v })} /><button type="button" onClick={() => set('stages')(stages.filter((_, j) => j !== i))}>Remove stage</button></div>)}
      <button type="button" onClick={() => set('stages')([...stages, { id: newId(), name: ['Application', 'Recruiter screen', 'Technical interview', 'Final round', 'Offer'][Math.min(stages.length, 4)], date: '', outcome: 'Upcoming', notes: '' }])}>＋ Add stage</button>
    </fieldset>
    <Area label="Preparation notes" value={s('preparation')} onChange={set('preparation')} />
    <fieldset className="cc-pick"><legend>Offer</legend>
      <label className="cc-field">MoneyOS compensation record<select value={(one_('compensationId').value[0]) ?? ''} onChange={(e) => set('compensationId')(e.target.value || undefined)}><option value="">None linked</option>{offers?.map((o) => <option key={o.id} value={o.id}>{[o.role, o.employer, o.status].filter(Boolean).join(' · ')}</option>)}</select><small>Record structured offers in MoneyOS → Salary Journey with status Offer. An offer is not received income.</small></label>
      <Area label="Offer estimate (not income)" value={s('offerEstimate')} onChange={set('offerEstimate')} privacy />
    </fieldset>
    <div className="cc-grid"><Text label="Decision" value={s('decision')} onChange={set('decision')} /></div>
    <Area label="Decision rationale" value={s('rationale')} onChange={set('rationale')} />
    <CareerPick table="careerStories" label="Interview stories to prepare" {...many('storyIds')} />
    <CareerPick table="careerProjects" label="Projects to discuss" {...many('projectIds')} />
    <Area label="Reflection" value={s('reflection')} onChange={set('reflection')} privacy />
  </>
}

function Decision({ s, a, set }: P & { a: <T>(k: string) => T[]; one_: (k: string) => { value: string[]; onChange: (v: string[]) => void } }) {
  type Alt = { id: string; name: string; notes: string; opportunityId?: string }
  type Crit = { id: string; name: string; weight: number; mustHave: boolean }
  type Sc = { alternative: string; criterion: string; score: number }
  const alts = a<Alt>('alternatives'), crits = a<Crit>('criteria'), scores = a<Sc>('scores')
  const { db } = useCareer()
  const brain = useLiveQuery(() => db.rows('brainEntries').where('updated').above('').reverse().filter((r) => r.kind === 'Decision').limit(50).toArray(), [db])
  const score = (alt: string, crit: string) => scores.find((x) => x.alternative === alt && x.criterion === crit)?.score
  const setScore = (alt: string, crit: string, v: string) => set('scores')([...scores.filter((x) => !(x.alternative === alt && x.criterion === crit)), ...(v === '' ? [] : [{ alternative: alt, criterion: crit, score: Math.max(0, Math.min(10, Math.round(Number(v)))) }])])
  const templates: Record<string, string[]> = { 'Job offers': ['Learning and growth', 'Team and manager', 'Compensation', 'Location and flexibility', 'Mission'], Promotion: ['Scope', 'Readiness', 'Wellbeing', 'Long-term direction'], 'Career change': ['Interest', 'Transferable skills', 'Financial runway', 'Market demand'], 'Professional education': ['Relevance', 'Time cost', 'Financial cost', 'Credential value'] }
  const result = weigh({ alternatives: alts as never, criteria: crits as never, scores: scores as never })
  const original = s('original')
  return <>
    <Text label="Decision" required value={s('title')} onChange={set('title')} />
    <div className="cc-grid">
      <Pick label="Template" value={(s('template') || 'Custom') as never} options={['Custom', 'Job offers', 'Promotion', 'Career change', 'Professional education']} onChange={(v) => { set('template')(v); if (templates[v] && !crits.length) set('criteria')(templates[v].map((name) => ({ id: newId(), name, weight: 5, mustHave: false }))) }} />
      <label className="cc-field">Second Brain decision record<select value={s('brainId')} onChange={(e) => set('brainId')(e.target.value || undefined)}><option value="">None</option>{brain?.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select><small>Link instead of keeping a separate decision history.</small></label>
    </div>
    <fieldset className="cc-rows"><legend>Alternatives</legend>
      {alts.map((x, i) => <div key={x.id} className="cc-row"><input aria-label={'Alternative ' + (i + 1)} value={x.name} onChange={(e) => set('alternatives')(alts.map((y, j) => (i === j ? { ...y, name: e.target.value } : y)))} />{alts.length > 1 && <button type="button" onClick={() => { set('alternatives')(alts.filter((_, j) => j !== i)); set('scores')(scores.filter((y) => y.alternative !== x.id)) }}>Remove</button>}</div>)}
      <button type="button" onClick={() => set('alternatives')([...alts, { id: newId(), name: 'Option ' + String.fromCharCode(65 + alts.length), notes: '' }])}>＋ Add alternative</button>
    </fieldset>
    <fieldset className="cc-rows"><legend>Criteria and weights <small>0–10</small></legend>
      {crits.map((c, i) => <div key={c.id} className="cc-row"><input aria-label={'Criterion ' + (i + 1)} value={c.name} onChange={(e) => set('criteria')(crits.map((y, j) => (i === j ? { ...y, name: e.target.value } : y)))} /><input aria-label={'Weight for ' + c.name} type="number" min={0} max={10} value={c.weight} onChange={(e) => set('criteria')(crits.map((y, j) => (i === j ? { ...y, weight: Math.max(0, Math.min(10, Math.round(Number(e.target.value) || 0))) } : y)))} /><label className="cc-check"><input type="checkbox" checked={c.mustHave} onChange={(e) => set('criteria')(crits.map((y, j) => (i === j ? { ...y, mustHave: e.target.checked } : y)))} /> Non-negotiable</label><button type="button" onClick={() => { set('criteria')(crits.filter((_, j) => j !== i)); set('scores')(scores.filter((y) => y.criterion !== c.id)) }}>Remove</button></div>)}
      <button type="button" onClick={() => set('criteria')([...crits, { id: newId(), name: 'Criterion', weight: 5, mustHave: false }])}>＋ Add criterion</button>
    </fieldset>
    {!!crits.length && <table className="cc-matrix"><caption>Manual scores (0–10)</caption><thead><tr><th>Criterion · weight</th>{alts.map((x) => <th key={x.id}>{x.name}</th>)}</tr></thead><tbody>
      {crits.map((c) => <tr key={c.id}><th>{c.name} · {c.weight}{c.mustHave ? ' · must have' : ''}</th>{alts.map((x) => <td key={x.id}><input type="number" min={0} max={10} aria-label={'Score ' + x.name + ' on ' + c.name} value={score(x.id, c.id) ?? ''} onChange={(e) => setScore(x.id, c.id, e.target.value)} /></td>)}</tr>)}
      <tr><th>Weighted score</th>{result.map((r) => <td key={r.id} data-testid={'weighted-' + r.name}><strong>{r.score.toFixed(2)}</strong>{r.missing ? <small> · {r.missing} unscored</small> : null}{r.failing.length ? <small className="cc-flag"> · fails {r.failing.join(', ')}</small> : null}</td>)}</tr>
    </tbody></table>}
    <p className="cc-note">The weighted score summarises your own inputs. It is decision support, not a recommendation.</p>
    <Area label="Qualitative considerations" value={s('considerations')} onChange={set('considerations')} />
    <Area label="Uncertainties" value={s('uncertainties')} onChange={set('uncertainties')} />
    <Area label="Risks" value={s('risks')} onChange={set('risks')} />
    <div className="cc-grid"><When exact label="Decided on" value={s('decided')} onChange={set('decided')} /><label className="cc-field">Chosen alternative<select value={s('chosen')} onChange={(e) => set('chosen')(e.target.value)}><option value="">Not decided</option>{alts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
    <Area label="Final reasoning" value={s('reasoning')} onChange={set('reasoning')} />
    {original && <details className="cc-history"><summary>Original assumptions, frozen on {JSON.parse(original).frozen}</summary><pre>{JSON.stringify(weigh(JSON.parse(original)).map((r) => [r.name, r.score]), null, 1)}</pre></details>}
    <Area label="Looking back (later reflection)" value={s('later')} onChange={set('later')} privacy />
  </>
}

function Review({ s, a, set, row }: P & { a: <T>(k: string) => T[]; row?: Career }) {
  type Sec = { id: string; heading: string; theme: 'Competency' | 'Responsibility' | 'Technical impact' | 'Leadership' | 'Collaboration' | 'Other'; achievementIds: string[]; projectIds: string[]; note: string }
  const secs = a<Sec>('sections')
  const sec = (i: number, patch: Partial<Sec>) => set('sections')(secs.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  return <>
    <div className="cc-grid">
      <Pick label="Kind" value={(s('kind') || 'Performance review') as never} options={['Performance review', 'Promotion portfolio']} onChange={set('kind')} />
      <Text label="Title" required value={s('title')} onChange={set('title')} />
      <When label="Period from" value={s('start')} onChange={set('start')} /><When label="Period to" value={s('end')} onChange={set('end')} /><When exact label="Review or discussion date" value={s('date')} onChange={set('date')} />
    </div>
    <p className="cc-note">Prepare from your own records. Do not upload confidential employer review documents or internal ratings.</p>
    <Area label="Self-assessment" rows={5} value={s('selfAssessment')} onChange={set('selfAssessment')} />
    <Area label="Goals" value={s('goals')} onChange={set('goals')} />
    <Area label="Development areas" value={s('development')} onChange={set('development')} />
    <Area label="Feedback summary" value={s('feedback')} onChange={set('feedback')} />
    <Area label="Follow-up commitments" value={s('commitments')} onChange={set('commitments')} />
    <fieldset className="cc-rows"><legend>Evidence sections <small>organized by competency, responsibility, impact, leadership or collaboration</small></legend>
      {secs.map((x, i) => <div key={x.id} className="cc-section">
        <div className="cc-grid"><Text label="Heading" value={x.heading} onChange={(v) => sec(i, { heading: v })} /><Pick label="Theme" value={x.theme} options={['Competency', 'Responsibility', 'Technical impact', 'Leadership', 'Collaboration', 'Other']} onChange={(v) => sec(i, { theme: v })} /></div>
        <CareerPick table="careerAchievements" label={'Achievements for ' + (x.heading || 'section')} value={x.achievementIds} onChange={(v) => sec(i, { achievementIds: v })} multi />
        <CareerPick table="careerProjects" label={'Projects for ' + (x.heading || 'section')} value={x.projectIds} onChange={(v) => sec(i, { projectIds: v })} multi />
        <Area label="Narrative" value={x.note} onChange={(v) => sec(i, { note: v })} />
        <button type="button" onClick={() => set('sections')(secs.filter((_, j) => j !== i))}>Remove section</button>
      </div>)}
      <button type="button" onClick={() => set('sections')([...secs, { id: newId(), heading: ['Technical impact', 'Leadership', 'Collaboration', 'Ownership'][secs.length % 4], theme: (['Technical impact', 'Leadership', 'Collaboration', 'Competency'] as const)[secs.length % 4], achievementIds: [], projectIds: [], note: '' }])}>＋ Add evidence section</button>
    </fieldset>
    <Area label="Private reflection" value={s('reflection')} onChange={set('reflection')} privacy />
    {row && <p><Link to={href('print/review/' + row.id)}>Open printable {s('kind') === 'Promotion portfolio' ? 'promotion portfolio' : 'self-review'}</Link></p>}
  </>
}

function Resume({ s, b, a, set, many, row, d }: P & { b: (k: string) => boolean; a: <T>(k: string) => T[]; many: (k: string) => { value: string[]; onChange: (v: string[]) => void; multi: boolean }; row?: Career }) {
  const order = a<(typeof resumeSections)[number]>('order')
  const wording = (d.wording as Record<string, string> | undefined) ?? {}
  const { db } = useCareer()
  const selected = [...a<string>('experienceIds'), ...a<string>('achievementIds'), ...a<string>('projectIds')]
  const sources = useLiveQuery(async () => {
    const [e, x, p] = await Promise.all([db.rows('careerExperiences').bulkGet(a<string>('experienceIds')), db.rows('careerAchievements').bulkGet(a<string>('achievementIds')), db.rows('careerProjects').bulkGet(a<string>('projectIds'))])
    return [...e.flatMap((r) => (r ? [{ id: r.id, label: label('careerExperiences', r), original: r.shareable }] : [])), ...x.flatMap((r) => (r ? [{ id: r.id, label: r.title, original: [r.title, r.result].filter(Boolean).join(': ') }] : [])), ...p.flatMap((r) => (r ? [{ id: r.id, label: r.title, original: r.contribution || r.description }] : []))]
  }, [db, selected.join()])
  const move = (i: number, by: number) => { const next = [...order]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x); set('order')(next) }
  return <>
    <div className="cc-grid">
      <Text label="Résumé name" required value={s('title')} onChange={set('title')} />
      <Text label="Target role or purpose" value={s('purpose')} onChange={set('purpose')} />
    </div>
    <Flag label="Master résumé (comprehensive)" value={b('master')} onChange={set('master')} />
    <div className="cc-grid">
      <Text label="Name on résumé" value={s('name')} onChange={set('name')} />
      <Text label="Headline" value={s('headline')} onChange={set('headline')} />
      <Text label="Public contact line" value={s('contact')} onChange={set('contact')} hint="Only what you choose to publish." />
    </div>
    <Area label="Summary" value={s('summary')} onChange={set('summary')} />
    <fieldset className="cc-rows"><legend>Section order</legend>
      <ol className="cc-order">{order.map((x, i) => <li key={x}>{x} {i > 0 && <button type="button" aria-label={'Move ' + x + ' up'} onClick={() => move(i, -1)}>↑</button>}{i < order.length - 1 && <button type="button" aria-label={'Move ' + x + ' down'} onClick={() => move(i, 1)}>↓</button>}<button type="button" aria-label={'Hide ' + x} onClick={() => set('order')(order.filter((y) => y !== x))}>Hide</button></li>)}</ol>
      {resumeSections.filter((x) => !order.includes(x)).map((x) => <button key={x} type="button" onClick={() => set('order')([...order, x])}>＋ Show {x}</button>)}
    </fieldset>
    <CareerPick table="careerExperiences" label="Experiences and education" {...many('experienceIds')} />
    <CareerPick table="careerAchievements" label="Achievements" {...many('achievementIds')} />
    <CareerPick table="careerProjects" label="Projects" {...many('projectIds')} />
    <CareerPick table="careerCredentials" label="Credentials" {...many('credentialIds')} />
    <Words label="Skills to list" value={a('skills')} onChange={set('skills')} hint="Only skills you genuinely have." />
    {!!sources?.length && <fieldset className="cc-rows"><legend>Presentation wording <small>changes only this résumé, never the source record</small></legend>
      {sources.map((x) => <Area key={x.id} label={x.label} hint={'Source: ' + (x.original || '—')} value={wording[x.id] ?? ''} onChange={(v) => set('wording')(Object.fromEntries(Object.entries({ ...wording, [x.id]: v }).filter(([, t]) => t.trim())))} />)}
    </fieldset>}
    <p className="cc-note">Single-column, selectable text. No hiring outcome or applicant-tracking compatibility is guaranteed. Private reflections, feedback and compensation are never included.</p>
    {row && <p><Link className="cc-primary" to={href('print/resume/' + row.id)}>Preview and print résumé</Link></p>}
  </>
}

function Story({ s, a, set, one_ }: P & { a: <T>(k: string) => T[]; one_: (k: string) => { value: string[]; onChange: (v: string[]) => void } }) {
  const { db } = useCareer()
  const achievementId = s('achievementId')
  const source = useLiveQuery(async () => (achievementId ? (await db.rows('careerAchievements').get(achievementId)) ?? null : null), [db, achievementId])
  const cats = a<(typeof storyCategories)[number]>('categories')
  return <>
    <Text label="Story title" required value={s('title')} onChange={set('title')} />
    <div className="cc-grid"><CareerPick table="careerAchievements" label="Based on achievement" {...one_('achievementId')} /><CareerPick table="careerExperiences" label="Or on an experience" {...one_('experienceId')} /><Pick label="Structure" value={(s('structure') || 'STAR') as never} options={['STAR', 'CAR']} onChange={set('structure')} /></div>
    {source && <Section title="From the Brag Book" more={<Link to={href('achievements/' + source.id)}>Edit the achievement</Link>}>
      <dl className="cc-star">{(s('structure') === 'CAR' ? [['Challenge', source.situation], ['Action', source.action], ['Result', source.result]] : [['Situation', source.situation], ['Task', source.task], ['Action', source.action], ['Result', source.result]]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>
      <p className="cc-note">The story references this achievement. Edits there appear here; nothing is duplicated.</p>
    </Section>}
    {achievementId && source === null && <p className="cc-alert">The linked achievement is unavailable.</p>}
    <fieldset className="cc-pick"><legend>Behavioural categories</legend>{storyCategories.map((c) => <label key={c} className="cc-check"><input type="checkbox" checked={cats.includes(c)} onChange={(e) => set('categories')(e.target.checked ? [...cats, c] : cats.filter((x) => x !== c))} /> {c}</label>)}</fieldset>
    <Words label="Competencies" value={a('competencies')} onChange={set('competencies')} />
    <Area label="Questions this answers" value={s('questions')} onChange={set('questions')} />
    <Area label="Concise version (about a minute)" value={s('concise')} onChange={set('concise')} />
    <Area label="Detailed version" rows={6} value={s('detailed')} onChange={set('detailed')} />
    <Area label="Practice notes" value={s('practice')} onChange={set('practice')} privacy />
    <Area label="Interview reflections" value={s('reflection')} onChange={set('reflection')} privacy />
  </>
}

/**
 * Inner Circle link for a Career Person entry. Linking is explicit: no colleague becomes an
 * Inner Circle person automatically, and the Career entry stays exactly as it is.
 */
function InnerCircle({ entry, name }: { entry: Career; name: string }) {
  const { db } = useCareer()
  const go = useNavigate()
  const [error, setError] = useState('')
  const people = useLiveQuery(() => sharedWith(db, 'careerJournal', entry.id), [db, entry.id])
  return (
    <div className="cc-note">
      {people?.length ? <>In Inner Circle: {people.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<Link to={'/atlas/circle/people/' + p.id}>{p.displayName}</Link></span>)}</> : <>Not in Inner Circle. <button type="button" className="cc-link" onClick={async () => {
        try { const p = await saveCircle(db, 'circlePeople', { displayName: name }); await link(db, [p.id], 'careerJournal', entry.id); go('/atlas/circle/people/' + p.id + '/edit') } catch (e) { setError(message(e)) }
      }}>Add {name || 'this person'} to Inner Circle</button></>}
      <Problem error={error} />
    </div>
  )
}

export const refTableList = careerRefTables
