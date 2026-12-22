import { position } from '../library/reading-model'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { X, Check } from 'lucide-react'
import {
  pageCount,
  problemKey,
  saveLog,
  schemas,
  stampRow,
  type Data,
  type Log,
  type Row,
  type WinterDB,
} from './model'

export const labels: Record<Log, string> = {
  reading: 'Reading',
  dsa: 'DSA',
  watch: 'Cinema',
  weight: 'Body',
  journal: 'Journal',
  activities: 'Activities',
}
export const topics = [
  'Arrays',
  'Strings',
  'Binary search',
  'Trees',
  'Graphs',
  'Dynamic programming',
  'Greedy',
  'Heaps',
  'Sliding window',
  'Backtracking',
  'Mathematics',
]
type Field = {
  name: string
  label: string
  type?: string
  options?: readonly (string | [string, string])[]
  required?: boolean
  min?: number
  max?: number
  step?: string
  placeholder?: string
  hint?: string
}
const f = (
  name: string,
  label: string,
  type = 'text',
  required = false,
  rest: Partial<Field> = {},
): Field => ({ name, label, type, required, ...rest })
const number = (
  name: string,
  label: string,
  required = false,
  min = 0,
  max?: number,
  step = '1',
) => f(name, label, 'number', required, { min, max, step })
const select = (
  name: string,
  label: string,
  options: Field['options'],
  required = false,
) => f(name, label, 'select', required, { options })
const notes = f('notes', 'Notes', 'textarea')
const when = f('date', 'Date', 'date', true)
const rating = number('rating', 'Rating out of 10', false, 0, 10, '0.1')

