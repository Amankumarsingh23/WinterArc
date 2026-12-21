import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePicture } from '../../core/attachments'
import type { WinterDB } from '../../core/database'
import { bookChapters, captionLimit, type BookStyle } from '../../core/yearbook-schema'
import { excerptChoices, readExcerpt } from '../evidence/selection'
import { Scene } from '../keepsakes/Scenes'
import { attachmentKey } from '../memories/repository'
import { choicesOf, listOf, momentKey, reorderable, windowChoices, type Content } from './content'
import { Cover } from './Cover'
import type { ChapterId } from './line'
import type { Moment, Retrospective } from './model'
import { sheet, wingName } from './pages'
import { removeStyle, saveStyle, styles } from './repository'
import { covers, editions, letterings, palettes, papers, pens, renditions, styleOf, surprise, swatch, washOf, type Lock } from './style'
import { useHung } from './Wall'
import { present } from './walls'
import { dayText, lang } from './words'

/** The six parts of the studio. Each gets the draft and hands back what the owner changed. */
type Edit = (patch: Partial<Content>, name?: string) => void

function Thumb({ db, id, label }: { db: WinterDB; id: string; label: string }) {
  const url = usePicture(db, attachmentKey(id), true)
  return url ? <img src={url} alt={label} loading="lazy" /> : <span className="wr-blank">{label}</span>
}
const photoName = (m: Moment) => m.caption || 'Photograph of ' + dayText(m.date)
function Photos({ db, list, chosen, pick }: { db: WinterDB; list: Moment[] | undefined; chosen?: string; pick: (id: string) => void }) {
  const [all, more] = useState(false)
  if (!list) return <p>Looking for photographs…</p>
  if (!list.length) return <p>There is no photograph in these dates that may be shown.</p>
  return (
    <>
      <ul className="wr-thumbs">{(all ? list : list.slice(0, 12)).map((m) => <li key={m.id}><button type="button" aria-pressed={chosen === m.id} onClick={() => pick(m.id)}><Thumb db={db} id={m.id} label={photoName(m)} /></button></li>)}</ul>
      {list.length > 12 && !all && <button type="button" className="wr-link" onClick={() => more(true)}>Show all {list.length}</button>}
    </>
  )
}
const Keep = ({ name, on, turn }: { name: string; on: boolean; turn: () => void }) => (
  <button type="button" className="wr-lock" aria-pressed={on} aria-label={`Keep the ${name} when shuffling`} onClick={turn}>
    <svg width="13" height="15" viewBox="0 0 13 15" aria-hidden="true"><path d={on ? 'M3 7V4.5A3.5 3.5 0 0 1 10 4.5V7' : 'M3 7V4.5A3.5 3.5 0 0 1 9.6 3'} fill="none" stroke="currentColor" strokeWidth="1.5" /><rect x="1" y="7" width="11" height="7.4" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" /></svg>
    {on ? 'Kept' : 'Keep'}
  </button>
)
/** The owner's own cover, as this style would draw it. */
function MiniCover({ db, content, r, style }: { db: WinterDB; content: Content; r: Retrospective; style: BookStyle }) {
  const own = useMemo(() => ({ ...choicesOf(content), style }), [content, style]), none = useMemo(() => ({ ...r, panes: [] }), [r]), hung = useHung(db, none, style, undefined, content.coverPhoto), size = 92 / sheet.w
  return <span className="wr-mini" aria-hidden="true" style={{ width: 92, height: sheet.h * size }}><span style={{ transform: `scale(${size})` }}><Cover r={r} c={own} hung={hung} /></span></span>
}

