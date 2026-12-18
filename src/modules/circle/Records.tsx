import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { newId } from '../../core/identity'
import {
  calendarModes, celebrationStates, giftForms, giftStatuses, heritageKinds, intentionKinds, intentionStatuses, momentKinds, occasionKinds, quoteKinds, reliabilities, words,
  type CircleKey,
} from '../../core/circle-schema'
import { collections, Conflict, dateOf, giftSpending, label, remove, save, type Circle, type Slug } from './repository'
import { Area, Empty, Flag, href, List as Words, message, Num, PeopleNames, PeoplePick, Pick, Problem, Refs, Text, useCircle, When, type Ref } from './ui'
import { liveParams } from '../../core/live-params'

const size = 30
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const blank: Partial<Record<CircleKey, () => Record<string, unknown>>> = {
  circleGroups: () => ({ name: '' }),
  circleMoments: () => ({ kind: 'Shared chapter', title: '' }),
  circleOccasions: () => ({ kind: 'Anniversary', title: '', recurrence: 'Annual', month: new Date().getMonth() + 1 }),
  circleGifts: () => ({ title: '', form: 'Purchase', status: 'Idea', currency: 'INR' }),
  circleIntentions: () => ({ title: '', kind: 'Intention', status: 'Hoped for' }),
  circleGratitude: () => ({ title: '' }),
  circleHeritage: () => ({ kind: 'Family story', title: '', reliability: 'Remembered story' }),
}
const filters: Partial<Record<CircleKey, readonly string[]>> = {
  circleMoments: momentKinds, circleOccasions: occasionKinds, circleGifts: giftStatuses, circleIntentions: intentionStatuses, circleHeritage: heritageKinds,
}
const ledes: Partial<Record<CircleKey, string>> = {
  circleMoments: 'Chapters, milestones, reunions and meaningful conversations. Relationships change; earlier chapters stay as they were.',
  circleGratitude: 'A quiet collection of kindnesses you remember. Nothing is counted or owed.',
  circleHeritage: 'Family stories, traditions, recipes and places, in any language. Record them a little at a time.',
  circleIntentions: 'Things you would like to do for the people you love. Intentions can change, pause or be let go without guilt.',
  circleGifts: 'Thoughtful ideas: purchases, experiences, handmade things, letters and acts of kindness. Estimates are never spending.',
  circleGroups: 'Ways of organizing people. Groups never say how close or important anyone is.',
}