export const catalogFields = {
  books: [
    f('title', 'Title', 'text', true),
    f('author', 'Author'),
    select('category', 'Category', [...schemas.books.shape.category.options], true),
    f('edition', 'Edition'),
    number('total', 'Total pages', true, 0),
    number('starting', 'Starting page', true),
    number('current', 'Current page', true),
    f('start', 'Start date', 'date', true),
    select(
      'status',
      'Status',
      ['Planned', 'Reading', 'Paused', 'Completed', 'Abandoned'],
      true,
    ),
    f('completed', 'Completion date', 'date'),
    f('image', 'Cover image', 'file'),
    f('description', 'Description', 'textarea'),
    rating,
    notes,
  ],
  chapters: [
    f('title', 'Chapter title', 'text', true),
    number('number', 'Chapter number', true, 1),
    number('first', 'First page', true, 0),
    number('last', 'Last page', true, 0),
  ],
  media: [
    f('title', 'Title', 'text', true),
    select(
      'type',
      'Type',
      ['Movie', 'TV series', 'Web series', 'Anime', 'Documentary', 'Short film', 'YouTube Video', 'Other'],
      true,
    ),
    number('year', 'Release year', false, 1),
    select(
      'status',
      'Status',
      ['Watchlist', 'Watching', 'Completed', 'Paused', 'Dropped', 'Archived'],
      true,
    ),
    number('total', 'Total episodes', false, 1),
    number('season', 'Current season', false, 1),
    number('episode', 'Current episode'),
    f('image', 'Poster', 'file'),
    rating,
    f('review', 'Review', 'textarea'),
    f('completed', 'Completion date', 'date'),
  ],
  arcs: [
    f('name', 'Arc name', 'text', true),
    f('start', 'Start date', 'date', true),
    f('end', 'End date', 'date'),
  ],
  settings: [
    f('name', 'Display name'),
    f('zone', 'Timezone', 'text', true, {
      hint: 'Use an IANA name such as Asia/Kolkata.',
    }),
    select('theme', 'Theme', ['Dark', 'Light'], true),
    f('animation', 'Enable animations', 'checkbox'),
    number('daily', 'Daily DSA goal'),
    number('weekly', 'Weekly DSA goal'),
    number('target', 'Target weight (kg)', false, 0.1, 1000, '0.01'),
  ],
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect()
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            close()
        }
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function Fields({
  fields,
  values,
  change,
}: {
  fields: Field[]
  values: Record<string, unknown>
  change: (name: string, value: unknown) => void
}) {
  const topicsId = useId()
  return (
    <div className="fields">
      {fields.map((field) => {
        const {
          name,
          label,
          type,
          options,
          required,
          min,
          max,
          step,
          placeholder,
          hint,
        } = field
        const value = values[name]
        if (type === 'checkbox')
          return (
            <label className="check" key={name}>
              <input
                type="checkbox"
                checked={!!value}
                onChange={(e) => change(name, e.target.checked)}
              />
              {label}
            </label>
          )
        const props = {
          required,
          value: String(value ?? ''),
          onChange: (
            e: React.ChangeEvent<
              HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >,
          ) =>
            change(
              name,
              type === 'number' && e.target.value !== ''
                ? Number(e.target.value)
                : e.target.value,
            ),
          placeholder,
        }
        return (
          <label className={type === 'textarea' ? 'wide' : ''} key={name}>
            {label}
            {type === 'select' ? (
              <select {...props}>
                <option value="">Choose…</option>
                {options?.map((option) => {
                  const [id, title] =
                    typeof option === 'string' ? [option, option] : option
                  return (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  )
                })}
              </select>
            ) : type === 'textarea' ? (
              <textarea {...props} rows={3} />
            ) : type === 'file' ? (
              <>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0]
                    if (!file) return
                    if (
                      file.size > 1750000 ||
                      !/^image\/(png|jpeg|webp|gif)$/.test(file.type)
                    ) {
                      event.currentTarget.setCustomValidity(
                        'Choose a PNG, JPG, WebP or GIF under 1.75 MB.',
                      )
                      event.currentTarget.reportValidity()
                      return
                    }
                    event.currentTarget.setCustomValidity('')
                    const reader = new FileReader()
                    reader.onload = () => change(name, reader.result)
                    reader.readAsDataURL(file)
                  }}
                />
                {typeof value === 'string' && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => change(name, '')}
                  >
                    Remove image
                  </button>
                )}
              </>
            ) : (
              <input
                {...props}
                type={type}
                min={min}
                max={max}
                step={step}
                list={name === 'topic' ? topicsId : undefined}
              />
            )}
            {hint && <small>{hint}</small>}
          </label>
        )
      })}
      <datalist id={topicsId}>
        {topics.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </div>
  )
}
export const clean = (values: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(values).flatMap(([k, v]) =>
      typeof v === 'string'
        ? v.trim() || k === 'mood' || k === 'name'
          ? [[k, v.trim()]]
          : []
        : [[k, v]],
    ),
  )
const errorText = (error: unknown) =>
  error instanceof Error && 'issues' in error
    ? (error.issues as { path: string[]; message: string }[])
        .map((x) => [x.path.join(' '), x.message].filter(Boolean).join(' · '))
        .join(' ')
    : error instanceof Error
      ? error.message
      : 'Could not save. Please try again.'
export function EditForm({
  fields,
  initial,
  save,
  submit = 'Save changes',
}: {
  fields: Field[]
  initial: Record<string, unknown>
  save: (data: Record<string, unknown>) => Promise<void>
  submit?: string
}) {
  const [values, set] = useState(initial)
  const [error, fail] = useState('')
  const [busy, working] = useState(false)
  async function submitForm(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    working(true)
    fail('')
    try {
      await save(clean(values))
    } catch (e) {
      fail(errorText(e))
    } finally {
      working(false)
    }
  }
  return (
    <form className="form" onSubmit={submitForm}>
      <Fields
        fields={fields}
        values={values}
        change={(name, value) => set((old) => ({ ...old, [name]: value }))}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy} type="submit">
        <Check size={16} />
        {busy ? 'Saving…' : submit}
      </button>
    </form>
  )
}

type QuickEditor = {
  kind: 'quick'
  tab?: Log
  day?: string
  bookId?: string
  mediaId?: string
  row?: Row<Log>
}
export type Editor =
  | QuickEditor
  | {
      kind: 'catalog'
      table: 'books' | 'chapters' | 'media' | 'arcs'
      row?: Row<'books' | 'chapters' | 'media' | 'arcs'>
      parent?: string
      newArc?: boolean
      resume?: QuickEditor
    }
  | { kind: 'onboard' }
  | {
      kind: 'remove'
      table: Log | 'media' | 'books' | 'chapters'
      row: Row<Log | 'media' | 'books' | 'chapters'>
    }
