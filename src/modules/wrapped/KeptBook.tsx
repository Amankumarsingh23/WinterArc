import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { download } from '../../core/backup'
import type { World } from '../../core/practice-ui'
import { drawerWorlds } from '../../core/yearbook-schema'
import { photoStates } from '../keepsakes/repository'
import { BookView, printBook, useBook } from './Book'
import { changes, choicesOf, contentFrom } from './content'
import { Journey } from './Journey'
import { readRetrospective } from './model'
import { bookPath, draftPath, sharePath, wrappedRoot } from './paths'
import { forRevision, placedPhotos, removeBook, revise, setFavorite, settle, type PhotoState } from './repository'
import { firstTicks, review, shareable, type Part } from './share'
import { chapterNames } from './walls'
import { lang } from './words'

const Missing = () => <main className="wr-threshold"><h1>This yearbook is not here</h1><p>It may have been deleted, or it belongs to another workspace.</p><p><Link to={wrappedRoot}>Life Wrapped</Link></p></main>
const Wait = ({ children }: { children: string }) => <main className="wr-threshold"><p role="status">{children}</p></main>
const stamp = (iso: string, zone: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: zone }).format(new Date(iso))
const photoWords: Record<Exclude<PhotoState, 'ready'>, [string, string]> = {
  deleted: ['photograph was deleted', 'photographs were deleted'], hidden: ['photograph is hidden now', 'photographs are hidden now'], replaced: ['photograph was replaced by another picture', 'photographs were replaced by other pictures'],
}

/** A kept book and the photographs of it that may still be shown: the same pictures, and not hidden since. */
function useKept(world: World, id: string) {
  const { db } = world
  return useLiveQuery(async () => {
    const row = await db.rows('yearbooks').get(id)
    if (!row || row.state !== 'Kept') return { row: undefined, draft: !!row }
    const states = await photoStates(db, placedPhotos(row)), all = await db.rows('yearbooks').filter((r) => r.revises === id || r.id === row.revises).toArray()
    return { row, content: contentFrom(row), allowed: new Set([...states].flatMap(([k, s]) => (s === 'ready' ? [k] : []))), lost: [...states.values()].filter((s) => s !== 'ready') as Exclude<PhotoState, 'ready'>[], copies: all.filter((r) => r.revises === id), from: all.find((r) => r.id === row.revises) }
  }, [db, id])
}
type Found = NonNullable<ReturnType<typeof useKept>>
type Kept = Extract<Found, { content: unknown }>

