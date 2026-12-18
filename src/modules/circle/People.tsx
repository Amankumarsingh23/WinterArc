import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { bondKinds, bondNatures, calendarModes, certainties, directedBonds, visibilities } from '../../core/circle-schema'
import { bondText, Conflict, duplicates, findPerson, markDistinct, merge, peoplePage, personName, remove, save, story, type Bond, type Person } from './repository'
import { Area, Empty, Flag, href, Initials, List as Words, message, Num, PeoplePick, Pick, Problem, Section, ShareFinder, Text, useCircle, When } from './ui'
import { liveParams } from '../../core/live-params'

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export function birthdayText(p: Pick<Person, 'birthYear' | 'birthMonth' | 'birthDay'>) {
  if (!p.birthMonth) return p.birthYear ? 'Born ' + p.birthYear : ''
  return (p.birthDay ? p.birthDay + ' ' : '') + months[p.birthMonth - 1] + (p.birthYear ? ' ' + p.birthYear : '')
}

export function List() {
  const { db, layout } = useCircle()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '', group = params.get('group') ?? '', show = params.get('show') ?? '', page = Number(params.get('page') ?? 0)
  const update = (patch: Record<string, string>) => setParams(() => { const p = liveParams(); for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k); if (!('page' in patch)) p.delete('page'); return p }, { replace: true })
  const result = useLiveQuery(() => peoplePage(db, { q, group, show, offset: page * 30, size: 30 }), [db, q, group, show, page])
  const groups = useLiveQuery(() => db.rows('circleGroups').orderBy('order').toArray(), [db])
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">The people in my life</p><h1>People</h1></div><Link className="ic-primary" to={href('people/new')}>＋ Add a person</Link></header>
      <div className="ic-filters" role="search">
        <input aria-label="Search people" placeholder="Search by name, nickname, place or interest" value={q} onChange={(e) => update({ q: e.target.value })} />
        <select aria-label="Relationship group" value={group} onChange={(e) => update({ group: e.target.value })}><option value="">All groups</option>{groups?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <select aria-label="Show" value={show} onChange={(e) => update({ show: e.target.value })}><option value="">Current</option><option value="hidden">Hidden</option><option value="archived">Archived</option><option value="all">Everyone</option></select>
        <Link to={href('duplicates')}>Review possible duplicates</Link>
      </div>
      {!result ? <p role="status">Opening…</p> : !result.rows.length ? <Empty>{q || group || show ? 'No one matches.' : 'Begin with someone who matters to you.'}</Empty> : (
        <ul className={'ic-people' + (layout === 'Compact' ? ' ic-dense' : '')}>
          {result.rows.map((p) => (
            <li key={p.id} className={p.archived ? 'ic-archived' : ''}>
              <Link to={href('people/' + p.id)}><Initials person={p} /><span><strong>{p.displayName}</strong><small>{[p.preferredName, p.deceased ? 'In memory' : '', p.visibility !== 'Normal' ? p.visibility : '', p.archived ? 'Archived' : ''].filter(Boolean).join(' · ')}</small></span></Link>
            </li>
          ))}
        </ul>
      )}
      <nav className="ic-pager" aria-label="Pages">{page > 0 && <button type="button" onClick={() => update({ page: String(page - 1) })}>Previous</button>}{result?.more && <button type="button" onClick={() => update({ page: String(page + 1) })}>Next</button>}</nav>
    </div>
  )
}

