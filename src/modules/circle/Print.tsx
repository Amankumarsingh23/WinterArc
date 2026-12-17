import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import { composeGratitude, composeHeritage, composePostcard, composeStory, composeTree, toMarkdown, toText, type Doc, type StoryEntry } from './compose'
import { family, generationName, resolve, retrospective, type Person } from './repository'
import { href, Thumb, useCircle } from './ui'

type Candidate = { id: string; label: string; private?: boolean }
type Built = { doc: Doc; candidates?: Candidate[]; defaults?: string[] }
const firstPhoto = (refs: { table: string; id: string }[]) => refs.find((r) => r.table === 'memories')?.id

async function peopleMap(db: WinterDB, ids: string[]) {
  return new Map((await db.rows('circlePeople').bulkGet([...new Set(ids)])).flatMap((p) => (p ? [[p.id, p] as const] : [])))
}
/** Story entries from selection keys: `s:<shared id>` for linked records, `r:<id>` for Inner Circle records. */
async function entries(db: WinterDB, keys: string[]): Promise<StoryEntry[]> {
  const out: StoryEntry[] = []
  for (const key of keys) {
    const id = key.slice(2)
    if (key.startsWith('s:')) {
      const link = await db.rows('circleShared').get(id)
      if (!link) continue
      const [ref] = await resolve(db, [{ table: link.table, id: link.target }])
      if (ref) out.push({ kind: 'ref', ref, note: link.note })
      continue
    }
    const moment = await db.rows('circleMoments').get(id)
    if (moment) { out.push({ kind: 'moment', row: moment }); continue }
    const gratitude = await db.rows('circleGratitude').get(id)
    if (gratitude) { out.push({ kind: 'gratitude', row: gratitude }); continue }
    const heritage = await db.rows('circleHeritage').get(id)
    if (heritage) { out.push({ kind: 'heritage', row: heritage }); continue }
    for (const k of ['circleOccasions', 'circleIntentions', 'circleGifts'] as const) {
      const r = await db.rows(k).get(id)
      if (r) { out.push({ kind: 'other', title: r.title, date: 'target' in r ? r.target : r.year ? String(r.year) : '', label: 'kind' in r ? r.kind : 'Gift' }); break }
    }
  }
  return out
}

async function build(db: WinterDB, doc: string, id: string, params: URLSearchParams, includePrivate: boolean, chosen: string[] | null): Promise<Built | null> {
  const pick = <T extends { id: string }>(rows: T[], defaults: string[]) => { const set = new Set(chosen ?? defaults); return rows.filter((r) => set.has(r.id)) }
  switch (doc) {
    case 'story':
    case 'postcard': {
      const person = await db.rows('circlePeople').get(id)
      if (!person) return null
      const list = await entries(db, (params.get('items') ?? '').split(',').filter(Boolean))
      const people = await peopleMap(db, list.flatMap((e) => ('row' in e ? e.row.people : [])))
      if (doc === 'postcard') return list[0] ? { doc: composePostcard(person, list[0], people) } : null
      return { doc: composeStory(person, list, people, includePrivate) }
    }
    case 'heritage': {
      const rows = await db.rows('circleHeritage').orderBy('kind').filter((h) => !h.archived).limit(300).toArray()
      const people = await peopleMap(db, rows.flatMap((r) => [...r.people, ...(r.storyteller ? [r.storyteller] : [])]))
      const defaults = rows.filter((r) => !r.private).map((r) => r.id)
      const chosenRows = pick(rows, defaults)
      return { doc: composeHeritage(chosenRows, people, includePrivate, new Map(chosenRows.flatMap((r) => { const p = firstPhoto(r.refs); return p ? [[r.id, p]] : [] }))), candidates: rows.map((r) => ({ id: r.id, label: r.title, private: r.private })), defaults }
    }
    case 'gratitude': {
      const rows = await db.rows('circleGratitude').orderBy('date').filter((g) => !g.archived).limit(300).toArray()
      const people = await peopleMap(db, rows.flatMap((r) => r.people))
      const defaults = rows.map((r) => r.id)
      const chosenRows = pick(rows, defaults)
      return { doc: composeGratitude(chosenRows, people, includePrivate, new Map(chosenRows.flatMap((r) => { const p = firstPhoto(r.refs); return p ? [[r.id, p]] : [] }))), candidates: rows.map((r) => ({ id: r.id, label: r.title })), defaults }
    }
    case 'album': {
      const group = params.get('group')
      const ids = group ? (await db.rows('circlePeople').where('groups').equals(group).filter((p) => !p.archived).limit(200).toArray()).map((p) => p.id) : (params.get('people') ?? '').split(',').filter(Boolean)
      const people = await peopleMap(db, ids)
      const from = params.get('from') || '1000-01-01', to = params.get('to') || '9999-12-31'
      const r = await retrospective(db, from, to, ids)
      const shared = r.shared.filter((x) => x !== undefined && !x.sealed)
      const candidates = shared.map((x) => ({ id: x!.table + ':' + x!.id, label: x!.label }))
      const defaults = candidates.map((c) => c.id)
      const set = new Set(chosen ?? defaults)
      const groupName = group ? (await db.rows('circleGroups').get(group))?.name : undefined
      const visibleNames = [...people.values()].filter((p) => includePrivate || p.visibility === 'Normal').map((p) => p.preferredName || p.displayName)
      return {
        doc: { title: 'Friendship Album', subtitle: groupName ?? visibleNames.join(', '), sections: [{ heading: '', items: shared.filter((x) => set.has(x!.table + ':' + x!.id)).map((x) => ({ title: x!.label, meta: x!.date, lines: [], photo: x!.photo })) }] },
        candidates, defaults,
      }
    }
    case 'tree': {
      const focus = params.get('focus') ?? ''
      const person = await db.rows('circlePeople').get(focus)
      if (!person) return null
      const f = await family(db, focus)
      return { doc: composeTree(person, f.tiers as { generation: number; people: Person[] }[], f.edges, includePrivate, generationName) }
    }
    case 'wrapped': {
      const from = params.get('from') ?? '', to = params.get('to') ?? ''
      const w = await retrospective(db, from, to)
      return {
        doc: {
          title: 'Inner Circle Wrapped', subtitle: from + ' – ' + to, note: 'What I kept this year. Nothing here measures a relationship.',
          sections: [
            { heading: 'Shared experiences', items: w.shared.filter((x) => x && !x.sealed).slice(0, 60).map((x) => ({ title: x!.label, meta: x!.date, lines: [] })) },
            { heading: 'Chapters and conversations', items: w.moments.map((m) => ({ title: m.title, meta: m.start, lines: [] })) },
            { heading: 'Gratitude', items: w.gratitude.map((g) => ({ title: g.title, meta: g.date, lines: [] })) },
            { heading: 'Celebrations', items: w.celebrations.map((c) => ({ title: c.occasion.title, meta: String(c.year), lines: [] })) },
            { heading: 'Family stories preserved', items: w.heritage.map((h) => ({ title: h.title, meta: h.kind, lines: [] })) },
            { heading: 'People in these records', items: w.people.length ? [{ title: '', lines: [w.people.map((p) => p.preferredName || p.displayName).join(' · ')] }] : [] },
          ].filter((s) => s.items.length),
        },
      }
    }
  }
  return null
}
const privateCapable = new Set(['story', 'heritage', 'gratitude', 'tree', 'album'])
const names: Record<string, string> = { story: 'Our Story', postcard: 'Shared memory postcard', heritage: 'Family Heritage Book', gratitude: 'Gratitude Book', album: 'Friendship Album', tree: 'Family Tree', wrapped: 'Inner Circle Wrapped' }

