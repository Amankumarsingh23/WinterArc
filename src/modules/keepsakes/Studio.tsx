import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePicture } from '../../core/attachments'
import type { WinterDB } from '../../core/database'
import { formatDay } from '../../core/date-label'
import { newId } from '../../core/identity'
import { keepsakeLimits, lights, portraitDesigns, postcardDesigns, scenes, seasons, type Composition, type Leaf } from '../../core/keepsake-schema'
import type { World } from '../../core/practice-ui'
import { attachmentKey } from '../memories/repository'
import { blank, dateText, draftPath, follow, full, keepsakePath, move, papers, plainTitle, suggested, toggle, verbatim } from './compose'
import { findPhotos, findSources, readOffer, sourceKinds, type Material, type PhotoChoice, type Quote } from './material'
import { alike, keep, saveDraft, type Version } from './repository'
import { Stage, useShown } from './Stage'
import { drawingFor, surprise, type Scene } from './subjects'

const sceneNames: Partial<Record<Scene, string>> = { Summit: 'Mountain', Reading: 'Bookshelf', Study: 'Study desk', Making: 'Maker’s table', Pattern: 'Pattern of the figures', None: 'No engraving' }
/** These bring their own light, or have none. */
const unlit: readonly Scene[] = ['Night', 'None']

export type Opening = { c: Composition; touched: boolean; at?: Version; revises?: string }
type Edit = (patch: Partial<Composition>) => void
const pure = ({ id, date, caption, print, bytes }: PhotoChoice): Leaf['photos'][number] => ({ id, date, caption, print, bytes })

function Thumb({ db, id, label }: { db: WinterDB; id: string; label: string }) {
  const url = usePicture(db, attachmentKey(id), true)
  return url ? <img src={url} alt={label} loading="lazy" /> : <span className="ks-blank" aria-hidden="true" />
}
function Order({ name, at, of, go }: { name: string; at: number; of: number; go: (by: -1 | 1) => void }) {
  return (
    <span className="ks-order">
      <button type="button" aria-label={'Move ' + name + ' up'} disabled={!at} onClick={() => go(-1)}>↑</button>
      <button type="button" aria-label={'Move ' + name + ' down'} disabled={at === of - 1} onClick={() => go(1)}>↓</button>
    </span>
  )
}
const Panel = ({ title, children }: { title: string; children: ReactNode }) => <section className="ks-panel" aria-label={title}><h2>{title}</h2>{children}</section>

