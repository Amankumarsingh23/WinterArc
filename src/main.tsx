import { lazy, StrictMode, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  HashRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Activity,
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  CodeXml,
  Film,
  House,
  Menu,
  Mountain,
  Plus,
  Scale,
  Settings as Gear,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from 'lucide-react'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/fraunces/latin-400.css'
import './style.css'
import {
  localDay,
  logs,
  saveLog,
  newId,
  preferences,
  schemas,
  scope,
  shift,
  stampRow,
  updateAwards,
  WinterDB,
  type Row,
} from './model'
import {
  catalogFields,
  Dialog,
  EditForm,
  Fields,
  QuickLog,
  clean,
  type Editor,
} from './forms'
import {
  Body,
  Cinema,
  Dsa,
  Insights,
  Library,
  Timeline,
  Today,
} from './screens'
import { Settings } from './settings'
import { PersonalScreen } from './personal-ui'
import { Village } from './village'
import './personal.css'

const Memories = lazy(() =>
  import('./memories').then((module) => ({ default: module.Memories })),
)
const Skills = lazy(() =>
  import('./skills').then((module) => ({ default: module.Skills })),
)
const Letters = lazy(() =>
  import('./letters').then((module) => ({ default: module.Letters })),
)
const dbs = [new WinterDB(), new WinterDB(true)] as const
const nav = [
  [House, 'Today', '/'],
  [BookOpen, 'Library', '/library'],
  [CodeXml, 'DSA', '/dsa'],
  [Film, 'Cinema', '/cinema'],
  [Scale, 'Body', '/body'],
  [Activity, 'Timeline', '/timeline'],
  [ChartNoAxesCombined, 'Insights', '/insights'],
  [Gear, 'Settings', '/settings'],
  [Mountain, 'Personal space', '/personal'],
] as const
type Toast = { text: string; undo?: () => Promise<void>; celebration?: boolean }

async function seedDemo(db: WinterDB) {
  await db.transaction('rw', db.tables, async () => {
    if (await db.rows('arcs').count()) return
    const prefs = preferences(),
      today = localDay(prefs.zone),
      start = shift(today, -17),
      arcId = newId()
    await db
      .rows('arcs')
      .add({ ...stampRow(arcId), name: 'Winter Arc', start, archived: false })
    await db
      .rows('settings')
      .add({ ...prefs, active: arcId, daily: 4, weekly: 20 })
    const books: Row<'books'>[] = [
      {
        ...stampRow(),
        arcId,
        title: 'The Pragmatic Programmer',
        author: 'David Thomas & Andrew Hunt',
        category: 'Technical',
        total: 352,
        starting: 0,
        current: 60,
        start,
        status: 'Reading',
      },
      {
        ...stampRow(),
        arcId,
        title: 'A Psalm for the Wild-Built',
        author: 'Becky Chambers',
        category: 'Literature',
        total: 160,
        starting: 0,
        current: 34,
        start,
        status: 'Reading',
      },
    ]
    await db.rows('books').bulkAdd(books)
    const movie: Row<'media'> = {
      ...stampRow(),
      arcId,
      title: 'Midnight Diner',
      type: 'TV series',
      status: 'Watching',
      season: 1,
      episode: 4,
    }
    await db.rows('media').add(movie)
    const days = [-16, -15, -14, -12, -8, -7, -6, -5, -4, -2, -1, 0]
    for (const [i, offset] of days.entries()) {
      const date = shift(today, offset),
        base = { ...stampRow(), arcId, date }
      const book = books[i % 2]
      const from = i * 6,
        to = from + 12 + i
      await db.rows('reading').add({
        ...base,
        bookId: book.id,
        from,
        to,
        pages: to - from,
        chapters: [],
      })
      if (i % 2 === 0 || offset === 0)
        await db.rows('dsa').add({
          ...base,
          mode: 'Quick',
          count: 2 + (i % 5),
          topic: i % 2 ? 'Graphs' : 'Arrays',
        })
      if (i % 3 === 0 || offset === 0)
        await db
          .rows('watch')
          .add({ ...base, mediaId: movie.id, minutes: 22 + i, episodes: 1 })
      if (i % 2 === 0 || offset === 0)
        await db
          .rows('weight')
          .add({ ...base, kg: Math.round((67.4 + i * 0.06) * 100) / 100 })
    }
    await db.rows('reading').add({
      ...stampRow(),
      arcId,
      date: today,
      bookId: books[0].id,
      from: 99,
      to: 123,
      pages: 24,
      chapters: [],
    })
    await db.rows('journal').add({
      ...stampRow(),
      arcId,
      date: today,
      mood: 'Calm',
      moment: 'Tea on the balcony after sunset.',
    })
  })
}

function App() {
  const [demo, setDemo] = useState(
    () => localStorage.getItem('winter-arc-demo') === '1',
  )
  const db = dbs[Number(demo)]
  const [editor, setEditor] = useState<Editor>()
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState<Toast>()
  const [now, setNow] = useState(() => new Date())
  const [failure, setFailure] = useState('')
  const navigate = useNavigate(),
    location = useLocation()
  const all = useLiveQuery(async () => {
    try {
      return await db.snapshot()
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Storage unavailable')
      return undefined
    }
  }, [db])
  const prefs = all?.settings[0] ?? preferences()
  const arc =
    all?.arcs.find((a) => a.id === prefs.active) ??
    all?.arcs.find((a) => !a.archived) ??
    all?.arcs[0]
  const today = localDay(prefs.zone, now)
  const arcId = arc?.id
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme.toLowerCase()
    document.documentElement.dataset.motion = prefs.animation ? 'on' : 'off'
  }, [prefs.theme, prefs.animation])
  useEffect(() => {
    if (arcId) void updateAwards(db, arcId, today).catch(console.error)
  }, [db, arcId, today])
  useEffect(() => {
    const target = location.hash.slice(1)
    if (target) document.getElementById(target)?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location.pathname, location.hash])
  useEffect(() => {
    if (!toast || toast.undo) return
    const timer = window.setTimeout(() => setToast(undefined), 4300)
    return () => window.clearTimeout(timer)
  }, [toast])
  const close = () => setEditor(undefined)
  async function saved(message: string) {
    const awards = arcId ? await updateAwards(db, arcId, today) : []
    setToast({
      text: awards.length
        ? message + ' · ' + awards.join(', ') + ' unlocked'
        : message,
      celebration: awards.length > 0,
    })
  }
  async function toggleDemo() {
    if (!demo) await seedDemo(dbs[1])
    localStorage.setItem('winter-arc-demo', demo ? '0' : '1')
    setDemo(!demo)
    close()
    setMenu(false)
    setToast(undefined)
    navigate('/')
  }
  async function onboard(input: Record<string, unknown>) {
    const id = newId()
    const next = schemas.arcs.parse({
      ...stampRow(id),
      name: input.arcName,
      start: input.start,
      archived: false,
    })
    const settings = schemas.settings.parse({
      ...preferences(),
      name: input.name ?? '',
      active: id,
    })
    await db.transaction('rw', db.tables, async () => {
      if (await db.rows('settings').count())
        throw Error('An arc already exists.')
      await db.rows('arcs').add(next)
      await db.rows('settings').add(settings)
      if (input.starter) {
        const book = schemas.books.parse({
          ...stampRow(),
          arcId: id,
          title: input.title,
          author: input.author ?? '',
          edition: input.edition,
          category: input.category,
          total: input.total,
          starting: input.current,
          current: input.current,
          start: input.start,
          status: 'Reading',
        })
        await db.rows('books').add(book)
      }
    })
    void navigator.storage?.persist?.().catch(() => false)
    close()
    navigate('/')
    setToast({ text: 'Your arc has started' })
  }
  if (failure)
    return (
      <main className="welcome">
        <h1>Winter Arc</h1>
        <p role="alert">Local storage could not open. {failure}</p>
        <button className="secondary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    )
  if (!all)
    return (
      <main className="welcome" aria-busy="true">
        <Snowflake size={28} /> Opening Winter Arc…
      </main>
    )
  if (!arc)
    return (
      <main className="welcome">
        <Today
          data={all}
          arc={{
            ...stampRow('preview'),
            name: 'Winter Arc',
            start: today,
            archived: false,
          }}
          today={today}
          prefs={prefs}
          open={() => setEditor({ kind: 'onboard' })}
          onDay={() => setEditor({ kind: 'onboard' })}
        />
        <div className="onboard-bar">
          <button
            className="primary"
            onClick={() => setEditor({ kind: 'onboard' })}
          >
            <Plus size={18} /> Start your arc
          </button>
          <button
            className="secondary"
            onClick={() =>
              void toggleDemo().catch((e) => setFailure(String(e)))
            }
          >
            Try the demo
          </button>
        </div>
        {(editor?.kind === 'onboard' || location.pathname !== '/') && (
          <Onboarding
            today={today}
            close={() => {
              close()
              navigate('/')
            }}
            submit={onboard}
          />
        )}
      </main>
    )
  const data = scope(all, arc.id)
  async function saveCatalog(input: Record<string, unknown>) {
    if (editor?.kind !== 'catalog' || !arc) return
    const key = editor.table
    const row = editor.row
    const common = { ...stampRow(row?.id, row?.created), arcId: arc.id }
    if (key === 'arcs') {
      const next = schemas.arcs.parse({
        ...input,
        ...common,
        archived: row && 'archived' in row ? row.archived : false,
      })
      await db.transaction('rw', db.tables, async () => {
        if (editor.newArc && !arc.archived) {
          const old = await db.rows('arcs').get(arc.id)
          if (old && !old.archived)
            await db.rows('arcs').put({
              ...old,
              archived: true,
              end: old.end ?? (today >= old.start ? today : old.start),
            })
        }
        await db.rows('arcs').put(next)
        await db.rows('settings').put({ ...prefs, active: next.id })
      })
    }
    if (key === 'books') {
      const next = schemas.books.parse({
        ...input,
        ...common,
        author: input.author ?? '',
        completed:
          input.status === 'Completed' ? (input.completed ?? today) : undefined,
        current: input.status === 'Completed' ? input.total : input.current,
      })
      await db.transaction('rw', db.tables, async () => {
        const [sessions, chapters] = await Promise.all([
          db.rows('reading').where('bookId').equals(next.id).toArray(),
          db.rows('chapters').where('bookId').equals(next.id).toArray(),
        ])
        if (
          sessions.some((s) => s.from > next.total || s.to > next.total) ||
          chapters.some((c) => c.last > next.total)
        )
          throw Error(
            'The total is smaller than an existing session or chapter.',
          )
        await db.rows('books').put(next)
      })
    }
    if (key === 'chapters') {
      const next = schemas.chapters.parse({
        ...input,
        ...common,
        bookId: editor.parent,
      })
      await db.transaction('rw', db.tables, async () => {
        const book = await db.rows('books').get(next.bookId)
        if (!book || book.arcId !== arc.id || next.last > book.total)
          throw Error('Enter a page range within this book.')
        if (
          await db
            .rows('chapters')
            .where('bookId')
            .equals(next.bookId)
            .filter((c) => c.id !== next.id && c.number === next.number)
            .count()
        )
          throw Error('That chapter number already exists.')
        await db.rows('chapters').put(next)
      })
    }
    if (key === 'media')
      await db.rows('media').put(
        schemas.media.parse({
          ...input,
          ...common,
          completed:
            input.status === 'Completed'
              ? (input.completed ?? today)
              : undefined,
        }),
      )
    if (editor.resume) {
      setEditor({
        ...editor.resume,
        bookId: key === 'books' ? common.id : undefined,
        mediaId: key === 'media' ? common.id : undefined,
      })
      await saved('Added to this arc')
      return
    }
    close()
    await saved(
      row
        ? 'Changes saved'
        : key === 'arcs'
          ? 'Arc started'
          : 'Added to this arc',
    )
    if (!row && key === 'books') navigate('/library/' + common.id)
    if (!row && key === 'media') navigate('/cinema')
  }
  async function remove() {
    if (editor?.kind !== 'remove') return
    const { table, row } = editor
    const deleted = await db.transaction('rw', db.tables, async () => {
      const reading =
        table === 'books'
          ? await db.rows('reading').where('bookId').equals(row.id).toArray()
          : []
      const watch =
        table === 'media'
          ? await db.rows('watch').where('mediaId').equals(row.id).toArray()
          : []
      const chapters =
        table === 'books'
          ? await db.rows('chapters').where('bookId').equals(row.id).toArray()
          : []
      if (
        table === 'chapters' &&
        (await db
          .rows('reading')
          .filter((r) => r.chapters.includes(row.id))
          .count())
      )
        throw Error(
          'Remove this chapter from its reading sessions before deleting.',
        )
      await db.rows('reading').bulkDelete(reading.map((r) => r.id))
      await db.rows('watch').bulkDelete(watch.map((r) => r.id))
      await db.rows('chapters').bulkDelete(chapters.map((r) => r.id))
      await db.rows(table).delete(row.id)
      return { reading, watch, chapters }
    })
    close()
    if (table === 'books') navigate('/library')
    setToast({
      text: 'Entry deleted',
      undo: async () => {
        try {
          if ((logs as readonly string[]).includes(table)) {
            await saveLog(
              db,
              table as (typeof logs)[number],
              row as Row<(typeof logs)[number]>,
            )
          } else
            await db.transaction('rw', db.tables, async () => {
              await db.rows(table).add(row)
              await db.rows('reading').bulkAdd(deleted.reading)
              await db.rows('watch').bulkAdd(deleted.watch)
              await db.rows('chapters').bulkAdd(deleted.chapters)
            })
          setToast({ text: 'Deletion undone' })
        } catch (e) {
          setToast({
            text: e instanceof Error ? e.message : 'Could not undo deletion',
          })
        }
      },
    })
  }
  const onDay = (date: string) => navigate('/timeline?date=' + date)
  const props = { data, arc, prefs, today, open: setEditor, onDay, db }
  const personal = { data, db, arcId: arc.id, today, saved }
  const personalKey = db.name + ':' + arc.id
  const defaults = {
    books: {
      category: 'Technical',
      status: 'Reading',
      starting: 0,
      current: 0,
      start: today,
    },
    media: { type: 'Movie', status: 'Watchlist' },
    chapters: {
      number:
        data.chapters
          .filter(
            (c) => editor?.kind === 'catalog' && c.bookId === editor.parent,
          )
          .reduce((max, c) => Math.max(max, c.number), 0) + 1,
    },
    arcs: { name: 'Winter Arc', start: today },
  }
  const catalogNames = {
    books: 'book',
    media: 'title',
    chapters: 'chapter',
    arcs: 'arc',
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span>
            <Snowflake size={22} />
          </span>
          <div>
            <strong>Winter Arc</strong>
            <small>A little better every day</small>
          </div>
        </NavLink>
        <nav aria-label="Primary" className="side-nav">
          {nav.map(([Icon, label, href], i) => (
            <NavLink
              key={href}
              end={href === '/'}
              to={href}
              className={i === 5 ? 'group-start' : undefined}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-end">
          <NavLink className="arc-switch" to="/settings">
            <span className="arc-dot" />
            <div>
              <small>{arc.archived ? 'Archived arc' : 'Current arc'}</small>
              <strong>{arc.name}</strong>
            </div>
            <ChevronDown size={14} />
          </NavLink>
          <span className="local">
            <ShieldCheck size={14} /> Stored on this device
          </span>
        </div>
      </aside>
      <main className="main-content">
        {demo && (
          <div className="demo-banner">
            <span>
              <Sparkles size={16} /> Demo workspace · sample data
            </span>
            <button className="text-button" onClick={() => void toggleDemo()}>
              Exit demo
            </button>
          </div>
        )}
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Today {...props} />} />
            <Route path="/library" element={<Library {...props} />} />
            <Route path="/library/:id" element={<Library {...props} />} />
            <Route path="/dsa" element={<Dsa {...props} />} />
            <Route path="/cinema" element={<Cinema {...props} />} />
            <Route path="/body" element={<Body {...props} />} />
            <Route path="/timeline" element={<Timeline {...props} />} />
            <Route path="/insights" element={<Insights {...props} />} />
            <Route
              path="/personal"
              element={<Navigate to="/personal/village" replace />}
            />
            <Route
              path="/personal/village"
              element={
                <PersonalScreen>
                  <Village key={personalKey} {...personal} />
                </PersonalScreen>
              }
            />
            <Route
              path="/personal/memories"
              element={
                <PersonalScreen>
                  <Memories key={personalKey} {...personal} />
                </PersonalScreen>
              }
            />
            <Route
              path="/personal/skills"
              element={
                <PersonalScreen>
                  <Skills key={personalKey} {...personal} />
                </PersonalScreen>
              }
            />
            <Route
              path="/personal/letters"
              element={
                <PersonalScreen>
                  <Letters key={personalKey} {...personal} />
                </PersonalScreen>
              }
            />
            <Route
              path="/settings"
              element={
                <Settings
                  {...props}
                  all={all}
                  db={db}
                  demo={demo}
                  toggleDemo={toggleDemo}
                  saved={saved}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <NavLink to="/" end>
          <House size={19} />
          Today
        </NavLink>
        <NavLink to="/library">
          <BookOpen size={19} />
          Library
        </NavLink>
        <button
          className="mobile-log"
          aria-label="Quick log"
          onClick={() => setEditor({ kind: 'quick' })}
        >
          <span>
            <Plus size={22} />
          </span>
          Log
        </button>
        <NavLink to="/timeline">
          <Activity size={19} />
          Timeline
        </NavLink>
        <button onClick={() => setMenu(true)}>
          <Menu size={19} />
          More
        </button>
      </nav>
      {menu && (
        <Dialog title="More" close={() => setMenu(false)}>
          <nav className="more-nav" aria-label="More destinations">
            {nav
              .filter((_, i) => [2, 3, 4, 6, 7, 8].includes(i))
              .map(([Icon, label, href]) => (
                <NavLink to={href} key={href} onClick={() => setMenu(false)}>
                  <Icon size={18} />
                  {label}
                  <ChevronRight size={16} />
                </NavLink>
              ))}
          </nav>
        </Dialog>
      )}
      {editor?.kind === 'quick' && (
        <QuickLog
          key={editor.row?.id ?? 'quick'}
          db={db}
          data={data}
          arcId={arc.id}
          day={editor.day ?? today}
          initial={editor.row}
          initialTab={editor.tab}
          bookId={editor.bookId}
          mediaId={editor.mediaId}
          photo={(date) => {
            close()
            navigate('/personal/memories?edit=' + date)
          }}
          reviewSkill={(chapter) => {
            close()
            navigate('/personal/skills?chapter=' + encodeURIComponent(chapter))
          }}
          close={close}
          saved={saved}
          open={setEditor}
        />
      )}
      {editor?.kind === 'catalog' && (
        <Dialog
          title={
            (editor.row ? 'Edit ' : editor.newArc ? 'Start new ' : 'Add ') +
            catalogNames[editor.table]
          }
          close={() => setEditor(editor.resume)}
        >
          <EditForm
            fields={catalogFields[editor.table]}
            initial={editor.row ?? defaults[editor.table]}
            save={saveCatalog}
            submit={editor.newArc ? 'Start arc' : undefined}
          />
          {editor.table === 'chapters' && editor.row && (
            <button
              className="danger form-footer"
              onClick={() =>
                setEditor({
                  kind: 'remove',
                  table: 'chapters',
                  row: editor.row as Row<'chapters'>,
                })
              }
            >
              Delete chapter
            </button>
          )}
        </Dialog>
      )}
      {editor?.kind === 'remove' && (
        <DeleteDialog
          close={close}
          remove={remove}
          cascade={editor.table === 'books' || editor.table === 'media'}
        />
      )}
      {toast && (
        <div
          className={'toast ' + (toast.celebration ? 'celebrate' : '')}
          role="status"
        >
          <span>
            {toast.celebration && <Sparkles size={17} />} {toast.text}
          </span>
          {toast.undo && (
            <button className="text-button" onClick={() => void toast.undo?.()}>
              Undo
            </button>
          )}
          <button
            className="text-button"
            aria-label="Dismiss message"
            onClick={() => setToast(undefined)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
function DeleteDialog({
  close,
  remove,
  cascade,
}: {
  close: () => void
  remove: () => Promise<void>
  cascade: boolean
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Dialog title="Delete this entry?" close={close}>
      <div className="form">
        <p>
          {cascade
            ? 'This also removes its sessions and related records.'
            : 'You can undo this from the confirmation message.'}
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          className="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await remove()
            } catch (e) {
              setError(String(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          Delete entry
        </button>
      </div>
    </Dialog>
  )
}
function Onboarding({
  today,
  close,
  submit,
}: {
  today: string
  close: () => void
  submit: (data: Record<string, unknown>) => Promise<void>
}) {
  const [values, set] = useState<Record<string, unknown>>({
    arcName: 'Winter Arc',
    start: today,
    category: 'Technical',
  })
  const [error, fail] = useState('')
  const [busy, working] = useState(false)
  const change = (name: string, value: unknown) =>
    set((old) => ({ ...old, [name]: value }))
  return (
    <Dialog title="Start your arc" close={close}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          working(true)
          fail('')
          try {
            await submit(clean(values))
          } catch (error) {
            fail(
              error instanceof Error
                ? error.message
                : 'Could not start your arc.',
            )
          } finally {
            working(false)
          }
        }}
      >
        <p className="hint">
          Choose a name and a start date. You can change both in Settings.
        </p>
        <Fields
          fields={[
            { name: 'name', label: 'Display name (optional)' },
            { name: 'arcName', label: 'Arc name', required: true },
            {
              name: 'start',
              label: 'Start date',
              required: true,
              type: 'date',
            },
            { name: 'starter', label: 'Add a first book', type: 'checkbox' },
          ]}
          values={values}
          change={change}
        />
        {Boolean(values.starter) && (
          <>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                set((old) => ({
                  ...old,
                  title: 'Designing Data-Intensive Applications',
                  author: 'Martin Kleppmann',
                  category: 'Technical',
                }))
              }
            >
              Use the DDIA starter
            </button>
            <Fields
              fields={catalogFields.books.filter((f) =>
                [
                  'title',
                  'author',
                  'category',
                  'edition',
                  'total',
                  'current',
                ].includes(f.name),
              )}
              values={values}
              change={change}
            />
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          Start tracking <ChevronRight size={16} />
        </button>
      </form>
    </Dialog>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