/** Our Story: a person's profile and shared history. */
export function Profile({ id }: { id: string }) {
  const { db } = useCircle()
  const go = useNavigate()
  const result = useLiveQuery(async () => ({ id, row: (await findPerson(db, id)) ?? null }), [db, id])
  const [limit, setLimit] = useState(40)
  const [chosen, setChosen] = useState<string[]>([])
  const person = result?.id === id ? result.row : undefined
  const data = useLiveQuery(async () => {
    if (!person) return undefined
    const [s, bonds, groups] = await Promise.all([story(db, person.id, limit), db.rows('circleBonds').where('from').equals(person.id).or('to').equals(person.id).toArray(), db.rows('circleGroups').bulkGet(person.groups)])
    const others = new Map((await db.rows('circlePeople').bulkGet(bonds.map((b) => (b.from === person.id ? b.to : b.from)))).flatMap((p) => (p ? [[p.id, p] as const] : [])))
    return { story: s, bonds, others, groups: groups.filter((g) => g !== undefined) }
  }, [db, person, limit])
  if (person === undefined) return <p role="status">Opening…</p>
  if (person === null) return <><h1>Person unavailable</h1><Link to={href('people')}>Back to People</Link></>
  if (person.id !== id) { go(href('people/' + person.id), { replace: true }); return null }
  const toggle = (key: string) => setChosen((c) => (c.includes(key) ? c.filter((x) => x !== key) : [...c, key]))
  const name = personName(person)
  return (
    <div className="ic-profile">
      <header className="ic-portrait">
        <Initials person={person} />
        <div>
          <p className="ic-kicker">{person.deceased ? 'In loving memory' : person.self ? 'This is you' : 'Our Story'}{person.visibility !== 'Normal' ? ' · ' + person.visibility : ''}{person.archived ? ' · Archived' : ''}</p>
          <h1>{person.displayName}</h1>
          {person.preferredName && <p className="ic-also">Known as {person.preferredName}</p>}
          <p className="ic-meta">{[birthdayText(person) && 'Birthday ' + birthdayText(person), person.deceased && person.died ? 'died ' + person.died : '', person.location].filter(Boolean).join(' · ')}</p>
          {!!data?.groups.length && <p className="ic-tags">{data.groups.map((g) => <Link key={g!.id} to={href('people?group=' + g!.id)} className="ic-tag">{g!.name}</Link>)}</p>}
        </div>
        <nav className="ic-row" aria-label="Person actions">
          <Link className="ic-primary" to={href('people/' + person.id + '/edit')}>Edit details</Link>
          <Link to={href('reunion?people=' + person.id)}>Reunion Time Machine</Link>
          <Link to={href('tree?focus=' + person.id)}>Family tree</Link>
        </nav>
      </header>
      {(person.metHow || person.metWhen) && <Section title="How we met"><p>{person.metWhen && <time>{person.metWhen} · </time>}{person.metHow}</p></Section>}
      <div className="ic-columns">
        <Section title="Interests and preferences">{person.interests.length || person.preferences ? <><p>{person.interests.join(' · ')}</p>{person.preferences && <p>{person.preferences}</p>}</> : <Empty>Nothing noted. Only write what helps you remember them well.</Empty>}</Section>
        {(person.context || person.lessons) && <Section title="Mentorship and lessons"><p>{person.context}</p>{person.lessons && <p><strong>What I learned:</strong> {person.lessons}</p>}</Section>}
        <Section title="Family relationships" more={<Link to={href('tree?focus=' + person.id)}>Open the tree</Link>}>
          {data?.bonds.length ? <ul>{data.bonds.map((b) => <BondRow key={b.id} bond={b} self={person} other={data.others.get(b.from === person.id ? b.to : b.from)} />)}</ul> : <Empty>No family relationships recorded.</Empty>}
          <AddBond person={person} />
        </Section>
        <Section title="For them">
          <ul className="ic-links">
            <li><Link to={href('gratitude/new?person=' + person.id)}>Record gratitude for {name}</Link></li>
            <li><Link to={href('moments/new?person=' + person.id)}>Add a chapter or conversation</Link></li>
            <li><Link to={href('occasions/new?person=' + person.id)}>Add an occasion</Link></li>
            <li><Link to={href('intentions/new?person=' + person.id)}>Something I hope to do for {name}</Link></li>
            <li><Link to={href('gifts/new?person=' + person.id)}>A gift idea</Link></li>
            <li><Link to={href('heritage/new?person=' + person.id)}>A story they told</Link></li>
          </ul>
        </Section>
      </div>
      <Section title="Our Story" className="ic-story" more={<span className="ic-row">{chosen.length > 0 && <Link className="ic-primary" to={href('print/story/' + person.id + '?items=' + encodeURIComponent(chosen.join(',')))}>Make a book of {chosen.length} selected</Link>}{chosen.length === 1 && <Link to={href('print/postcard/' + person.id + '?items=' + encodeURIComponent(chosen[0]))}>Postcard</Link>}</span>}>
        <p className="ic-note">Shared photographs, journeys, chapters, letters and moments, newest first. Select items to make a printable book; nothing is included unless you choose it.</p>
        {!data ? <p role="status">Gathering your story…</p> : !data.story.items.length ? <Empty>Nothing shared yet. Add a photograph, a journey or a memory below.</Empty> : (
          <ol className="ic-timeline">
            {data.story.items.map((it) => {
              const key = (it.ref ? 's:' : 'r:') + it.key
              return (
                <li key={it.key} className={it.private ? 'ic-private-item' : ''}>
                  <label className="ic-check"><input type="checkbox" checked={chosen.includes(key)} onChange={() => toggle(key)} aria-label={'Select ' + it.title} /></label>
                  <time>{it.date || 'Undated'}</time>
                  <small>{it.kind}{it.private ? ' · private' : ''}{it.sealed ? ' · sealed' : ''}</small>
                  {it.href ? <Link to={it.href}>{it.title}</Link> : <span>{it.title}</span>}
                  {it.detail && <span className="ic-detail">{it.detail}</span>}
                </li>
              )
            })}
          </ol>
        )}
        {data?.story.more && <button type="button" onClick={() => setLimit(limit + 40)}>Show earlier shared experiences</button>}
        <ShareFinder people={[person.id]} />
      </Section>
      {person.notes && <details className="ic-private-notes"><summary>Private notes</summary><p>{person.notes}</p></details>}
      <ConnectionsPanel table="circlePeople" id={person.id} />
    </div>
  )
}

