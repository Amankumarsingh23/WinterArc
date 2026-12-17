import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import { composeAudit, composeEmergency, composeHandbook, composeInventory, composeRun, emergencyDefaults, emergencyFields, toMarkdown, toText, type Doc } from './compose'
import { people as peopleOf, wrapped } from './repository'
import { href, useAdmin } from './ui'

type Candidate = { id: string; label: string; private?: boolean }
type Built = { doc: Doc; candidates?: Candidate[]; defaults?: string[] }

async function build(db: WinterDB, doc: string, id: string, params: URLSearchParams, includePrivate: boolean, chosen: string[] | null): Promise<Built | null> {
  const pick = <T extends { id: string }>(rows: T[], defaults: string[]) => { const set = new Set(chosen ?? defaults); return rows.filter((r) => set.has(r.id)) }
  switch (doc) {
    case 'handbook': {
      const [entries, templates] = await Promise.all([db.rows('adminHandbook').orderBy('kind').filter((h) => !h.archived).limit(300).toArray(), db.rows('adminTemplates').orderBy('title').filter((t) => !t.archived).limit(100).toArray()])
      const defaults = entries.filter((h) => !h.private).map((h) => h.id)
      const set = new Set(chosen ?? defaults)
      return {
        doc: composeHandbook(entries.filter((h) => set.has(h.id)), templates.filter((t) => set.has(t.id)), includePrivate),
        candidates: [...entries.map((h) => ({ id: h.id, label: h.title, private: h.private })), ...templates.map((t) => ({ id: t.id, label: 'Checklist: ' + t.title }))], defaults,
      }
    }
    case 'run': {
      const run = await db.rows('adminRuns').get(id)
      return run ? { doc: composeRun(run, includePrivate) } : null
    }
    case 'inventory': {
      const rows = await db.rows('adminPossessions').orderBy('category').filter((p) => !p.archived).limit(1000).toArray()
      const defaults = rows.map((r) => r.id)
      return { doc: composeInventory(pick(rows, defaults), includePrivate), candidates: rows.map((r) => ({ id: r.id, label: r.name })), defaults }
    }
    case 'emergency': {
      const rows = await db.rows('adminEmergency').orderBy('order').filter((e) => !e.archived).toArray()
      const set = new Set(chosen ?? emergencyDefaults(rows))
      const ids = [...new Set(rows.flatMap((r) => r.people))]
      const people = new Map((await peopleOf(db, ids)).flatMap((p, i) => (p ? [[ids[i], p.preferredName || p.displayName] as const] : [])))
      const docs = new Map((await db.rows('adminDocuments').bulkGet([...new Set(rows.flatMap((r) => r.documentIds))])).flatMap((d) => (d ? [[d.id, { name: d.name, location: d.location }] as const] : [])))
      return { doc: composeEmergency(rows, set, people, docs), candidates: rows.flatMap((r) => emergencyFields(r).map((f) => ({ id: f.key, label: f.label, private: r.sensitive || !f.key.startsWith('t:') && !f.key.startsWith('b:') }))), defaults: emergencyDefaults(rows) }
    }
    case 'audit': {
      const a = await db.rows('adminAudits').get(id)
      return a ? { doc: composeAudit(a, includePrivate) } : null
    }
    case 'wrapped': {
      const year = Number(params.get('year'))
      const w = await wrapped(db, year)
      // Titles can name documents and organizations, so they appear only when included.
      const list = (heading: string, names: string[]) => ({ heading: heading + ' · ' + names.length, items: includePrivate ? names.map((n) => ({ title: n, lines: [] })) : [] })
      return { doc: { title: 'Life Admin Wrapped ' + year, note: 'The practical work of a year. Nothing here is a score.' + (includePrivate ? '' : ' Titles are hidden; include private details to list them.'), sections: [
        list('Cases resolved', w.cases.map((c) => c.title)), list('Transitions completed', w.runs.map((r) => r.title)), list('Maintenance and repairs', w.service.map((s) => s.title)),
        list('Documents renewed', w.renewed.map((d) => d.name)), list('Possessions acquired', w.acquired.map((p) => p.name)), list('Appointments kept', w.appointments.map((a) => a.purpose)),
        list('Memberships renewed', w.memberships.map((m) => m.organization)),
      ] } }
    }
  }
  return null
}
const privateCapable = new Set(['handbook', 'run', 'inventory', 'audit', 'wrapped'])
const names: Record<string, string> = { handbook: 'Steward’s Handbook', run: 'Checklist', inventory: 'Household inventory', emergency: 'Emergency reference sheet', audit: 'Annual review', wrapped: 'Life Admin Wrapped' }

