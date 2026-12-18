import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { cropShapes } from '../../core/press-schema'
import { wholePhoto, type Crop } from './layouts'
import { Framed, cropOf, suggest, usePlates, type Plates } from './photos'
import { PhotoThumb } from './images'
import { sourcesOf } from './pieces'
import { ref, explicitExcerpt, privateChoices, type Edition, type Report, type Source } from './reporting'
import { move, titleOf, type StudioProps } from './Studio'

const privateSources: Record<string, string> = {
  journal: 'Journal excerpts', brainExcerpt: 'Second Brain entries', lifeExcerpt: 'Life stories, milestones and objects', commonplace: 'Commonplace notes', openedLetter: 'Opened correspondence',
  photo: 'All photographs', prediction: 'Reviewed predictions', interview: 'Interview answers', review: 'Cinema reviews', videoTakeaway: 'YouTube video takeaways', health: 'Weight observations',
}
const maxPhotos = 60
/** Ticking a source chooses it; ticking a photograph or an album also adds the pictures. */
export function toggled(row: Edition, source: Source): Edition {
  const on = row.selections.includes(source.key), ids = source.kind === 'photo' ? [source.id] : (source.photoIds ?? [])
  const next = { ...row, selections: on ? row.selections.filter((k) => k !== source.key) : [...row.selections, source.key].slice(0, 500) }
  return on ? ids.reduce(withoutPhoto, next) : { ...next, photoOrder: [...new Set([...row.photoOrder, ...ids])].slice(0, maxPhotos) }
}
/** Takes a photograph out of this edition everywhere it is placed. Memory Lane keeps it. */
export function withoutPhoto(row: Edition, id: string): Edition {
  const drop = <T,>(record: Record<string, T> | undefined, key: string) => Object.fromEntries(Object.entries(record ?? {}).filter(([k]) => k !== key))
  return {
    ...row, cover: row.cover === id ? undefined : row.cover, photoOrder: row.photoOrder.filter((p) => p !== id), selections: row.selections.filter((k) => k !== 'photo:' + id),
    excerpts: row.excerpts.filter((s) => s.key !== 'photo:' + id), captions: drop(row.captions, 'photo:' + id), crops: row.crops && drop(row.crops, id),
    articles: row.articles.map((a) => (a.photos?.includes(id) ? { ...a, photos: a.photos.filter((p) => p !== id) } : a)),
  }
}

function SourcePicker({ db, report, row, edit }: StudioProps & { report: Report }) {
  const [page, turn] = useState(0)
  const [query, search] = useState('')
  const sources = report.sources.filter((s) => s.title.toLowerCase().includes(query.toLowerCase()))
  return (
    <details className="st-desk">
      <summary>Source selection · {titleOf(row, report.id)} ({sources.length})</summary>
      <label>Find source<input value={query} onChange={(e) => { search(e.target.value); turn(0) }} /></label>
      {report.id === 'photographs' && (
        <button type="button" onClick={() => edit((x) => {
          const all = report.sources.filter((s) => s.kind === 'photo').sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')).slice(0, maxPhotos)
          return { ...x, photoOrder: [...new Set([...x.photoOrder, ...all.map((s) => s.id)])].slice(0, maxPhotos), selections: [...new Set([...x.selections, ...all.map((s) => s.key)])].slice(0, 500) }
        })}>Select eligible photos for a contact sheet (up to {maxPhotos})</button>
      )}
      <ul className="press-list">
        {sources.slice(page * 18, (page + 1) * 18).map((source) => (
          <li key={source.key}>
            {source.kind === 'photo' && <PhotoThumb db={db} id={source.id} />}
            <label className="pw-check"><input type="checkbox" checked={row.selections.includes(source.key)} onChange={() => edit((x) => toggled(x, source))} />{source.title}</label>
            {(source.detail || source.date) && <small>{[source.detail, source.kind !== 'photo' && source.date].filter(Boolean).join(' · ')}</small>}
          </li>
        ))}
      </ul>
      {sources.length > 18 && (
        <div className="press-actions">
          <button type="button" disabled={!page} onClick={() => turn(page - 1)}>Previous sources</button>
          <button type="button" disabled={sources.length <= (page + 1) * 18} onClick={() => turn(page + 1)}>Next sources</button>
        </div>
      )}
    </details>
  )
}

