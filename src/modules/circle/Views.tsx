import { WorldMural } from '../../atlas/WorldMural'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import Dexie from 'dexie'
import { FEATURED } from '../../core/circle-schema'
import { bondText, constellation, family, generationName, occasionsBetween, personName, resolve, retrospective, save, shiftDays, type Person } from './repository'
import { Collection } from './Records'
import { Empty, href, Initials, message, PeopleNames, PeoplePick, Problem, Section, ShareFinder, useCircle } from './ui'
import { liveParams } from '../../core/live-params'

const monthName = (d: string) => new Date(d + 'T12:00:00Z').toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayName = (d: string) => new Date(d + 'T12:00:00Z').toLocaleString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** The Living Room. Three layouts compose the same records differently. */
export function Living() {
  const { db, today, layout, demo } = useCircle()
  const data = useLiveQuery(async () => {
    const [featured, upcoming, recent, intentions, gratitude, heritage, groups, count] = await Promise.all([
      db.rows('circlePeople').where('terms').equals(FEATURED).limit(12).toArray(),
      occasionsBetween(db, today, shiftDays(today, 60)),
      db.rows('circleShared').orderBy('updated').reverse().limit(8).toArray(),
      db.rows('circleIntentions').where('status').anyOf('Active', 'Hoped for').limit(5).toArray(),
      db.rows('circleGratitude').orderBy('updated').reverse().filter((g) => !g.archived).limit(4).toArray(),
      db.rows('circleHeritage').orderBy('updated').reverse().filter((h) => !h.archived && !h.private).limit(4).toArray(),
      db.rows('circleGroups').orderBy('order').filter((g) => !g.archived).toArray(),
      db.rows('circlePeople').count(),
    ])
    const resolved = await resolve(db, recent.map((s) => ({ table: s.table, id: s.target })))
    return { featured: featured.sort((a, b) => a.displayName.localeCompare(b.displayName)), upcoming: upcoming.filter((u) => u.reminders), recent: recent.map((s, i) => ({ s, r: resolved[i] })).filter((x) => x.r), intentions, gratitude, heritage, groups, count }
  }, [db, today])
  if (!data) return <p role="status">Opening the Living Room…</p>
  const capture = <Capture />
  const cards = {
    upcoming: <Section key="u" title="Coming up" more={<Link to={href('occasions')}>All occasions</Link>}>{data.upcoming.length ? <ul className="ic-dates">{data.upcoming.slice(0, 8).map((u) => <li key={u.key}><time>{dayName(u.date)}</time> <Link to={u.href}>{u.title}</Link>{u.age !== undefined ? <small> · turns {u.age}</small> : null}</li>)}</ul> : <Empty>No occasions in the next two months.</Empty>}</Section>,
    recent: <Section key="r" title="Recently shared memories">{data.recent.length ? <ul>{data.recent.map(({ s, r }) => <li key={s.id}><Link to={r!.href}>{r!.label}</Link> <small>with <PeopleNames ids={[s.person]} /></small></li>)}</ul> : <Empty>Open someone’s page to add photographs, journeys or letters to your story together.</Empty>}</Section>,
    intentions: <Section key="i" title="For the people I love" more={<Link to={href('intentions')}>All</Link>}>{data.intentions.length ? <ul>{data.intentions.map((x) => <li key={x.id}><Link to={href('intentions/' + x.id)}>{x.title}</Link> <small><PeopleNames ids={x.people} /></small></li>)}</ul> : <Empty>Something you would like to do for someone, someday.</Empty>}</Section>,
    gratitude: <Section key="g" title="Gratitude" more={<Link to={href('gratitude')}>Archive</Link>}>{data.gratitude.length ? <ul>{data.gratitude.map((x) => <li key={x.id}><Link to={href('gratitude/' + x.id)}>{x.title}</Link></li>)}</ul> : <Empty>A kindness you remember.</Empty>}</Section>,
    heritage: <Section key="h" title="From the family archive" more={<Link to={href('heritage')}>Heritage</Link>}>{data.heritage.length ? <ul>{data.heritage.map((x) => <li key={x.id}><Link to={href('heritage/' + x.id)}>{x.title}</Link> <small>{x.kind}{x.language ? ' · ' + x.language : ''}</small></li>)}</ul> : <Empty>A recipe, a tradition, a story from an elder.</Empty>}</Section>,
    groups: <Section key="gr" title="Relationship groups" more={<Link to={href('groups/new')}>New group</Link>}>{data.groups.length ? <p className="ic-tags">{data.groups.map((g) => <Link key={g.id} className="ic-tag" to={href('people?group=' + g.id)}>{g.name}</Link>)}</p> : <Empty>Family, university friends, mentors… however you think of them.</Empty>}</Section>,
  }
  const mantel = data.featured.length ? <ul className="ic-mantel" aria-label="Featured people">{data.featured.map((p) => <li key={p.id}><Link to={href('people/' + p.id)}><Initials person={p} /><span>{personName(p)}</span></Link></li>)}</ul> : <Empty>{data.count ? 'Choose “Feature in the Living Room” on anyone you would like to see here.' : <><Link to={href('people/new')}>Add the first person</Link> who makes life meaningful.</>}</Empty>
  if (layout === 'Compact')
    return <div className="ic-compact"><h1 className="ic-compact-title">Inner Circle{demo ? ' · demo' : ''}</h1>{capture}<FindPerson />{cards.upcoming}{cards.recent}{cards.gratitude}</div>
  if (layout === 'Constellation')
    return (
      <div className="ic-sky">
        <header className="ic-sky-head"><p className="ic-kicker">The Constellation{demo ? ' · demo workspace' : ''}</p><h1>The people who make up a life</h1><p>Groups are ways of organizing, never rankings. Every star is the same size.</p></header>
        <div className="ic-sky-grid"><ConstellationMap compact /><div>{cards.upcoming}{cards.recent}</div></div>
        <div className="ic-columns">{cards.intentions}{cards.gratitude}{cards.heritage}</div>
        {capture}
      </div>
    )
  return (
    <div className="ic-living">
      <header className="ic-hearth"><p className="ic-kicker">The Living Room{demo ? ' · demo workspace' : ''}</p><h1>The people in my life</h1><p>Memories, gratitude and family stories, kept with care.</p></header>
<WorldMural world="circle" wide />
      <section className="ic-mantelpiece" aria-label="On the mantelpiece">{mantel}</section>
      {capture}
      <div className="ic-columns">{cards.upcoming}{cards.recent}{cards.intentions}{cards.gratitude}{cards.heritage}{cards.groups}</div>
    </div>
  )
}