export default function Print({ doc, id = '' }: { doc: string; id?: string }) {
  const { db } = useAdmin()
  const [params] = useSearchParams()
  const [paper, setPaper] = useState<'A4' | 'Letter'>('A4')
  const [includePrivate, setPrivate] = useState(false)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const result = useLiveQuery(() => build(db, doc, id, params, includePrivate, chosen), [db, doc, id, params.toString(), includePrivate, chosen?.join()])
  if (result === undefined) return <p role="status">Preparing…</p>
  if (!result) return <><h1>Document unavailable</h1><Link to={href()}>Steward’s Office</Link></>
  const d = result.doc
  const current = chosen ?? result.defaults ?? []
  const file = (names[doc] ?? 'life-admin').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <div className="la-print-shell">
      <style>{'@page { size: ' + paper + '; margin: 16mm; }'}</style>
      <nav className="la-print-bar" aria-label="Print options">
        <Link to={href()}>← Steward’s Office</Link>
        <label>Paper<select value={paper} onChange={(e) => setPaper(e.target.value as never)}><option>A4</option><option>Letter</option></select></label>
        {privateCapable.has(doc) && <label className="la-check"><input type="checkbox" checked={includePrivate} onChange={(e) => setPrivate(e.target.checked)} /> Include private details (locations, notes, lessons, private entries)</label>}
        <button type="button" onClick={() => window.print()}>Print</button>
        <a download={file + '.md'} href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(toMarkdown(d))}>Download Markdown</a>
        <a download={file + '.txt'} href={'data:text/plain;charset=utf-8,' + encodeURIComponent(toText(d))}>Download text</a>
      </nav>
      {doc === 'emergency' && <p className="la-print-bar la-note">Every contact name and document location must be ticked below before it prints. Nothing sensitive is selected for you.</p>}
      {result.candidates && (
        <details className="la-print-bar la-choose" open={doc === 'emergency' || !result.candidates.length || undefined}>
          <summary>Choose what to include ({current.length} of {result.candidates.length})</summary>
          <div className="la-row"><button type="button" onClick={() => setChosen(result.candidates!.map((c) => c.id))}>All</button><button type="button" onClick={() => setChosen([])}>None</button></div>
          <ul>{result.candidates.map((c) => <li key={c.id}><label className="la-check"><input type="checkbox" checked={current.includes(c.id)} onChange={(e) => setChosen(e.target.checked ? [...current, c.id] : current.filter((x) => x !== c.id))} /> {c.label}{c.private ? ' · sensitive' : ''}</label></li>)}</ul>
        </details>
      )}
      <article className={'la-doc la-doc-' + doc + ' la-' + paper} aria-label={names[doc]}>
        <header><h1 dir="auto">{d.title}</h1>{d.subtitle && <p className="la-doc-sub">{d.subtitle}</p>}{d.note && <p className="la-doc-note" dir="auto">{d.note}</p>}</header>
        {d.sections.map((s, i) => (
          <section key={s.heading + i}>
            {s.heading && <h2 dir="auto">{s.heading}</h2>}
            {s.items.map((it, j) => <div key={j} className="la-doc-item">{(it.title || it.meta) && <h3 dir="auto">{it.title}{it.meta && <span> · {it.meta}</span>}</h3>}{it.lines.map((l, k) => <p key={k} dir="auto">{l}</p>)}</div>)}
          </section>
        ))}
        {!d.sections.some((s) => s.items.length) && <p className="la-empty">Nothing selected.</p>}
      </article>
    </div>
  )
}
