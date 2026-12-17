import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import { composeAutobiography, composeBrag, composeFirstJob, composePostcard, composeResume, composeReview, toMarkdown, toText, type Doc } from './compose'
import { sortKey } from '../../core/career-schema'
import { historicalBounds } from '../../core/life-schema'
import { wrapped } from './repository'
import { href, useCareer } from './ui'

const library = async (db: WinterDB) => {
  const [experiences, achievements, projects, credentials] = await Promise.all([db.rows('careerExperiences').toArray(), db.rows('careerAchievements').toArray(), db.rows('careerProjects').toArray(), db.rows('careerCredentials').toArray()])
  return { experiences, achievements, projects, credentials }
}

/** Builds the requested document. `includePrivate` is honoured only by private documents. */
async function build(db: WinterDB, doc: string, id: string, params: URLSearchParams, includePrivate: boolean): Promise<Doc | null> {
  switch (doc) {
    case 'resume': { const r = await db.rows('careerResumes').get(id); return r ? composeResume(r, await library(db)) : null }
    case 'review': {
      const r = await db.rows('careerReviews').get(id)
      if (!r) return null
      const ids = r.sections.flatMap((s) => s.achievementIds), pids = r.sections.flatMap((s) => s.projectIds)
      const [a, p] = await Promise.all([db.rows('careerAchievements').bulkGet(ids), db.rows('careerProjects').bulkGet(pids)])
      return composeReview(r, a.filter((x) => x !== undefined), p.filter((x) => x !== undefined))
    }
    case 'brag': {
      const from = params.get('from') ?? '', to = params.get('to') ?? ''
      const range = from || to ? db.rows('careerAchievements').where('date').between(from ? from.slice(0, 4) : '', (to || '9999') + '\uffff', true, true) : db.rows('careerAchievements').toCollection()
      const rows = await range.filter((a) => !a.archived && (!from || (!!a.date && historicalBounds(a.date).to >= from)) && (!to || (!!a.date && historicalBounds(a.date).from <= to))).toArray()
      return composeBrag(rows, { from, to, includePrivate })
    }
    case 'autobiography': return composeAutobiography({ ...(await library(db)), lessons: await db.rows('careerJournal').toArray() }, { includePrivate })
    case 'firstjob': {
      const exp = (await db.rows('careerExperiences').where('type').anyOf('Employment', 'Internship').toArray()).filter((e) => e.start).sort((a, b) => sortKey(a.start).localeCompare(sortKey(b.start)))
      const employment = exp.find((e) => e.type === 'Employment') ?? exp[0]
      const [salary] = await db.rows('moneyJournal').where('kind').equals('First salary').sortBy('date')
      return composeFirstJob(employment, salary, employment ? await db.rows('careerAchievements').where('experienceId').equals(employment.id).toArray() : [])
    }
    case 'postcard': { const a = await db.rows('careerAchievements').get(id); if (!a) return null; const e = a.experienceId ? await db.rows('careerExperiences').get(a.experienceId) : undefined; return composePostcard(a, e?.organization) }
    case 'wrapped': {
      const from = params.get('from') ?? '', to = params.get('to') ?? ''
      const w = await wrapped(db, from, to)
      return {
        title: 'Career Wrapped', subtitle: from + ' – ' + to,
        sections: [
          { heading: w.achievements.length + ' documented achievements', items: w.categories.map(([c, n]) => ({ title: c, meta: String(n), lines: [] })) },
          { heading: 'Role transitions', items: w.transitions.map((t) => ({ title: t.title, meta: [t.organization, t.start].join(' · '), lines: [] })) },
          { heading: 'Projects', items: w.projects.map((p) => ({ title: p.title, meta: p.status, lines: [] })) },
          { heading: 'Credentials', items: w.credentials.map((c) => ({ title: c.name, meta: c.issued, lines: [] })) },
          { heading: 'Goals achieved', items: w.goals.map((g) => ({ title: g.title, lines: [] })) },
          { heading: 'Reflections', items: w.reflections.map((j) => ({ title: j.title, meta: j.date, lines: j.body.split('\n').filter((x) => x.trim()) })) },
        ].filter((s) => s.items.length),
      }
    }
  }
  return null
}
const privateCapable = new Set(['brag', 'autobiography'])
const names: Record<string, string> = { resume: 'Résumé', review: 'Review preparation', brag: 'Brag Book', autobiography: 'Professional Autobiography', firstjob: 'My First Job', postcard: 'Milestone postcard', wrapped: 'Career Wrapped' }

export default function Print({ doc, id = '' }: { doc: string; id?: string }) {
  const { db } = useCareer()
  const [params] = useSearchParams()
  const [paper, setPaper] = useState<'A4' | 'Letter'>('A4')
  const [includePrivate, setPrivate] = useState(false)
  const result = useLiveQuery(() => build(db, doc, id, params, includePrivate), [db, doc, id, params.toString(), includePrivate])
  if (result === undefined) return <p role="status">Preparing…</p>
  if (!result) return <><h1>Document unavailable</h1><Link to={href()}>Career Study</Link></>
  const file = (names[doc] ?? 'career').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <div className="cc-print-shell">
      <style>{'@page { size: ' + paper + '; margin: 16mm; }'}</style>
      <nav className="cc-print-bar" aria-label="Print options">
        <Link to={href()}>← Career Study</Link>
        <label>Paper<select value={paper} onChange={(e) => setPaper(e.target.value as never)}><option>A4</option><option>Letter</option></select></label>
        {privateCapable.has(doc) && <label className="cc-check"><input type="checkbox" checked={includePrivate} onChange={(e) => setPrivate(e.target.checked)} /> Include private reflections (for my eyes only)</label>}
        <button type="button" onClick={() => window.print()}>Print</button>
        <a download={file + '.md'} href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(toMarkdown(result))}>Download Markdown</a>
        <a download={file + '.txt'} href={'data:text/plain;charset=utf-8,' + encodeURIComponent(toText(result))}>Download text</a>
      </nav>
      <article className={'cc-doc cc-doc-' + doc + ' cc-' + paper} aria-label={names[doc]}>
        <header><h1>{result.title}</h1>{result.subtitle && <p className="cc-doc-sub">{result.subtitle}</p>}{result.contact && <p>{result.contact}</p>}{result.note && <p className="cc-doc-note">{result.note}</p>}</header>
        {result.sections.map((s, i) => (
          <section key={s.heading + i}>
            {s.heading && <h2>{s.heading}</h2>}
            {s.items.map((it, j) => (
              <div key={j} className="cc-doc-item">
                {(it.title || it.meta) && <h3>{it.title}{it.meta && <span> · {it.meta}</span>}</h3>}
                {it.lines.length > 0 && (it.lines.length === 1 && !it.title ? <p>{it.lines[0]}</p> : <ul>{it.lines.map((l, k) => <li key={k}>{l}</li>)}</ul>)}
              </div>
            ))}
          </section>
        ))}
      </article>
    </div>
  )
}
