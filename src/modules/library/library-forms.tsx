import { Lookup, type Draft } from './Lookup'
import { activeMs, elapsed, timeRange, type Timer } from './timer'
import { localDay } from '../../core/dates'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { processPhoto } from '../../core/attachments'
import { stampRow } from '../../core/identity'
import type { Row, WinterDB } from '../../core/database'
import {
  bookCategories,
  bookStatuses,
  saveBook,
  saveChapter,
  saveCommonplace,
  saveGoal,
  saveSession,
  type Book,
  type Chapter,
  type Commonplace,
  type Goal,
  type Session,
} from './repository'
import { activeJourney, position } from './reading-model'

export function Editor({
  title,
  close,
  save,
  children,
  submit = 'Save',
}: {
  title: string
  close: () => void
  save: (data: FormData) => Promise<void>
  children: ReactNode
  submit?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      className="lib-dialog"
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!saving.current) close()
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      <form
        className="lib-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (saving.current) return
          saving.current = true
          setBusy(true)
          setError('')
          try {
            await save(new FormData(event.currentTarget))
            close()
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause))
          } finally {
            saving.current = false
            setBusy(false)
          }
        }}
      >
        <fieldset disabled={busy}>{children}</fieldset>
        {error && (
          <p role="alert" className="lib-error">
            {error}
          </p>
        )}
        <button className="lib-button lib-primary" disabled={busy}>
          {busy ? 'Saving…' : submit}
        </button>
      </form>
    </dialog>
  )
}

const value = (data: FormData, name: string) =>
  String(data.get(name) ?? '').trim()
const optional = (data: FormData, name: string) =>
  value(data, name) || undefined
const numeric = (data: FormData, name: string) =>
  value(data, name) === '' ? undefined : Number(data.get(name))

export async function coverData(file: File, id: string) {
  const { thumbnail } = await processPhoto(file, 'book/' + id)
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('The cover could not be loaded.'))
    reader.readAsDataURL(thumbnail)
  })
}

