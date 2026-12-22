import { WorldMural } from '../../atlas/WorldMural'
import { useState } from 'react'
import { privatePhotoIds } from '../../core/relationships'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CodeXml,
  Film,
  Flame,
  Plus,
  Scale,
  Sparkles,
  Snowflake,
  NotebookPen,
  Pencil,
  Trash2,
  Activity,
  ChevronLeft,
  ChevronRight,
  Trophy,
} from 'lucide-react'
import { Link, useSearchParams, useParams } from 'react-router-dom'
import {
  awards,
  completedChapters, readingTotal,
  completion,
  date,
  distance,
  dsaStats,
  formatDay,
  loggedDays,
  readingPace,
  series,
  shift,
  streaks,
  sum,
  logs,
  type Data,
  type Log,
  type Row,
} from './model'
import { Chart, Cabin, Heatmap, ShelfArt } from './visuals'
import { labels, type Editor } from './forms'
import { pictureKey } from '../../core/attachment-record'
import { newestFirst } from '../../core/timeline'
import { download } from '../../core/backup'
import { useRef } from 'react'
import { Camera } from 'lucide-react'
import { Photo, useAction } from './personal-ui'
import { letterStage } from './personal-data'
import { VillagePreview, VillageScene, villageImage } from './village'
import { villageProgress } from './village-data'
import type { WinterDB } from './model'

export type ScreenProps = {
  db?: WinterDB
  data: Data
  arc: Row<'arcs'>
  today: string
  prefs: Row<'settings'>
  open: (editor: Editor) => void
  onDay: (day: string) => void
}
const metrics = [
  [BookOpen, 'Technical', 'pages', 'mint', 'tech'],
  [BookOpen, 'Literature', 'pages', 'violet', 'lit'],
  [CodeXml, 'DSA solved', 'problems', 'amber', 'solved'],
  [Film, 'Watch time', 'min', 'rose', 'mins'],
  [Scale, 'Night weight', 'kg', 'blue', 'kg'],
] as const
export const logIcons = {
  reading: BookOpen,
  dsa: CodeXml,
  watch: Film,
  weight: Scale,
  journal: NotebookPen,
  activities: Activity,
}
const dash = (value: number | null | undefined) =>
  value == null ? '—' : Number(value.toFixed(2))
const percent = (book: Row<'books'>, data: Data) =>
  readingTotal(book)
    ? Math.round((completion(book, data.reading) / readingTotal(book)) * 100)
    : 0