export function Collection({ slug }: { slug: Slug }) {
  const { db, layout } = useCircle()
  const { key, label: title, one } = collections[slug]
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '', kind = params.get('kind') ?? '', person = params.get('person') ?? '', archived = params.get('archived') === '1'
  const page = Number(params.get('page') ?? 0)
  const update = (patch: Record<string, string>) => setParams(() => { const p = liveParams(); for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k); if (!('page' in patch)) p.delete('page'); return p }, { replace: true })
  const result = useLiveQuery(async () => {
    const t = db.rows(key)
    const term = words(q)
    const indexed = (key === 'circleMoments' || key === 'circleHeritage') && term.length
    let c = indexed ? t.where('terms').startsWith(term[0]).distinct() : person && key !== 'circleGroups' ? t.where('people').equals(person) : key === 'circleGroups' ? t.orderBy('order') : t.orderBy('updated').reverse()
    const needle = q.trim().toLowerCase()
    c = c.filter((r) => {
      const x = r as unknown as Record<string, unknown>
      return Boolean(x.archived) === archived && (!kind || x.kind === kind || x.status === kind) && (!person || ((x.people as string[] | undefined) ?? []).includes(person)) &&
        (!needle || (indexed ? term.every((w) => (x.terms as string[]).some((y) => y.startsWith(w))) : label(key, r as Circle).toLowerCase().includes(needle)))
    })
    const rows = await c.offset(page * size).limit(size + 1).toArray()
    return { rows: rows.slice(0, size), more: rows.length > size }
  }, [db, key, q, kind, person, archived, page])
  const options = filters[key]
  return (
    <div className="ic-collection">
      <header className="ic-head"><div><p className="ic-kicker">Inner Circle</p><h1>{title}</h1></div><Link className="ic-primary" to={href(slug + '/new' + (person ? '?person=' + person : ''))}>＋ New {one}</Link></header>
      {ledes[key] && <p className="ic-lede">{ledes[key]}</p>}
      <div className="ic-filters" role="search">
        <input aria-label={'Search ' + title} placeholder="Search" value={q} onChange={(e) => update({ q: e.target.value })} />
        {options && <select aria-label="Filter" value={kind} onChange={(e) => update({ kind: e.target.value })}><option value="">All</option>{options.map((o) => <option key={o}>{o}</option>)}</select>}
        <label className="ic-check"><input type="checkbox" checked={archived} onChange={(e) => update({ archived: e.target.checked ? '1' : '' })} /> Archived</label>
        {person && <span className="ic-chip">With <PeopleNames ids={[person]} /><button type="button" aria-label="Show everyone" onClick={() => update({ person: '' })}>×</button></span>}
        {slug === 'gratitude' && <Link to={href('print/gratitude')}>Make a Gratitude Book</Link>}
        {slug === 'heritage' && <Link to={href('print/heritage')}>Make a Family Heritage Book</Link>}
      </div>
      {!result ? <p role="status">Opening…</p> : !result.rows.length ? <Empty>{q || kind || person || archived ? 'Nothing matches.' : 'Nothing recorded here yet.'}</Empty> : (
        <ul className={'ic-list' + (layout === 'Compact' ? ' ic-dense' : '')}>
          {result.rows.map((r) => {
            const x = r as unknown as Record<string, unknown>
            return <li key={r.id}><Link to={href(slug + '/' + r.id)}><small>{[dateOf(key, r as Circle) || (key === 'circleGroups' ? '' : 'Undated'), x.kind, x.status, x.private ? 'Private' : '', x.language].filter(Boolean).join(' · ')}</small><strong>{label(key, r as Circle)}</strong></Link></li>
          })}
        </ul>
      )}
      <nav className="ic-pager" aria-label="Pages">{page > 0 && <button type="button" onClick={() => update({ page: String(page - 1) })}>Newer</button>}{result?.more && <button type="button" onClick={() => update({ page: String(page + 1) })}>Older</button>}</nav>
    </div>
  )
}

/** Records that show the cross-world Connections panel (Phase 6B). */
const connected = new Set<string>(['circleMoments', 'circleHeritage', 'circleOccasions', 'circleGroups'])
export function Record({ slug, id }: { slug: Slug; id: string }) {
  const { db } = useCircle()
  const key = collections[slug].key
  const result = useLiveQuery(async () => ({ id, row: id === 'new' ? null : ((await db.rows(key).get(id)) ?? (false as const)) }), [db, key, id])
  const stored = result?.id === id ? result.row : undefined
  if (stored === undefined) return <p role="status">Opening…</p>
  if (stored === false) return <><h1>Record unavailable</h1><Link to={href(slug)}>Back to {collections[slug].label}</Link></>
  return (
    <>
      <Editor key={slug + id} slug={slug} row={(stored as Circle | null) ?? undefined} />
      {stored && connected.has(key) && <ConnectionsPanel table={key} id={(stored as { id: string }).id} />}
    </>
  )
}