export function Look({ db, content, r, locked, lock, restyle, edit, say }: { db: WinterDB; content: Content; r: Retrospective; locked: ReadonlySet<Lock>; lock: (k: Lock) => void; restyle: (patch: Partial<BookStyle>) => void; edit: Edit; say: (note: string) => void }) {
  const { style } = content, { from, to, through, arcId } = r.span, [picking, pick] = useState(false), seed = useRef(r.seed)
  const photos = useLiveQuery(async () => (through ? (await windowChoices(db, r, from, to)).filter((m) => m.type === 'photograph') : []), [db, from, to, arcId]), mine = useLiveQuery(() => styles(db), [db])
  // Another edition brings its own pen, letters and paper. The colours, the renditions and everything kept stay.
  const tried = useMemo(() => Object.fromEntries(editions.map(({ id }) => {
    const next: BookStyle = { ...styleOf(id), palette: style.palette, photo: style.photo, renditions: style.renditions, ...(style.cover === 'photo' && { cover: 'photo' as const }) }
    for (const l of locked) if (l !== 'edition') Object.assign(next, { [l]: style[l] })
    return [id, next]
  })), [style, locked])
  async function fromPhoto(id: string) {
    const picture = await db.pictures.get(attachmentKey(id))
    if (!picture) return say('That photograph cannot be opened.')
    const bitmap = await createImageBitmap(picture.thumbnail), canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0, 48, 48)
    bitmap.close()
    restyle({ palette: 'photo', photo: washOf(ctx.getImageData(0, 0, 48, 48).data) })
    pick(false)
  }
  const choice = <K extends 'pen' | 'letters' | 'paper' | 'cover'>(key: K, name: string, list: readonly { id: BookStyle[K]; name: string }[]) => (
    <fieldset>
      <legend>{name}<Keep name={name.toLowerCase()} on={locked.has(key)} turn={() => lock(key)} /></legend>
      <div className="wr-options">{list.map((o) => <button key={o.id} type="button" aria-pressed={style[key] === o.id} onClick={() => restyle({ [key]: o.id } as Partial<BookStyle>)}>{o.name}</button>)}</div>
    </fieldset>
  )
  return (
    <section>
      <div className="wr-surprise"><button type="button" className="wr-button wr-first" onClick={() => { seed.current = (seed.current * 31 + 7) % 999983; restyle(surprise(style, locked, seed.current)) }}>Surprise me</button><span>Anything marked Kept stays as it is.</span></div>
      <fieldset>
        <legend>Edition<Keep name="edition" on={locked.has('edition')} turn={() => lock('edition')} /></legend>
        <ul className="wr-editions">{editions.map((e) => <li key={e.id}><button type="button" aria-pressed={style.edition === e.id} onClick={() => restyle(tried[e.id])}><MiniCover db={db} content={content} r={r} style={style.edition === e.id ? style : tried[e.id]} /><strong>{e.name}</strong><small>{e.about}</small></button></li>)}</ul>
      </fieldset>
      <fieldset>
        <legend>Colours<Keep name="colours" on={locked.has('palette')} turn={() => lock('palette')} /></legend>
        <div className="wr-options">{palettes.map((p) => {
          const s = p.id === 'photo' ? style.photo : swatch(p.id)
          return <button key={p.id} type="button" aria-pressed={style.palette === p.id} aria-expanded={p.id === 'photo' ? picking : undefined} onClick={() => (p.id === 'photo' ? pick(!picking) : restyle({ palette: p.id }))}>{s && <span className="wr-swatch" aria-hidden="true">{[s.wash, s.deep, s.line, s.lamp].map((x, i) => <i key={i} style={{ background: x }} />)}</span>}{p.name}</button>
        })}</div>
        {picking && <Photos db={db} list={photos} pick={(id) => void fromPhoto(id)} />}
      </fieldset>
      {choice('cover', 'Cover', covers)}
      {style.cover === 'photo' && <Photos db={db} list={photos} chosen={content.coverPhoto} pick={(id) => edit({ coverPhoto: id })} />}
      {choice('letters', 'Lettering', letterings)}{choice('pen', 'The line', pens)}{choice('paper', 'Paper', papers)}
      <fieldset>
        <legend>My styles</legend>
        {!!mine?.length && <ul className="wr-list">{mine.map((s) => <li key={s.id}><span lang={lang(s.name)}>{s.name}</span><button type="button" className="wr-link" aria-label={'Use the style ' + s.name} onClick={() => restyle(s.style)}>Use it</button><button type="button" className="wr-link" aria-label={'Forget the style ' + s.name} onClick={() => void removeStyle(db, s.id)}>Forget</button></li>)}</ul>}
        <form className="wr-form" onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget, name = String(new FormData(form).get('name')).trim()
          if (name) void saveStyle(db, name, style).then(() => form.reset(), () => say('The style could not be saved.'))
        }}><label>Name<input name="name" required maxLength={80} /></label><button>Save as my style</button></form>
      </fieldset>
    </section>
  )
}