export function QuickLog({
  db,
  data,
  day,
  arcId,
  initial,
  initialTab,
  lifetimeReading,
  bookId,
  mediaId,
  photo,
  reviewSkill,
  close,
  saved,
  open,
}: {
  db: WinterDB
  data: Data
  day: string
  arcId: string
  initial?: Row<Log>
  initialTab?: Log
  lifetimeReading?: Data['reading']
  bookId?: string
  mediaId?: string
  photo: (date: string) => void
  reviewSkill: (chapter: string) => void
  close: () => void
  saved: (message: string) => Promise<void>
  open: (editor: Editor) => void
}) {
  const [tab, setTab] = useState<Log>(initialTab ?? 'reading')
  const [mode, setMode] = useState(
    initial && 'mode' in initial ? initial.mode : 'Quick',
  )
  const [dayValue, setDay] = useState(initial?.date ?? day)
  const [book, setBook] = useState(
    initial && 'bookId' in initial
      ? initial.bookId
      : (bookId ??
          data.books.find((b) => b.status === 'Reading' || b.journeys?.some(j=>j.status==='Reading'))?.id ??
          data.books[0]?.id ??
          ''),
  )
  const [title, setTitle] = useState(
    initial && 'mediaId' in initial
      ? initial.mediaId
      : (mediaId ??
          data.media.find((m) => m.status === 'Watching')?.id ??
          data.media[0]?.id ??
          ''),
  )
  const [chapters, setChapters] = useState<string[]>(
    initial && 'chapters' in initial ? initial.chapters : [],
  )
  const [values, set] = useState<Record<string, unknown>>({})
  const [error, fail] = useState('')
  const [confirmation, confirmSave] = useState('')
  const [review, setReview] = useState<string[]>([])
  const [busy, working] = useState(false)
  const single =
    tab === 'weight'
      ? data.weight.find((r) => r.date === dayValue)
      : tab === 'journal'
        ? data.journal.find((r) => r.date === dayValue)
        : tab === 'dsa' && mode === 'Quick'
          ? data.dsa.find((r) => r.mode === 'Quick' && r.date === dayValue)
          : undefined
  const previous = initial ?? single
  const bookRow = data.books.find((b) => b.id === book)
  const journey = initial && 'bookId' in initial
    ? bookRow?.journeys?.find(j=>j.id===initial.journeyId)
    : bookRow?.journeys?.find(j=>j.status==='Reading' && j.start<=dayValue)
  const total = bookRow?.editions?.find(e=>e.id===journey?.editionId)?.total ?? bookRow?.total
  const progress = bookRow ? position(bookRow, lifetimeReading ?? data.reading, journey) : 0
  const form = {
    ...(tab === 'reading'
      ? { from: progress, to: progress, journeyId: journey?.id }
      : tab === 'journal'
        ? { mood: '' }
        : {}),
    ...previous,
    ...values,
    date: dayValue,
    bookId: book,
    mediaId: title,
  }
  const available = data.chapters
    .filter((c) => c.bookId === book)
    .sort((a, b) => a.number - b.number)
  let fields: Field[]
  switch (tab) {
    case 'reading':
      fields = [
        number(
          'from',
          'Last page already finished',
          true,
          0,
          total || undefined,
        ),
        number(
          'to',
          'Last page finished in session',
          true,
          0,
          total || undefined,
        ),
        number('pages', 'Manual pages read', false, 0),
        number('minutes', 'Minutes'),
        f('concepts', 'Concepts learned', 'textarea'),
        notes,
      ]
      break
    case 'dsa':
      fields =
        mode === 'Quick'
          ? [
              number('count', 'Questions solved', true),
              f('topic', 'Topic'),
              number('easy', 'Easy'),
              number('medium', 'Medium'),
              number('hard', 'Hard'),
              number('minutes', 'Practice minutes'),
              notes,
            ]
          : [
              f('title', 'Problem name', 'text', true),
              f('platform', 'Platform'),
              f('url', 'Problem URL', 'url'),
              select('difficulty', 'Difficulty', ['Easy', 'Medium', 'Hard']),
              f('topic', 'Topic or pattern'),
              f('revision', 'Revision', 'checkbox'),
              notes,
            ]
      break
    case 'watch':
      fields = [
        number('minutes', 'Minutes watched'),
        number('episodes', 'Episodes watched', false, 0, undefined, 'any'),
        number('season', 'Season', false, 1),
        f('episode', 'Episode or range'),
        notes,
      ]
      break
    case 'weight':
      fields = [
        number('kg', 'Night weight (kg)', true, 0.01, 1000, '0.01'),
        f('time', 'Measurement time', 'time'),
        notes,
      ]
      break
    case 'journal':
      fields = [
        select('mood', 'Mood', ['Bright', 'Calm', 'Neutral', 'Low', 'Heavy']),
        f('moment', 'Memorable moment'),
        notes,
      ]
      break
    case 'activities':
      fields = [f('title', 'Activity', 'text', true), notes]
      break
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    working(true)
    fail('')
    confirmSave('')
    try {
      const body = clean(form)
      const record = {
        ...(previous && 'links' in previous
          ? { links: previous.links }
          : {}),
        ...(previous && 'tags' in previous
          ? { tags: previous.tags }
          : {}),
        ...(previous && 'reflection' in previous
          ? { reflection: previous.reflection }
          : {}),
        ...body,
        ...stampRow(previous?.id, previous?.created),
        arcId,
        mode,
        chapters,
      } as Record<string, unknown>
      if (
        tab === 'reading' &&
        values.pages === undefined &&
        initial &&
        'pages' in initial &&
        initial.pages === pageCount(initial.from, initial.to)
      )
        delete record.pages
      if (tab === 'reading' && record.pages === undefined) {
        if (Number(body.to) < Number(body.from))
          throw Error('Enter a manual page count for non-sequential reading.')
        record.pages = pageCount(Number(body.from), Number(body.to))
      }
      if (tab === 'dsa' && mode === 'Detailed') {
        record.revision = Boolean(record.revision)
        const parsed = schemas.dsa.parse(record)
        if (
          !parsed.revision &&
          data.dsa.some(
            (r) =>
              r.id !== parsed.id &&
              r.mode === 'Detailed' &&
              !r.revision &&
              problemKey(r) === problemKey(parsed),
          )
        )
          throw Error(
            'This problem was already logged. Mark it as a revision to record another practice session.',
          )
      }
      await saveLog(db, tab, schemas[tab].parse(record))
      confirmSave(labels[tab] + ' entry saved.')
      setReview(
        tab === 'reading'
          ? chapters.filter((id) => {
              const chapter = data.chapters.find((c) => c.id === id)
              return (
                !data.reading.some((r) => r.chapters.includes(id)) &&
                data.skills.some(
                  (s) =>
                    s.chapters.includes(id) ||
                    s.books.includes(chapter?.bookId ?? ''),
                )
              )
            })
          : [],
      )
      await saved('Saved ' + labels[tab].toLowerCase() + ' entry')
      set({})
      setChapters([])
      if (initial) close()
    } catch (e) {
      fail(errorText(e))
    } finally {
      working(false)
    }
  }
  return (
    <Dialog
      title={initial ? 'Edit ' + labels[tab].toLowerCase() : 'Quick log'}
      close={close}
    >
      {!initial && (
        <div className="tabs" aria-label="Activity type">
          {(Object.keys(labels) as Log[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key)
                set({})
                fail('')
                confirmSave('')
                setReview([])
                setChapters([])
              }}
            >
              {labels[key]}
            </button>
          ))}
        </div>
      )}
      {!initial && (
        <button
          className="text-button quick-photo"
          onClick={() => photo(dayValue)}
        >
          Add a daily photograph
        </button>
      )}
      {!initial&&<Link className="text-button" to="/atlas/chapters/new?kind=Milestone">Record a life milestone</Link>}
      {!initial&&<Link className="text-button" to="/atlas/calendar/new">Add calendar event</Link>}
      {review.length > 0 && (
        <div className="chapter-review">
          {review.map((id) => (
            <button
              className="text-button"
              key={id}
              onClick={() => reviewSkill(id)}
            >
              Review skills for {data.chapters.find((c) => c.id === id)?.title}
            </button>
          ))}
        </div>
      )}
      <form className="form" onSubmit={submit}>
        <Fields
          fields={[when]}
          values={{ date: dayValue }}
          change={(_, value) => {
            setDay(String(value))
            confirmSave('')
            if (!initial) set({})
          }}
        />
        {tab === 'reading' &&
          (!data.books.length ? (
            <p>
              Add a book to start a reading session.{' '}
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  open({
                    kind: 'catalog',
                    table: 'books',
                    resume: { kind: 'quick', day: dayValue, tab: 'reading' },
                  })
                }
              >
                Add book
              </button>
            </p>
          ) : (
            <Fields
              fields={[
                select(
                  'bookId',
                  'Book',
                  data.books.map((b) => [b.id, b.title]),
                  true,
                ),
              ]}
              values={form}
              change={(_, value) => {
                setBook(String(value))
                setChapters([])
                set({})
              }}
            />
          ))}
        {tab === 'watch' &&
          (!data.media.length ? (
            <p>
              Add a title to record a watch session.{' '}
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  open({
                    kind: 'catalog',
                    table: 'media',
                    resume: { kind: 'quick', day: dayValue, tab: 'watch' },
                  })
                }
              >
                Add title
              </button>
            </p>
          ) : (
            <Fields
              fields={[
                select(
                  'mediaId',
                  'Title',
                  data.media.map((m) => [m.id, m.title]),
                  true,
                ),
              ]}
              values={form}
              change={(_, value) => setTitle(String(value))}
            />
          ))}
        {tab === 'dsa' && !initial && (
          <div className="tabs" aria-label="DSA logging mode">
            {(['Quick', 'Detailed'] as const).map((option) => (
              <button
                type="button"
                key={option}
                aria-pressed={mode === option}
                onClick={() => {
                  setMode(option)
                  set({})
                  fail('')
                  confirmSave('')
                }}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        {tab === 'dsa' && mode === 'Quick' && (
          <p className="hint">
            Enter the full daily total, including any detailed entries.
          </p>
        )}
        {tab === 'reading' && journey && <p>Reading journey · {journey.kind} · {journey.start}</p>}
        {tab === 'reading' && (
          <p className="hint">
            Page 0 means you haven’t started. From page 20 to page 35 counts as
            15 pages.
          </p>
        )}
        <Fields
          fields={fields}
          values={
            tab === 'reading' &&
            initial &&
            'pages' in initial &&
            initial.pages === pageCount(initial.from, initial.to) &&
            values.pages === undefined
              ? { ...form, pages: undefined }
              : form
          }
          change={(name, value) => set((old) => ({ ...old, [name]: value }))}
        />
        {tab === 'reading' && available.length > 0 && (
          <fieldset>
            <legend>Chapters completed</legend>
            {available.map((c) => (
              <label className="check" key={c.id}>
                <input
                  type="checkbox"
                  checked={chapters.includes(c.id)}
                  onChange={(e) =>
                    setChapters((old) =>
                      e.target.checked
                        ? [...old, c.id]
                        : old.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.number}. {c.title}
              </label>
            ))}
          </fieldset>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {confirmation && (
          <p className="save-confirmation" role="status">
            {confirmation}
          </p>
        )}
        <div className="actions">
          <button
            className="primary"
            disabled={
              busy ||
              (tab === 'reading' && !book) ||
              (tab === 'watch' && !title)
            }
          >
            <Check size={16} />
            {busy ? 'Saving…' : previous ? 'Save changes' : 'Save entry'}
          </button>
          {!initial && (
            <button type="button" className="secondary" onClick={close}>
              Done
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
