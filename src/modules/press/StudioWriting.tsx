import { lazy, Suspense, useState } from 'react'
import { newId } from '../../core/identity'
import { natures, pieceKinds } from '../../core/press-schema'
import { blankPiece, figuresOf, natureLabels, pieces, sourcesOf, type Nature, type Piece, type PieceKind } from './pieces'
import { evidenceHref } from './evidence-links'
import { Link } from 'react-router-dom'
import type { Edition } from './reporting'
import { move, titleOf, type StudioProps } from './Studio'

const Bridge = lazy(() => import('./StudioBridge'))

function NatureChoice({ value, change, name }: { value?: Nature; change: (nature?: Nature) => void; name: string }) {
  return (
    <label>What kind of writing is this?
      <select aria-label={'Kind of writing for ' + name} value={value ?? ''} onChange={(e) => change((e.target.value || undefined) as Nature | undefined)}>
        <option value="">Not stated</option>
        {natures.map((n) => <option key={n} value={n}>{natureLabels[n]}</option>)}
      </select>
    </label>
  )
}

/** The records a piece rests on. They are named for the owner; none of them proves what the piece says. */
function Support({ row, piece, change, name }: { row: Edition; piece: Pick<Piece, 'evidence'>; change: (evidence: Piece['evidence']) => void; name: string }) {
  const list = piece.evidence ?? []
  const used = new Set(list.map((e) => e.source))
  const offered = [...sourcesOf(row).values()].filter((s) => s.kind !== 'photo' && !used.has(s.key))
  return (
    <details>
      <summary>Evidence ({list.length})</summary>
      <ul className="press-list">
        {list.map((e, i) => {
          const href = evidenceHref(e)
          return <li key={i}>{href ? <Link to={href}>{e.label}</Link> : e.label} <button type="button" aria-label={'Remove evidence ' + e.label} onClick={() => change(list.filter((_, at) => at !== i))}>Remove</button></li>
        })}
      </ul>
      {offered.length > 0 && list.length < 40 && (
        <label>Add a record from this edition
          <select aria-label={'Add evidence to ' + name} value="" onChange={(e) => {
            const s = offered.find((x) => x.key === e.target.value)
            if (s) change([...list, { label: s.title.slice(0, 600), source: s.key }])
          }}>
            <option value="">Choose a record</option>
            {offered.slice(0, 400).map((s) => <option key={s.key} value={s.key}>{s.title}{s.date ? ' · ' + s.date : ''}</option>)}
          </select>
        </label>
      )}
      <p className="st-note">A record shows where a statement comes from. It does not prove an interpretation.</p>
    </details>
  )
}