function PrivatePicker({ db, row, edit, today }: StudioProps) {
  const [kind, set] = useState('journal')
  const [page, turn] = useState(0)
  const [error, fail] = useState('')
  const choices = useLiveQuery(() => privateChoices(db, row.period, kind, row.zone, page, row.reportedThrough ?? today), [db, row.period, row.zone, kind, page, row.reportedThrough, today], [])
  const add = (source: Source) => edit((x) => ({
    ...x, selections: [...new Set([...x.selections, source.key])], excerpts: [...x.excerpts.filter((s) => s.key !== source.key), source].slice(0, 100),
    photoOrder: source.kind === 'photo' ? [...new Set([...x.photoOrder, source.id])].slice(0, maxPhotos) : x.photoOrder,
  }))
  return (
    <details className="st-desk">
      <summary>Select private excerpts or historical photographs</summary>
      <p>Selected excerpts become part of the issue. You can edit or remove your copy independently. Hidden photographs are available here for deliberate selection.</p>
      <label>Private source type
        <select value={kind} onChange={(e) => { set(e.target.value); turn(0) }}>{Object.entries(privateSources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </label>
      <ul className="press-list">
        {choices.slice(0, 20).map((source) => (
          <li key={source.key}>
            {source.kind === 'photo' && <PhotoThumb db={db} id={source.id} />}
            <span>{source.title}{source.historical ? ' · Historical context' : ''}</span>
            {source.detail && <p>{source.detail.slice(0, 180)}</p>}
            <button type="button" onClick={async () => {
              fail('')
              try { add(await explicitExcerpt(db, source)) } catch (error) { fail(error instanceof Error ? error.message : 'Source unavailable') }
            }}>Select {source.title}</button>
          </li>
        ))}
      </ul>
      {!choices.length && <p>No eligible records.</p>}
      <div className="press-actions">
        <button type="button" disabled={!page} onClick={() => turn(page - 1)}>Previous sources</button>
        <button type="button" disabled={choices.length <= 20} onClick={() => turn(page + 1)}>Next sources</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}

function Frame({ row, edit, id, plates, name }: Pick<StudioProps, 'row' | 'edit'> & { id: string; plates: Plates | undefined; name: string }) {
  const crop = cropOf(row, id)
  const set = (patch: Partial<Crop>) => edit((x) => ({ ...x, crops: { ...x.crops, [id]: { ...cropOf(x, id), ...patch } } }))
  return (
    <details>
      <summary>Frame · {crop.shape === 'Whole' ? 'whole photograph' : crop.shape.toLowerCase()}</summary>
      <p className="st-note">The frame belongs to this edition. The photograph in Memory Lane is not changed.</p>
      <label>Shape of the frame
        <select aria-label={'Frame for ' + name} value={crop.shape} onChange={(e) => set({ shape: e.target.value as Crop['shape'] })}>{cropShapes.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
      {crop.shape !== 'Whole' && (
        <>
          <div className="st-frames">
            <figure>
              {/* The pointer is a shortcut. The two sliders below do the same from the keyboard. */}
              <div className="st-focus" onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                set({ x: Math.round(((e.clientX - box.left) / box.width) * 100), y: Math.round(((e.clientY - box.top) / box.height) * 100) })
              }}>
                <Framed plate={plates?.get(id)} crop={wholePhoto} alt="" />
                <span style={{ left: crop.x + '%', top: crop.y + '%' }} aria-hidden="true" />
              </div>
              <figcaption>Press the part that matters most.</figcaption>
            </figure>
            <figure><Framed plate={plates?.get(id)} crop={crop} alt="" /><figcaption>As printed</figcaption></figure>
          </div>
          <label>Focus, left to right<input type="range" min="0" max="100" value={crop.x} aria-label={'Focus left to right for ' + name} onChange={(e) => set({ x: Number(e.target.value) })} /></label>
          <label>Focus, top to bottom<input type="range" min="0" max="100" value={crop.y} aria-label={'Focus top to bottom for ' + name} onChange={(e) => set({ y: Number(e.target.value) })} /></label>
          <button type="button" onClick={() => edit((x) => ({ ...x, crops: Object.fromEntries(Object.entries(x.crops ?? {}).filter(([k]) => k !== id)) }))}>Print the whole photograph</button>
        </>
      )}
    </details>
  )
}

export default function Stories(props: StudioProps) {
  const { db, row, edit, go } = props
  const sources = sourcesOf(row), modern = row.layoutVersion === 2
  const photos = [...new Set([...(row.cover ? [row.cover] : []), ...row.photoOrder])]
  const plates = usePlates(db, photos)
  const wide = row.layout?.style !== 'literary'
  const ideas = useLiveQuery(() => suggest(db, row, wide), [db, row.period.from, row.period.to, row.period.arcId, row.reportedThrough, wide], [])
  const fresh = ideas.filter((s) => !photos.includes(s.id))
  const name = (id: string) => sources.get('photo:' + id)?.title ?? 'Photograph'
  const choose = (id: string) => edit((x) => {
    const known = sourcesOf(x).get('photo:' + id)
    return known && !x.selections.includes(known.key) ? toggled(x, known) : { ...x, photoOrder: [...new Set([...x.photoOrder, id])].slice(0, maxPhotos), excerpts: known ? x.excerpts : [...x.excerpts, ref('photo', id, 'Photograph', { sensitive: true })] }
  })
  return (
    <>
      <h2>Stories and photographs</h2>
      <p>Choose the records this edition names. Anything private stays out until you tick it.</p>
      {row.reports.filter((r) => r.sources.length && row.sections.includes(r.id)).map((r) => <SourcePicker key={r.id} {...props} report={r} />)}
      {!row.reports.length && <p>Records are being gathered. You can also <button type="button" onClick={() => go('evidence')}>open Evidence</button>.</p>}
      <PrivatePicker {...props} />
      {row.excerpts.some((s) => s.kind !== 'photo') && (
        <fieldset>
          <legend>Selected private material</legend>
          {row.excerpts.filter((s) => s.kind !== 'photo').map((source) => (
            <div key={source.key}>
              <label>{'Excerpt for ' + source.title}<textarea rows={4} maxLength={20000} value={source.detail ?? ''} onChange={(e) => edit((x) => ({ ...x, excerpts: x.excerpts.map((s) => (s.key === source.key ? { ...s, detail: e.target.value } : s)) }))} /></label>
              <button type="button" onClick={() => edit((x) => ({ ...x, excerpts: x.excerpts.filter((s) => s.key !== source.key), selections: x.selections.filter((k) => k !== source.key) }))}>Remove {source.title}</button>
            </div>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>Photographs in this edition ({photos.length})</legend>
        {fresh.length > 0 && (
          <div>
            <p className="st-note">Suggested from dates, captions, favourites and shape. Atlas does not look at what a photograph shows.</p>
            <ul className="st-ideas">{fresh.map((s) => <li key={s.id}><PhotoThumb db={db} id={s.id} /><small>{s.why}</small><button type="button" onClick={() => choose(s.id)} aria-label={'Add suggested photograph ' + name(s.id)}>Add</button></li>)}</ul>
          </div>
        )}
        {photos.length > 0 && (
          <label>Cover photograph
            <select value={row.cover ?? ''} onChange={(e) => edit({ cover: e.target.value || undefined })}>
              <option value="">{modern ? 'No cover photograph' : 'Use printing-house illustration'}</option>
              {photos.map((id) => <option key={id} value={id}>{row.captions['photo:' + id] || name(id)}</option>)}
            </select>
          </label>
        )}
        <ol className="st-photos">
          {photos.map((id) => {
            const i = row.photoOrder.indexOf(id), where = [row.cover === id && 'Front page', ...row.articles.filter((a) => a.photos?.includes(id)).map((a) => a.title || 'a piece')].filter(Boolean)
            return (
              <li key={id}>
                <PhotoThumb db={db} id={id} />
                <div>
                  <label>{'Caption for ' + name(id)}<input maxLength={600} value={row.captions['photo:' + id] ?? ''} onChange={(e) => edit((x) => ({ ...x, captions: { ...x.captions, ['photo:' + id]: e.target.value } }))} /></label>
                  <Recorded db={db} id={id} use={(caption) => edit((x) => ({ ...x, captions: { ...x.captions, ['photo:' + id]: caption } }))} empty={!row.captions['photo:' + id]} />
                  {where.length > 0 && <small>Placed: {where.join(', ')}</small>}
                  {modern && <Frame row={row} edit={edit} id={id} plates={plates} name={name(id)} />}
                  <span className="st-buttons">
                    <button type="button" disabled={i < 1} onClick={() => edit({ photoOrder: move(row.photoOrder, i, -1) })}>Move photo earlier</button>
                    <button type="button" disabled={i < 0 || i === row.photoOrder.length - 1} onClick={() => edit({ photoOrder: move(row.photoOrder, i, 1) })}>Move photo later</button>
                    <button type="button" onClick={() => edit((x) => withoutPhoto(x, id))}>Remove from edition</button>
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
        {!photos.length && <p>No photographs chosen. An edition without photographs is complete as it is.</p>}
        <p className="st-note">Photographs not placed in a piece are printed together on the photographs page. Removing one here never deletes it.</p>
      </fieldset>
    </>
  )
}
/** The caption written in Memory Lane, offered, never copied without being asked. */
function Recorded({ db, id, use, empty }: Pick<StudioProps, 'db'> & { id: string; use: (caption: string) => void; empty: boolean }) {
  const caption = useLiveQuery(async () => (await db.rows('memories').get(id))?.caption?.trim(), [db, id])
  return empty && caption ? <button type="button" onClick={() => use(caption)}>Use recorded caption: {caption.slice(0, 80)}</button> : null
}
