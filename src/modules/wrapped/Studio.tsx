import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { newId } from '../../core/identity'
import type { World } from '../../core/practice-ui'
import { drawerWorlds, type BookStyle } from '../../core/yearbook-schema'
import { fullDate } from '../calendar/dates'
import type { Version } from '../keepsakes/repository'
import { BookView, printBook, useBook } from './Book'
import { arrange, blankChoices, changes, contentFrom, contentOf, type Content } from './content'
import { Chapters, KeepPanel, Look, WindowsPanel, Words } from './Desk'
import { inDrawer } from './figures'
import type { ChapterId } from './line'
import { readRetrospective } from './model'
import { bookPath, periodPath, wrappedRoot } from './paths'
import { readPeriod } from './period'
import { draftOf, keep, removeBook, saveDraft } from './repository'
import { styleOf, type Lock } from './style'
import { dayText, lang } from './words'

/**
 * The studio. The real page stands beside the controls, every change can be undone, and the draft saves itself.
 * Nothing here changes a record, and a fresh reading of the records never changes what the owner wrote or chose.
 */
type Start = { content: Content; at: Version; revises?: string; kept?: string }
export default function Studio({ world }: { world: World }) {
  const { kind = '', key = '', id = '' } = useParams(), [params] = useSearchParams(), born = params.get('born') ?? '', { db, zone, today } = world
  const [start, begin] = useState<Start | null>()
  // Read once. From here on the desk holds the truth about the draft, and the records are watched beside it.
  useEffect(() => {
    let live = true
    const open = async (): Promise<Start | null> => {
      const row = id ? await db.rows('yearbooks').get(id) : await draftOf(db, kind, key, born)
      if (row?.state === 'Kept') return { content: contentFrom(row), at: { id: row.id }, kept: row.id }
      if (row) return { content: contentFrom(row), at: { id: row.id, updated: row.updated }, revises: row.revises }
      const span = id ? undefined : await readPeriod(db, kind, key, { today, born: fullDate(born) ? born : undefined })
      if (!span) return null
      const r = await readRetrospective(db, span, { zone, today })
      return { content: contentOf(r, blankChoices(r, styleOf('almanac'))), at: { id: newId() } }
    }
    open().then((s) => live && begin(s), () => live && begin(null))
    return () => { live = false }
    // Midnight may pass while the studio is open. That is no reason to read the draft again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, kind, key, born])
  if (start === undefined) return <main className="wr-threshold"><p role="status">Opening the studio…</p></main>
  if (!start) return <main className="wr-threshold"><h1>Nothing to bind yet</h1><p>This draft or period is not here.</p><p><Link to={wrappedRoot}>Life Wrapped</Link></p></main>
  if (start.kept) return <main className="wr-threshold"><h1>{start.content.title}</h1><p>This yearbook is kept, so it cannot be edited. You can make a revised copy of it.</p><p><Link to={bookPath(start.kept)}>Open it</Link></p></main>
  return <Desk key={start.at.id} world={world} start={start} born={born} />
}

const tabs = [['look', 'Look'], ['chapters', 'Chapters'], ['windows', 'Windows'], ['words', 'Words'], ['private', 'Private'], ['keep', 'Keep']] as const
type Tab = (typeof tabs)[number][0]
const reason = (error: unknown, otherwise: string) => (error instanceof Error ? error.message : otherwise)

function Desk({ world: { db, zone, today }, start, born }: { world: World; start: Start; born: string }) {
  const go = useNavigate(), { hash } = useLocation()
  const [content, set] = useState(start.content), [past, remember] = useState<Content[]>([]), [tab, show] = useState<Tab>(tabs.find(([t]) => '#' + t === hash)?.[0] ?? 'look'), [folio, turn] = useState(1)
  const [note, say] = useState(''), [lost, lose] = useState(false), [saved, mark] = useState<'' | 'Saving…' | 'Saved'>(start.at.updated ? 'Saved' : ''), [locked, lock] = useState<ReadonlySet<Lock>>(new Set()), [busy, work] = useState(false)
  const typing = useRef(''), latest = useRef(content), version = useRef(start.at), stored = useRef(start.content), line = useRef<Promise<unknown>>(Promise.resolve()), stuck = useRef(false)
  const { snapshot, style } = content, span = snapshot.span

  const save = useCallback(() => {
    // One write after another, so that two quick changes never look like two tabs.
    line.current = line.current.then(async () => {
      const now = latest.current
      if (now === stored.current || stuck.current) return
      mark('Saving…')
      try {
        const row = await saveDraft(db, now, version.current, start.revises)
        version.current = { id: row.id, updated: row.updated }
        stored.current = now
        if (latest.current === now) mark('Saved')
      } catch (error) {
        stuck.current = true
        lose(true)
        mark('')
        say(reason(error, 'The draft could not be saved.'))
      }
    })
    return line.current
  }, [db, start.revises])
  useEffect(() => {
    if (content === stored.current) return
    const timer = setTimeout(() => void save(), 600)
    return () => clearTimeout(timer)
  }, [content, save])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (latest.current !== stored.current) e.preventDefault() }
    addEventListener('beforeunload', warn)
    return () => { removeEventListener('beforeunload', warn); void save() }
  }, [save])

  const settle = useCallback((next: Content) => { latest.current = next; mark(next === stored.current ? 'Saved' : 'Saving\u2026'); set(next) }, [])
  /** `name` joins the letters typed into one field into one step of undo. */
  const edit = useCallback((patch: Partial<Content>, name = '') => {
    const before = latest.current
    if (!name || typing.current !== name) remember((list) => [...list.slice(-60), before])
    typing.current = name
    settle({ ...before, ...patch })
    say('')
  }, [settle])
  const restyle = (patch: Partial<BookStyle>) => { edit({ style: { ...style, ...patch } }); if (patch.cover || patch.edition) turn(1) }
  const undo = () => { const last = past.at(-1); if (!last) return; typing.current = ''; settle(last); remember(past.slice(0, -1)) }

  const book = useBook(db, content), shown = useMemo(() => arrange(snapshot, content), [snapshot, content])
  const now = useLiveQuery(async () => {
    const fresh = (await readPeriod(db, span.kind, span.key, { today, born: fullDate(born) ? born : undefined })) ?? span
    return readRetrospective(db, fresh, { zone, today, drawer: content.drawer })
  }, [db, zone, today, born, span.kind, span.key, content.drawer.join()])
  const differs = useMemo(() => (now ? changes(shown, arrange(now, content)) : []), [shown, now, content])
  const visit = (id: ChapterId) => { const at = book.plan.folios[id]; if (at) turn(at) }

  const run = async (job: () => Promise<void>, otherwise: string) => {
    work(true)
    try { await job() } catch (error) { say(reason(error, otherwise)) } finally { work(false) }
  }
  const [pendingDrawer, previewDrawer] = useState<Content['drawer']>()
  const openDrawer = (world: (typeof drawerWorlds)[number], on: boolean) => run(async () => {
    const drawer = on ? [...content.drawer, world] : content.drawer.filter((w) => w !== world)
    previewDrawer(drawer)
    const read = await readRetrospective(db, span, { zone, today, worlds: ['Library'], drawer })
    const old = latest.current.snapshot, before = new Set(old.figures.filter((f) => inDrawer(f.world)).map((f) => f.metric)), figures = read.figures.filter((f) => inDrawer(f.world))
    edit({ drawer, snapshot: { ...old, figures: [...old.figures.filter((f) => !inDrawer(f.world)), ...figures], definitions: [...old.definitions.filter((d) => !before.has(d.metric)), ...read.definitions.filter((d) => figures.some((f) => f.metric === d.metric))] } })
    const at = book.plan.folios.drawer ?? book.plan.folios.letter
    if (at) turn(at)
  }, 'These figures could not be read.').finally(() => previewDrawer(undefined))
  const finish = () => run(async () => {
    await save()
    const { row, existing } = await keep(db, latest.current, version.current, start.revises)
    stored.current = latest.current
    go(bookPath(row.id), { replace: true, state: existing ? 'This book was already kept, so here it is.' : 'Kept. It stays as it is today.' })
  }, 'The book could not be kept.')
  const discard = () => run(async () => {
    await line.current
    stored.current = latest.current
    if (version.current.updated) await removeBook(db, version.current)
    go(start.revises ? bookPath(start.revises) : wrappedRoot, { replace: true })
  }, 'The draft could not be deleted.')

  const panel: Record<Tab, () => ReactNode> = {
    look: () => <Look db={db} content={content} r={shown} locked={locked} lock={(k) => lock((old) => { const next = new Set(old); if (!next.delete(k)) next.add(k); return next })} restyle={restyle} edit={edit} say={say} />,
    chapters: () => <Chapters content={content} r={snapshot} edit={edit} visit={visit} />,
    windows: () => <WindowsPanel db={db} content={content} shown={shown} edit={(patch) => { edit(patch); visit('moments') }} />,
    words: () => <Words db={db} zone={zone} content={content} edit={edit} visit={(at) => (at === 'title' ? turn(3) : visit('letter'))} />,
    private: () => (
      <section>
        <h2>The private drawer</h2>
        <p>These worlds stay out of Life Wrapped until you add them, one by one. They appear as a plain ledger before the letter, and never in a copy you share.</p>
        {drawerWorlds.map((w) => <label key={w} className="wr-check"><input type="checkbox" disabled={busy} checked={(pendingDrawer ?? content.drawer).includes(w)} onChange={(e) => void openDrawer(w, e.target.checked)} /> <span>{w}{w === 'MoneyOS' && <small>Totals only, each currency on its own</small>}</span></label>)}
      </section>
    ),
    keep: () => <KeepPanel content={content} r={shown} busy={busy} keep={() => void finish()} discard={() => void discard()} print={() => void printBook(content.title)} />,
  }
  return (
    <main className="wr-desk">
      <header>
        <p><Link to={wrappedRoot}>Life Wrapped</Link></p>
        <h1 lang={lang(content.title)}>{content.title}</h1>
        <p>{span.dates}{span.state === 'unfinished' && span.through && `. Not over yet: drawn up to ${dayText(span.through)}`}. {start.revises ? <Link to={bookPath(start.revises)}>The kept book this revises</Link> : <Link to={periodPath('', span.kind, span.key, born)}>Walk through it</Link>}</p>
      </header>
      <div className="wr-preview"><BookView book={book} content={content} at={folio} turn={turn} name={content.title} tools={<><button type="button" className="wr-button" disabled={!past.length} onClick={undo}>Undo</button><span role="status" className="wr-saved">{saved}</span></>} /></div>
      <div className="wr-controls">
        {note && <p className="wr-notice" role="alert">{note}{lost && <> <button type="button" className="wr-link" onClick={() => location.reload()}>Open it again</button></>}</p>}
        {!!differs.length && now && (
          <div className="wr-notice" role="note">
            <p><strong>Your records have changed since this draft was made.</strong></p>
            <ul>{differs.slice(0, 8).map((d) => <li key={d}>{d}</li>)}{differs.length > 8 && <li>and {differs.length - 8} more</li>}</ul>
            <p>Your words, your order and your choices stay either way.</p>
            <button type="button" className="wr-button" onClick={() => edit({ snapshot: now })}>Use the records as they are now</button>
          </div>
        )}
        <nav className="wr-tabs" aria-label="Parts of the studio">{tabs.map(([id, name]) => <button key={id} type="button" aria-current={tab === id ? 'true' : undefined} onClick={() => show(id)}>{name}</button>)}</nav>
        {panel[tab]()}
      </div>
    </main>
  )
}