export default function Print({ doc, id = '' }: { doc: string; id?: string }) {
  const { db } = useCircle()
  const [params] = useSearchParams()
  const [paper, setPaper] = useState<'A4' | 'Letter'>('A4')
  const [includePrivate, setPrivate] = useState(false)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const result = useLiveQuery(() => build(db, doc, id, params, includePrivate, chosen), [db, doc, id, params.toString(), includePrivate, chosen?.join()])
  if (result === undefined) return <p role="status">Preparing…</p>
  if (!result) return <><h1>Document unavailable</h1><Link to={href()}>Living Room</Link></>
  const d = result.doc
  const current = chosen ?? result.defaults ?? []
  const file = (names[doc] ?? 'inner-circle').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <div className="ic-print-shell">
      <style>{'@page { size: ' + paper + '; margin: 16mm; }'}</style>
      <nav className="ic-print-bar" aria-label="Print options">
        <Link to={href()}>← Living Room</Link>
        <label>Paper<select value={paper} onChange={(e) => setPaper(e.target.value as never)}><option>A4</option><option>Letter</option></select></label>
        {privateCapable.has(doc) && <label className="ic-check"><input type="checkbox" checked={includePrivate} onChange={(e) => setPrivate(e.target.checked)} /> Include private people, notes and reflections</label>}
        <button type="button" onClick={() => window.print()}>Print</button>
        <a download={file + '.md'} href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(toMarkdown(d))}>Download Markdown</a>
        <a download={file + '.txt'} href={'data:text/plain;charset=utf-8,' + encodeURIComponent(toText(d))}>Download text</a>
      </nav>
      {result.candidates && (
        <details className="ic-print-bar ic-choose" open={!result.candidates.length || undefined}>
          <summary>Choose what to include ({current.length} of {result.candidates.length})</summary>
          <div className="ic-row"><button type="button" onClick={() => setChosen(result.candidates!.map((c) => c.id))}>All</button><button type="button" onClick={() => setChosen([])}>None</button></div>
          <ul>{result.candidates.map((c) => <li key={c.id}><label className="ic-check"><input type="checkbox" checked={current.includes(c.id)} onChange={(e) => setChosen(e.target.checked ? [...current, c.id] : current.filter((x) => x !== c.id))} /> {c.label}{c.private ? ' · private' : ''}</label></li>)}</ul>
        </details>
      )}
      <article className={'ic-doc ic-doc-' + doc + ' ic-' + paper} aria-label={names[doc]}>
        <header><h1>{d.title}</h1>{d.subtitle && <p className="ic-doc-sub">{d.subtitle}</p>}{d.note && d.note.split('\n').map((n, i) => <p key={i} className="ic-doc-note" dir="auto">{n}</p>)}</header>
        {d.sections.map((s, i) => (
          <section key={s.heading + i}>
            {s.heading && <h2>{s.heading}</h2>}
            {s.items.map((it, j) => (
              <div key={j} className={'ic-doc-item' + (it.photo ? ' ic-doc-photo' : '')}>
                {it.photo && <Thumb id={it.photo} alt={it.title || 'Photograph'} full />}
                {(it.title || it.meta) && <h3 dir="auto">{it.title}{it.meta && <span> · {it.meta}</span>}</h3>}
                {it.lines.map((l, k) => <p key={k} dir="auto">{l}</p>)}
              </div>
            ))}
          </section>
        ))}
        {!d.sections.some((s) => s.items.length) && <p className="ic-empty">Nothing selected.</p>}
      </article>
    </div>
  )
}
