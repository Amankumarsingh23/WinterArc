import { WorldMural } from '../../atlas/WorldMural'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { achievementCategories, sortKey } from '../../core/career-schema'
import { chronicle, collections, machine, momentCategories, save, wrapped, type Slug } from './repository'
import { Empty, href, message, Problem, Section, useCareer } from './ui'
import { liveParams } from '../../core/live-params'

/** The Career Study. Two directions compose the same records differently; Compact puts capture first. */
export function Study() {
  const { db, today, layout, demo } = useCareer()
  const data = useLiveQuery(async () => {
    const soon = new Date(Date.parse(today) + 90 * 86400000).toISOString().slice(0, 10)
    const [current, goals, recent, projects, credentials, reflections, opportunities, reviews, drafts, journalEvents] = await Promise.all([
      db.rows('careerExperiences').filter((e) => e.current && !e.archived).toArray(),
      db.rows('careerGoals').where('status').anyOf('Active', 'Exploring').limit(6).toArray(),
      db.rows('careerAchievements').orderBy('updated').reverse().limit(6).toArray(),
      db.rows('careerProjects').where('status').equals('Active').limit(6).toArray(),
      db.rows('careerCredentials').where('status').anyOf('Earned', 'In progress').reverse().limit(4).toArray(),
      db.rows('careerJournal').orderBy('updated').reverse().filter((j) => j.kind !== 'Person').limit(3).toArray(),
      db.rows('careerOpportunities').where('followUp').between(today, soon, true, true).toArray(),
      db.rows('careerReviews').where('date').between(today, soon, true, true).toArray(),
      db.rows('careerAchievements').where('terms').equals('__draft').count(),
      db.rows('careerJournal').where('date').between(today, soon + '￿', true, true).filter((j) => j.kind === 'Professional event').toArray(),
    ])
    const expiring = await db.rows('careerCredentials').where('expires').between(today, soon, true, true).toArray()
    const upcoming = [
      ...opportunities.map((o) => ({ date: o.followUp, title: 'Follow up · ' + o.role + ' · ' + o.organization, to: 'opportunities/' + o.id })),
      ...reviews.map((r) => ({ date: r.date, title: r.kind + ' · ' + r.title, to: 'reviews/' + r.id })),
      ...expiring.map((c) => ({ date: c.expires, title: 'Renewal · ' + c.name, to: 'credentials/' + c.id })),
      ...journalEvents.map((j) => ({ date: j.date, title: j.title, to: 'journal/' + j.id })),
    ].sort((a, b) => a.date.localeCompare(b.date))
    return { current, goals, recent, projects, credentials, reflections, upcoming, drafts }
  }, [db, today])
  const capture = <Capture />
  if (!data) return <p role="status">Opening the study…</p>
  const chapter = data.current.length ? data.current.map((e) => (e.roles[e.roles.length - 1]?.title ?? e.type) + ' at ' + e.organization).join(' · ') : 'No current role recorded'
  const cards = {
    roles: <Section key="roles" title="Active roles" more={<Link to={href('experiences')}>All experiences</Link>}>{data.current.length ? <ul>{data.current.map((e) => <li key={e.id}><Link to={href('experiences/' + e.id)}>{e.roles[e.roles.length - 1]?.title ?? e.type}</Link> · {e.organization}{e.roles[e.roles.length - 1]?.start ? ' · since ' + e.roles[e.roles.length - 1].start : ''}</li>)}</ul> : <Empty>Students, independents, people between roles and retirees are all welcome. <Link to={href('experiences/new')}>Record an experience</Link></Empty>}</Section>,
    recent: <Section key="recent" title="Recent achievements" more={<Link to={href('achievements')}>Brag Book</Link>}>{data.recent.length ? <ul>{data.recent.map((a) => <li key={a.id}><Link to={href('achievements/' + a.id)}>{a.title}</Link> <small>{[a.date, a.draft ? 'draft' : ''].filter(Boolean).join(' · ')}</small></li>)}</ul> : <Empty>Your first entry can be small.</Empty>}{data.drafts > 0 && <p><Link to={href('achievements?drafts=1')}>{data.drafts} draft{data.drafts === 1 ? '' : 's'} to enrich</Link></p>}</Section>,
    goals: <Section key="goals" title="Career goals" more={<Link to={href('goals')}>All goals</Link>}>{data.goals.length ? <ul>{data.goals.map((g) => <li key={g.id}><Link to={href('goals/' + g.id)}>{g.title}</Link> <small>{g.milestones.filter((m) => m.done).length}/{g.milestones.length} milestones</small></li>)}</ul> : <Empty>No active goals.</Empty>}</Section>,
    projects: <Section key="projects" title="Active projects" more={<Link to={href('projects')}>Portfolio Gallery</Link>}>{data.projects.length ? <ul>{data.projects.map((p) => <li key={p.id}><Link to={href('projects/' + p.id)}>{p.title}</Link></li>)}</ul> : <Empty>No active projects.</Empty>}</Section>,
    upcoming: <Section key="upcoming" title="Next 90 days">{data.upcoming.length ? <ul>{data.upcoming.map((u) => <li key={u.to + u.date}><time>{u.date}</time> · <Link to={href(u.to)}>{u.title}</Link></li>)}</ul> : <Empty>Nothing scheduled.</Empty>}</Section>,
    reflections: <Section key="reflections" title="Recent reflections" more={<Link to={href('journal')}>Journal</Link>}>{data.reflections.length ? <ul>{data.reflections.map((j) => <li key={j.id}><Link to={href('journal/' + j.id)}>{j.title}</Link> <small>{j.kind}</small></li>)}</ul> : <Empty>No reflections yet.</Empty>}</Section>,
    credentials: <Section key="credentials" title="Credentials" more={<Link to={href('credentials')}>All</Link>}>{data.credentials.length ? <ul>{data.credentials.map((c) => <li key={c.id}><Link to={href('credentials/' + c.id)}>{c.name}</Link> <small>{c.status}{c.expires ? ' · until ' + c.expires : ''}</small></li>)}</ul> : <Empty>None recorded.</Empty>}</Section>,
  }
  if (layout === 'Compact') return <div className="cc-compact"><h1 className="cc-compact-title">Career Chronicle{demo ? ' · demo' : ''}</h1>{capture}<p className="cc-chapter"><strong>Now:</strong> {chapter}</p>{cards.recent}{cards.upcoming}{cards.goals}</div>
  if (layout === 'Archive')
    return (
      <div className="cc-museum">
        <header className="cc-plaque"><p className="cc-kicker">The Professional Archive{demo ? ' · demo workspace' : ''}</p><h1>Collections of a working life</h1><p>{chapter}</p></header>
        <nav className="cc-wings" aria-label="Archive wings">{(Object.keys(collections) as Slug[]).map((s) => <Link key={s} to={href(s)}><span>{collections[s].label}</span></Link>)}<Link to={href('chronicle')}><span>Professional Chronicle</span></Link><Link to={href('hall')}><span>Hall of Achievements</span></Link></nav>
        <RecentStrip />
        <div className="cc-columns">{cards.recent}{cards.credentials}{cards.projects}</div>
        {capture}
      </div>
    )
  return (
    <div className="cc-study">
      <header className="cc-desk"><p className="cc-kicker">Private professional archive{demo ? ' · demo workspace' : ''}</p><h1>The Career Study</h1><p className="cc-now"><strong>Current chapter:</strong> {chapter}</p></header>
<WorldMural world="career" wide />
      {capture}
      <div className="cc-columns">{cards.roles}{cards.recent}{cards.goals}{cards.upcoming}{cards.projects}{cards.reflections}{cards.credentials}</div>
    </div>
  )
}