function BondRow({ bond, self, other }: { bond: Bond; self: Person; other?: Person }) {
  const { db } = useCircle()
  const [error, setError] = useState('')
  const from = bond.from === self.id ? personName(self) : other ? personName(other) : 'someone unavailable'
  const to = bond.to === self.id ? personName(self) : other ? personName(other) : 'someone unavailable'
  return <li>{other ? <Link to={href('people/' + other.id)}>{bondText(bond, from, to)}</Link> : bondText(bond, from, to)}{bond.certainty !== 'Documented' ? ' · ' + bond.certainty.toLowerCase() : ''}{bond.start ? ' · from ' + bond.start : ''}{bond.end ? ' until ' + bond.end : ''} <button type="button" className="ic-link" onClick={async () => { try { await remove(db, 'circleBonds', bond.id) } catch (e) { setError(message(e)) } }}>Remove</button><Problem error={error} /></li>
}

function AddBond({ person }: { person: Person }) {
  const { db } = useCircle()
  const [kind, setKind] = useState<(typeof bondKinds)[number]>('Parent')
  const [direction, setDirection] = useState<'of' | 'by'>('by')
  const [other, setOther] = useState<string[]>([])
  const [nature, setNature] = useState<(typeof bondNatures)[number]>('')
  const [certainty, setCertainty] = useState<(typeof certainties)[number]>('Documented')
  const [label, setLabel] = useState(''), [start, setStart] = useState(''), [end, setEnd] = useState('')
  const [error, setError] = useState(''), [done, setDone] = useState('')
  const directed = directedBonds.has(kind)
  return (
    <details className="ic-add">
      <summary>Add a family relationship</summary>
      <div className="ic-grid">
        <Pick label="Relationship" value={kind} options={bondKinds} onChange={setKind} />
        {directed && <Pick label="Direction" value={direction} options={['by', 'of']} onChange={setDirection} hint={direction === 'by' ? 'The chosen person is the ' + kind.toLowerCase() + ' of ' + personName(person) + '.' : personName(person) + ' is the ' + kind.toLowerCase() + ' of the chosen person.'} />}
        <Pick label="Nature" value={nature} options={bondNatures} onChange={setNature} />
        <Pick label="Certainty" value={certainty} options={certainties} onChange={setCertainty} />
        <Text label="Your own word for it (optional)" value={label} onChange={setLabel} placeholder="e.g. Nani, godmother, chosen sister" />
        <When label="From" value={start} onChange={setStart} /><When label="Until" value={end} onChange={setEnd} />
      </div>
      <PeoplePick label="Related person" value={other} onChange={setOther} multi={false} />
      <button type="button" onClick={async () => {
        setError(''); setDone('')
        if (!other[0]) { setError('Choose the related person.'); return }
        const [from, to] = directed && direction === 'by' ? [other[0], person.id] : [person.id, other[0]]
        try { await save(db, 'circleBonds', { from, to, kind, nature, certainty, label, start, end }); setDone('Relationship added.'); setOther([]); setLabel('') } catch (e) { setError(message(e)) }
      }}>Add relationship</button>
      <Problem error={error} />{done && <p role="status" className="ic-saved">{done}</p>}
    </details>
  )
}

export function Edit({ id }: { id: string }) {
  const { db } = useCircle()
  const result = useLiveQuery(async () => ({ id, row: id === 'new' ? null : ((await db.rows('circlePeople').get(id)) ?? (false as const)) }), [db, id])
  const stored = result?.id === id ? result.row : undefined
  if (stored === undefined) return <p role="status">Opening…</p>
  if (stored === false) return <><h1>Person unavailable</h1><Link to={href('people')}>Back to People</Link></>
  return <PersonForm key={id} row={stored ?? undefined} />
}