export function BookEditor({
  db,
  book,
  today,
  close,
  open,
}: {
  db: WinterDB
  book?: Book
  today: string
  close: () => void
  open: (id: string) => void
}) {
  const [status, setStatus] = useState<Book['status']>(
    book?.status ?? 'Planned',
  )
  const [draft, setDraft] = useState<Draft>({
    title: book?.title ?? '',
    author: book?.author ?? '',
    edition: book?.edition ?? '',
    isbn: book?.isbn ?? '',
    total: String(book?.total || ''),
  })
  const [retrieved, setRetrieved] = useState<string>()
  function field(name: keyof Omit<Draft, 'cover'>) {
    return {
      value: draft[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setDraft({ ...draft, [name]: event.target.value }),
    }
  }
  const saved = useRef('')
  return (
    <Editor
      title={book ? 'Edit book' : 'Add a book'}
      close={() => (saved.current && !book ? open(saved.current) : close())}
      save={async (data) => {
        const record = stampRow(book?.id, book?.created)
        const file = data.get('cover')
        const image =
          file instanceof File && file.size
            ? await coverData(file, record.id)
            : data.has('removeCover')
              ? undefined
              : (retrieved ?? book?.image)
        await saveBook(db, {
          ...book,
          ...record,
          title: value(data, 'title'),
          author: value(data, 'author'),
          edition: optional(data, 'edition'),
          isbn: optional(data, 'isbn'),
          recommendedBy: optional(data, 'recommendedBy'),
          priority: data.has('priority'),
          category: value(data, 'category') as Book['category'],
          status,
          total: numeric(data, 'total') ?? 0,
          starting: book?.starting ?? 0,
          current: numeric(data, 'current') ?? 0,
          start: value(data, 'start'),
          completed:
            status === 'Completed'
              ? value(data, 'completed') || today
              : undefined,
          rating: numeric(data, 'rating'),
          genre: optional(data, 'genre'),
          tags: [
            ...new Set(
              value(data, 'tags')
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean),
            ),
          ],
          description: optional(data, 'description'),
          notes: optional(data, 'notes'),
          reflection: optional(data, 'reflection'),
          image,
        })
        saved.current = record.id
      }}
    >
      {!book && (
        <Lookup
          convert={(file) => coverData(file, 'preview')}
          choose={(d, image) => {
            setDraft(d)
            setRetrieved(image)
          }}
        />
      )}
      {retrieved && (
        <label className="lib-checkbox">
          <img width={60} src={retrieved} alt="Retrieved cover" />
          <input type="checkbox" name="removeCover" /> Skip retrieved cover
        </label>
      )}
      <label>
        Title
        <input name="title" {...field('title')} required maxLength={400} />
      </label>
      <div className="lib-form-row">
        <label>
          Author
          <input name="author" {...field('author')} />
        </label>
        <label>
          Edition
          <input name="edition" {...field('edition')} />
        </label>
      </div>
      <div className="lib-form-row">
        <label>
          ISBN
          <input name="isbn" {...field('isbn')} />
        </label>
        <label>
          Status
          <select
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as Book['status'])}
          >
            {bookStatuses.map((name) => (
              <option key={name} value={name}>
                {name === 'Planned' ? 'Want to read' : name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select name="category" defaultValue={book?.category ?? 'Literature'}>
            {bookCategories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="lib-form-row">
        <label>
          Recommended by
          <input
            name="recommendedBy"
            maxLength={200}
            defaultValue={book?.recommendedBy}
            placeholder="Person, podcast or list"
          />
        </label>
        <label className="lib-checkbox">
          <input
            type="checkbox"
            name="priority"
            defaultChecked={book?.priority}
          />
          Reading priority
        </label>
      </div>
      <div className="lib-form-row">
        <label>
          Genre
          <input name="genre" defaultValue={book?.genre} />
        </label>
        <label>
          Tags
          <input
            name="tags"
            defaultValue={book?.tags?.join(', ')}
            placeholder="Separate with commas"
          />
        </label>
      </div>
      <div className="lib-form-row">
        <label>
          Total pages
          <input
            name="total"
            type="number"
            min={1}
            {...field('total')}
            placeholder="Unknown"
          />
        </label>
        <label>
          Baseline page
          <input
            name="current"
            type="number"
            min={book?.starting ?? 0}
            defaultValue={book?.current ?? 0}
          />
        </label>
      </div>
      <p className="lib-muted">
        The baseline page is where your record begins. Log a session to update
        your reading position.
      </p>
      <div className="lib-form-row">
        <label>
          Start date
          <input
            name="start"
            type="date"
            defaultValue={book?.start ?? today}
            required
          />
        </label>
        {status === 'Completed' && (
          <label>
            Completion date
            <input
              name="completed"
              type="date"
              defaultValue={book?.completed ?? today}
              required
            />
          </label>
        )}
      </div>
      <div className="lib-form-row">
        <label>
          Rating out of 10
          <input
            name="rating"
            type="number"
            min={0}
            max={10}
            step=".5"
            defaultValue={book?.rating}
          />
        </label>
        <label>
          Cover image
          <input type="file" name="cover" accept="image/*" />
        </label>
      </div>
      {book?.image && (
        <label className="lib-checkbox">
          <input name="removeCover" type="checkbox" /> Remove cover
        </label>
      )}
      <label>
        Description
        <textarea
          name="description"
          rows={2}
          defaultValue={book?.description}
        />
      </label>
      <label>
        Personal notes
        <textarea name="notes" rows={3} defaultValue={book?.notes} />
      </label>
      <label>
        Completion reflection
        <textarea name="reflection" rows={3} defaultValue={book?.reflection} />
      </label>
    </Editor>
  )
}

export function SessionEditor({
  timer,
  quick,
  db,
  books,
  sessions,
  arcs,
  today,
  preferred,
  prior,
  chapters,
  loadChapters,
  close,
}: {
  db: WinterDB
  books: Book[]
  sessions: Session[]
  arcs: Row<'arcs'>[]
  today: string
  preferred?: string
  quick?: boolean
  timer?: Timer
  prior?: Session
  chapters: Chapter[]
  loadChapters: (id: string) => void
  close: () => void
}) {
  const [compact, setCompact] = useState(quick)
  const [book, setBook] = useState(prior?.bookId ?? preferred ?? '')
  const [method, setMethod] = useState<NonNullable<Session['position']>>(
    prior?.position ?? 'advance',
  )
  const selected = books.find((row) => row.id === book)
  const [choice, setChoice] = useState<string>()
  const journeyId = timer
    ? timer.journeyId
    : choice !== undefined
      ? choice || undefined
      : prior?.bookId === book
        ? prior.journeyId
        : selected
          ? activeJourney(selected)?.id
          : undefined
  const journey = selected?.journeys?.find((j) => j.id === journeyId)
  const total = journey?.editionId
    ? selected?.editions?.find((e) => e.id === journey.editionId)?.total
    : selected?.total
  const base = selected ? position(selected, sessions, journey) : 0
  return (
    <Editor
      title={
        timer
          ? 'Review reading'
          : prior
            ? 'Edit reading session'
            : 'Log reading'
      }
      close={close}
      submit={prior ? 'Save changes' : 'Save session'}
      save={async (data) => {
        const from = numeric(data, 'from') ?? 0
        const to = numeric(data, 'to') ?? 0
        const finished = data.getAll('chapter').map(String)
        const explicitPages = numeric(data, 'pages')
        const pages =
          explicitPages ?? (method === 'set' ? 0 : Math.max(0, to - from))
        const pagesRecorded = explicitPages !== undefined || pages > 0
        const minutes = numeric(data, 'minutes')
        if (method === 'advance' && to < from)
          throw Error(
            'Choose Set position for a correction, or Reread to keep your place.',
          )
        if (
          !pages &&
          !finished.length &&
          !minutes &&
          !timer &&
          !prior?.timing &&
          !optional(data, 'notes') &&
          method !== 'set'
        )
          throw Error('Enter pages, chapters, time, or a note.')
        if ((timer || prior?.timing) && minutes === undefined)
          throw Error('Enter the active minutes.')
        await saveSession(
          db,
          {
            ...prior,
            ...stampRow(timer?.id ?? prior?.id, prior?.created),
            journeyId,
            timing:
              timer && timer.end !== undefined
                ? {
                    start: timer.start,
                    end: timer.end,
                    zone: timer.zone,
                    intervals: timer.intervals,
                  }
                : prior?.timing,
            arcId: optional(data, 'arc'),
            bookId: book,
            date: value(data, 'date'),
            from,
            to,
            pages,
            pagesRecorded,
            minutes,
            position: method,
            notes: optional(data, 'notes'),
            concepts: optional(data, 'concepts'),
            chapters: finished,
          },
          timer?.revision,
        )
      }}
    >
      {timer && (
        <p>
          {timeRange(timer)} &middot; {elapsed(activeMs(timer))} active &middot;{' '}
          {elapsed((timer.end ?? timer.start) - timer.start - activeMs(timer))}{' '}
          paused. Check time away before saving. Adjust minutes below if needed.
        </p>
      )}
      {timer && activeMs(timer) >= 4 * 3600000 && (
        <label className="lib-checkbox">
          <input type="checkbox" required />I checked this long session for time
          away.
        </label>
      )}
      {compact && (
        <p>
          {selected?.title} &middot; {today} &middot; From page {base} &middot;
          {journey?.kind}{' '}
          {arcs.find((a) => a.id === journey?.arcId)?.name ?? 'Outside any arc'}
        </p>
      )}
      <div className="lib-log-details" hidden={compact}>
        <label>
          Book
          <select
            disabled={Boolean(timer || prior?.timing)}
            required
            value={book}
            onChange={(e) => {
              setChoice(undefined)
              setBook(e.target.value)
              loadChapters(e.target.value)
            }}
          >
            <option value="">Choose a book</option>
            {books.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
                {row.edition ? ' · ' + row.edition : ''}
                {row.author ? ' · ' + row.author : ''}
              </option>
            ))}
          </select>
        </label>
        {Boolean(selected?.journeys?.length) && (
          <label>
            Reading journey
            <select
              disabled={Boolean(timer)}
              value={journeyId ?? ''}
              onChange={(e) => setChoice(e.target.value)}
            >
              <option value="">Unassigned history</option>
              {selected?.journeys?.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.kind} - {j.start} - {j.status}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="lib-form-row">
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              readOnly={Boolean(timer || prior?.timing)}
              defaultValue={
                timer
                  ? localDay(timer.zone, new Date(timer.start))
                  : (prior?.date ?? today)
              }
            />
          </label>
          <label>
            Arc
            <select
              name="arc"
              aria-label="Arc"
              key={book + (journeyId ?? '')}
              defaultValue={
                prior ? (prior.arcId ?? '') : (journey?.arcId ?? '')
              }
            >
              <option value="">Outside any arc</option>
              {arcs.map((arc) => (
                <option key={arc.id} value={arc.id}>
                  {arc.name}
                  {arc.archived ? ' (archived)' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Reading progress
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
          >
            <option value="advance">Continue reading</option>
            <option value="reread">Reread without moving my bookmark</option>
            <option value="set">Set my bookmark to a page</option>
          </select>
        </label>
      </div>
      <div className="lib-form-row" key={book + (journeyId ?? '')}>
        <label style={compact ? { display: 'none' } : undefined}>
          Starting page
          <input
            name="from"
            type="number"
            min={0}
            max={total || undefined}
            defaultValue={
              timer?.from ?? (prior?.bookId === book ? prior.from : base)
            }
          />
        </label>
        <label>
          Ending page
          <input
            name="to"
            type="number"
            min={0}
            max={total || undefined}
            defaultValue={
              timer?.from ?? (prior?.bookId === book ? prior.to : base)
            }
          />
        </label>
      </div>
      <div className="lib-form-row">
        <label>
          Pages read
          <input
            name="pages"
            type="number"
            min={0}
            defaultValue={
              prior?.pagesRecorded === false ? undefined : prior?.pages
            }
            placeholder={
              method === 'set' ? 'Defaults to 0' : 'From page difference'
            }
          />
        </label>
        <label>
          Minutes
          <input
            name="minutes"
            type="number"
            min={0}
            defaultValue={
              timer ? Math.round(activeMs(timer) / 60000) : prior?.minutes
            }
          />
        </label>
      </div>
      {compact && (
        <button
          type="button"
          className="lib-text-button"
          onClick={() => setCompact(false)}
        >
          Change book, date, arc or reading progress
        </button>
      )}
      {chapters.length > 0 && (
        <details open={Boolean(prior?.chapters.length)}>
          <summary>Chapters finished</summary>
          {chapters.map((chapter) => (
            <label key={chapter.id} className="lib-checkbox">
              <input
                type="checkbox"
                name="chapter"
                value={chapter.id}
                defaultChecked={prior?.chapters.includes(chapter.id)}
              />
              {chapter.number}. {chapter.title}
            </label>
          ))}
        </details>
      )}
      <label>
        Notes
        <textarea name="notes" rows={2} defaultValue={prior?.notes} />
      </label>
      <label style={compact ? { display: 'none' } : undefined}>
        Concepts
        <textarea name="concepts" rows={2} defaultValue={prior?.concepts} />
      </label>
    </Editor>
  )
}

export function ChapterEditor({
  db,
  book,
  chapter,
  next,
  close,
}: {
  db: WinterDB
  book: Book
  chapter?: Chapter
  next: number
  close: () => void
}) {
  return (
    <Editor
      title={chapter ? 'Edit chapter' : 'Add chapter'}
      close={close}
      save={async (data) => {
        await saveChapter(db, {
          ...stampRow(chapter?.id, chapter?.created),
          bookId: book.id,
          arcId: chapter ? chapter.arcId : book.arcId,
          title: value(data, 'title'),
          number: numeric(data, 'number')!,
          first: numeric(data, 'first') ?? 0,
          last: numeric(data, 'last') ?? 0,
          summary: optional(data, 'summary'),
          takeaway: optional(data, 'takeaway'),
        })
      }}
    >
      <label>
        Chapter title
        <input name="title" required defaultValue={chapter?.title} />
      </label>
      <div className="lib-form-row">
        <label>
          Number
          <input
            type="number"
            name="number"
            min={1}
            required
            defaultValue={chapter?.number ?? next}
          />
        </label>
        <label>
          First page
          <input
            type="number"
            name="first"
            min={1}
            defaultValue={chapter?.first || ''}
          />
        </label>
        <label>
          Last page
          <input
            type="number"
            name="last"
            min={1}
            defaultValue={chapter?.last || ''}
          />
        </label>
      </div>
      <p className="lib-muted">
        Leave both page fields blank for chapter-only tracking.
      </p>
      <label>
        Chapter summary
        <textarea rows={4} name="summary" defaultValue={chapter?.summary} />
      </label>
      <label>
        Key takeaways
        <textarea rows={3} name="takeaway" defaultValue={chapter?.takeaway} />
      </label>
    </Editor>
  )
}

export function PassageEditor({
  db,
  book,
  chapters,
  entry,
  chapterId,
  today,
  close,
}: {
  db: WinterDB
  book: Book
  chapters: Chapter[]
  entry?: Commonplace
  chapterId?: string
  today: string
  close: () => void
}) {
  return (
    <Editor
      title={entry ? 'Edit commonplace entry' : 'Add to Commonplace Book'}
      close={close}
      save={async (data) => {
        await saveCommonplace(db, {
          ...stampRow(entry?.id, entry?.created),
          bookId: book.id,
          journeyId: optional(data, 'journey'),
          chapterId: optional(data, 'chapter'),
          page: numeric(data, 'page'),
          date: entry?.date ?? today,
          kind: value(data, 'kind') as Commonplace['kind'],
          text: value(data, 'text'),
          commentary: optional(data, 'commentary'),
          tags: [
            ...new Set(
              value(data, 'annotationTags')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            ),
          ],
        })
      }}
    >
      {Boolean(book.journeys?.length) && (
        <label>
          Reading journey
          <select
            name="journey"
            defaultValue={
              (entry ? entry.journeyId : activeJourney(book)?.id) ?? ''
            }
          >
            <option value="">Unassigned history</option>
            {book.journeys?.map((j) => (
              <option value={j.id} key={j.id}>
                {j.kind} - {j.start}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Entry type
        <select name="kind" defaultValue={entry?.kind}>
          {['Passage', 'Observation', 'Question', 'Concept', 'Reflection'].map(
            (kind) => (
              <option key={kind}>{kind}</option>
            ),
          )}
        </select>
      </label>
      <div className="lib-form-row">
        <label>
          Chapter
          <select
            name="chapter"
            defaultValue={entry?.chapterId ?? chapterId ?? ''}
          >
            <option value="">None</option>
            {chapters.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>
                {chapter.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Page
          <input name="page" type="number" min={1} defaultValue={entry?.page} />
        </label>
      </div>
      <label>
        Entry
        <textarea name="text" rows={5} defaultValue={entry?.text} required />
      </label>
      <label>
        My commentary
        <textarea name="commentary" rows={3} defaultValue={entry?.commentary} />
      </label>
      <label>
        Tags
        <input
          name="annotationTags"
          placeholder="Separate with commas"
          defaultValue={entry?.tags?.join(', ')}
        />
      </label>
    </Editor>
  )
}

export function GoalEditor({
  db,
  books,
  goal,
  today,
  close,
}: {
  db: WinterDB
  books: Book[]
  goal?: Goal
  today: string
  close: () => void
}) {
  const [kind, setKind] = useState<Goal['kind']>(goal?.kind ?? 'books')
  return (
    <Editor
      title={goal ? 'Edit reading goal' : 'Add reading goal'}
      close={close}
      save={async (data) => {
        await saveGoal(db, {
          ...stampRow(goal?.id, goal?.created),
          title: value(data, 'title'),
          start: value(data, 'start'),
          end: value(data, 'end'),
          kind,
          target: kind === 'book' ? 1 : numeric(data, 'target')!,
          bookId: kind === 'book' ? value(data, 'book') : undefined,
        })
      }}
    >
      <label>
        Goal name
        <input name="title" required defaultValue={goal?.title} />
      </label>
      <label>
        Measure
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as Goal['kind'])}
        >
          <option value="books">Books completed</option>
          <option value="pages">Pages read</option>
          <option value="days">Reading days</option>
          <option value="minutes">Minutes read</option>
          <option value="book">Finish a particular book</option>
        </select>
      </label>
      {kind === 'book' ? (
        <label>
          Book
          <select name="book" required defaultValue={goal?.bookId}>
            <option value="">Choose a book</option>
            {books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Target
          <input
            name="target"
            type="number"
            required
            min={1}
            defaultValue={goal?.target ?? 12}
          />
        </label>
      )}
      <div className="lib-form-row">
        <label>
          Start date
          <input
            name="start"
            type="date"
            required
            defaultValue={goal?.start ?? today.slice(0, 4) + '-01-01'}
          />
        </label>
        <label>
          End date
          <input
            name="end"
            type="date"
            required
            defaultValue={goal?.end ?? today.slice(0, 4) + '-12-31'}
          />
        </label>
      </div>
    </Editor>
  )
}