export function Chapters({ content, r, edit, visit }: { content: Content; r: Retrospective; edit: Edit; visit: (id: ChapterId) => void }) {
  const { order, removed, front, few, titles, captions, style } = content, out = bookChapters.filter((id) => !order.includes(id)), gone = new Set(removed), [open, show] = useState<ChapterId>()
  const walked: ChapterId[] = order.filter((id) => id !== 'letter'), ending = order.filter((id) => id === 'letter')
  const move = (id: ChapterId, by: number) => { const list = walked.filter((x) => x !== id); list.splice(walked.indexOf(id) + by, 0, id); edit({ order: [...list, ...ending] }) }
  const row = (id: ChapterId) => {
    const i = walked.indexOf(id), inside = order.includes(id), there = present(id, r), list = id === 'moments' ? [] : listOf(id, r), name = wingName(id, content, r)
    return (
      <li key={id}>
        <div className="wr-chapter-row">
          <button type="button" className="wr-link" aria-expanded={open === id} onClick={() => { show(open === id ? undefined : id); visit(id) }}><span lang={lang(name)}>{name}</span></button>
          {!there && <small>Nothing recorded, so it is left out</small>}
          {i >= 0 && <><button type="button" className="wr-step" disabled={!i} aria-label={'Move ' + name + ' earlier'} onClick={() => move(id, -1)}>↑</button><button type="button" className="wr-step" disabled={i === walked.length - 1} aria-label={'Move ' + name + ' later'} onClick={() => move(id, 1)}>↓</button></>}
          <label className="wr-check"><input type="checkbox" checked={inside} disabled={inside && order.length === 1} aria-label={name + ' is in the book'} onChange={() => edit({ order: inside ? order.filter((x) => x !== id) : id === 'letter' ? [...walked, id] : [...walked, id, ...ending] })} /></label>
        </div>
        {open === id && (
          <div className="wr-chapter-more">
            <div className="wr-options" role="group" aria-label="How it is drawn">{renditions[id].map((x) => <button key={x.id} type="button" aria-pressed={(style.renditions[id] ?? 'auto') === x.id} onClick={() => edit({ style: { ...style, renditions: { ...style.renditions, [id]: x.id } } })}>{x.name}</button>)}</div>
            <label>Its name<input maxLength={80} value={titles[id] ?? ''} placeholder={id === 'opening' ? r.span.title : wingName(id, { titles: {} }, r)} onChange={(e) => edit({ titles: { ...titles, [id]: e.target.value } }, 'title' + id)} /></label>
            {id !== 'letter' && <label>Your own line under it<textarea rows={2} maxLength={captionLimit} value={captions[id] ?? ''} onChange={(e) => edit({ captions: { ...captions, [id]: e.target.value } }, 'caption' + id)} /></label>}
            {(['mind', 'culture', 'made', 'world', 'motion', 'road'] as ChapterId[]).includes(id) && <label className="wr-check"><input type="checkbox" checked={few.includes(id)} onChange={() => edit({ few: few.includes(id) ? few.filter((x) => x !== id) : [...few, id] })} /> <span>Airy: twelve things at most</span></label>}
            {!!list.length && (
              <details><summary>What is in it ({list.filter((x) => !gone.has(x.key)).length} of {list.length})</summary>
                <p>Taking something out changes the picture and not the figures. Nothing is deleted.</p>
                <ul className="wr-list">{list.map((x) => {
                  const first = front.includes(x.key)
                  return (
                    <li key={x.key}>
                      <label className="wr-check"><input type="checkbox" checked={!gone.has(x.key)} onChange={() => edit({ removed: gone.has(x.key) ? removed.filter((k) => k !== x.key) : [...removed, x.key] })} /> <span lang={lang(x.title)}>{x.title}<small>{x.note}</small></span></label>
                      {reorderable(id) && !gone.has(x.key) && <button type="button" className="wr-link" aria-label={(first ? 'Put back in order: ' : 'Move to the front: ') + x.title} onClick={() => edit({ front: first ? front.filter((k) => k !== x.key) : [x.key, ...front] })}>{first ? 'Put back' : 'To the front'}</button>}
                    </li>
                  )
                })}</ul>
              </details>
            )}
            {id === 'moments' && <p>Choose what hangs in each window under <em>Windows</em>.</p>}
          </div>
        )}
      </li>
    )
  }
  return (
    <section>
      <h2>Chapters</h2><p>Choose a chapter to change how it is drawn, its name and what is in it. The tick says whether it is in the book.</p>
      <ol className="wr-list">{order.map(row)}</ol>
      {!!out.length && <><h3>Left out</h3><ul className="wr-list">{out.map(row)}</ul></>}
    </section>
  )
}