function PersonForm({ row: opened }: { row?: Person }) {
  const { db } = useCircle()
  const go = useNavigate()
  const [params] = useSearchParams()
  const location = useLocation()
  const [row, setRow] = useState(opened)
  const [d, setD] = useState<Record<string, unknown>>(() => (opened ? structuredClone(opened) as Record<string, unknown> : { displayName: params.get('name') ?? '', groups: params.get('group') ? [params.get('group')] : [] }))
  const [error, setError] = useState(''), [saved, setSaved] = useState((location.state as { saved?: boolean } | null)?.saved ? 'Saved' : '')
  const [confirm, setConfirm] = useState(false)
  const groups = useLiveQuery(() => db.rows('circleGroups').orderBy('order').filter((g) => !g.archived).toArray(), [db])
  const s = (k: string) => (d[k] as string | undefined) ?? ''
  const n = (k: string) => d[k] as number | undefined
  const b = (k: string) => Boolean(d[k])
  const set = (k: string) => (v: unknown) => setD((x) => ({ ...x, [k]: v }))
  const chosenGroups = (d.groups as string[] | undefined) ?? []
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('')
    try {
      const next = await save(db, 'circlePeople', d, row, row ? 'Edited' : 'Created')
      setRow(next); setD(structuredClone(next) as Record<string, unknown>); setSaved('Saved')
      if (!row) go(href('people/' + next.id + '/edit'), { replace: true, state: { saved: true } })
    } catch (err) { setError(err instanceof Conflict ? err.message : message(err)) }
  }
  async function archive() {
    if (!row) return
    try { const next = await save(db, 'circlePeople', { archived: !row.archived }, row, row.archived ? 'Restored from archive' : 'Archived'); setRow(next); setD(structuredClone(next) as Record<string, unknown>) } catch (err) { setError(message(err)) }
  }
  return (
    <form className="ic-editor" onSubmit={submit} aria-label={row ? 'Edit person' : 'New person'}>
      <header className="ic-head"><div><p className="ic-kicker">{row ? <Link to={href('people/' + row.id)}>Our Story</Link> : <Link to={href('people')}>People</Link>}</p><h1>{row ? row.displayName : 'Add a person'}</h1></div><button className="ic-primary">Save person</button></header>
      <details className="ic-warning"><summary>Keep only what helps you remember them</summary>This archive is about other people as well as you. Avoid phone numbers, home addresses, government or financial identifiers, medical details and anything they shared in confidence. Browser storage is not encrypted, and a complete Atlas backup includes everything here.</details>
      <div className="ic-grid">
        <Text label="Name" required value={s('displayName')} onChange={set('displayName')} />
        <Text label="Nickname or what you call them" value={s('preferredName')} onChange={set('preferredName')} />
        <Text label="General location" value={s('location')} onChange={set('location')} hint="A city or region at most." />
      </div>
      <fieldset className="ic-pick"><legend>Relationship groups <small>a person can belong to several; groups never imply closeness</small></legend>
        {groups?.length ? groups.map((g) => <label key={g.id} className="ic-check"><input type="checkbox" checked={chosenGroups.includes(g.id)} onChange={(e) => set('groups')(e.target.checked ? [...chosenGroups, g.id] : chosenGroups.filter((x) => x !== g.id))} /> {g.name}</label>) : <small>No groups yet. <Link to={href('groups/new')}>Create one</Link>.</small>}
      </fieldset>
      <fieldset className="ic-rows"><legend>Birthday <small>leave the year empty if you do not know it; an age is shown only with a known year</small></legend>
        <div className="ic-grid">
          <Num label="Day" min={1} max={31} value={n('birthDay')} onChange={set('birthDay')} />
          <Pick label="Month" value={n('birthMonth') ? months[n('birthMonth')! - 1] : ''} options={['', ...months]} onChange={(v) => set('birthMonth')(v ? months.indexOf(v) + 1 : undefined)} />
          <Num label="Year (optional)" min={1000} max={9999} value={n('birthYear')} onChange={set('birthYear')} />
          <Pick label="In Life Calendar" value={(s('birthdayCalendar') || 'Generic') as never} options={calendarModes} onChange={set('birthdayCalendar')} hint="Generic shows only “Birthday”. Named adds their name, unless they are private." />
        </div>
        <Flag label="Show this birthday among upcoming occasions" value={d.reminders !== false} onChange={set('reminders')} />
      </fieldset>
      <div className="ic-grid"><When label="When we met" value={s('metWhen')} onChange={set('metWhen')} /></div>
      <Area label="How we met" value={s('metHow')} onChange={set('metHow')} />
      <Words label="Interests" value={(d.interests as string[]) ?? []} onChange={set('interests')} />
      <Area label="Things they love" value={s('preferences')} onChange={set('preferences')} hint="Useful for thoughtful gifts." privacy />
      <details className="ic-add" open={Boolean(s('context') || s('lessons'))}><summary>Teacher, mentor or collaborator</summary>
        <Area label="How the relationship began and its context" value={s('context')} onChange={set('context')} />
        <Area label="Lessons I learned from them" value={s('lessons')} onChange={set('lessons')} />
      </details>
      <Area label="Private notes" rows={4} value={s('notes')} onChange={set('notes')} privacy />
      <div className="ic-grid">
        <Pick label="Visibility" value={(s('visibility') || 'Normal') as never} options={visibilities} onChange={set('visibility')} hint="Private: never named in Calendar, retrospectives or prints unless you select them. Hidden: also kept off the Living Room and lists, without deleting anything." />
      </div>
      <Flag label="Feature in the Living Room" value={b('featured')} onChange={set('featured')} />
      <Flag label="This is me (the anchor of my family tree)" value={b('self')} onChange={set('self')} />
      <fieldset className="ic-rows"><legend>In memory</legend>
        <Flag label="This person has died" value={b('deceased')} onChange={set('deceased')} />
        {b('deceased') && <><div className="ic-grid"><When label="Date of passing (optional)" value={s('died')} onChange={set('died')} /></div><Flag label="Keep a quiet remembrance on their birthday" value={b('remember')} onChange={set('remember')} /><p className="ic-note">Birthday celebrations stop. Your shared story stays exactly as it is.</p></>}
      </fieldset>
      <Problem error={error} />
      {saved && <p role="status" className="ic-saved">{saved}</p>}
      <footer className="ic-actions">
        <button className="ic-primary">Save person</button>
        {row && <button type="button" onClick={archive}>{row.archived ? 'Restore from archive' : 'Archive'}</button>}
        {row && (confirm ? <button type="button" className="ic-danger" onClick={async () => { await remove(db, 'circlePeople', row.id); go(href('people')) }}>Confirm: delete this person and their Inner Circle links</button> : <button type="button" onClick={() => setConfirm(true)}>Delete…</button>)}
      </footer>
      {confirm && <p className="ic-note">Deleting removes this person, their family relationships and their links. The photographs, journeys, letters and transactions themselves are not touched. Archiving is usually kinder.</p>}
      {row && row.history.length > 0 && <details className="ic-history"><summary>Earlier versions ({row.history.length})</summary><ol>{[...row.history].reverse().map((h) => <li key={h.at}><time>{h.at.slice(0, 16).replace('T', ' ')}</time> · {h.note}</li>)}</ol></details>}
    </form>
  )
}