type Set = (k: string) => (v: unknown) => void
function Editor({ slug, row: opened }: { slug: Slug; row?: Circle }) {
  const [row, setRow] = useState(opened)
  const { db } = useCircle()
  const go = useNavigate()
  const [params] = useSearchParams()
  const { key, one } = collections[slug]
  const [d, setD] = useState<Record<string, unknown>>(() => row ? structuredClone(row) as Record<string, unknown> : { ...blank[key]?.(), ...(params.get('person') ? { people: [params.get('person')] } : {}) })
  const [error, setError] = useState('')
  const location = useLocation()
  const [saved, setSaved] = useState((location.state as { saved?: boolean } | null)?.saved ? 'Saved' : '')
  const [confirm, setConfirm] = useState(false)
  const s = (k: string) => (d[k] as string | undefined) ?? ''
  const b = (k: string) => Boolean(d[k])
  const a = <T,>(k: string) => (d[k] as T[] | undefined) ?? []
  const set: Set = (k) => (v) => setD((x) => ({ ...x, [k]: v }))
  const people = { value: a<string>('people'), onChange: set('people') as (v: string[]) => void }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('')
    try {
      const next = await save(db, key, d, row as never, row ? 'Edited' : 'Created')
      setRow(next as Circle); setD(structuredClone(next) as Record<string, unknown>); setSaved('Saved')
      if (!row) go(href(slug + '/' + next.id), { replace: true, state: { saved: true } })
    } catch (err) { setError(err instanceof Conflict ? err.message : message(err)) }
  }
  async function archive() {
    if (!row) return
    const was = (row as { archived: boolean }).archived
    try { const next = await save(db, key, { archived: !was }, row as never, was ? 'Restored from archive' : 'Archived'); setRow(next as Circle); setD(structuredClone(next) as Record<string, unknown>) } catch (err) { setError(message(err)) }
  }
  const body = (() => {
    switch (key) {
      case 'circleGroups': return <>
        <Text label="Group name" required value={s('name')} onChange={set('name')} placeholder="Family, University friends, Mentors…" />
        <Area label="Description" value={s('description')} onChange={set('description')} />
        <Num label="Order in lists" min={0} max={10000} value={(d.order as number | undefined) ?? 0} onChange={(v) => set('order')(v ?? 0)} />
        {row && <p><Link to={href('people?group=' + row.id)}>People in this group</Link> · <Link to={href('print/album?group=' + row.id)}>Friendship Album</Link></p>}
      </>
      case 'circleMoments': return <Moment s={s} b={b} a={a} set={set} people={people} />
      case 'circleOccasions': return <OccasionForm d={d} s={s} b={b} a={a} set={set} people={people} />
      case 'circleGifts': return <Gift s={s} b={b} a={a} set={set} people={people} d={d} />
      case 'circleIntentions': return <>
        <Text label="What I hope to do" required value={s('title')} onChange={set('title')} placeholder="Take my parents to the mountains" />
        <PeoplePick label="For or with" {...people} />
        <div className="ic-grid">
          <Pick label="Kind" value={(s('kind') || 'Intention') as never} options={intentionKinds} onChange={set('kind')} />
          <Pick label="Status" value={(s('status') || 'Hoped for') as never} options={intentionStatuses} onChange={set('status')} />
          <When label="Someday around (optional)" value={s('target')} onChange={set('target')} />
        </div>
        <Flag label="They explicitly agreed to this together with me" value={b('agreed')} onChange={set('agreed')} />
        <p className="ic-note">Leave this unticked unless they said so. An intention is yours; it does not commit anyone else. Changing, pausing or letting go is part of the record, never a failure.</p>
        <Area label="Why it matters" value={s('motivation')} onChange={set('motivation')} />
        <DreamPick value={s('dreamId')} onChange={set('dreamId')} />
        <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['journeys', 'places', 'creativeProjects', 'hobbies', 'envelopes', 'memories', 'lifeEntries']} />
        <Area label="Reflection" value={s('reflection')} onChange={set('reflection')} privacy />
      </>
      case 'circleGratitude': return <>
        <Text label="What I am grateful for" required value={s('title')} onChange={set('title')} />
        <PeoplePick label="Who" {...people} />
        <div className="ic-grid"><When label="When (optional)" value={s('date')} onChange={set('date')} /></div>
        <Area label="What happened" rows={4} value={s('what')} onChange={set('what')} />
        <Area label="Why it mattered" rows={3} value={s('why')} onChange={set('why')} />
        <Area label="Reflection" value={s('reflection')} onChange={set('reflection')} privacy />
        <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['memories', 'envelopes', 'brainEntries', 'lifeEntries', 'photoCollections']} legend="Photograph, letter, lesson or story" />
      </>
      case 'circleHeritage': return <Heritage s={s} b={b} a={a} set={set} people={people} d={d} />
    }
    return null
  })()
  const title = row ? label(key, row) : 'New ' + one
  return (
    <form className="ic-editor" onSubmit={submit} aria-label={(row ? 'Edit ' : 'New ') + one}>
      <header className="ic-head"><div><p className="ic-kicker"><Link to={href(slug)}>{collections[slug].label}</Link></p><h1>{title}</h1></div><button className="ic-primary">Save {one}</button></header>
      {body}
      <Problem error={error} />
      {saved && <p role="status" className="ic-saved">{saved}</p>}
      <footer className="ic-actions">
        <button className="ic-primary">Save {one}</button>
        {row && <button type="button" onClick={archive}>{(row as { archived: boolean }).archived ? 'Restore from archive' : 'Archive'}</button>}
        {row && (confirm ? <button type="button" className="ic-danger" onClick={async () => { await remove(db, key, row.id); go(href(slug)) }}>Confirm permanent deletion</button> : <button type="button" onClick={() => setConfirm(true)}>Delete…</button>)}
      </footer>
      {row && 'history' in row && row.history.length > 0 && <details className="ic-history"><summary>Earlier versions ({row.history.length})</summary><ol>{[...row.history].reverse().map((h) => <li key={h.at}><time>{h.at.slice(0, 16).replace('T', ' ')}</time> · {h.note}</li>)}</ol></details>}
    </form>
  )
}