export function WindowsPanel({ db, content, shown, edit }: { db: WinterDB; content: Content; shown: Retrospective; edit: (patch: Partial<Content>) => void }) {
  const [open, show] = useState<string>(), { picks, removed, snapshot } = content, pane = snapshot.panes.find((p) => p.part.key === open)
  const list = useLiveQuery(async () => (pane ? { key: pane.part.key, rows: await windowChoices(db, snapshot, pane.part.from, pane.part.to) } : undefined), [db, pane?.part.key, snapshot.span.arcId])
  const close = (key: string, m: Moment) => {
    const rest = { ...picks }, suggested = snapshot.panes.find((p) => p.part.key === key)?.moment
    delete rest[key]
    edit({ picks: rest, removed: [...new Set([...removed, 'window:' + key, momentKey(m), ...(suggested ? [momentKey(suggested)] : [])])] })
  }
  const choose = (key: string, m: Moment) => edit({ picks: { ...picks, [key]: m }, removed: removed.filter((k) => k !== momentKey(m) && k !== 'window:' + key) })
  return (
    <section>
      <h2>Windows</h2><p>Atlas suggests one picture for each window and says why. You can choose another, or close the shutters.</p>
      <ol className="wr-list">{shown.panes.map(({ part, moment, state }) => (
        <li key={part.key}>
          <div className="wr-chapter-row">
            <strong>{part.label}</strong><small>{moment ? moment.reason : state === 'ahead' ? 'Still to come' : 'Closed'}</small>
            {state !== 'ahead' && <button type="button" className="wr-link" aria-expanded={open === part.key} aria-label={'Change ' + part.label} onClick={() => show(open === part.key ? undefined : part.key)}>Change</button>}
            {moment && <button type="button" className="wr-link" aria-label={'Close the window of ' + part.label} onClick={() => close(part.key, moment)}>Close</button>}
          </div>
          {open === part.key && (list?.key !== part.key ? <p>Looking…</p> : !list.rows.length ? <p>Nothing in these dates may be shown.</p> : (
            <ul className="wr-thumbs">{list.rows.slice(0, 60).map((m) => <li key={m.type + m.id}><button type="button" aria-pressed={moment?.id === m.id} onClick={() => choose(part.key, m)}>{m.type === 'photograph' ? <Thumb db={db} id={m.id} label={photoName(m)} /> : <><Scene name={m.scene === 'None' ? 'Hills' : m.scene} art={m.art} /><span className="wr-hidden">{m.kind} of {dayText(m.date)}</span></>}</button></li>)}</ul>
          ))}
        </li>
      ))}</ol>
    </section>
  )
}