export function Duplicates() {
  const { db } = useCircle()
  const pairs = useLiveQuery(() => duplicates(db), [db])
  const [error, setError] = useState(''), [done, setDone] = useState('')
  const [pending, setPending] = useState('')
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">People</p><h1>Possible duplicates</h1></div></header>
      <p className="ic-lede">People who share a name are listed for review. Names do not identify people, so nothing is merged unless you choose to. Merging keeps every story, relationship and link.</p>
      <Problem error={error} />{done && <p role="status" className="ic-saved">{done}</p>}
      {!pairs ? <p role="status">Checking…</p> : !pairs.length ? <Empty>No possible duplicates.</Empty> : (
        <ul className="ic-dupes">
          {pairs.map(([a, b]) => {
            const k = a.id + b.id
            return (
              <li key={k}>
                <div className="ic-grid">{[a, b].map((p) => <div key={p.id}><strong><Link to={href('people/' + p.id)}>{p.displayName}</Link></strong><small>{[p.preferredName, birthdayText(p), p.location, p.metWhen && 'met ' + p.metWhen].filter(Boolean).join(' · ') || 'No other details'}</small></div>)}</div>
                {pending === k ? <div className="ic-row">
                  <button type="button" className="ic-danger" onClick={async () => { try { await merge(db, a.id, b.id); setDone('Merged into ' + a.displayName + '.'); setPending('') } catch (e) { setError(message(e)) } }}>Merge into the first ({a.displayName})</button>
                  <button type="button" className="ic-danger" onClick={async () => { try { await merge(db, b.id, a.id); setDone('Merged into ' + b.displayName + '.'); setPending('') } catch (e) { setError(message(e)) } }}>Merge into the second ({b.displayName})</button>
                  <button type="button" onClick={() => setPending('')}>Cancel</button>
                </div> : <div className="ic-row">
                  <button type="button" onClick={() => setPending(k)}>These are the same person…</button>
                  <button type="button" onClick={async () => { await markDistinct(db, a.id, b.id); setDone('Kept as different people.') }}>They are different people</button>
                </div>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