function FindPerson() {
  const go = useNavigate()
  const [q, setQ] = useState('')
  return <form className="ic-filters" role="search" onSubmit={(e) => { e.preventDefault(); go(href('people?q=' + encodeURIComponent(q))) }}><input aria-label="Find a person" placeholder="Find a person" value={q} onChange={(e) => setQ(e.target.value)} /><button type="submit">Find</button></form>
}

/** Title-first capture: a few words now, the rest whenever you like. */
function Capture() {
  const { db, today } = useCircle()
  const go = useNavigate()
  const [kind, setKind] = useState<'gratitude' | 'moments' | 'heritage' | 'people'>('gratitude')
  const [title, setTitle] = useState(''), [people, setPeople] = useState<string[]>([])
  const [error, setError] = useState(''), [done, setDone] = useState<{ slug: string; id: string } | null>(null)
  const labels = { gratitude: 'Something I am grateful for', moments: 'A memory or conversation', heritage: 'A family story', people: 'A new person' }
  return (
    <form className="ic-capture" aria-label="Quick capture" onSubmit={async (e) => {
      e.preventDefault(); setError('')
      try {
        const row = kind === 'people' ? await save(db, 'circlePeople', { displayName: title }) : kind === 'gratitude' ? await save(db, 'circleGratitude', { title, people, date: today }) : kind === 'moments' ? await save(db, 'circleMoments', { kind: 'Shared chapter', title, people, start: today }) : await save(db, 'circleHeritage', { kind: 'Family story', title, people })
        setTitle(''); setPeople([]); setDone({ slug: kind, id: row.id })
      } catch (err) { setError(message(err)) }
    }}>
      <h2>Keep something</h2>
      <div className="ic-row">
        <select aria-label="What to keep" value={kind} onChange={(e) => setKind(e.target.value as never)}>{Object.entries(labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input aria-label={kind === 'people' ? 'Name' : 'In a few words'} placeholder={kind === 'people' ? 'Name' : 'In a few words'} required value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="ic-primary">Keep</button>
      </div>
      {kind !== 'people' && <PeoplePick label="With" value={people} onChange={setPeople} />}
      <Problem error={error} />
      {done && <p role="status">Kept. <button type="button" className="ic-link" onClick={() => go(href(done.slug + '/' + done.id + (done.slug === 'people' ? '/edit' : '')))}>Add more</button></p>}
    </form>
  )
}

/** Deterministic, lightweight constellation: equal stars, alphabetical rings, one colour per group. */
type Sky = Awaited<ReturnType<typeof constellation>>
function ConstellationMap({ compact = false, highlight = '', sky }: { compact?: boolean; highlight?: string; sky?: Sky }) {
  const { db } = useCircle()
  const read = useLiveQuery(() => (sky ? undefined : constellation(db, compact ? 12 : 24)), [db, compact, !sky])
  const per = compact ? 12 : 24
  // A shared reading is trimmed to the same number of stars per group.
  const data = sky ? { ...sky, groups: sky.groups.map((g) => ({ ...g, people: g.people.slice(0, per) })), ungrouped: sky.ungrouped.slice(0, per), more: sky.more || sky.ungrouped.length > per } : read
  if (!data) return <p role="status">Mapping the sky…</p>
  const clusters = [...data.groups.map((g) => ({ id: g.group.id, name: g.group.name, people: g.people, total: g.total })), ...(data.ungrouped.length ? [{ id: '', name: 'Not in a group', people: data.ungrouped, total: data.ungrouped.length + (data.more ? 1 : 0) }] : [])]
  if (!clusters.length) return <Empty>Create relationship groups and add people to see them here.</Empty>
  const W = 640, H = 470, n = clusters.length
  const tones = ['#c06a45', '#7f9a7a', '#6d6aa8', '#b77b8a', '#8a5a3c', '#5f8ea0', '#a88a3c']
  return (
    <figure className="ic-constellation">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Constellation of relationship groups">
        {clusters.map((c, i) => {
          const angle = (i / n) * Math.PI * 2 - Math.PI / 2
          const cx = n === 1 ? W / 2 : W / 2 + Math.cos(angle) * (W / 2 - 110)
          const cy = n === 1 ? H / 2 : H / 2 + Math.sin(angle) * (H / 2 - 100)
          const tone = tones[i % tones.length]
          const dim = highlight && highlight !== c.id
          return (
            <g key={c.id || 'none'} opacity={dim ? 0.35 : 1}>
              <text x={cx} y={cy + 70} textAnchor="middle" className="ic-sky-label">{c.name}</text>
              {c.people.map((p, j) => {
                const a = (j / Math.max(c.people.length, 1)) * Math.PI * 2
                const r = 34 + (j % 2) * 16
                const x = cx + Math.cos(a) * r, y = cy + 14 + Math.sin(a) * r * 0.75
                return <a key={p.id} href={'#' + href('people/' + p.id)} aria-label={p.displayName + ', ' + c.name}><circle cx={x} cy={y} r={6} fill={tone} stroke="#fff8ec" strokeWidth={1.5}><title>{p.displayName}</title></circle></a>
              })}
              {c.total > c.people.length && <text x={cx} y={cy + 86} textAnchor="middle" className="ic-sky-more">+{c.total - c.people.length} more</text>}
            </g>
          )
        })}
      </svg>
      <figcaption>Position, size and colour carry no meaning beyond the group. Names are alphabetical.</figcaption>
    </figure>
  )
}

export function Constellation() {
  const { db } = useCircle()
  const [params, setParams] = useSearchParams()
  const group = params.get('group') ?? ''
  const data = useLiveQuery(() => constellation(db, 60), [db])
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">Relationship groups</p><h1>The Constellation of People</h1></div><Link to={href('groups/new')}>＋ New group</Link></header>
      <div className="ic-filters"><select aria-label="Highlight a group" value={group} onChange={(e) => setParams(e.target.value ? { group: e.target.value } : {})}><option value="">All groups</option>{data?.groups.map((g) => <option key={g.group.id} value={g.group.id}>{g.group.name}</option>)}</select></div>
      {data ? <ConstellationMap highlight={group} sky={data} /> : <p role="status">Mapping the sky…</p>}
      <h2>As a list</h2>
      {data && (data.groups.length || data.ungrouped.length) ? <div className="ic-columns">
        {data.groups.filter((g) => !group || g.group.id === group).map((g) => <Section key={g.group.id} title={g.group.name} more={<Link to={href('groups/' + g.group.id)}>Edit</Link>}>{g.people.length ? <ul>{g.people.map((p) => <li key={p.id}><Link to={href('people/' + p.id)}>{p.displayName}</Link></li>)}</ul> : <Empty>No one yet.</Empty>}{g.total > g.people.length && <Link to={href('people?group=' + g.group.id)}>All {g.total}</Link>}</Section>)}
        {!group && data.ungrouped.length > 0 && <Section title="Not in a group"><ul>{data.ungrouped.map((p) => <li key={p.id}><Link to={href('people/' + p.id)}>{p.displayName}</Link></li>)}</ul>{data.more && <Link to={href('people')}>Everyone</Link>}</Section>}
      </div> : <Empty>No groups yet.</Empty>}
    </div>
  )
}

export function Tree() {
  const { db } = useCircle()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'tree' | 'list'>('tree')
  const start = useLiveQuery(async () => params.get('focus') || (await db.rows('circlePeople').filter((p) => p.self).first())?.id || (await db.rows('circleBonds').toCollection().first())?.from || '', [db, params.get('focus')])
  const focus = start ?? ''
  const data = useLiveQuery(async () => (focus ? family(db, focus) : null), [db, focus])
  const allEdges = useLiveQuery(async () => (view === 'list' ? db.rows('circleBonds').limit(500).toArray() : []), [db, view])
  const names = useLiveQuery(async () => new Map((await db.rows('circlePeople').bulkGet([...new Set((allEdges ?? []).flatMap((e) => [e.from, e.to]))])).flatMap((p) => (p ? [[p.id, p] as const] : []))), [db, allEdges])
  const name = (id: string, m?: Map<string, Person>) => { const p = m?.get(id); return p ? personName(p) : 'Unavailable' }
  return (
    <div className="ic-tree-room">
      <header className="ic-head"><div><p className="ic-kicker">Documented relationships only</p><h1>The Family Tree</h1></div><div className="ic-row">{focus && <Link to={href('print/tree?focus=' + focus)}>Printable tree</Link>}</div></header>
      <div className="ic-filters">
        <PeoplePick label="Centre the tree on" value={focus ? [focus] : []} onChange={(v) => setParams(v[0] ? { focus: v[0] } : {})} multi={false} />
        <div role="radiogroup" aria-label="View" className="ic-row"><label className="ic-check"><input type="radio" checked={view === 'tree'} onChange={() => setView('tree')} /> Tree</label><label className="ic-check"><input type="radio" checked={view === 'list'} onChange={() => setView('list')} /> Accessible list</label></div>
      </div>
      <p className="ic-note">Families take many shapes. Only relationships you record appear; nothing is inferred from names or households. Add relationships from a person’s page.</p>
      {view === 'list' ? (!allEdges ? <p role="status">Reading…</p> : allEdges.length ? <table className="ic-table"><caption>All recorded family relationships</caption><thead><tr><th>Relationship</th><th>Certainty</th><th>Dates</th></tr></thead><tbody>{allEdges.map((e) => <tr key={e.id}><td>{bondText(e, name(e.from, names), name(e.to, names))}</td><td>{e.certainty}</td><td>{[e.start, e.end].filter(Boolean).join(' – ')}</td></tr>)}</tbody></table> : <Empty>No relationships recorded.</Empty>) :
        !focus ? <Empty>Mark yourself on your own person page (“This is me”), or choose someone above.</Empty> : !data ? <p role="status">Growing the tree…</p> : (
          <div className="ic-tree">
            {data.tiers.map((t) => (
              <section key={t.generation} className={'ic-tier' + (t.generation === 0 ? ' ic-tier-focus' : '')} aria-label={generationName(t.generation)}>
                <h2>{generationName(t.generation)}</h2>
                <ul>{t.people.map((p) => {
                  const rel = data.edges.filter((e) => (e.from === p.id && e.to === focus) || (e.to === p.id && e.from === focus))
                  return <li key={p.id} className={(p.id === focus ? 'ic-focus ' : '') + (p.deceased ? 'ic-memory' : '')}><Link to={href('tree?focus=' + p.id)} aria-label={'Centre on ' + p.displayName}><Initials person={p} /><strong>{personName(p)}</strong><small>{[p.id === focus ? 'Centre' : rel.map((e) => e.label || (e.nature && e.nature !== 'Unknown' ? e.nature + ' ' : '') + (e.kind === 'Parent' ? (e.from === p.id ? 'parent' : 'child') : e.kind.toLowerCase())).join(', '), p.deceased ? 'in memory' : '', rel.some((e) => e.certainty !== 'Documented') ? 'uncertain' : ''].filter(Boolean).join(' · ')}</small></Link><Link className="ic-small" to={href('people/' + p.id)}>Our Story</Link></li>
                })}</ul>
              </section>
            ))}
            {data.truncated && <p className="ic-note">This view shows at most 150 people. Centre on someone else to explore further.</p>}
          </div>
        )}
    </div>
  )
}

export function Occasions() {
  const { db, today } = useCircle()
  const [all, setAll] = useState(false)
  const [limit, setLimit] = useState(150)
  const data = useLiveQuery(() => occasionsBetween(db, today, shiftDays(today, 365)), [db, today])
  const filtered = data?.filter((u) => all || u.reminders)
  // Long almanacs render in pages; the order is by date only.
  const shown = filtered?.slice(0, limit)
  let month = ''
  return (
    <div className="ic-occasions">
      <header className="ic-head"><div><p className="ic-kicker">The next twelve months</p><h1>Important occasions</h1></div><Link className="ic-primary" to={href('occasions/new')}>＋ New occasion</Link></header>
      <p className="ic-note">Shown when you open Atlas. Atlas cannot send notifications while it is closed. People who have died are remembered only where you chose a remembrance.</p>
      <label className="ic-check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Include occasions with reminders turned off</label>
      {!shown ? <p role="status">Reading the calendar…</p> : !shown.length ? <Empty>No occasions in the coming year. Birthdays come from each person’s page.</Empty> : (
        <ol className="ic-almanac">
          {shown.map((u) => {
            const m = monthName(u.date)
            const head = m !== month ? ((month = m), <li key={'m' + m} className="ic-month" aria-hidden="true">{m}</li>) : null
            return [head, <li key={u.key}><time dateTime={u.date}>{dayName(u.date)}</time><small>{u.label}</small><Link to={u.href}>{u.title}</Link>{u.age !== undefined && <span> · turns {u.age}</span>}</li>]
          })}
        </ol>
      )}
      {filtered && filtered.length > limit && <button type="button" onClick={() => setLimit(limit + 150)}>Show later occasions</button>}
      <h2>Recorded occasions</h2>
      <Collection slug="occasions" />
    </div>
  )
}

/** Correspondence Room: Time Capsule letters linked to people. Sealed letters stay sealed. */
export function Letters() {
  const { db } = useCircle()
  const [people, setPeople] = useState<string[]>([])
  const rows = useLiveQuery(async () => {
    const links = await db.rows('circleShared').where('[table+target]').between(['envelopes', Dexie.minKey], ['envelopes', Dexie.maxKey]).limit(400).toArray()
    const resolved = await resolve(db, links.map((l) => ({ table: 'envelopes', id: l.target })))
    return links.map((l, i) => ({ l, r: resolved[i] }))
  }, [db])
  const [error, setError] = useState('')
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">Letters live in Time Capsule</p><h1>The Correspondence Room</h1></div><Link className="ic-primary" to="/atlas/time-capsule">Write a letter in Time Capsule</Link></header>
      <p className="ic-lede">Birthday letters, gratitude letters, Open When letters and letters for the future. Atlas never sends anything: delivery is always your decision. Sealed letters show no title or contents here.</p>
      <Problem error={error} />
      {!rows ? <p role="status">Opening…</p> : !rows.length ? <Empty>No letters linked to anyone yet.</Empty> : (
        <ul className="ic-list">
          {rows.map(({ l, r }) => (
            <li key={l.id} className="ic-letter">
              <span>{r ? <Link to={r.href}>{r.label}</Link> : 'Unavailable letter'} <small>for <PeopleNames ids={[l.person]} /></small></span>
              <label>Shared on<input type="date" value={l.shared} onChange={async (e) => { try { await db.rows('circleShared').update(l.id, { shared: e.target.value, updated: new Date().toISOString() }) } catch (err) { setError(message(err)) } }} /></label>
            </li>
          ))}
        </ul>
      )}
      <Section title="Link a letter to someone">
        <PeoplePick label="Recipients" value={people} onChange={setPeople} />
        {people.length ? <ShareFinder people={people} tables={['envelopes']} /> : <p className="ic-note">Choose who the letter is for, then find it.</p>}
      </Section>
    </div>
  )
}