export function KeptBook({ world }: { world: World }) {
  const { id = '' } = useParams(), kept = useKept(world, id)
  if (!kept) return <Wait>Opening the book…</Wait>
  if (!kept.row) return kept.draft ? <main className="wr-threshold"><h1>Not kept yet</h1><p><Link to={draftPath(id)}>Continue in the studio</Link></p></main> : <Missing />
  return <Open key={id} world={world} kept={kept as Kept} />
}
function Open({ world: { db, zone, today }, kept: { row, content, allowed, lost, copies, from } }: { world: World; kept: Kept }) {
  const go = useNavigate(), note = (useLocation().state as string | null) ?? ''
  // Marking a favourite writes the row again. The book in it is the same, and is not drawn again.
  const [first] = useState(content), seen = useMemo(() => ({ ids: allowed, key: [...allowed].sort().join() }), [allowed])
  const [shown, show] = useState(seen)
  if (shown.key !== seen.key) show(seen)
  const book = useBook(db, first, { allowed: shown.ids }), [folio, turn] = useState(1), [status, say] = useState(note), [busy, work] = useState(false), [removing, ask] = useState(false)
  // Everything the owner arranged is settled in a kept book, so the records now are arranged the same way before they are compared.
  const differs = useLiveQuery(async () => {
    const now = await readRetrospective(db, first.snapshot.span, { zone, today, drawer: first.drawer }), ids = new Set(listKeys(first.snapshot)), gone = new Set(listKeys(now))
    return { changed: changes(first.snapshot, settle({ ...forRevision(row), snapshot: now, coverPhoto: undefined }).snapshot), lost: [...ids].filter((k) => !gone.has(k)).length }
  }, [db, zone, today, first, row])
  const run = (job: () => Promise<unknown>) => async () => {
    work(true)
    say('')
    try { await job() } catch (error) { say(error instanceof Error ? error.message : 'That did not work.') } finally { work(false) }
  }
  const counts = (Object.keys(photoWords) as (keyof typeof photoWords)[]).flatMap((k) => { const n = lost.filter((s) => s === k).length; return n ? [n + ' ' + photoWords[k][n === 1 ? 0 : 1]] : [] })
  return (
    <main className="wr-desk">
      <header>
        <p><Link to={wrappedRoot}>Life Wrapped</Link></p>
        <h1 lang={lang(row.title)}>{row.title}</h1>
        <p>Kept on {stamp(row.kept!, zone)}. It stays as it was that day.</p>
      </header>
      <div className="wr-preview"><BookView book={book} content={first} at={folio} turn={turn} name={row.title} /></div>
      <div className="wr-controls">
        {status && <p className="wr-notice" role="status">{status}</p>}
        <section>
          <h2>This book</h2>
          <p className="wr-paths">
            <Link className="wr-button wr-first" to={bookPath(row.id) + '/walk'}>Walk through it</Link>
            <button type="button" className="wr-button" disabled={!book.ready} onClick={() => void printBook(row.title)}>Print or save as PDF</button>
            <Link className="wr-button" to={sharePath(row.id)}>Prepare a copy to share</Link>
            <button type="button" className="wr-button" aria-pressed={row.favorite} onClick={run(() => setFavorite(db, row.id, !row.favorite))}>{row.favorite ? '★ Favourite' : '☆ Favourite'}</button>
            <button type="button" className="wr-button" disabled={busy} onClick={run(async () => go(draftPath((await revise(db, row)).id)))}>Make a revised copy</button>
          </p>
          <p>Printing here includes everything in the book{drawerWorlds.some((w) => first.drawer.includes(w)) ? ', also the private drawer' : ''}. Keep that print for yourself.</p>
          {from && <p>A revised copy of <Link to={bookPath(from.id)}>{from.title}</Link>.</p>}
          {copies.map((r) => <p key={r.id}>Revised later: <Link to={r.state === 'Draft' ? draftPath(r.id) : bookPath(r.id)}>{r.title}</Link>{r.state === 'Draft' && ' (draft)'}.</p>)}
        </section>
        {!!counts.length && <section><h2>Photographs</h2><p>{counts.join('. ')}. Their windows are closed here. Atlas keeps a reference to a photograph and not a second copy of it.</p></section>}
        {!!differs?.changed.length && (
          <section>
            <h2>Changed in Atlas since then</h2>
            <ul>{differs.changed.slice(0, 10).map((d) => <li key={d}>{d}</li>)}{differs.changed.length > 10 && <li>and {differs.changed.length - 10} more</li>}</ul>
            <p>The book still holds what was recorded when you kept it. A revised copy can use the records as they are now.</p>
          </section>
        )}
        {removing ? (
          <div className="wr-notice" role="alertdialog" aria-label="Delete this yearbook">
            <p>Delete this yearbook and the words in it? The records and photographs it was made from stay. This cannot be undone.</p>
            <p className="wr-paths"><button type="button" className="wr-button" disabled={busy} onClick={run(async () => { await removeBook(db, row); go(wrappedRoot, { replace: true }) })}>Delete yearbook</button><button type="button" className="wr-button" onClick={() => ask(false)}>Do not delete</button></p>
          </div>
        ) : <p><button type="button" className="wr-link" onClick={() => ask(true)}>Delete this yearbook…</button></p>}
      </div>
    </main>
  )
}
const listKeys = (r: Kept['content']['snapshot']) => Object.values({ ...r.rooms, cloth: [] }).flatMap((list) => list.map((x) => x.key))

/** The Journey through a kept book: the same walk, with nothing read from the records of today. */
export function KeptWalk({ world }: { world: World }) {
  const { id = '' } = useParams(), kept = useKept(world, id)
  if (!kept) return <Wait>Opening the book…</Wait>
  if (!kept.row) return <Missing />
  const { content, allowed } = kept as Kept
  return (
    <Journey db={world.db} r={content.snapshot} choices={choicesOf(content)} allowed={allowed} still={world.prefs?.animation === false} back={{ to: bookPath(id), name: 'The book' }} invitation={<p>No letter was written in this book.</p>}>
      <span>As it was kept</span>
    </Journey>
  )
}