/** Title-first capture: one field is enough; it is saved as a draft to enrich later. */
function Capture() {
  const { db, today } = useCareer()
  const [title, setTitle] = useState(''), [category, setCategory] = useState<(typeof achievementCategories)[number]>('Technical contribution'), [result, setResult] = useState('')
  const [error, setError] = useState(''), [done, setDone] = useState('')
  const go = useNavigate()
  return (
    <form className="cc-capture" aria-label="Quick achievement capture" onSubmit={async (e) => {
      e.preventDefault(); setError('')
      try { const r = await save(db, 'careerAchievements', { title, category, result, date: today, draft: !result.trim() }); setTitle(''); setResult(''); setDone(r.id) } catch (err) { setError(message(err)) }
    }}>
      <h2>Capture a win</h2>
      <input aria-label="What did you accomplish?" placeholder="What did you accomplish?" required value={title} onChange={(e) => setTitle(e.target.value)} />
      <input aria-label="Result (optional)" placeholder="Result (optional)" value={result} onChange={(e) => setResult(e.target.value)} />
      <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as never)}>{achievementCategories.map((c) => <option key={c}>{c}</option>)}</select>
      <button className="cc-primary">Save to Brag Book</button>
      <Problem error={error} />
      {done && <p role="status">Saved for {today}. <button type="button" className="cc-link" onClick={() => go(href('achievements/' + done))}>Add detail</button></p>}
    </form>
  )
}