const prompts = ['What would I like to remember about this period?', 'Which experiences deserve more space in my memory?', 'What surprised me?', 'What would I tell my future self?', 'What would I like to explore next?']
const anyTime = { from: '1000-01-01', to: '9999-12-31' }
export function Words({ db, zone, content, edit, visit }: { db: WinterDB; zone: string; content: Content; edit: Edit; visit: (at: 'title' | 'letter') => void }) {
  const { from, through } = content.snapshot.span, [looking, look] = useState(false), [journal, dare] = useState(false), [title, name] = useState(content.title)
  const found = useLiveQuery(async () => (looking && through ? excerptChoices(db, { from, to: through }, zone, 'local', ['Library', 'Cinema', 'Second Brain', 'Life in Chapters', ...(journal ? (['Journal'] as const) : [])]) : undefined), [db, zone, looking, journal, from, through])
  const add = (text: string) => { edit({ letter: (content.letter.trimEnd() + '\n\n' + text).trim().slice(0, 20_000) }); visit('letter') }
  const bring = async (pick: { table: string; id: string }) => { const e = await readExcerpt(db, pick, anyTime, zone, 'local'); if (e) add(e.nature === 'quotation' && e.title ? e.text + '\n' + e.title : e.text) }
  return (
    <section>
      <h2>Your words</h2>
      <label>Title<input maxLength={240} value={title} lang={lang(title)} onFocus={() => visit('title')} onBlur={() => name(content.title)} onChange={(e) => { name(e.target.value); if (e.target.value.trim()) edit({ title: e.target.value.trim() }, 'title') }} /></label>
      <label>Introduction<textarea rows={5} maxLength={6000} value={content.introduction} lang={lang(content.introduction)} onFocus={() => visit('title')} onChange={(e) => edit({ introduction: e.target.value }, 'introduction')} /></label>
      <label>The letter<textarea rows={14} maxLength={20_000} value={content.letter} lang={lang(content.letter)} onFocus={() => visit('letter')} onChange={(e) => edit({ letter: e.target.value }, 'letter')} /></label>
      <h3>If you would like somewhere to begin</h3>
      <ul className="wr-list">{prompts.map((p) => <li key={p}><span>{p}</span><button type="button" className="wr-link" aria-label={'Write this question in the letter: ' + p} onClick={() => add(p)}>Write it in</button></li>)}</ul>
      <details onToggle={(e) => look(e.currentTarget.open)}>
        <summary>Bring in something you already wrote</summary>
        <p>From your reading notes, reviews, notebook and chapters. Sealed letters are never opened here.</p>
        <label className="wr-check"><input type="checkbox" checked={journal} onChange={(e) => dare(e.target.checked)} /> <span>Also look in my journal</span></label>
        {found && !found.length && <p>Nothing you wrote has a date in this period.</p>}
        <ul className="wr-list">{found?.map((x) => <li key={x.pick.table + x.pick.id}><span><strong lang={lang(x.label)}>{x.label}</strong><small lang={lang(x.preview)}>{x.preview}</small></span><button type="button" className="wr-link" aria-label={'Add to the letter: ' + x.label} onClick={() => void bring(x.pick)}>Add</button></li>)}</ul>
      </details>
    </section>
  )
}

export function KeepPanel({ content, r, busy, keep, discard, print }: { content: Content; r: Retrospective; busy: boolean; keep: () => void; discard: () => void; print: () => void }) {
  const [sure, ask] = useState(false), photos = new Set([...r.panes.flatMap((p) => (p.moment?.type === 'photograph' ? [p.moment.id] : [])), ...(content.style.cover === 'photo' && content.coverPhoto ? [content.coverPhoto] : [])]).size, written = [content.introduction, content.letter, ...Object.values(content.captions)].some((x) => x?.trim())
  return (
    <section>
      <h2>Keep this book</h2>
      <p>A kept book stays as it is today, even when your records change later. You can always make a revised copy.</p>
      <ul className="wr-facts">
        <li>{photos ? `${photos === 1 ? 'One photograph is' : photos + ' photographs are'} in it. Atlas keeps a reference and a fingerprint, not another copy, so a photograph you delete or hide later leaves its window empty.` : 'No photograph is in it.'}</li>
        <li>{written ? 'It holds words you wrote.' : 'You have not written anything in it. That is fine too.'}</li>
        {!!content.drawer.length && <li>It holds private figures from {content.drawer.join(', ')}.</li>}
        <li>It is for you. A copy for somebody else is made separately and checked again.</li>
        {r.span.state === 'unfinished' && <li>This period is not over. The book ends with the last day drawn.</li>}
      </ul>
      <p className="wr-paths"><button type="button" className="wr-button wr-first" disabled={busy || !r.span.through} onClick={keep}>Keep it</button><button type="button" className="wr-button" onClick={print}>Print or save as PDF</button></p>
      {sure ? (
        <div className="wr-notice" role="alertdialog" aria-label="Delete this draft">
          <p>Delete the draft and the words in it? Your records stay. This cannot be undone.</p>
          <p className="wr-paths"><button type="button" className="wr-button" disabled={busy} onClick={discard}>Delete the draft</button><button type="button" className="wr-button" onClick={() => ask(false)}>Do not delete</button></p>
        </div>
      ) : <p><button type="button" className="wr-link" onClick={() => ask(true)}>Delete this draft…</button></p>}
    </section>
  )
}