/** The records of one day. What is chosen comes first, in the order it is printed. */
function Records({ leaf, m, personal, edit }: { leaf: Leaf; m: Material; personal: boolean; edit: (leaf: Leaf) => void }) {
  const [all, show] = useState(false)
  const rest = m.items.filter((i) => !leaf.items.some((x) => x.key === i.key) && (personal || i.privacy === 'standard'))
  const others = m.figures.filter((f) => !leaf.figures.some((x) => x.metric === f.metric) && (personal || f.privacy === 'standard'))
  const limit = full(leaf), name = (i: Leaf['items'][number]) => i.kind + (i.text ? ', ' + i.text : '')
  const item = (i: Leaf['items'][number], on: boolean, n = 0) => (
    <li key={i.key}>
      <label><input type="checkbox" checked={on} disabled={!on && limit.items} onChange={() => edit({ ...leaf, items: toggle(leaf.items, { key: i.key, table: i.table, id: i.id, world: i.world, kind: i.kind, text: i.text }, (a, b) => a.key === b.key, keepsakeLimits.items) })} /><span>{i.text ?? i.kind}<small>{i.kind} · {i.world}</small></span></label>
      {on && leaf.items.length > 1 && <Order name={name(i)} at={n} of={leaf.items.length} go={(by) => edit({ ...leaf, items: move(leaf.items, n, by) })} />}
    </li>
  )
  return (
    <>
      {!m.items.length && <p>{m.future ? 'This day has not come yet. Plans are not shown as things that happened.' : 'Atlas holds no eligible records for this day. That does not mean nothing happened.'}</p>}
      {!!leaf.items.length && <ul className="ks-picks" aria-label="On the page">{leaf.items.map((i, n) => item(i, true, n))}</ul>}
      {!!rest.length && <><h3>Also recorded</h3><ul className="ks-picks" aria-label="Also recorded">{(all ? rest : rest.slice(0, 12)).map((i) => item(i, false))}</ul></>}
      {rest.length > 12 && <button type="button" onClick={() => show(!all)}>{all ? 'Show fewer' : 'Show all ' + rest.length}</button>}
      {limit.items && <p>A page holds at most {keepsakeLimits.items} records. Remove one to add another.</p>}
      {(!!leaf.figures.length || !!others.length) && (
        <>
          <h3>Figures</h3>
          <ul className="ks-picks" aria-label="Figures">
            {[...leaf.figures.map((f, n) => ({ f, on: true, n })), ...others.map((f) => ({ f, on: false, n: 0 }))].map(({ f, on, n }) => (
              <li key={f.metric}>
                <label><input type="checkbox" checked={on} disabled={!on && limit.figures} onChange={() => edit({ ...leaf, figures: toggle(leaf.figures, { metric: f.metric, label: f.label, value: f.value }, (a, b) => a.metric === b.metric, keepsakeLimits.figures) })} /><span>{f.label}: {f.value.toLocaleString('en-IN')}</span></label>
                {on && leaf.figures.length > 1 && <Order name={f.label} at={n} of={leaf.figures.length} go={(by) => edit({ ...leaf, figures: move(leaf.figures, n, by) })} />}
              </li>
            ))}
          </ul>
        </>
      )}
      {!!m.unmeasured.length && <p>Recorded without a measurement: {m.unmeasured.join(', ')}.</p>}
    </>
  )
}
function Photos({ db, leaf, choices, one, edit, search }: { db: WinterDB; leaf: Leaf; choices: PhotoChoice[]; one: boolean; edit: (leaf: Leaf) => void; search?: boolean }) {
  const [query, ask] = useState(''), [open, show] = useState(false)
  const found = useLiveQuery(() => (open ? findPhotos(db, query) : []), [db, open, query]) ?? []
  const shown = [...choices, ...found.filter((p) => !choices.some((c) => c.id === p.id))]
  const pick = (p: PhotoChoice) => edit({ ...leaf, photos: one ? (leaf.photos.some((x) => x.id === p.id) ? [] : [pure(p)]) : toggle(leaf.photos, pure(p), (a, b) => a.id === b.id, keepsakeLimits.photos) })
  return (
    <>
      {!shown.length && <p>{search ? 'No photograph is connected to this.' : 'No visible photograph has this date.'}</p>}
      <ul className="ks-photos">
        {shown.map((p) => {
          const on = leaf.photos.some((x) => x.id === p.id), label = p.caption || 'Photograph of ' + dateText(p.date)
          return <li key={p.id}><button type="button" aria-pressed={on} disabled={!on && !one && full(leaf).photos} onClick={() => pick(p)}><Thumb db={db} id={p.id} label={label} /><span>{p.caption || dateText(p.date)}</span>{p.people && <small>Connected to someone</small>}</button></li>
        })}
      </ul>
      {search && (open ? <label>Find a photograph<input type="search" value={query} onChange={(e) => ask(e.target.value)} placeholder="Caption, tag or date" /></label> : <button type="button" onClick={() => show(true)}>Choose from Memory Lane</button>)}
      {leaf.photos.map((p, n) => (
        <div key={p.id} className="ks-caption">
          <label>Caption{leaf.photos.length > 1 ? ' ' + (n + 1) : ''}<input value={p.caption} maxLength={600} onChange={(e) => edit({ ...leaf, photos: leaf.photos.map((x) => (x.id === p.id ? { ...x, caption: e.target.value } : x)) })} /></label>
          {leaf.photos.length > 1 && <Order name={p.caption || 'photograph ' + (n + 1)} at={n} of={leaf.photos.length} go={(by) => edit({ ...leaf, photos: move(leaf.photos, n, by) })} />}
        </div>
      ))}
    </>
  )
}
function Quotes({ c, quotes, personal, edit }: { c: Composition; quotes: Quote[]; personal: boolean; edit: Edit }) {
  const chosen = c.quote && quotes.find((q) => q.key.table === c.quote!.table && q.key.id === c.quote!.id)
  const list = quotes.filter((q) => personal || !q.private || q === chosen)
  if (!list.length) return <p>Nothing written in Atlas is eligible here. {!personal && quotes.length ? 'Personal records are not shown.' : ''}</p>
  return (
    <>
      <label>Use recorded words
        <select value={chosen ? chosen.key.table + ':' + chosen.key.id : ''} onChange={(e) => { const q = list.find((x) => x.key.table + ':' + x.key.id === e.target.value); edit({ quote: q && { text: q.text.slice(0, 6000), nature: q.nature === 'quotation' ? 'quotation' : 'reflection', credit: q.title ?? '', table: q.key.table, id: q.key.id } }) }}>
          <option value="">None</option>
          {list.map((q) => <option key={q.key.table + q.key.id} value={q.key.table + ':' + q.key.id}>{[q.kind, q.title].filter(Boolean).join(' · ')}: {q.text.slice(0, 60)}</option>)}
        </select>
      </label>
      {c.quote && chosen && (
        <>
          <label>Part to print<textarea rows={4} maxLength={6000} value={c.quote.text} onChange={(e) => edit({ quote: { ...c.quote!, text: e.target.value } })} /></label>
          <p>{verbatim(c.quote.text, chosen.text) ? (chosen.nature === 'quotation' ? 'A recorded quotation.' : 'Your own recorded words.') + ' You can shorten it to one continuous part.' : 'These are no longer the recorded words. Shorten the passage without rewording it.'}</p>
          <label>Credit<input value={c.quote.credit} maxLength={600} onChange={(e) => edit({ quote: { ...c.quote!, credit: e.target.value } })} /></label>
        </>
      )}
    </>
  )
}
function Source({ world: { db, today }, c, choose }: { world: World; c: Composition; choose: (source: Composition['source'], date?: string) => void }) {
  const [query, ask] = useState('')
  const kind = sourceKinds.find((k) => k.type === c.source.type)!
  const found = useLiveQuery(() => (kind.table ? findSources(db, kind.type, query) : []), [db, kind.type, kind.table, query])
  return (
    <>
      <label>Made from<select value={c.source.type} onChange={(e) => choose({ type: e.target.value as Composition['source']['type'] })}>{sourceKinds.map((k) => <option key={k.type} value={k.type}>{k.label}</option>)}</select></label>
      {kind.type === 'day' && <label>Date<input type="date" max={today} value={c.leaves[0].date} onChange={(e) => e.target.value && choose({ type: 'day' }, e.target.value)} /></label>}
      {kind.type === 'custom' && <label>Date, if it has one<input type="date" value={c.leaves[0].date} onChange={(e) => choose({ type: 'custom' }, e.target.value)} /></label>}
      {kind.table && (
        <>
          <label>Find<input type="search" value={query} onChange={(e) => ask(e.target.value)} placeholder="Title or date" /></label>
          <ul className="ks-sources" aria-label={kind.label}>{found?.map((r) => <li key={r.id}><button type="button" aria-pressed={c.source.id === r.id} onClick={() => choose({ type: kind.type, table: kind.table, id: r.id })}>{r.title}<small>{dateText(r.date)}</small></button></li>)}</ul>
          {found && !found.length && <p>Nothing here matches. Only things that happened are offered, not plans or wishes.</p>}
        </>
      )}
    </>
  )
}