export const PageHead = ({
  eyebrow,
  title,
  description,
  children,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action?: React.ReactNode
  children?: React.ReactNode
}) => (
  <header className="page-head">
    <div>
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
    {action ?? children}
  </header>
)
const Add = ({
  children,
  action,
}: {
  children: React.ReactNode
  action: () => void
}) => (
  <button className="primary" onClick={action}>
    <Plus size={17} />
    {children}
  </button>
)
const Blank = ({ children }: { children: React.ReactNode }) => (
  <p className="empty">{children}</p>
)
const Facts = ({ items }: { items: [string, React.ReactNode][] }) => (
  <div className="facts">
    {items.map(([label, value]) => (
      <div className="panel fact" key={label}>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    ))}
  </div>
)
function BookRow({ book, data }: { book: Row<'books'>; data: Data }) {
  const progress = percent(book, data)
  return (
    <Link className="book-row" to={'/library/' + book.id}>
      {book.image ? (
        <img className="book-cover" src={book.image} alt="" />
      ) : (
        <span
          className={
            'book-cover ' + (book.category === 'Technical' ? 'mint' : 'violet')
          }
        >
          <BookOpen size={20} />
        </span>
      )}
      <span className="book-meta">
        <strong>{book.title}</strong>
        <small>{book.author || book.category}</small>
        <span className="progress">
          <i style={{ width: progress + '%' }} />
        </span>
      </span>
      <span className="muted">{progress}%</span>
    </Link>
  )
}
export function Today({
  data,
  arc,
  today,
  prefs,
  open,
  onDay,
  db,
}: ScreenProps) {
  const hiddenPhotos = privatePhotoIds(data)
  const photo = data.memories.find((row) => row.date === today && !hiddenPhotos.has(row.id))
  const ready = data.letters.filter(
    (row) => letterStage(row, today) === 'Ready to open',
  ).length
  const points = series(data, shift(today, -6), today)
  const day = points.at(-1)
  const days = loggedDays(data).filter((d) => d <= today)
  const streak = streaks(days, today)
  const arcDay = Math.max(
    0,
    distance(arc.start, arc.end && arc.end < today ? arc.end : today) + 1,
  )
  const award = data.achievements[0]
  const reading = data.books.filter(
    (b) =>
      (b.status === 'Reading' || b.journeys?.some(j=>j.status==='Reading')) &&
      (!readingTotal(b) || completion(b, data.reading) < readingTotal(b)),
  )
  const watching = data.media.filter((m) => m.status === 'Watching')
  const dayCount = award?.cabin ?? days.length
  const next = [1, 7, 14, 30, 50, 100].find((n) => n > dayCount)
  return (
    <>
      <div className="today-header">
        <div className="eyebrow">
          <CalendarDays size={15} />
          {formatDay(today, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </div>
        <button
          className="primary top-log"
          onClick={() => open({ kind: 'quick' })}
        >
          <Plus size={18} /> Quick log
        </button>
      </div>
      <section className="hero">
        <WorldMural world="winter" foreground={<Cabin days={dayCount} foreground />}>
          <div className="hero-art"><Cabin days={dayCount} /></div>
        </WorldMural>
        <div className="hero-content">
          <span className="arc-badge">
            <Snowflake size={14} /> {arc.name} <b>·</b> Day {arcDay}
          </span>
          <h1>
            {prefs.name
              ? 'Welcome back, ' + prefs.name + '.'
              : 'Your winter, day by day.'}
          </h1>
          <p>A little better every day.</p>
          <div className="hero-stats">
            <span>
              <Flame size={16} />
              <strong>{streak.current}</strong> day streak
            </span>
            <span>
              <CalendarDays size={15} />
              <strong>{days.length}</strong> days logged
            </span>
          </div>
        </div>
        <div className="cabin-caption">
          <Sparkles size={14} />
          {next
            ? next === 1
              ? 'Log your first day to build the cabin'
              : next + ' logged days for the next cabin upgrade'
            : 'Winter cabin complete'}
        </div>
      </section>
      {ready > 0 && (
        <Link className="panel ready-letter" to="/personal/letters?ready=1">
          {ready === 1
            ? 'A letter is ready to open'
            : ready + ' letters are ready to open'}{' '}
          <ArrowRight size={15} />
        </Link>
      )}
      <section className="today-activity">
        <div className="section-title">
          <h2>Today’s activity</h2>
          <Link to={'/timeline?date=' + today}>
            View day <ArrowRight size={14} />
          </Link>
        </div>
        <div className="metric-grid">
          {metrics.map(([Icon, label, unit, color, key]) => (
            <div className="panel metric" key={key}>
              <span className={'metric-icon ' + color}>
                <Icon size={18} />
              </span>
              <strong>
                {dash(day?.[key])} {day?.[key] != null && <small>{unit}</small>}
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="dashboard-grid">
        <VillagePreview data={data} />
        {photo && db && (
          <Link
            className="panel today-photo"
            to={'/personal/memories?view=' + photo.id}
          >
            <Photo
              db={db}
              id={pictureKey('memory', photo.id)}
              alt={photo.caption || 'Today’s photograph'}
              thumb
            />
            <div>
              <h2>Today’s photograph</h2>
              {photo.caption && <p>{photo.caption}</p>}
            </div>
          </Link>
        )}
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>Reading nook</h2>
            <Link to="/library">
              Library <ArrowRight size={14} />
            </Link>
          </div>
          {reading.length ? (
            reading
              .slice(0, 4)
              .map((book) => <BookRow key={book.id} book={book} data={data} />)
          ) : (
            <div className="shelf-empty">
              <ShelfArt />
              <div>
                <h3>Make room for a good book</h3>
                <p>Your current reads will show up here.</p>
                <button
                  className="secondary"
                  onClick={() => open({ kind: 'catalog', table: 'books' })}
                >
                  <Plus size={15} /> Add a book
                </button>
              </div>
            </div>
          )}
        </section>
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>Activity heatmap</h2>
            <Link to="/insights">
              Insights <ArrowRight size={14} />
            </Link>
          </div>
          <p className="hint">Every square is a day you can revisit.</p>
          <Heatmap today={today} days={days} onDay={onDay} />
        </section>
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>On screen</h2>
            <Link to="/cinema">
              Cinema <ArrowRight size={14} />
            </Link>
          </div>
          {watching.length ? (
            watching.slice(0, 4).map((m) => (
              <p key={m.id}>
                <strong>{m.title}</strong>{' '}
                <span className="muted">· {m.type}</span>
              </p>
            ))
          ) : (
            <Blank>No titles currently in progress.</Blank>
          )}
        </section>
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>The last seven days</h2>
            <span className="muted">Best streak · {streak.longest}</span>
          </div>
          <div className="week">
            {points.map((p) => (
              <button
                className={days.includes(p.day) ? 'has-log' : ''}
                onClick={() => onDay(p.day)}
                key={p.day}
                aria-label={p.day}
              >
                <small>{formatDay(p.day, { weekday: 'short' })}</small>
                <strong>{p.day.slice(-2)}</strong>
              </button>
            ))}
          </div>
          <div className="week-summary">
            <span>
              {sum(points.map((p) => (p.tech ?? 0) + (p.lit ?? 0)))} pages
            </span>
            <span>{sum(points.map((p) => p.solved ?? 0))} problems</span>
            <span>{sum(points.map((p) => p.mins ?? 0))} min watched</span>
          </div>
        </section>
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>Recent achievements</h2>
            <Link to="/insights#achievements">
              All milestones <ArrowRight size={14} />
            </Link>
          </div>
          {award?.unlocked.length ? (
            <ul className="simple-list">
              {award.unlocked
                .slice(-3)
                .reverse()
                .map((name) => (
                  <li key={name}>
                    <Trophy size={16} />
                    {name}
                  </li>
                ))}
            </ul>
          ) : (
            <Blank>Your first milestones will appear as you log.</Blank>
          )}
        </section>
      </div>
    </>
  )
}

export function Library(props: ScreenProps) {
  const { data, open, today, arc } = props
  const { id } = useParams()
  const [filter, setFilter] = useState('All')
  const book = data.books.find((b) => b.id === id)
  if (id && !book)
    return (
      <>
        <PageHead
          eyebrow="Library"
          title="Book unavailable"
          description="Browse the books in this arc."
        />
        <Link to="/library">Back to library</Link>
      </>
    )
  if (book) {
    const sessions = data.reading.filter((r) => r.bookId === book.id)
    const chapters = data.chapters
      .filter((c) => c.bookId === book.id)
      .sort((a, b) => a.number - b.number)
    const journey = book.journeys?.find(j=>j.status==='Reading')
    const relevant = sessions.filter(s=>s.journeyId===journey?.id)
    const done = completedChapters(relevant)
    const page = completion(book, sessions)
    const pace = readingPace(relevant, today, journey?.start ?? book.start, readingTotal(book) - page)
    return (
      <>
        <Link className="back-link" to="/library">
          ← Library
        </Link>
        <PageHead
          eyebrow={book.category}
          title={book.title}
          description={[book.author, book.editions?.find(e=>e.id===journey?.editionId)?.label ?? book.edition, journey?.kind ?? book.status]
            .filter(Boolean)
            .join(' · ')}
        >
          <div className="actions">
            <button
              className="secondary"
              onClick={() =>
                open({ kind: 'catalog', table: 'books', row: book })
              }
            >
              <Pencil size={15} /> Edit book
            </button>
            <Add
              action={() =>
                open({ kind: 'quick', tab: 'reading', bookId: book.id })
              }
            >
              Log reading
            </Add>
          </div>
        </PageHead>
        <Facts
          items={[
            ['Progress', percent(book, data) + '%'],
            ['Reading effort', pace.total + ' pages'],
            ['Chapters completed', done.size],
            [
              'Estimated finish',
              pace.estimate ? formatDay(pace.estimate) : '—',
            ],
          ]}
        />
        <section className="panel dashboard-panel">
          <h2>
            Page {page}
            {readingTotal(book) ? ' of ' + readingTotal(book) : ''}
          </h2>
          <div className="progress">
            <i style={{ width: percent(book, data) + '%' }} />
          </div>
          <p>{book.description}</p>
          <p className="preserve">{book.notes}</p>
          {book.rating !== undefined && <p>Rating · {book.rating}/10</p>}
        </section>
        <Facts
          items={[
            ['Pages / calendar day', dash(pace.calendar)],
            ['Pages / reading day', dash(pace.active)],
            ['7-day avg', dash(pace.seven)],
            ['30-day avg', dash(pace.thirty)],
          ]}
        />
        <section className="panel dashboard-panel">
          <div className="section-title">
            <h2>Chapters</h2>
            <Add
              action={() =>
                open({ kind: 'catalog', table: 'chapters', parent: book.id })
              }
            >
              Add chapter
            </Add>
          </div>
          {chapters.length ? (
            <ul className="records">
              {chapters.map((c) => (
                <li key={c.id}>
                  <div>
                    <strong>
                      {c.number}. {c.title}
                    </strong>
                    <small>
                      Pages {c.first}–{c.last} ·{' '}
                      {done.has(c.id) ? 'Completed' : 'Open'}
                    </small>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={'Edit ' + c.title}
                    onClick={() =>
                      open({
                        kind: 'catalog',
                        table: 'chapters',
                        row: c,
                        parent: book.id,
                      })
                    }
                  >
                    <Pencil size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Blank>No chapters added.</Blank>
          )}
        </section>
        <History
          title="Reading history"
          keys={['reading']}
          {...props}
          data={{ ...data, reading: sessions }}
        />
        <button
          className="danger"
          onClick={() => open({ kind: 'remove', table: 'books', row: book })}
        >
          Delete book
        </button>
      </>
    )
  }
  const start = arc.start < today ? arc.start : today
  const pace = readingPace(data.reading, today, start, 0)
  const books = data.books.filter(
    (b) => filter === 'All' || b.category === filter,
  )
  const points = series(data, shift(today, -29), today)
  return (
    <>
      <PageHead
        eyebrow="The bookshelf"
        title="Library"
        description="A place for textbooks, novels, and everything in between."
      >
        <div className="actions">
          <Link className="button" to="/atlas/library">
            Lifetime Library
          </Link>
          <Add action={() => open({ kind: 'catalog', table: 'books' })}>
            Add book
          </Add>
        </div>
      </PageHead>
      <Facts
        items={[
          ['Pages read', pace.total],
          ['Pages / calendar day', dash(pace.calendar)],
          ['Pages / reading day', dash(pace.active)],
          ['Chapters finished', completedChapters(data.reading).size],
          ['7-day avg', dash(pace.seven)],
          ['30-day avg', dash(pace.thirty)],
        ]}
      />
      <div className="tabs">
        {['All', ...new Set(data.books.map(book => book.category))].map((category) => (
          <button
            key={category}
            aria-pressed={filter === category}
            onClick={() => setFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>
      {books.length ? (
        <div className="collection">
          {books.map((b) => (
            <section className="panel dashboard-panel" key={b.id}>
              <BookRow book={b} data={data} />
              <p className="hint">
                {b.category} · {b.status}
              </p>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel dashboard-panel shelf-empty">
          <ShelfArt />
          <Blank>This shelf is empty. Add a book whenever you’re ready.</Blank>
        </section>
      )}
      <div className="dashboard-grid">
        <Chart
          points={points}
          title="Reading · last 30 days"
          metrics={[
            ['tech', 'Technical'],
            ['lit', 'Literature'],
          ]}
        />
        <Chart
          points={series(data, start, today)}
          title="Cumulative pages"
          metrics={[['pages', 'Pages']]}
          mode="area"
        />
      </div>
      <History title="Reading history" keys={['reading']} {...props} />
    </>
  )
}

export function Dsa(props: ScreenProps) {
  const { data, open, today, arc, prefs } = props
  const firstDate = data.dsa.reduce(
    (day, r) => (r.date < day ? r.date : day),
    arc.start < today ? arc.start : today,
  )
  const points = series(data, firstDate, today)
  const total = points.at(-1)?.questions ?? 0
  const topics: Record<string, number> = Object.create(null)
  const levels: Record<string, number> = Object.create(null)
  const groups = new Map<string, Row<'dsa'>[]>()
  for (const row of data.dsa) {
    const group = groups.get(row.date) ?? []
    group.push(row)
    groups.set(row.date, group)
  }
  for (const group of groups.values()) {
    const stats = dsaStats(group)
    for (const [name, count] of Object.entries(stats.topics))
      topics[name] = (topics[name] ?? 0) + count
    for (const [name, count] of Object.entries(stats.difficulty))
      levels[name] = (levels[name] ?? 0) + count
  }
  const week = sum(points.slice(-7).map((r) => r.solved ?? 0))
  return (
    <>
      <PageHead
        eyebrow="Practice log"
        title="DSA"
        description="Keep a record of problems, patterns, and practice sessions."
      >
        <Add action={() => open({ kind: 'quick', tab: 'dsa' })}>
          Log practice
        </Add>
      </PageHead>
      <p><Link to="/atlas/dsa">Open lifetime Algorithm Workshop</Link></p>
      <Facts
        items={[
          ['Solved today', dash(points.at(-1)?.solved)],
          ['Total solved', total],
          ['Daily avg', dash(total / Math.max(1, points.length))],
          ['Weekly avg', dash(total / Math.max(1, points.length / 7))],
          ...(prefs.daily !== undefined
            ? [
                [
                  'Daily goal',
                  (points.at(-1)?.solved ?? 0) + ' / ' + prefs.daily,
                ] as [string, string],
              ]
            : []),
          ...(prefs.weekly !== undefined
            ? [['Weekly goal', week + ' / ' + prefs.weekly] as [string, string]]
            : []),
        ]}
      />
      <div className="dashboard-grid">
        <Chart
          points={points.slice(-30)}
          title="Daily questions"
          metrics={[['solved', 'Solved']]}
        />
        <Chart
          points={points}
          title="Cumulative questions"
          metrics={[['questions', 'Solved']]}
          mode="area"
        />
        <Distribution title="Topics" values={topics} />
        <Distribution title="Difficulty" values={levels} />
      </div>
      <History title="Practice history" keys={['dsa']} {...props} />
    </>
  )
}
function Distribution({
  title,
  values,
}: {
  title: string
  values: Record<string, number>
}) {
  const sorted = Object.entries(values)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
  return (
    <section className="panel dashboard-panel">
      <h2>{title}</h2>
      {sorted.length ? (
        <ul className="records">
          {sorted.map(([name, count]) => (
            <li key={name}>
              <strong>{name}</strong>
              <span>{count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Blank>No recorded distribution.</Blank>
      )}
    </section>
  )
}
export function Cinema(props: ScreenProps) {
  const { data, open, today } = props
  const [filter, setFilter] = useState('All')
  const items = data.media.filter(
    (m) => filter === 'All' || m.status === filter,
  )
  const points = series(data, shift(today, -6), today)
  return (
    <>
      <PageHead
        eyebrow="The screening room"
        title="Cinema"
        description="Entertainment in the selected Winter Arc."
      >
        <div className="actions">
          <Link className="secondary" to="/atlas/cinema">Lifetime Cinema Club</Link>
          <button
            className="secondary"
            onClick={() => open({ kind: 'quick', tab: 'watch' })}
          >
            Log watch time
          </button>
          <Add action={() => open({ kind: 'catalog', table: 'media' })}>
            Add title
          </Add>
        </div>
      </PageHead>
      <Facts
        items={[
          ['Watch time', sum(data.watch.map((r) => r.minutes ?? 0)) + ' min'],
          [
            'Today',
            points.at(-1)?.mins == null ? '—' : points.at(-1)?.mins + ' min',
          ],
          [
            'Completed',
            data.media.filter((m) => m.status === 'Completed').length,
          ],
        ]}
      />
      <div className="tabs">
        {['All', 'Watching', 'Watchlist', 'Completed', 'Dropped'].map(
          (status) => (
            <button
              key={status}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ),
        )}
      </div>
      <div className="collection">
        {items.map((m) => (
          <article
            className={
              'panel dashboard-panel media-card ' +
              (m.status === 'Completed' ? 'ticket' : '')
            }
            key={m.id}
          >
            {m.image ? <img src={m.image} alt="" /> : <Film size={24} />}
            <div>
              <small>
                {m.type} {m.year && '· ' + m.year}
              </small>
              <h3>{m.title}</h3>
              <p>
                {m.status}
                {m.rating !== undefined ? ' · ' + m.rating + '/10' : ''}
                {m.episode !== undefined
                  ? ' · S' + (m.season ?? 1) + ' E' + m.episode
                  : ''}
              </p>
              {m.review && <p className="preserve">{m.review}</p>}
            </div>
            <div className="row-actions">
              <button
                className="icon-button"
                aria-label={'Edit ' + m.title}
                onClick={() =>
                  open({ kind: 'catalog', table: 'media', row: m })
                }
              >
                <Pencil size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={'Delete ' + m.title}
                onClick={() => open({ kind: 'remove', table: 'media', row: m })}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!items.length && <Blank>No titles on this shelf yet.</Blank>}
      <Chart
        points={points}
        title="Watch time · last seven days"
        metrics={[['mins', 'Minutes']]}
      />
      <History title="Watch history" keys={['watch']} {...props} />
    </>
  )
}
export function Body(props: ScreenProps) {
  const { data, today, prefs, open } = props
  const weights = [...data.weight]
    .filter((w) => w.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  const first = weights[0],
    latest = weights.at(-1)
  const points = series(data, first?.date ?? shift(today, -6), today)
  const fallback = weights.findLast(
    (w) => w.date <= shift(latest?.date ?? today, -7),
  )
  const target = prefs.target
  const progress =
    target && first && latest
      ? target === first.kg
        ? 100
        : Math.max(
            0,
            Math.min(100, ((latest.kg - first.kg) / (target - first.kg)) * 100),
          )
      : null
  return (
    <>
      <PageHead
        eyebrow="Winter Arc · arc-specific"
        title="Body"
        description="One weight per evening, whenever you feel like recording it."
      >
        <div className="actions">
          <Link className="secondary" to="/atlas/vitality/body">Lifetime Vitality</Link>
          <Add action={() => open({ kind: 'quick', tab: 'weight' })}>Log weight</Add>
        </div>
      </PageHead>
      <Facts
        items={[
          ['Latest', latest ? latest.kg + ' kg' : '—'],
          ['Starting', first ? first.kg + ' kg' : '—'],
          [
            'Since first',
            first && latest ? dash(latest.kg - first.kg) + ' kg' : '—',
          ],
          [
            '7-day average',
            points.at(-1)?.average == null
              ? '—'
              : dash(points.at(-1)?.average) + ' kg',
          ],
          [
            'Weekly change',
            latest && fallback ? dash(latest.kg - fallback.kg) + ' kg' : '—',
          ],
          ['Target', target ? target + ' kg' : '—'],
        ]}
      />
      {progress !== null && (
        <section className="panel dashboard-panel">
          <h2>Target progress · {Math.round(progress)}%</h2>
          <div className="progress">
            <i style={{ width: progress + '%' }} />
          </div>
        </section>
      )}
      <Chart
        points={points}
        title="Night weight and rolling average"
        metrics={[
          ['kg', 'Weight (kg)'],
          ['average', '7-day average'],
        ]}
        mode="line"
      />
      <History title="Measurement history" keys={['weight']} {...props} />
    </>
  )
}

function describe(kind: Log, row: Row<Log>, data: Data): [string, string] {
  switch (kind) {
    case 'reading': {
      const r = row as Row<'reading'>
      return [
        data.books.find((b) => b.id === r.bookId)?.title ?? 'Reading',
        r.pages +
          ' pages' +
          (r.chapters.length
            ? ' · ' +
              r.chapters
                .map((id) => data.chapters.find((c) => c.id === id)?.title)
                .filter(Boolean)
                .join(', ')
            : '') +
          (r.minutes !== undefined ? ' · ' + r.minutes + ' min' : '') +
          (r.concepts ? ' · ' + r.concepts : ''),
      ]
    }
    case 'dsa': {
      const r = row as Row<'dsa'>
      return [
        r.mode === 'Quick'
          ? r.count + ' questions · daily total'
          : (r.title ?? 'Problem'),
        [
          r.platform,
          r.difficulty,
          r.topic,
          r.revision ? 'Revision' : null,
          r.minutes !== undefined ? r.minutes + ' min' : null,
        ]
          .filter(Boolean)
          .join(' · '),
      ]
    }
    case 'watch': {
      const r = row as Row<'watch'>
      return [
        data.media.find((m) => m.id === r.mediaId)?.title ?? 'Cinema',
        [
          r.minutes === undefined ? null : r.minutes + ' min',
          r.episodes !== undefined ? r.episodes + ' episodes' : null,
          r.season ? 'Season ' + r.season : null,
          r.episode ? 'Episode ' + r.episode : null,
        ]
          .filter(Boolean)
          .join(' · '),
      ]
    }
    case 'weight': {
      const r = row as Row<'weight'>
      return [r.kg + ' kg', r.time ?? 'Night weight']
    }
    case 'journal': {
      const r = row as Row<'journal'>
      return [r.moment || 'Journal entry', r.mood]
    }
    case 'activities':
      return [(row as Row<'activities'>).title, '']
  }
}
function History({
  title,
  keys,
  data,
  open,
  from = '',
  to = '9999-12-31',
}: ScreenProps & {
  title: string
  keys: readonly (Log | 'memories')[]
  from?: string
  to?: string
}) {
  const [limit, setLimit] = useState(30)
  const hiddenPhotos = privatePhotoIds(data)
  const rows = keys
    .flatMap((key) =>
      data[key]
        .filter((row) => row.date >= from && row.date <= to && (key !== 'memories' || !hiddenPhotos.has(row.id)))
        .map((row) => ({ key, row })),
    )
    .sort((a, b) => newestFirst(a.row, b.row))
  return (
    <section className="panel dashboard-panel history">
      <h2>{title}</h2>
      {rows.length ? (
        <ul className="records">
          {rows.slice(0, limit).map(({ key, row }) => {
            if (key === 'memories') {
              const photo = row as Row<'memories'>
              return (
                <li key={'memory:' + photo.id}>
                  <span className="metric-icon amber">
                    <Camera size={17} />
                  </span>
                  <div className="record-info">
                    <strong>{photo.caption || 'Daily photograph'}</strong>
                    <small>{formatDay(photo.date)} · Photograph</small>
                  </div>
                  <Link
                    className="secondary"
                    to={'/personal/memories?view=' + photo.id}
                  >
                    View photo
                  </Link>
                </li>
              )
            }
            const log = row as Row<Log>
            const Icon = logIcons[key],
              [name, detail] = describe(key, log, data)
            return (
              <li key={key + ':' + row.id}>
                <span className="metric-icon mint">
                  <Icon size={17} />
                </span>
                <div className="record-info">
                  <strong>{name}</strong>
                  <small>
                    {formatDay(row.date, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    · {labels[key]}
                    {detail ? ' · ' + detail : ''}
                  </small>
                  {log.notes && (key === 'watch'
                    ? <details><summary>Reveal screening notes</summary><p className="preserve">{log.notes}</p></details>
                    : <p className="preserve">{log.notes}</p>)}
                </div>
                <div className="row-actions">
                  <button
                    className="icon-button"
                    aria-label={'Edit ' + name}
                    onClick={() => open({ kind: 'quick', tab: key, row: log })}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={'Delete ' + name}
                    onClick={() =>
                      open({ kind: 'remove', table: key, row: log })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <Blank>No entries in this view.</Blank>
      )}
      {rows.length > limit && (
        <button className="secondary" onClick={() => setLimit(limit + 30)}>
          Show more
        </button>
      )}
    </section>
  )
}
export function Timeline(props: ScreenProps) {
  const { data, today, open, onDay } = props
  const [params, setParams] = useSearchParams()
  const [category, setCategory] = useState<Log | 'memories' | 'All'>('All')
  const [end, setEnd] = useState('')
  const [calendar, setCalendar] = useState(false)
  const rawDate = params.get('date')
  const day = date.safeParse(rawDate).data ?? ''
  const [month, setMonth] = useState((day || today).slice(0, 7))
  const first = month + '-01'
  const nextMonth = shift(first, 32).slice(0, 7)
  const dayCount = distance(first, nextMonth + '-01')
  const offset = (new Date(first + 'T12:00Z').getUTCDay() + 6) % 7
  const learning = data.learning.filter(row => row.kind === 'session' && (!day || row.date >= day) && (!(end || day) || row.date <= (end || day))).sort(newestFirst)
  const openedLetters = data.letters.filter(row => row.opened && (!day || row.opened.slice(0, 10) >= day) && (!(end || day) || row.opened.slice(0, 10) <= (end || day))).sort((a, b) => (b.opened ?? '').localeCompare(a.opened ?? ''))
  const recorded = new Set([...loggedDays(data), ...data.learning.filter(row => row.kind === 'session').map(row => row.date)])
  return (
    <>
      <PageHead
        eyebrow="Day by day"
        title="Timeline"
        description="Revisit the things you did and the moments you kept."
      >
        <Add
          action={() =>
            open({ kind: 'quick', day: day || today, tab: 'journal' })
          }
        >
          Add entry
        </Add>
      </PageHead>
<WorldMural world="timeline" wide />
      <section className="panel dashboard-panel">
        <div className="tabs">
          <button aria-pressed={!calendar} onClick={() => setCalendar(false)}>
            Chronological
          </button>
          <button aria-pressed={calendar} onClick={() => setCalendar(true)}>
            Calendar
          </button>
        </div>
        {calendar && (
          <div className="calendar">
            <div className="section-title">
              <button
                className="icon-button"
                aria-label="Previous month"
                onClick={() => setMonth(shift(first, -1).slice(0, 7))}
              >
                <ChevronLeft size={19} />
              </button>
              <strong>
                {formatDay(first, { month: 'long', year: 'numeric' })}
              </strong>
              <button
                className="icon-button"
                aria-label="Next month"
                onClick={() => setMonth(nextMonth)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
            <div className="calendar-grid">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <small key={d}>{d}</small>
              ))}
              {Array.from({ length: offset }, (_, index) => (
                <span key={'offset' + index} />
              ))}
              {Array.from({ length: dayCount }, (_, index) => {
                const date = shift(first, index)
                return (
                  <button
                    key={date}
                    className={recorded.has(date) ? 'has-log' : ''}
                    aria-pressed={date === day}
                    aria-label={date + (recorded.has(date) ? ', logged' : '')}
                    onClick={() => {
                      setEnd('')
                      onDay(date)
                    }}
                  >
                    {index + 1}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <div className="fields">
          <label>
            {end ? 'From date' : 'Date'}
            <input
              type="date"
              value={day}
              onChange={(e) => {
                setParams(e.target.value ? { date: e.target.value } : {})
                if (e.target.value) setMonth(e.target.value.slice(0, 7))
              }}
            />
          </label>
          <label>
            To date
            <input
              type="date"
              value={end}
              min={day || undefined}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as Log | 'memories' | 'All')
              }
            >
              <option>All</option>
              <option value="memories">Photographs</option>
              {logs.map((log) => (
                <option key={log} value={log}>
                  {labels[log]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {(day || end) && (
          <button
            className="text-button"
            onClick={() => {
              setParams({})
              setEnd('')
            }}
          >
            Clear dates
          </button>
        )}
      </section>
      {category === 'All' && data.attempts.length > 0 && (
        <section className="panel dashboard-panel"><h2>Workshop attempts</h2><ul>{data.attempts.filter(row => (!day || row.date >= day) && (!(end || day) || row.date <= (end || day))).sort(newestFirst).slice(0, 12).map(row => <li key={row.id}><Link to={'/atlas/dsa/attempt/' + encodeURIComponent(row.id)}>{formatDay(row.date)} ? Practice attempt</Link></li>)}</ul></section>
      )}
      {category === 'All' && openedLetters.length > 0 && (
        <section className="panel dashboard-panel">
          <h2>Opened correspondence</h2>
          <ul>{openedLetters.slice(0, 12).map(row => <li key={row.id}><Link to={'/atlas/time-capsule/letter/' + encodeURIComponent(row.id)}>{formatDay(row.opened!.slice(0, 10))} ? Opened letter</Link></li>)}</ul>
        </section>
      )}
      {category === 'All' && learning.length > 0 && (
        <section className="panel dashboard-panel">
          <h2>Learning sessions</h2>
          <ul>{learning.slice(0, 12).map(row => <li key={row.id}><Link to={'/atlas/skills/journal/' + encodeURIComponent(row.id)}>{formatDay(row.date)} ? Learning session</Link></li>)}</ul>
          <Link to={'/atlas/skills/chronicle?arc=' + encodeURIComponent(props.arc.id)}>Open this arc in the Intellectual Chronicle</Link>
        </section>
      )}
      <History
        title={
          day && !end
            ? formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })
            : 'Activity history'
        }
        keys={category === 'All' ? [...logs, 'memories'] : [category]}
        {...props}
        from={day}
        to={end || day || undefined}
      />
    </>
  )
}

export function Insights({ data, arc, today, onDay, db }: ScreenProps) {
  const village = useRef<SVGSVGElement>(null)
  const progress = villageProgress(data)
  const action = useAction()
  const [range, setRange] = useState('Last 7 days')
  const [from, setFrom] = useState(arc.start)
  const [to, setTo] = useState(today)
  const [privacy, setPrivacy] = useState({ weight: false, journal: false })
  const [recapPhoto, setRecapPhoto] = useState('')
  const [recapLetter, setRecapLetter] = useState('')
  const [heat, setHeat] = useState<Log | 'All'>('All')
  const start =
    range === 'Custom'
      ? from
      : range === 'Entire arc'
        ? arc.start
        : shift(today, range === 'Last 30 days' ? -29 : -6)
  const end =
    range === 'Custom'
      ? to
      : range === 'Entire arc' && arc.end && arc.end < today
        ? arc.end
        : today
  const valid = !!start && !!end && start <= end
  const points = valid ? series(data, start, end) : []
  const days = loggedDays(data)
  const unlocked = data.achievements[0]?.unlocked ?? []
  const inRange = (d: string | undefined) =>
    !!d && valid && d >= start && d <= end
  const summaries: [string, number][] = [
    ['Days logged', days.filter(inRange).length],
    ['Technical pages', sum(points.map((p) => p.tech ?? 0))],
    ['Literature pages', sum(points.map((p) => p.lit ?? 0))],
    ['Books completed', data.books.filter((b) => inRange(b.completed)).length],
    [
      'Chapters completed',
      completedChapters(data.reading.filter((r) => inRange(r.date))).size,
    ],
    ['DSA questions', points.at(-1)?.questions ?? 0],
    [
      'Movies completed',
      data.media.filter((m) => m.type === 'Movie' && inRange(m.completed))
        .length,
    ],
    [
      'Series completed',
      data.media.filter(
        (m) =>
          ['TV series', 'Web series', 'Anime'].includes(m.type) &&
          inRange(m.completed),
      ).length,
    ],
    ['Entertainment minutes', sum(points.map((p) => p.mins ?? 0))],
  ]
  const weights = data.weight
    .filter((w) => inRange(w.date))
    .sort((a, b) => a.date.localeCompare(b.date))
  const weight =
    weights.length > 1 ? dash(weights.at(-1)!.kg - weights[0].kg) + ' kg' : '—'
  const photos = data.memories
    .filter((row) => inRange(row.date))
    .sort((a, b) => b.date.localeCompare(a.date))
  const letters = data.letters.filter(
    (row) => row.opened && inRange(row.opening),
  )
  const photo = photos.find((row) => row.id === recapPhoto)
  const letter = letters.find((row) => row.id === recapLetter)
  const highlights = data.journal
    .filter((j) => inRange(j.date) && j.moment)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((j) => j.moment!)
  async function exportRecap() {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    const contentHeight = privacy.journal && highlights.length ? 1190 : 1000
    canvas.height = contentHeight + 510 + (photo ? 410 : 0) + (letter ? 210 : 0)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#142333'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#365469'
    ctx.strokeRect(32, 32, 1016, canvas.height - 64)
    ctx.fillStyle = '#79B8A9'
    ctx.font = '24px sans-serif'
    ctx.fillText('WINTER ARC  /  ' + range.toUpperCase(), 76, 107)
    ctx.fillStyle = '#E9EDF0'
    ctx.font = '76px Georgia'
    ctx.fillText('Winter Wrapped', 72, 210)
    ctx.fillStyle = '#B8C7D2'
    ctx.font = '23px sans-serif'
    ctx.fillText(formatDay(start) + ' – ' + formatDay(end), 76, 260)
    const exportFacts: [string, number | string][] = [
      ...summaries,
      ...(privacy.weight
        ? [['Weight change', weight] as [string, string]]
        : []),
    ]
    exportFacts.forEach(([label, value], i) => {
      const x = 76 + (i % 2) * 480,
        y = 310 + Math.floor(i / 2) * 120
      ctx.fillStyle = '#20374a'
      ctx.fillRect(x, y, 445, 95)
      ctx.fillStyle = '#F2C078'
      ctx.font = '37px Georgia'
      ctx.fillText(String(value), x + 18, y + 47)
      ctx.fillStyle = '#E9EDF0'
      ctx.font = '21px sans-serif'
      ctx.fillText(label, x + 18, y + 77)
    })
    if (privacy.journal && highlights.length) {
      ctx.fillStyle = '#79B8A9'
      ctx.font = '26px Georgia'
      ctx.fillText('Journal highlights', 76, 968)
      ctx.fillStyle = '#E9EDF0'
      ctx.font = '21px sans-serif'
      highlights.forEach((moment, i) =>
        ctx.fillText(
          moment.length > 86 ? moment.slice(0, 83) + '…' : moment,
          76,
          1012 + i * 36,
          930,
        ),
      )
    }
    if (village.current) {
      const image = await villageImage(village.current)
      ctx.drawImage(image, 76, contentHeight - 8, 928, 483)
      image.close()
    }
    let nextY = contentHeight + 520
    if (photo && db) {
      const entry = await db.pictures.get(pictureKey('memory', photo.id))
      if (!entry) throw Error('The selected photograph is unavailable.')
      const bitmap = await createImageBitmap(entry.image)
      const scale = Math.min(928 / bitmap.width, 335 / bitmap.height)
      const width = bitmap.width * scale,
        height = bitmap.height * scale
      ctx.drawImage(bitmap, 76 + (928 - width) / 2, nextY, width, height)
      bitmap.close()
      ctx.fillStyle = '#E9EDF0'
      ctx.font = '23px Georgia'
      ctx.fillText(
        formatDay(photo.date) + (photo.caption ? ' · ' + photo.caption : ''),
        76,
        nextY + 366,
        928,
      )
      nextY += 410
    }
    if (letter) {
      ctx.fillStyle = '#F2C078'
      ctx.font = '29px Georgia'
      ctx.fillText(letter.title, 76, nextY + 28, 928)
      ctx.fillStyle = '#E9EDF0'
      ctx.font = '22px Georgia'
      const excerpt = letter.body.trim().replace(/\s+/g, ' ').slice(0, 280)
      const lines = excerpt.match(/.{1,78}(?:\s|$)|.{1,78}/g) ?? []
      lines
        .slice(0, 4)
        .forEach((line, i) =>
          ctx.fillText(
            line.trim() +
              (i === lines.length - 1 && letter.body.length > 280 ? '…' : ''),
            76,
            nextY + 64 + i * 27,
            928,
          ),
        )
    }
    canvas.toBlob((blob) => {
      if (blob) download(blob, 'winter-arc-wrapped.png')
    })
  }
  return (
    <>
      <PageHead
        eyebrow="A longer view"
        title="Insights"
        description="Patterns and milestones from the days you’ve logged."
      />
      <div className="tabs">
        {['Last 7 days', 'Last 30 days', 'Entire arc', 'Custom'].map(
          (option) => (
            <button
              aria-pressed={range === option}
              key={option}
              onClick={() => setRange(option)}
            >
              {option}
            </button>
          ),
        )}
      </div>
      {range === 'Custom' && (
        <div className="fields">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
      )}
      {!valid && <p className="error">Choose a valid calendar range.</p>}
      <div className="dashboard-grid">
        <Chart
          points={points}
          title="Daily reading"
          metrics={[
            ['tech', 'Technical'],
            ['lit', 'Literature'],
          ]}
        />
        <Chart
          points={points}
          title="Cumulative reading"
          metrics={[['pages', 'Pages']]}
          mode="area"
        />
        <Chart
          points={points}
          title="Daily DSA"
          metrics={[['solved', 'Questions']]}
        />
        <Chart
          points={points}
          title="Cumulative DSA"
          metrics={[['questions', 'Questions']]}
          mode="area"
        />
        <Chart
          points={points}
          title="Entertainment"
          metrics={[['mins', 'Minutes']]}
        />
        <Chart
          points={points}
          title="Night weight"
          metrics={[
            ['kg', 'Weight (kg)'],
            ['average', '7-day average'],
          ]}
          mode="line"
        />
      </div>
      <section className="panel dashboard-panel">
        <div className="section-title">
          <h2>Logging consistency</h2>
          <label>
            Category{' '}
            <select
              value={heat}
              onChange={(e) => setHeat(e.target.value as Log | 'All')}
            >
              <option>All</option>
              {logs.map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Heatmap
          today={valid ? end : today}
          days={(heat === 'All' ? days : data[heat].map((r) => r.date)).filter(
            inRange,
          )}
          onDay={onDay}
          weeks={
            range === 'Last 7 days' ? 2 : range === 'Last 30 days' ? 5 : 13
          }
        />
      </section>
      <section className="panel dashboard-panel" id="achievements">
        <div className="section-title">
          <h2>Achievements</h2>
          <Link to="/personal/village">
            {progress.visible.size} village milestones <ArrowRight size={14} />
          </Link>
        </div>
        <ul className="records">
          {awards.map(([name, description]) => (
            <li key={name}>
              <Trophy size={18} />
              <div className="record-info">
                <strong>{name}</strong>
                <small>{description}</small>
              </div>
              <span className="muted">
                {unlocked.includes(name) ? 'Unlocked' : 'Locked'}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel dashboard-panel recap">
        <div className="section-title">
          <h2>Winter Wrapped</h2>
          <button
            className="secondary"
            disabled={!valid || action.busy}
            onClick={() => void action.run(exportRecap)}
          >
            Export PNG <ChevronRight size={15} />
          </button>
        </div>
        <p className="hint">
          {range} ·{' '}
          {valid
            ? formatDay(start) + ' – ' + formatDay(end)
            : 'No dates selected'}
        </p>
        <Facts items={summaries} />
        <div className="wrapped-village">
          <VillageScene progress={progress} sceneRef={village} />
        </div>
        {action.error}
        {weights.length > 1 && <p>Weight change · {weight}</p>}
        {highlights.length > 0 && (
          <div>
            <h3>Journal highlights</h3>
            <ul>
              {highlights.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={privacy.weight}
            onChange={(e) =>
              setPrivacy({ ...privacy, weight: e.target.checked })
            }
          />{' '}
          Include weight in PNG
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={privacy.journal}
            onChange={(e) =>
              setPrivacy({ ...privacy, journal: e.target.checked })
            }
          />{' '}
          Include journal highlights in PNG
        </label>
        {(photos.length > 0 || letters.length > 0) && (
          <div className="personal-fields recap-private">
            {photos.length > 0 && (
              <label>
                Photograph to include
                <select
                  value={photo?.id ?? ''}
                  onChange={(e) => setRecapPhoto(e.target.value)}
                >
                  <option value="">None</option>
                  {photos.map((row) => (
                    <option key={row.id} value={row.id}>
                      {formatDay(row.date)}
                      {row.caption ? ' · ' + row.caption : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {letters.length > 0 && (
              <label>
                Opened letter excerpt to include
                <select
                  value={letter?.id ?? ''}
                  onChange={(e) => setRecapLetter(e.target.value)}
                >
                  <option value="">None</option>
                  {letters.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </section>
    </>
  )
}
