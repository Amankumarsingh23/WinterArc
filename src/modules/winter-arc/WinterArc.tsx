import { saveBook, saveChapter } from '../library/repository'
import { removeScreening, removeTitle, restoreTitle, saveTitle } from '../cinema/repository'
import { lazy, Suspense, useEffect, useState } from 'react'
import { openCommandPalette } from '../../atlas/command-trigger'
import {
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
  Compass,
  Film,
  House,
  Menu,
  Mountain,
  Plus,
  Scale,
  Settings as Gear,
  ShieldCheck,
  Snowflake,
  Search,
  Sparkles,
} from 'lucide-react'
import './style.css'
import {
  localDay,
  logs,
  saveLog,
  newId,
  preferences,
  schemas,
  scope,
  stampRow,
  updateAwards,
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
import { seedDemo, winterWorkspace } from './repository'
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

export default function WinterArc() {
  const [demo, setDemo] = useState(
    () => localStorage.getItem('winter-arc-demo') === '1',
  )
  const db = winterWorkspace(demo)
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
    const previous = document.title
    document.title = 'Winter Arc · Atlas'
    return () => {
      document.title = previous
    }
  }, [])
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
  const capture = new URLSearchParams(location.search).get('capture') === '1'
  const close = () => {
    setEditor(undefined)
    if (capture) navigate(location.pathname, { replace: true })
  }
  const activeEditor: Editor | undefined =
    editor ?? (capture && arc ? { kind: 'quick' as const } : undefined)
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
    if (!demo) await seedDemo(winterWorkspace(true))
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
    if (capture) setEditor({ kind: 'quick' })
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
        <NavLink to="/atlas" className="winter-atlas-link">
          Atlas home
        </NavLink>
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
        {(editor?.kind === 'onboard' ||
          capture ||
          location.pathname !== '/') && (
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
      const previous = row as Row<'books'> | undefined
      const next = schemas.books.parse({
        ...previous,
        ...input,
        ...common,
        arcId: previous ? previous.arcId : arc.id,
        author: input.author ?? '',
        completed:
          input.status === 'Completed' ? (input.completed ?? today) : undefined,
        current:
          input.status === 'Completed' && input.total
            ? input.total
            : input.current,
      })
      await saveBook(db, next)
    }
    if (key === 'chapters') {
      const previous = row as Row<'chapters'> | undefined
      const book = data.books.find(
        (candidate) => candidate.id === editor.parent,
      )
      await saveChapter(
        db,
        schemas.chapters.parse({
          ...input,
          ...common,
          arcId: previous ? previous.arcId : book?.arcId,
          bookId: editor.parent,
        }),
      )
    }
    if (key === 'media')
      await saveTitle(db,
        schemas.media.parse({
          ...(row ? all?.media.find((item) => item.id === row.id) : undefined),
          ...input,
          ...common,
          arcId: row ? (row as Row<'media'>).arcId : arc.id,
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
    if (!row && key === 'books') navigate('/library/' + common.id)
    if (!row && key === 'media') navigate('/cinema')
    await saved(
      row
        ? 'Changes saved'
        : key === 'arcs'
          ? 'Arc started'
          : 'Added to this arc',
    )
  }
  async function remove() {
    if (editor?.kind !== 'remove') return
    const { table, row } = editor
    const watch = table === 'media' ? await removeTitle(db, row.id, arcId ?? '') : []
    if (table === 'watch') await removeScreening(db, row.id)
    const deleted = table === 'media' || table === 'watch' ? { reading: [], chapters: [] } : await db.transaction('rw', db.tables, async () => {
      const reading =
        table === 'books'
          ? await db.rows('reading').where('bookId').equals(row.id).toArray()
          : []
      if (
        table === 'books' &&
        (row.arcId !== arcId ||
          reading.some((session) => session.arcId !== arcId) ||
          (await db
            .rows('commonplace')
            .where('bookId')
            .equals(row.id)
            .count()) ||
          (await db
            .rows('readingGoals')
            .where('bookId')
            .equals(row.id)
            .count()))
      )
        throw Error(
          'This book has lifetime Library links. Archive it by changing its status.',
        )
      if (
        table === 'chapters' &&
        (await db.rows('commonplace').where('chapterId').equals(row.id).count())
      )
        throw Error(
          'Remove commonplace references before deleting this chapter.',
        )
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
      await db.rows('chapters').bulkDelete(chapters.map((r) => r.id))
      await db.rows(table).delete(row.id)
      return { reading, chapters }
    })
    close()
    if (table === 'books') navigate('/library')
    setToast({
      text: 'Entry deleted',
      undo: async () => {
        try {
          if (table === 'media') {
            await restoreTitle(db, row as Row<'media'>, watch)
          } else if ((logs as readonly string[]).includes(table)) {
            await saveLog(
              db,
              table as (typeof logs)[number],
              row as Row<(typeof logs)[number]>,
            )
          } else
            await db.transaction('rw', db.tables, async () => {
              await db.rows(table).add(row as Row<typeof table>)
              await db.rows('reading').bulkAdd(deleted.reading)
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
          <NavLink to="/atlas" className="winter-atlas-link">
            <Compass size={18} /> Atlas home
          </NavLink>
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
            <button
              className="winter-command"
              onClick={() => {
                setMenu(false)
                openCommandPalette()
              }}
            >
              <Search size={18} /> Command palette <ChevronRight size={16} />
            </button>
            <NavLink to="/atlas" onClick={() => setMenu(false)}>
              <Compass size={18} /> Atlas home <ChevronRight size={16} />
            </NavLink>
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
      {activeEditor?.kind === 'quick' && (
        <QuickLog
          key={activeEditor.row?.id ?? 'quick'}
          db={db}
          data={data}
          arcId={arc.id}
          day={activeEditor.day ?? today}
          initial={activeEditor.row}
          initialTab={activeEditor.tab}
          bookId={activeEditor.bookId}
          mediaId={activeEditor.mediaId}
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