type P = { s: (k: string) => string; b: (k: string) => boolean; a: <T>(k: string) => T[]; set: Set; people: { value: string[]; onChange: (v: string[]) => void }; d?: Record<string, unknown> }

function Moment({ s, b, a, set, people }: P) {
  type Q = { id: string; text: string; kind: (typeof quoteKinds)[number]; speaker?: string }
  const quotes = a<Q>('quotes')
  const conversation = s('kind') === 'Meaningful conversation'
  const q = (i: number, patch: Partial<Q>) => set('quotes')(quotes.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  return <>
    <div className="ic-grid">
      <Pick label="Kind" value={(s('kind') || 'Shared chapter') as never} options={momentKinds} onChange={(v) => { set('kind')(v); if (v === 'Reflection') set('private')(true) }} />
      <When label="From" value={s('start')} onChange={set('start')} /><When label="Until (optional)" value={s('end')} onChange={set('end')} />
    </div>
    <Text label="Title" required value={s('title')} onChange={set('title')} />
    <PeoplePick label="People" {...people} />
    {conversation && <Area label="Context" value={s('context')} onChange={set('context')} />}
    <Area label={conversation ? 'What we talked about' : 'What happened'} rows={5} value={s('body')} onChange={set('body')} />
    {conversation && <Area label="What I learned" value={s('lesson')} onChange={set('lesson')} />}
    {conversation && <fieldset className="ic-rows"><legend>Words worth keeping <small>mark whether you are paraphrasing from memory or quoting a recording or letter</small></legend>
      {quotes.map((x, i) => <div key={x.id} className="ic-section">
        <Area label={'Words ' + (i + 1)} value={x.text} onChange={(v) => q(i, { text: v })} />
        <div className="ic-grid"><Pick label="This is a" value={x.kind} options={quoteKinds} onChange={(v) => q(i, { kind: v })} /><PeoplePick label="Said by" value={x.speaker ? [x.speaker] : []} onChange={(v) => q(i, { speaker: v[0] })} multi={false} /></div>
        <button type="button" onClick={() => set('quotes')(quotes.filter((_, j) => j !== i))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => set('quotes')([...quotes, { id: newId(), text: '', kind: 'Remembered paraphrase' }])}>＋ Add words</button>
      <p className="ic-note">Never invent a quotation. Keep confidences out unless the person is happy for you to keep them.</p>
    </fieldset>}
    <Flag label="Private reflection (left out of books and retrospectives)" value={b('private')} onChange={set('private')} />
    <p className="ic-note">You never need to explain why a relationship changed or ended.</p>
    <Refs value={a<Ref>('refs')} onChange={set('refs')} />
  </>
}

function OccasionForm({ s, b, a, set, people, d }: P) {
  type C = { id: string; year: number; status: (typeof celebrationStates)[number]; note: string }
  const cs = a<C>('celebrations')
  const c = (i: number, patch: Partial<C>) => set('celebrations')(cs.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  const n = (k: string) => d![k] as number | undefined
  return <>
    <Text label="Occasion" required value={s('title')} onChange={set('title')} />
    <div className="ic-grid">
      <Pick label="Kind" value={(s('kind') || 'Anniversary') as never} options={occasionKinds} onChange={set('kind')} />
      <Pick label="Repeats" value={(s('recurrence') || 'Annual') as never} options={['Annual', 'Once']} onChange={set('recurrence')} />
      <Num label="Day" min={1} max={31} value={n('day')} onChange={set('day')} />
      <Pick label="Month" value={n('month') ? months[n('month')! - 1] : 'January'} options={months} onChange={(v) => set('month')(months.indexOf(v) + 1)} />
      <Num label="Year (optional for annual)" min={1000} max={9999} value={n('year')} onChange={set('year')} />
    </div>
    <p className="ic-note">Birthdays live on each person. Use this for anniversaries, family celebrations, remembrance and reunions.</p>
    <PeoplePick label="People" {...people} />
    <div className="ic-grid"><Pick label="In Life Calendar" value={(s('calendar') || 'Generic') as never} options={calendarModes} onChange={set('calendar')} hint="Generic shows only the kind, such as “Anniversary”." /></div>
    <Flag label="Show among upcoming occasions" value={d!.reminders !== false} onChange={set('reminders')} />
    <Flag label="Hide this occasion (kept, but not shown or projected)" value={b('hidden')} onChange={set('hidden')} />
    <p className="ic-note">Atlas shows upcoming occasions when you open it. It cannot send notifications while closed.</p>
    <fieldset className="ic-rows"><legend>Celebrations <small>planned and celebrated are kept separately, year by year</small></legend>
      {cs.map((x, i) => <div key={x.id} className="ic-grid"><Num label="Year" min={1000} max={9999} value={x.year} onChange={(v) => c(i, { year: v ?? x.year })} /><Pick label="Status" value={x.status} options={celebrationStates} onChange={(v) => c(i, { status: v })} /><Text label="Note" value={x.note} onChange={(v) => c(i, { note: v })} /><button type="button" onClick={() => set('celebrations')(cs.filter((_, j) => j !== i))}>Remove</button></div>)}
      <button type="button" onClick={() => set('celebrations')([...cs, { id: newId(), year: new Date().getFullYear(), status: 'Planned', note: '' }])}>＋ Plan or record a celebration</button>
    </fieldset>
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['memories', 'photoCollections', 'journeys', 'envelopes', 'calendarEvents', 'lifeEntries']} />
  </>
}

function Gift({ s, a, set, people, d }: P) {
  const { db } = useCircle()
  const [q, setQ] = useState('')
  const linked = a<string>('transactions')
  const occasions = useLiveQuery(() => db.rows('circleOccasions').filter((o) => !o.archived).limit(200).toArray(), [db])
  const spending = useLiveQuery(() => giftSpending(db, linked), [db, linked.join()])
  const options = useLiveQuery(async () => (q.trim() ? db.rows('moneyTransactions').orderBy('date').reverse().filter((t) => !linked.includes(t.id) && (t.date.includes(q.trim()) || (t.payee ?? '').toLowerCase().includes(q.trim().toLowerCase()))).limit(8).toArray() : []), [db, q, linked.join()])
  const budget = d!.budget as number | undefined
  return <>
    <Text label="Gift idea" required value={s('title')} onChange={set('title')} />
    <PeoplePick label="For" {...people} />
    <div className="ic-grid">
      <Pick label="Kind of gift" value={(s('form') || 'Purchase') as never} options={giftForms} onChange={set('form')} />
      <Pick label="Status" value={(s('status') || 'Idea') as never} options={giftStatuses} onChange={set('status')} />
      <When label="Around (optional)" value={s('target')} onChange={set('target')} />
      <label className="ic-field">Occasion<select value={s('occasionId')} onChange={(e) => set('occasionId')(e.target.value || null)}><option value="">None</option>{occasions?.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
    </div>
    <div className="ic-grid">
      <Num label="Estimated budget (optional)" min={0} value={budget === undefined ? undefined : budget / 100} onChange={(v) => set('budget')(v === undefined ? null : v * 100)} hint="An estimate only. It is never counted as spending." />
      <Text label="Currency" value={s('currency') || 'INR'} onChange={(v) => set('currency')(v.toUpperCase().slice(0, 3))} />
    </div>
    <Area label="Why this would mean something" value={s('motivation')} onChange={set('motivation')} />
    <Words label="Related interests" value={a('interests')} onChange={set('interests')} />
    <fieldset className="ic-pick"><legend>Actual spending in MoneyOS</legend>
      <p className="ic-note">If you bought it, link the MoneyOS transaction. Nothing financial is copied or created here.</p>
      {spending?.map((t) => <span key={t.id} className="ic-chip"><Link to={'/atlas/money/ledger/' + t.id}>{t.date}{t.payee ? ' · ' + t.payee : ''} · {t.status}</Link><button type="button" aria-label="Unlink transaction" onClick={() => set('transactions')(linked.filter((x) => x !== t.id))}>×</button></span>)}
      {linked.length > (spending?.length ?? 0) && <small>Some linked transactions are unavailable.</small>}
      <input aria-label="Find a MoneyOS transaction" placeholder="Search by date (YYYY-MM-DD) or payee" value={q} onChange={(e) => setQ(e.target.value)} />
      {options?.map((t) => <button type="button" className="ic-option" key={t.id} onClick={() => { set('transactions')([...linked, t.id]); setQ('') }}>＋ {t.date}{t.payee ? ' · ' + t.payee : ''}</button>)}
    </fieldset>
    <Area label="Reflection" value={s('reflection')} onChange={set('reflection')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['envelopes', 'memories', 'creativeProjects', 'journeys']} />
  </>
}

function DreamPick({ value, onChange }: { value: string; onChange: (v: unknown) => void }) {
  const { db } = useCircle()
  const [q, setQ] = useState('')
  const current = useLiveQuery(async () => (value ? (await db.rows('dreams').get(value)) ?? null : null), [db, value])
  const options = useLiveQuery(async () => (q.trim() ? db.rows('dreams').filter((x) => x.title.toLowerCase().includes(q.trim().toLowerCase())).limit(6).toArray() : []), [db, q])
  return (
    <fieldset className="ic-pick"><legend>Before 30 ambition</legend>
      {value && <span className="ic-chip">{current ? <Link to={'/atlas/before-30/edit/' + value}>{current.title}</Link> : 'Unavailable ambition'}<button type="button" aria-label="Unlink ambition" onClick={() => onChange(null)}>×</button></span>}
      {!value && <input aria-label="Find a Before 30 ambition" placeholder="Search Before 30" value={q} onChange={(e) => setQ(e.target.value)} />}
      {options?.map((x) => <button type="button" className="ic-option" key={x.id} onClick={() => { onChange(x.id); setQ('') }}>＋ {x.title}</button>)}
    </fieldset>
  )
}

function Heritage({ s, b, a, set, people }: P) {
  const recipe = s('kind') === 'Recipe'
  return <>
    <div className="ic-grid">
      <Pick label="Kind" value={(s('kind') || 'Family story') as never} options={heritageKinds} onChange={set('kind')} />
      <Text label="Language" value={s('language')} onChange={set('language')} placeholder="Hindi, Gujarati, English…" />
      <Pick label="How certain is this?" value={(s('reliability') || 'Remembered story') as never} options={reliabilities} onChange={set('reliability')} />
    </div>
    <Text label="Title" required value={s('title')} onChange={set('title')} />
    <Area label={recipe ? 'About this recipe' : 'The story'} rows={10} value={s('body')} onChange={set('body')} hint="Write in any language or script. Nothing is translated or changed." />
    {recipe && <><Words label="Ingredients" value={a('ingredients')} onChange={set('ingredients')} hint="Separate with commas, as the family measures them." /><Area label="Method" rows={6} value={s('method')} onChange={set('method')} /></>}
    <div className="ic-grid">
      <When label="When it happened" value={s('when')} onChange={set('when')} />
      <Text label="Era, in words" value={s('era')} onChange={set('era')} placeholder="During my grandmother's childhood" />
      <Text label="Place" value={s('place')} onChange={set('place')} placeholder="Village, town or region" />
    </div>
    <PeoplePick label="People in this story" {...people} />
    <fieldset className="ic-rows"><legend>Source</legend>
      <PeoplePick label="Told by" value={s('storyteller') ? [s('storyteller')] : []} onChange={(v) => set('storyteller')(v[0] ?? null)} multi={false} />
      <div className="ic-grid"><Text label="Or storyteller's name" value={s('storytellerName')} onChange={set('storytellerName')} /><When exact label="Recorded on" value={s('recorded')} onChange={set('recorded')} /></div>
      <Area label="Source and attribution" value={s('source')} onChange={set('source')} hint="A letter, a document, a conversation, a family elder." />
    </fieldset>
    <Flag label="Private (left out of the Heritage Book unless you include it)" value={b('private')} onChange={set('private')} />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['memories', 'photoCollections', 'places', 'journeys', 'lifeEntries', 'brainEntries']} legend="Photographs, places and chapters" />
  </>
}