function RecentStrip() {
  const { db } = useCareer()
  const moments = useLiveQuery(async () => (await chronicle(db)).slice(0, 8), [db])
  return <ol className="cc-strip" aria-label="Recent chronicle">{moments?.map((m) => <li key={m.key}><Link to={m.href}><small>{m.date || 'Undated'} · {m.category}</small><span>{m.title}</span></Link></li>)}</ol>
}

export function Chronicle() {
  const { db } = useCareer()
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? '', organization = params.get('organization') ?? '', type = params.get('type') ?? '', from = params.get('from') ?? '', to = params.get('to') ?? ''
  const [limit, setLimit] = useState(60)
  const all = useLiveQuery(() => chronicle(db), [db])
  const set = (k: string, v: string) => setParams(() => { const p = liveParams(); if (v) p.set(k, v); else p.delete(k); return p }, { replace: true })
  const rows = all?.filter((m) => (!category || m.category === category) && (!organization || m.organization === organization) && (!type || m.type === type) && (!from || (m.date && sortKey(m.date) >= from)) && (!to || (m.date && sortKey(m.date) <= to)))
  const organizations = [...new Set(all?.flatMap((m) => (m.organization ? [m.organization] : [])))].sort()
  let year = ''
  return (
    <div className="cc-chronicle">
      <header className="cc-head"><div><p className="cc-kicker">Lifetime timeline</p><h1>The Professional Chronicle</h1></div><Link to={href('print/autobiography')}>Print autobiography</Link></header>
      <div className="cc-filters">
        <select aria-label="Milestone category" value={category} onChange={(e) => set('category', e.target.value)}><option value="">All milestones</option>{momentCategories.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Organization" value={organization} onChange={(e) => set('organization', e.target.value)}><option value="">All organizations</option>{organizations.map((o) => <option key={o}>{o}</option>)}</select>
        <select aria-label="Experience type" value={type} onChange={(e) => set('type', e.target.value)}><option value="">All experience types</option>{[...new Set(all?.flatMap((m) => (m.type ? [m.type] : [])))].map((o) => <option key={o}>{o}</option>)}</select>
        <label>From<input type="date" value={from} onChange={(e) => set('from', e.target.value)} /></label>
        <label>Through<input type="date" value={to} onChange={(e) => set('to', e.target.value)} /></label>
      </div>
      {!rows ? <p role="status">Gathering the chronicle…</p> : !rows.length ? <Empty>No recorded moments match.</Empty> : (
        <ol className="cc-timeline">
          {rows.slice(0, limit).map((m) => {
            const y = m.date ? m.date.slice(0, 4) : 'Undated'
            const head = y !== year ? ((year = y), <li className="cc-year" key={'y' + y} aria-hidden="true">{y}</li>) : null
            return [head, <li key={m.key} className={'cc-moment cc-' + m.category.replace(/\s+/g, '-').toLowerCase()}><time>{m.date || 'Date not recorded'}{m.approximate ? ' · approx.' : ''}</time><small>{m.category}</small><Link to={m.href}>{m.title}</Link>{m.detail && <span>{m.detail}</span>}</li>]
          })}
        </ol>
      )}
      {rows && rows.length > limit && <button type="button" onClick={() => setLimit(limit + 60)}>Show earlier moments</button>}
    </div>
  )
}

export function Hall() {
  const { db } = useCareer()
  const data = useLiveQuery(async () => {
    const [exhibits, credentials, experiences, firstSalary, dreams] = await Promise.all([
      db.rows('careerAchievements').where('hall').notEqual('').filter((a) => !a.draft && !a.archived).toArray(),
      db.rows('careerCredentials').where('status').equals('Earned').toArray(),
      db.rows('careerExperiences').toArray(),
      db.rows('moneyJournal').where('kind').equals('First salary').toArray(),
      db.rows('dreams').where('completed').above('').toArray(),
    ])
    const referenced = new Set(exhibits.flatMap((a) => a.refs.filter((r) => r.table === 'dreams').map((r) => r.id)))
    const promotions = experiences.flatMap((e) => e.roles.filter((r) => r.change === 'Promotion').map((r) => ({ id: e.id + r.id, title: r.title, organization: e.organization, date: r.start, to: 'experiences/' + e.id })))
    return { exhibits: exhibits.sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date))), credentials, promotions, firstSalary, dreams: dreams.filter((d) => referenced.has(d.id)) }
  }, [db])
  if (!data) return <p role="status">Opening the hall…</p>
  const firsts = data.exhibits.filter((a) => a.hall === 'First')
  return (
    <div className="cc-hall">
      <header className="cc-head"><div><p className="cc-kicker">Recorded milestones only</p><h1>Hall of Achievements</h1></div><Link to={href('print/firstjob')}>My First Job keepsake</Link></header>
      <Section title="Professional Firsts">
        {firsts.length || data.firstSalary.length ? <ul className="cc-exhibits">
          {firsts.map((a) => <li key={a.id}><Link to={href('achievements/' + a.id)}><small>First · {a.date}</small><strong>{a.title}</strong></Link></li>)}
          {data.firstSalary.map((j) => <li key={j.id}><Link to={'/atlas/money/journal/' + j.id}><small>First salary · {j.date} · from MoneyOS</small><strong>{j.title}</strong></Link></li>)}
        </ul> : <Empty>Mark an achievement as a First. A first salary recorded in MoneyOS appears here automatically.</Empty>}
      </Section>
      <Section title="Exhibits">{data.exhibits.filter((a) => a.hall !== 'First').length ? <ul className="cc-exhibits">{data.exhibits.filter((a) => a.hall !== 'First').map((a) => <li key={a.id}><Link to={href('achievements/' + a.id)}><small>{a.hall} · {a.date}</small><strong>{a.title}</strong></Link><Link className="cc-small" to={href('print/postcard/' + a.id)}>Postcard</Link></li>)}</ul> : <Empty>Choose “Hall of Achievements” on an achievement to exhibit it.</Empty>}</Section>
      <Section title="Promotions">{data.promotions.length ? <ul>{data.promotions.map((p) => <li key={p.id}><Link to={href(p.to)}>{p.title}</Link> · {p.organization} · {p.date || 'date not recorded'}</li>)}</ul> : <Empty>Promotions come from role periods.</Empty>}</Section>
      <Section title="Credentials earned">{data.credentials.length ? <ul>{data.credentials.map((c) => <li key={c.id}><Link to={href('credentials/' + c.id)}>{c.name}</Link> · {c.issuer} · {c.issued}</li>)}</ul> : <Empty>None yet.</Empty>}</Section>
      {!!data.dreams.length && <Section title="Ambitions fulfilled · from Before 30">{<ul>{data.dreams.map((d) => <li key={d.id}><Link to={'/atlas/before-30/edit/' + d.id}>{d.title}</Link> · {d.completed}</li>)}</ul>}</Section>}
    </div>
  )
}