function PieceEditor({ row, edit, piece: p, index }: StudioProps & { piece: Piece; index: number }) {
  const d = p.kind && pieces[p.kind], name = p.title.trim() || d?.label || 'this article'
  const set = (patch: Partial<Piece>) => edit((x) => ({ ...x, articles: x.articles.map((a) => (a.id === p.id ? { ...a, ...patch } : a)) }))
  const has = (field: string) => !d || (d.fields as readonly string[]).includes(field)
  const figures = [...figuresOf(row).values()], entries = p.entries ?? []
  const photos = [...new Set([...row.photoOrder, ...(p.photos ?? [])])], sources = sourcesOf(row)
  const photoName = (id: string) => row.captions['photo:' + id] || sources.get('photo:' + id)?.title || 'Photograph'
  const [sure, ask] = useState(false)
  return (
    <details className="st-piece" open={!p.title && !p.body ? true : undefined}>
      <summary>{d?.label ?? 'Personal editorial'} · {p.title.trim() || 'untitled'} {p.origin && <small>From an external draft</small>}</summary>
      <label>{p.kind === 'quote' ? 'Name of this quote (not printed)' : 'Article title'}<input maxLength={240} value={p.title} onChange={(e) => set({ title: e.target.value })} /></label>
      {d && has('deck') && <label>Standfirst<input maxLength={600} value={p.deck ?? ''} onChange={(e) => set({ deck: e.target.value || undefined })} /></label>}
      {d && has('byline') && <label>Byline<input maxLength={240} value={p.byline ?? ''} onChange={(e) => set({ byline: e.target.value || undefined })} /></label>}
      {has('body') && <label>{p.kind === 'quote' ? 'The quoted words' : 'Article body'}<textarea rows={p.kind === 'brief' || p.kind === 'quote' ? 3 : 8} maxLength={20000} value={p.body} onChange={(e) => set({ body: e.target.value })} /></label>}
      {d && has('attribution') && <label>Whose words are these?<input maxLength={240} value={p.attribution ?? ''} onChange={(e) => set({ attribution: e.target.value || undefined })} /></label>}
      {d?.entry && (
        <fieldset>
          <legend>Lines</legend>
          {entries.map((e, i) => (
            <div className="st-entry" key={i}>
              <label>{d.entry![0]}<input maxLength={240} value={e.label} onChange={(ev) => set({ entries: entries.map((x, at) => (at === i ? { ...x, label: ev.target.value } : x)) })} /></label>
              <label>{d.entry![1]}<input maxLength={2000} value={e.text} onChange={(ev) => set({ entries: entries.map((x, at) => (at === i ? { ...x, text: ev.target.value } : x)) })} /></label>
              <span className="st-buttons">
                <button type="button" disabled={!i} onClick={() => set({ entries: move(entries, i, -1) })}>Line up</button>
                <button type="button" onClick={() => set({ entries: entries.filter((_, at) => at !== i) })}>Remove line</button>
              </span>
            </div>
          ))}
          <button type="button" disabled={entries.length >= 40} onClick={() => set({ entries: [...entries, { label: '', text: '' }] })}>Add a line</button>
          {p.kind === 'timeline' && row.reports.some((r) => r.sources.some((s) => s.kind === 'milestone' && s.date)) && !entries.length && (
            <button type="button" onClick={() => set({ entries: row.reports.flatMap((r) => r.sources).filter((s) => s.kind === 'milestone' && s.date && (!s.sensitive || row.selections.includes(s.key))).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 40).map((s) => ({ label: s.date!, text: s.title })) })}>Start from recorded milestones</button>
          )}
        </fieldset>
      )}
      {p.kind === 'figures' && (
        <fieldset>
          <legend>Figures to illustrate (up to 12)</legend>
          {figures.map((m) => (
            <label key={m.key} className="pw-check"><input type="checkbox" checked={!!p.figures?.includes(m.key)} disabled={!p.figures?.includes(m.key) && (p.figures?.length ?? 0) >= 12} onChange={(e) => set({ figures: e.target.checked ? [...(p.figures ?? []), m.key] : p.figures?.filter((k) => k !== m.key) })} />{m.label}: {m.value ?? 'Unrecorded'}</label>
          ))}
          {!figures.length && <p>No figures have been counted yet.</p>}
        </fieldset>
      )}
      {d && has('photos') && (
        <fieldset>
          <legend>Photographs</legend>
          {photos.map((id) => {
            const at = p.photos?.indexOf(id) ?? -1
            return (
              <div className="st-buttons" key={id}>
                <label className="pw-check"><input type="checkbox" checked={at >= 0} disabled={at < 0 && (p.photos?.length ?? 0) >= 24} onChange={(e) => set({ photos: e.target.checked ? [...(p.photos ?? []), id] : p.photos?.filter((x) => x !== id) })} />{photoName(id)}</label>
                {at > 0 && <button type="button" aria-label={'Show ' + photoName(id) + ' earlier'} onClick={() => set({ photos: move(p.photos!, at, -1) })}>Earlier</button>}
              </div>
            )
          })}
          {!photos.length && <p>Choose photographs under Stories and photographs first.</p>}
          {has('arrangement') && <label>Arrangement<select value={p.arrangement ?? 'Essay'} onChange={(e) => set({ arrangement: e.target.value as Piece['arrangement'] })}><option>Essay</option><option>Contact sheet</option></select></label>}
        </fieldset>
      )}
      {d && (
        <div className="press-filters">
          <label>Department
            <select aria-label={'Department for ' + name} value={p.department ?? 'editorial'} onChange={(e) => set({ department: e.target.value as Piece['department'] })}>
              {[...new Set([...row.sections.filter((s) => s !== 'back' && s !== 'historical'), 'editorial' as const, ...(p.department ? [p.department] : [])])].map((id) => <option key={id} value={id}>{titleOf(row, id)}{row.sections.includes(id) ? '' : ' (not in this edition)'}</option>)}
            </select>
          </label>
          {p.kind !== 'figures' && <NatureChoice name={name} value={p.nature} change={(nature) => set({ nature })} />}
        </div>
      )}
      {d && p.kind !== 'figures' && <Support row={row} piece={p} name={name} change={(evidence) => set({ evidence: evidence?.length ? evidence : undefined })} />}
      <label className="pw-check"><input type="checkbox" checked={p.sensitive} onChange={(e) => set({ sensitive: e.target.checked })} />Private article</label>
      <span className="st-buttons">
        <button type="button" disabled={!index} onClick={() => edit({ articles: move(row.articles, index, -1) })}>Move article up</button>
        <button type="button" disabled={index === row.articles.length - 1} onClick={() => edit({ articles: move(row.articles, index, 1) })}>Move article down</button>
        {/* Writing is asked about once more; an empty piece simply goes. */}
        {sure ? <><button type="button" onClick={() => edit((x) => ({ ...x, articles: x.articles.filter((a) => a.id !== p.id) }))}>Yes, remove this writing</button><button type="button" onClick={() => ask(false)}>Keep it</button></>
          : <button type="button" onClick={() => (p.body.trim() || entries.length ? ask(true) : edit((x) => ({ ...x, articles: x.articles.filter((a) => a.id !== p.id) })))}>Remove article</button>}
      </span>
    </details>
  )
}