const groupNames = (g: Part['group']) => (g === 'Words' || g === 'Worlds' || g === 'Photographs' ? g : chapterNames[g])
export function ShareBook({ world: { db, zone, today } }: { world: World }) {
  const { id = '' } = useParams()
  // Read again whenever anything it depends on changes, so a copy never relies on an older decision.
  const read = useLiveQuery(async () => {
    const row = await db.rows('yearbooks').get(id)
    if (row?.state !== 'Kept') return null
    const content = contentFrom(row)
    return { content, review: await review(db, content, { zone, today }) }
  }, [db, id, zone, today])
  if (read === undefined) return <Wait>Checking what may be shared…</Wait>
  return read ? <Share key={id} id={id} db={db} {...read} /> : <Missing />
}
function Share({ id, db, content, review: found }: { id: string; db: World['db']; content: Kept['content']; review: Awaited<ReturnType<typeof review>> }) {
  const [own, choose] = useState<ReadonlySet<string>>(), [folio, turn] = useState(1), [status, say] = useState(''), [busy, work] = useState(false)
  const { parts } = found, ticks = useMemo(() => own ?? firstTicks(parts), [own, parts])
  const copy = useMemo(() => shareable(content, found, ticks), [content, found, ticks]), book = useBook(db, copy.content, { allowed: copy.allowed, shared: true })
  const flip = (ids: readonly string[], on: boolean) => { const next = new Set(ticks); for (const x of ids) if (on) next.add(x); else next.delete(x); choose(next); say('') }
  const groups = [...new Set(parts.map((p) => p.group))]
  const save = async () => {
    const page = document.querySelector<HTMLElement>('.wr-spread .wr-leaf')
    if (!page) return
    work(true)
    say('Making the image…')
    try {
      const { sheetImage } = await import('../keepsakes/image')
      download(await sheetImage(page, 2, '.wr'), 'atlas-yearbook-page-' + page.dataset.page + '.png')
      say('Image saved.')
    } catch { say('This browser could not draw the image. Use Print or save as PDF instead.') } finally { work(false) }
  }
  const held = parts.filter((p) => p.state === 'withheld').length
  return (
    <main className="wr-desk">
      <header>
        <p><Link to={bookPath(id)}>Back to the book</Link></p>
        <h1>A copy to share</h1>
        <p>This is exactly what leaves Atlas, page by page. It is checked again each time, and your choices here are not stored. Nothing is sent: you decide what to do with the file.</p>
      </header>
      <div className="wr-preview">{copy.blocked ? <p className="wr-notice" role="note">{copy.blocked}</p> : <BookView book={book} content={copy.content} at={folio} turn={turn} name="atlas-yearbook" />}</div>
      <div className="wr-controls">
        <p className="wr-paths">
          <button type="button" className="wr-button wr-first" disabled={!book.ready || !!copy.blocked} onClick={() => void printBook('atlas-yearbook')}>Print or save as PDF</button>
          <button type="button" className="wr-button" disabled={!book.ready || busy || !!copy.blocked} onClick={() => void save()}>Save the page on show as an image</button>
        </p>
        <p role="status">{status}</p>
        <div className="wr-notice" role="note">
          <p>Atlas checks records. It cannot judge what you wrote yourself, or what a photograph shows, so turn every page before you share it.</p>
          {held > 0 && <p>{held === 1 ? 'One thing is' : held + ' things are'} not in this copy and cannot be added, because it is private or can no longer be checked.</p>}
        </div>
        {groups.map((g) => {
          const list = parts.filter((p) => p.group === g), free = list.filter((p) => p.state !== 'withheld').map((p) => p.id), on = free.filter((x) => ticks.has(x)).length
          const rows = <ul className="wr-list">{list.map((p) => <li key={p.id}><label className="wr-check"><input type="checkbox" checked={p.state !== 'withheld' && ticks.has(p.id)} disabled={p.state === 'withheld'} onChange={() => flip([p.id], !ticks.has(p.id))} /> <span lang={lang(p.label)}>{p.label}{p.why && <small lang="en">{p.state === 'withheld' ? 'Not shared. ' : ''}{p.why}</small>}</span></label></li>)}</ul>
          return (
            <section key={g} aria-label={groupNames(g)}>
              <h2>{groupNames(g)}</h2>
              {g === 'Words' && <p>Nothing you wrote goes along unless you tick it.</p>}
              {g === 'Worlds' && <p>Which worlds the wheel, the cloth and the totals may speak of. When one of its records stays here, its marks on the wheel, threads and totals stay too.</p>}
              {list.length > 8 ? <>
                <p>{on} of {list.length} in the copy. {!!free.length && <button type="button" className="wr-link" onClick={() => flip(free, on < free.length)}>{on < free.length ? 'Tick all that may go' : 'Leave all of them out'}</button>}</p>
                <details><summary>One by one</summary>{rows}</details>
              </> : rows}
            </section>
          )
        })}
      </div>
    </main>
  )
}