export function Wrapped() {
  const { db, today } = useCareer()
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ?? today.slice(0, 4)
  const from = params.get('from') || year + '-01-01', to = params.get('to') || year + '-12-31'
  const data = useLiveQuery(() => wrapped(db, from, to), [db, from, to])
  return (
    <div className="cc-wrapped">
      <header className="cc-head"><div><p className="cc-kicker">Annual retrospective</p><h1>Career Wrapped {params.get('from') ? from + ' – ' + to : year}</h1></div>
        <div className="cc-row"><button type="button" onClick={() => setParams({ year: String(Number(year) - 1) })}>← {Number(year) - 1}</button><button type="button" onClick={() => setParams({ year: String(Number(year) + 1) })}>{Number(year) + 1} →</button><Link to={href('print/wrapped?' + new URLSearchParams({ from, to }))}>Print</Link></div>
      </header>
      <div className="cc-filters"><label>Custom from<input type="date" value={params.get('from') ?? ''} onChange={(e) => setParams(() => { const p = liveParams(); p.set('from', e.target.value); return p })} /></label><label>to<input type="date" value={params.get('to') ?? ''} onChange={(e) => setParams(() => { const p = liveParams(); p.set('to', e.target.value); return p })} /></label></div>
      {!data ? <p role="status">Gathering the year…</p> : (
        <div className="cc-columns">
          <Section title={data.achievements.length + ' documented achievements'}>{data.categories.length ? <ul>{data.categories.map(([c, n]) => <li key={c}>{c}: {n}</li>)}</ul> : <Empty>None recorded in this period.</Empty>}</Section>
          <Section title="Role transitions">{data.transitions.length ? <ul>{data.transitions.map((t) => <li key={t.id + t.start}>{t.title} · {t.organization} · {t.start}</li>)}</ul> : <Empty>No transitions recorded.</Empty>}</Section>
          <Section title="Projects">{data.projects.length ? <ul>{data.projects.map((p) => <li key={p.id}><Link to={href('projects/' + p.id)}>{p.title}</Link> · {p.status}</li>)}</ul> : <Empty>No projects in this period.</Empty>}</Section>
          <Section title="Credentials earned">{data.credentials.length ? <ul>{data.credentials.map((c) => <li key={c.id}>{c.name}</li>)}</ul> : <Empty>None.</Empty>}</Section>
          <Section title="Goals achieved">{data.goals.length ? <ul>{data.goals.map((g) => <li key={g.id}>{g.title}</li>)}</ul> : <Empty>None marked achieved.</Empty>}</Section>
          <Section title="Skills in use">{data.skills.length ? <p>{data.skills.map(([s, n]) => s + ' (' + n + ')').join(' · ')}</p> : <Empty>No skills tagged.</Empty>}<p className="cc-note">{data.learningSessions} Skill Universe learning sessions in this period.</p></Section>
          <Section title="Reflections you chose to include">{data.reflections.length ? <ul>{data.reflections.map((j) => <li key={j.id}>{j.title}</li>)}</ul> : <Empty>Mark journal entries “include in retrospective exports” to see them here.</Empty>}</Section>
        </div>
      )}
    </div>
  )
}