export default function Writing(props: StudioProps) {
  const { row, edit } = props
  const [kind, choose] = useState<PieceKind>('article')
  const [assist, open] = useState(!!row.bridge)
  const modern = row.layoutVersion === 2
  const credit = (at: 'front' | 'back') => row.credits?.[at]
  const setCredit = (at: 'front' | 'back', patch: object) => edit((x) => ({ ...x, credits: { ...x.credits, [at]: { ...x.credits?.[at], ...patch } } }))
  const milestones = row.reports.flatMap((r) => r.sources).filter((s) => s.kind === 'milestone' && (!s.sensitive || row.selections.includes(s.key))).slice(0, 4)
  return (
    <>
      <h2>Writing</h2>
      <p>Every word here is yours. Nothing is required except a headline: an edition with a few lines is complete.</p>
      <fieldset>
        <legend>Front page</legend>
        <label>Main headline<input maxLength={240} value={row.headline} onChange={(e) => edit({ headline: e.target.value })} /></label>
        {milestones.map((s) => <button type="button" key={s.key} onClick={() => edit({ headline: s.title })}>Use milestone headline · {s.title}</button>)}
        <label>Subtitle<input maxLength={600} value={row.subtitle} onChange={(e) => edit({ subtitle: e.target.value })} /></label>
        {modern && <label>Front page byline<input maxLength={240} value={row.byline ?? ''} onChange={(e) => edit({ byline: e.target.value || undefined })} /></label>}
        <label>Cover story<textarea rows={10} maxLength={20000} value={row.coverStory} onChange={(e) => edit({ coverStory: e.target.value })} /></label>
        {modern && (
          <>
            <NatureChoice name="the front page" value={credit('front')?.nature} change={(nature) => setCredit('front', { nature })} />
            {credit('front')?.origin && <p className="st-note">This story began as an external draft.</p>}
            <Support row={row} piece={credit('front') ?? {}} name="the front page" change={(evidence) => setCredit('front', { evidence: evidence?.length ? evidence : undefined })} />
          </>
        )}
      </fieldset>
      {modern && (
        <section className="st-assist" aria-label="External assistant">
          <button type="button" aria-expanded={assist} onClick={() => open(!assist)}>Work with an outside writing assistant</button>
          <p className="st-note">Optional. Atlas prepares a prompt you can read and copy, and checks the answer you paste back. Atlas itself sends nothing.</p>
          {assist && <Suspense fallback={<p role="status">Opening…</p>}><Bridge {...props} /></Suspense>}
        </section>
      )}
      <fieldset>
        <legend>{modern ? 'Articles and features' : 'Personal editorial articles'}</legend>
        {row.articles.map((p, i) => <PieceEditor key={p.id} {...props} piece={p} index={i} />)}
        {modern ? (
          <div className="st-add">
            <label>New piece<select value={kind} onChange={(e) => choose(e.target.value as PieceKind)}>{pieceKinds.map((k) => <option key={k} value={k}>{pieces[k].label}</option>)}</select></label>
            <button type="button" disabled={row.articles.length >= 50} onClick={() => edit((x) => ({ ...x, articles: [...x.articles, blankPiece(kind)] }))}>Add to this edition</button>
            <p className="st-note">{pieces[kind].note}</p>
          </div>
        ) : (
          <button type="button" onClick={() => edit((x) => ({ ...x, articles: [...x.articles, { id: newId(), title: '', body: '', sensitive: true }] }))}>Add authored article</button>
        )}
        <p>What mattered? What surprised you? What would you like your future self to remember?</p>
      </fieldset>
      <h3>Department reports</h3>
      <p className="st-note">Atlas writes a plain sentence for each department from its figures. Your wording replaces it, and refreshing the records never changes what you wrote.</p>
      {row.reports.filter((r) => row.sections.includes(r.id) && !['back', 'editorial'].includes(r.id)).map((r) => (
        <details key={r.id} className="st-desk">
          <summary>Edit article · {titleOf(row, r.id)}</summary>
          <p>{r.prose}</p>
          <label>Editorial wording (blank uses generated text)<textarea rows={5} maxLength={20000} value={row.edits[r.id] ?? ''} onChange={(e) => edit((x) => ({ ...x, edits: { ...x.edits, [r.id]: e.target.value } }))} /></label>
          <button type="button" disabled={!row.edits[r.id]} onClick={() => edit((x) => ({ ...x, edits: Object.fromEntries(Object.entries(x.edits).filter(([k]) => k !== r.id)) }))}>Reset to generated</button>
        </details>
      ))}
      {modern && (
        <>
          <label>Back page headline (optional)<input maxLength={240} value={row.backTitle ?? ''} onChange={(e) => edit({ backTitle: e.target.value || undefined })} /></label>
          <label>Back page standfirst (optional)<input maxLength={600} value={row.backDeck ?? ''} onChange={(e) => edit({ backDeck: e.target.value || undefined })} /></label>
        </>
      )}
      <label>Back page · Looking ahead or a personal note<textarea rows={5} maxLength={20000} value={row.back} onChange={(e) => edit({ back: e.target.value })} /></label>
      {row.back.trim() && !row.sections.includes('back') && <p className="st-note">The back page is not in this edition. Include it under Departments to print it.</p>}
    </>
  )
}