function Retro({ data }: { data: Awaited<ReturnType<typeof retrospective>> }) {
  return (
    <div className="ic-columns">
      <Section title={data.sharedTotal + ' shared experiences'}>{data.shared.length ? <ul>{data.shared.slice(0, 40).map((r) => <li key={r!.table + r!.id}><time>{r!.date || 'Undated'}</time> · <Link to={r!.href}>{r!.label}</Link></li>)}</ul> : <Empty>None linked in this period.</Empty>}</Section>
      <Section title="Chapters and conversations">{data.moments.length ? <ul>{data.moments.slice(0, 40).map((m) => <li key={m.id}><time>{m.start}</time> · <Link to={href('moments/' + m.id)}>{m.title}</Link></li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
      <Section title="Gratitude">{data.gratitude.length ? <ul>{data.gratitude.slice(0, 40).map((g) => <li key={g.id}><Link to={href('gratitude/' + g.id)}>{g.title}</Link></li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
      <Section title="Celebrations">{data.celebrations.length ? <ul>{data.celebrations.map((c) => <li key={c.occasion.id + c.year}>{c.occasion.title} · {c.year}</li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
      <Section title="Family stories preserved">{data.heritage.length ? <ul>{data.heritage.slice(0, 40).map((h) => <li key={h.id}><Link to={href('heritage/' + h.id)}>{h.title}</Link></li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
      <Section title="Intentions fulfilled and gifts given">{data.intentions.length || data.gifts.length ? <ul>{data.intentions.map((x) => <li key={x.id}>{x.title}</li>)}{data.gifts.map((g) => <li key={g.id}>{g.title}</li>)}</ul> : <Empty>None recorded.</Empty>}</Section>
      {(data.moments.length > 40 || data.gratitude.length > 40 || data.heritage.length > 40 || data.sharedTotal > 40) && <p className="ic-note">The forty most recent of each are listed here; the printed book holds more.</p>}
      <Section title="People in these records">{data.people.length ? <p>{data.people.map((p) => personName(p)).join(' · ')}</p> : <Empty>No one named.</Empty>}<p className="ic-note">Alphabetical. Private and hidden people are not named.</p></Section>
    </div>
  )
}

export function Reunion() {
  const { db, today } = useCircle()
  const [params, setParams] = useSearchParams()
  const chosen = (params.get('people') ?? '').split(',').filter(Boolean)
  const from = params.get('from') || '1900-01-01', to = params.get('to') || today
  const data = useLiveQuery(async () => (chosen.length ? retrospective(db, from, to, chosen) : null), [db, chosen.join(), from, to])
  const set = (k: string, v: string) => setParams(() => { const p = liveParams(); if (v) p.set(k, v); else p.delete(k); return p }, { replace: true })
  // The picker hands back the drawn list with one change; apply that change to the list in the address.
  const choose = (v: string[]) => {
    const live = (liveParams().get('people') ?? '').split(',').filter(Boolean)
    set('people', [...new Set([...live.filter((id) => v.includes(id) || !chosen.includes(id)), ...v.filter((id) => !chosen.includes(id))])].join(','))
  }
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">Revisit what you shared</p><h1>The Reunion Time Machine</h1></div></header>
      <PeoplePick label="With" value={chosen} onChange={choose} />
      <div className="ic-filters"><label>From<input type="date" value={params.get('from') ?? ''} onChange={(e) => set('from', e.target.value)} /></label><label>Through<input type="date" value={params.get('to') ?? ''} onChange={(e) => set('to', e.target.value)} /></label>{chosen.length > 0 && <Link to={href('print/album?people=' + chosen.join(',') + '&from=' + from + '&to=' + to)}>Friendship Album</Link>}</div>
      {!chosen.length ? <Empty>Choose an old friend, a classmate or family members to travel back through what you recorded together.</Empty> : !data ? <p role="status">Travelling…</p> : <Retro data={data} />}
    </div>
  )
}

export function Wrapped() {
  const { db, today } = useCircle()
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ?? today.slice(0, 4)
  const from = params.get('from') || year + '-01-01', to = params.get('to') || year + '-12-31'
  const data = useLiveQuery(() => retrospective(db, from, to), [db, from, to])
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">A year with the people I love</p><h1>Inner Circle Wrapped {params.get('from') ? from + ' – ' + to : year}</h1></div>
        <div className="ic-row"><button type="button" onClick={() => setParams({ year: String(Number(year) - 1) })}>← {Number(year) - 1}</button><button type="button" onClick={() => setParams({ year: String(Number(year) + 1) })}>{Number(year) + 1} →</button><Link to={href('print/wrapped?' + new URLSearchParams({ from, to }))}>Print</Link></div>
      </header>
      <p className="ic-note">A record of what you kept, never a measure of any relationship. No one is ranked or scored.</p>
      <div className="ic-filters"><label>Custom from<input type="date" value={params.get('from') ?? ''} onChange={(e) => setParams(() => { const p = liveParams(); p.set('from', e.target.value); return p })} /></label><label>to<input type="date" value={params.get('to') ?? ''} onChange={(e) => setParams(() => { const p = liveParams(); p.set('to', e.target.value); return p })} /></label></div>
      {!data ? <p role="status">Gathering the year…</p> : <Retro data={data} />}
    </div>
  )
}