export function TimeMachine() {
  const { db, today } = useCareer()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') || today
  const data = useLiveQuery(() => machine(db, date), [db, date])
  return (
    <div className="cc-machine">
      <header className="cc-head"><div><p className="cc-kicker">Professional Time Machine</p><h1>On {date}</h1></div><label>Travel to<input type="date" value={date} onChange={(e) => e.target.value && setParams({ date: e.target.value })} /></label></header>
      <p className="cc-note">Only what was recorded. Gaps stay gaps; approximate dates match the whole month or year.</p>
      {!data ? <p role="status">Travelling…</p> : (
        <div className="cc-columns">
          <Section title="Roles held">{data.roles.length || data.unroled.length ? <ul>{data.roles.map(({ experience: e, role: r }) => <li key={e.id + r.id}><Link to={href('experiences/' + e.id)}>{r.title}</Link> · {e.organization}{r.team ? ' · ' + r.team : ''}</li>)}{data.unroled.map((e) => <li key={e.id}><Link to={href('experiences/' + e.id)}>{e.type}</Link> · {e.organization}</li>)}</ul> : <Empty>No recorded role on this date.</Empty>}</Section>
          <Section title="Projects underway">{data.projects.length ? <ul>{data.projects.map((p) => <li key={p.id}><Link to={href('projects/' + p.id)}>{p.title}</Link></li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
          <Section title="Credentials held">{data.credentials.length ? <ul>{data.credentials.map((c) => <li key={c.id}>{c.name}</li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
          <Section title="Goals being pursued">{data.goals.length ? <ul>{data.goals.map((g) => <li key={g.id}>{g.title}</li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
          <Section title="Achievements in the preceding year">{data.achievements.length ? <ul>{data.achievements.map((a) => <li key={a.id}><Link to={href('achievements/' + a.id)}>{a.title}</Link> · {a.date}</li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
        </div>
      )}
    </div>
  )
}