export function Studio({ world, opening }: { world: World; opening: Opening }) {
  const { db, zone, today } = world, go = useNavigate()
  const [c, set] = useState(opening.c)
  // Until the owner chooses something, the page follows Atlas's own first selection.
  const [touched, touch] = useState(opening.touched), [styled, style] = useState(opening.touched), [drawn, draw] = useState(opening.touched)
  const [at, version] = useState<Version>(() => opening.at ?? { id: newId() })
  const [personal, reveal] = useState(opening.touched), [over, setOver] = useState<string[]>([])
  const [status, say] = useState(''), [busy, work] = useState(false)
  const card = c.kind === 'Postcard', dates = c.leaves.map((l) => l.date)
  const key = JSON.stringify([c.kind, c.source, dates])
  const read = useLiveQuery(async () => ({ key, offer: await readOffer(db, zone, today, c.kind, c.source, dates), before: await alike(db, c) }), [db, zone, today, key])
  const offer = read?.key === key ? read.offer : undefined, before = read?.key === key ? read.before : []

  // What is on the page: the owner's choices, read again from the records as they are now.
  const gone: string[] = [], changed: string[] = []
  const leaves = c.leaves.map((own, i): Leaf => {
    if (!offer) return own
    if (card) {
      const first = offer.photos.find((p) => !p.people) ?? (c.source.type === 'photograph' ? offer.photos[0] : undefined)
      const dated = offer.source ? { ...own, date: offer.source.date, through: offer.source.through } : own
      return touched ? dated : { ...dated, photos: first ? [pure(first)] : [] }
    }
    if (!touched) {
      const start = suggested(own, offer.materials[i]), open = offer.materials[i].photos.filter((p) => !p.people)
      // Another page of the same day begins with another photograph, when there is one.
      return open.length > 1 ? { ...start, photos: [pure(open[before.length % open.length])] } : start
    }
    const now = follow(own, offer.materials[i])
    gone.push(...now.gone)
    changed.push(...now.changed)
    return { ...now.leaf, photos: now.leaf.photos.filter((p) => offer.materials[i].photos.some((x) => x.id === p.id) || (gone.push(p.caption || 'A photograph'), false)) }
  })
  const fallback = c.kind === 'Then & Now' ? formatDay(dates[0], { day: 'numeric', month: 'long' }) + ', ' + dates.map((d) => d.slice(0, 4)).join(' and ') : (card && offer?.source?.title) || plainTitle(leaves[0].date)
  const draft: Composition = { ...c, title: c.title.trim() || fallback.slice(0, 240), leaves, design: card && !styled ? (leaves[0].photos.length ? 'Photograph' : 'Engraving') : c.design, inked: c.inked && leaves.some((l) => l.photos.length) ? true : undefined }
  const shown = useShown(db, draft)
  const checked: Composition = !shown ? draft : { ...draft, leaves: leaves.map((l) => ({ ...l, photos: l.photos.filter((p) => shown.states.get(p.id) === 'ready' || (gone.push(p.caption || 'A photograph'), false)) })) }
  // The engraving follows the day until the owner picks one. It is stored only on a page that shows it.
  const engraved = card ? checked.design === 'Engraving' : c.kind === 'Portrait' && !checked.leaves[0].photos.length
  const own = drawingFor(checked, before.map((r) => r.drawn)), pictured = checked.leaves.some((l) => l.photos.length)
  const final: Composition = { ...checked, scene: drawn ? c.scene : own.scene, art: !engraved ? undefined : drawn ? c.art : own.art }
  const source = c.quote && offer?.quotes.find((q) => q.key.table === c.quote!.table && q.key.id === c.quote!.id)
  if (c.quote && offer && !source) { gone.push('The recorded words'); final.quote = undefined }

  const typed = JSON.stringify([c.title, c.subtitle, c.reflection, c.message, c.place, c.quote?.text])
  const [saved, setSaved] = useState(typed)
  const preview = useRef<HTMLDivElement>(null)
  const latest = useRef({ final, at, unsaved: false })
  useEffect(() => { latest.current = { final, at, unsaved: typed !== saved && !busy } })
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (latest.current.unsaved) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      // Words typed here are kept as a draft when the owner walks away to another room.
      const { final, at, unsaved } = latest.current
      if (unsaved) void saveDraft(db, final, at, opening.revises).catch(() => {})
    }
  }, [db, opening.revises])

  const edit: Edit = (patch) => { set((now) => ({ ...now, ...patch })); say('') }
  const change = (i: number, leaf: Leaf) => { touch(true); edit({ leaves: final.leaves.map((l, n) => (n === i ? leaf : l)) }) }
  const restart = (source: Composition['source'], next: string[], note: string) => {
    const leaves = blank(c.kind, source, next).leaves, { season, moon } = drawingFor({ kind: c.kind, source, leaves }).art
    touch(false)
    // A drawing the owner picked stays, under the sky of the new date.
    set({ ...c, source, quote: undefined, place: '', leaves, art: c.art && { ...c.art, season, moon } })
    say(note)
  }
  const redraw = (patch: Pick<Composition, 'scene'> & Partial<Pick<Composition, 'art'>>) => { draw(true); edit({ art: final.art ?? own.art, ...patch }) }
  /** Nothing is chosen for the owner: this only runs when asked, and each press can be followed by another. */
  const amuse = () => {
    if (engraved) return redraw(surprise(final))
    const looks = (card ? [final.design] : portraitDesigns).flatMap((design) => [undefined, true as const].map((inked) => ({ design, inked }))).filter((l) => l.design !== final.design || l.inked !== final.inked)
    edit(looks[Math.floor(Math.random() * looks.length)])
  }
  const problem = !offer || !shown ? 'Reading the records…'
    : card && c.source.type !== 'day' && c.source.type !== 'custom' && !c.source.id ? 'Choose what this postcard is made from.'
      : offer.missing ? 'The record this postcard came from is gone, hidden or archived.'
        : final.quote && source && !verbatim(final.quote.text, source.text) ? 'The quotation no longer matches the recorded words.'
          : final.leaves.some((l) => l.date > today) && c.kind !== 'Postcard' ? 'A portrait is made from a day that has happened.'
            : over.length && !c.long ? 'There is more here than fits.' : ''
  const act = (name: string, run: () => Promise<void>) => async () => {
    work(true)
    say(name)
    try { await run() } catch (error) { say(error instanceof Error ? error.message : 'It could not be saved.') } finally { work(false) }
  }
  const save = act('Saving…', async () => {
    const row = await saveDraft(db, final, at, opening.revises)
    version({ id: row.id, updated: row.updated })
    setSaved(typed)
    say('Draft saved. It follows your records until you keep it.')
    if (!opening.at) window.history.replaceState(window.history.state, '', '#' + draftPath(row.id))
  })
  const finish = act('Keeping…', async () => {
    const { row, existing } = await keep(db, final, at, opening.revises)
    latest.current.unsaved = false
    setSaved(typed)
    go(keepsakePath(row.id), { state: existing ? 'This is already in your cabinet, so nothing was added.' : 'Kept.', replace: true })
  })
  const designs = card ? postcardDesigns : portraitDesigns
  const hidden = offer?.materials.some((m) => m.items.some((i) => i.privacy !== 'standard') || m.figures.some((f) => f.privacy !== 'standard')) || offer?.quotes.some((q) => q.private)
  return (
    <>
      <h1>{card ? 'Postcard studio' : c.kind === 'Then & Now' ? 'Then & Now' : 'Portrait studio'}</h1>
      {opening.revises && <p>This is a revised copy. The keepsake it came from stays as it is.</p>}
      <button type="button" className="ks-jump ks-no-print" onClick={() => preview.current?.scrollIntoView()}>See the page</button>
      <div className="ks-studio">
        <div className="ks-controls">
          {card ? <Panel title="Made from"><Source world={world} c={c} choose={(source, date) => restart(source, [date ?? (source.type === 'day' ? today : '')], '')} /></Panel> : c.kind === 'Portrait' && (
            <Panel title="Day">
              <label>Date<input type="date" min="1000-01-01" max={today} value={dates[0]} onChange={(e) => e.target.value && restart({ type: 'day' }, [e.target.value], 'The records of the new day were chosen. Your own words are still here.')} /></label>
            </Panel>
          )}
          {!!before.length && (
            <p className="ks-notice">Already kept {c.kind === 'Postcard' ? 'from this' : 'for this date'}: {before.slice(-5).map((r, i) => <span key={r.id}>{i > 0 && ', '}<Link to={keepsakePath(r.id)}>{r.title}</Link></span>)}{before.length > 5 && ` and ${before.length - 5} more`}. This will be another one.</p>
          )}
          <Panel title="Words">
            <label>Title<input value={c.title} maxLength={240} placeholder={fallback} onChange={(e) => edit({ title: e.target.value })} /></label>
            {offer && !!offer.titles.length && !card && <div className="ks-chips" aria-label="Suggested titles">{offer.titles.map((t) => <button type="button" key={t} onClick={() => edit({ title: t })}>{t}</button>)}</div>}
            <label>Subtitle<input value={c.subtitle} maxLength={240} onChange={(e) => edit({ subtitle: e.target.value })} /></label>
            {card && (
              <>
                <label>Place<input value={c.place} maxLength={240} onChange={(e) => edit({ place: e.target.value })} /></label>
                {!!offer?.places.length && <div className="ks-chips" aria-label="Recorded places">{offer.places.map((p) => <button type="button" key={p} onClick={() => edit({ place: p.slice(0, 240) })}>{p}</button>)}</div>}
                <label>Message<textarea rows={5} maxLength={6000} value={c.message} onChange={(e) => edit({ message: e.target.value })} /></label>
              </>
            )}
            <label>{card ? 'Short reflection' : 'Reflection'}<textarea rows={card ? 2 : 4} maxLength={6000} value={c.reflection} onChange={(e) => edit({ reflection: e.target.value })} /></label>
          </Panel>
          {hidden && <label className="ks-check"><input type="checkbox" checked={personal} onChange={(e) => reveal(e.target.checked)} /> Also offer personal records, such as the journal, people, career and letters</label>}
          {offer?.materials.map((m, i) => !card && (
            <Panel key={i} title={c.kind === 'Then & Now' ? dateText(m.date) : 'Recorded that day'}>
              <Records leaf={final.leaves[i]} m={m} personal={personal} edit={(l) => change(i, l)} />
              <h3>Photographs</h3>
              <Photos db={db} leaf={final.leaves[i]} choices={m.photos} one={false} edit={(l) => change(i, l)} />
            </Panel>
          ))}
          {card && offer && <Panel title="Photograph"><Photos db={db} leaf={final.leaves[0]} choices={offer.photos} one search edit={(l) => { change(0, l); if (!styled && l.photos.length) edit({ design: 'Photograph' }) }} /></Panel>}
          {offer && <Panel title="Recorded words"><Quotes c={c} quotes={offer.quotes} personal={personal} edit={edit} /></Panel>}
          <Panel title="Layout">
            <fieldset><legend>Design</legend>{designs.map((d) => <label key={d} className="ks-check"><input type="radio" name="design" checked={final.design === d} disabled={d === 'Photograph' && !final.leaves[0].photos.length} onChange={() => { style(true); edit({ design: d }) }} /> {d}</label>)}</fieldset>
            {engraved && (
              <>
                <label>{card ? 'Scene' : 'Engraving'}<select value={final.scene} onChange={(e) => redraw({ scene: e.target.value as Scene })}>{scenes.filter((s) => s === final.scene || (s === 'None' ? !card : s !== 'Pattern' || !!final.leaves[0].figures.length)).map((s) => <option key={s} value={s}>{sceneNames[s] ?? s}</option>)}</select><small>A decoration. It describes nothing that happened.</small></label>
                {final.art && !unlit.includes(final.scene) && (
                  <>
                    <label>Light<select value={final.art.light} onChange={(e) => redraw({ scene: final.scene, art: { ...final.art!, light: e.target.value as (typeof lights)[number] } })}>{lights.map((l) => <option key={l}>{l}</option>)}</select></label>
                    {final.scene !== 'Pattern' && <label>Season<select value={final.art.season} onChange={(e) => redraw({ scene: final.scene, art: { ...final.art!, season: e.target.value as (typeof seasons)[number] } })}>{seasons.map((s) => <option key={s}>{s}</option>)}</select></label>}
                  </>
                )}
              </>
            )}
            {pictured && <label className="ks-check"><input type="checkbox" checked={!!final.inked} onChange={(e) => edit({ inked: e.target.checked ? true : undefined })} /> Print photographs in Atlas ink</label>}
            <label>Size<select value={c.size} onChange={(e) => edit({ size: e.target.value as Composition['size'] })}>{(card ? (['Card', 'Large card'] as const) : (['Page', 'Compact'] as const)).map((s) => <option key={s} value={s}>{papers[s].label}</option>)}</select></label>
            {!card && <label className="ks-check"><input type="checkbox" checked={c.long} onChange={(e) => edit({ long: e.target.checked })} /> Allow more than one page</label>}
          </Panel>
        </div>
        <div className="ks-preview" ref={preview}>
          {!!gone.length && <p className="ks-notice" role="status">No longer available, so left out: {[...new Set(gone)].join('; ')}.</p>}
          {!!changed.length && <p className="ks-notice" role="status">Updated from the record: {[...new Set(changed)].join('; ')}.</p>}
          {!!over.length && !c.long && (
            <div className="ks-notice" role="alert">
              <p>{card ? 'The ' + over.join(' and ').toLowerCase() + ' of this card holds more than fits.' : 'This is more than one page holds.'} Nothing has been cut. Choose less, or:</p>
              {c.size === 'Compact' && <button type="button" onClick={() => edit({ size: 'Page' })}>Use a full page</button>}
              {c.size === 'Card' && <button type="button" onClick={() => edit({ size: 'Large card' })}>Use the large card</button>}
              {c.kind === 'Portrait' && !final.leaves[0].photos.length && final.scene !== 'None' && <button type="button" onClick={() => redraw({ scene: 'None' })}>Leave out the engraving</button>}
              {!card && <button type="button" onClick={() => edit({ long: true })}>Let it run to more pages</button>}
              {c.size === 'Large card' && <p>Shorten the message or the quotation.</p>}
            </div>
          )}
          <Stage c={final} shown={offer && shown} onOver={setOver} />
          {(engraved || pictured) && (
            <div className="ks-actions">
              <button type="button" disabled={!shown} onClick={amuse}>Surprise me</button>
              {engraved && final.art && final.scene !== 'None' && <button type="button" onClick={() => redraw({ scene: final.scene, art: { ...final.art!, seed: Math.floor(Math.random() * 1_000_000) } })}>Draw it again</button>}
              {pictured && !final.inked && own.art.seed % 3 === 0 && <p>An idea for this one: <button type="button" onClick={() => edit({ inked: true })}>Try it in Atlas ink</button></p>}
            </div>
          )}
          <p className="ks-private">Private to this device. A copy for someone else is prepared separately, after you keep it.</p>
          <div className="ks-actions">
            <button type="button" className="ks-primary" disabled={busy || !!problem} onClick={finish}>Keep it</button>
            <button type="button" disabled={busy || !offer} onClick={save}>Save draft</button>
            <p role="status">{status || problem}</p>
          </div>
        </div>
      </div>
    </>
  )
}
