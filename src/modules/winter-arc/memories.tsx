import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Camera, CalendarDays, Images, Plus, Shuffle } from 'lucide-react'
import { Dialog } from './forms'
import {
  date as dateSchema,
  formatDay,
  newId,
  schemas,
  stampRow,
} from './model'
import { exportCollage } from './pictures'
import { processPhoto } from '../../core/attachments'
import { pictureKey } from '../../core/attachment-record'
import { Photo, useAction, type PersonalProps } from './personal-ui'
import { PageHead } from './screens'

const photoId = (id: string) => pictureKey('memory', id)

export function Memories(props: PersonalProps) {
  const { db, data, today } = props
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState('wall')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [tag, setTag] = useState('')
  const [limit, setLimit] = useState(36)
  const [selected, select] = useState<string>()
  const [playing, play] = useState(false)
  const [collage, setCollage] = useState(false)
  const action = useAction()
  const all = useMemo(
    () => [...data.memories].sort((a, b) => a.date.localeCompare(b.date)),
    [data.memories],
  )
  const rows = useMemo(
    () =>
      all.filter(
        (r) =>
          (!start || r.date >= start) &&
          (!end || r.date <= end) &&
          (!tag || r.tags.includes(tag)),
      ),
    [all, start, end, tag],
  )
  const editing = dateSchema.safeParse(
    params.get('edit') ?? params.get('add'),
  ).data
  const create = params.has('add')
  const index = rows.findIndex((r) => r.id === (selected || params.get('view')))
  const current = rows[index]
  const move = (offset: number) =>
    select(rows[(index + offset + rows.length) % rows.length]?.id)
  const closeViewer = () => {
    play(false)
    select(undefined)
    if (params.has('view')) setParams({})
  }
  useEffect(() => {
    if (!playing || !current) return
    const timer = window.setTimeout(() => {
      const next = rows[index + 1]
      if (next) select(next.id)
      else play(false)
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [playing, current, index, rows])
  const random = all.filter((row) => row.date < today)
  const monthStart = month ? new Date(month + '-01T00:00:00Z') : undefined
  const days = monthStart
    ? new Date(
        Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0),
      ).getUTCDate()
    : 0
  const calendar = new Map(rows.map((r) => [r.date, r]))
  return (
    <>
      <PageHead
        eyebrow="Personal space"
        title="Memory Wall"
        description="One photograph for each day you want to remember."
        action={
          <button className="primary" onClick={() => setParams({ add: today })}>
            <Plus size={17} /> Add photograph
          </button>
        }
      />
      <div className="memory-toolbar panel">
        <div className="actions">
          <button
            className={view === 'wall' ? 'primary' : 'secondary'}
            onClick={() => setView('wall')}
          >
            <Images size={17} /> Wall
          </button>
          <button
            className={view === 'calendar' ? 'primary' : 'secondary'}
            onClick={() => setView('calendar')}
          >
            <CalendarDays size={17} /> Calendar
          </button>
          <button
            className="secondary"
            disabled={!rows.length}
            onClick={() => {
              select(rows[0].id)
              play(true)
            }}
          >
            Slideshow
          </button>
          <button
            className="secondary"
            disabled={!random.length}
            onClick={() => {
              const row = random[Math.floor(Math.random() * random.length)]
              setStart('')
              setEnd('')
              setTag('')
              select(row.id)
            }}
          >
            <Shuffle size={16} /> Random memory
          </button>
          <button
            className="secondary"
            disabled={!all.length}
            onClick={() => setCollage(true)}
          >
            Export collage
          </button>
        </div>
        <div className="personal-fields">
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            Tag
            <select value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">All tags</option>
              {[...new Set(all.flatMap((r) => r.tags))].sort().map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="hint">
          {all.length} photographs ·{' '}
          {(all.reduce((total, r) => total + r.bytes, 0) / 1_000_000).toFixed(
            2,
          )}{' '}
          MB in this arc
        </p>
      </div>
      {view === 'calendar' ? (
        <section className="panel memory-calendar">
          <label>
            Month
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <div className="month-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <span key={day}>{day}</span>
            ))}
            {Array.from({ length: monthStart?.getUTCDay() ?? 0 }, (_, i) => (
              <span key={'blank' + i} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = month + '-' + String(i + 1).padStart(2, '0')
              const entry = calendar.get(date)
              return (
                <button
                  key={date}
                  aria-label={
                    (entry ? 'View photograph for ' : 'Add photograph for ') +
                    date
                  }
                  onClick={() =>
                    entry ? select(entry.id) : setParams({ edit: date })
                  }
                >
                  {entry && (
                    <Photo db={db} id={photoId(entry.id)} alt="" thumb />
                  )}
                  <span>{i + 1}</span>
                </button>
              )
            })}
          </div>
        </section>
      ) : rows.length ? (
        <section className="polaroids" aria-label="Photographs">
          {[...rows]
            .reverse()
            .slice(0, limit)
            .map((row) => (
              <button
                className="polaroid"
                key={row.id}
                onClick={() => select(row.id)}
              >
                <div className="photo-frame">
                  <Photo
                    db={db}
                    id={photoId(row.id)}
                    alt={row.caption || 'Daily photograph'}
                    thumb
                  />
                </div>
                <time dateTime={row.date}>
                  {formatDay(row.date, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
                {row.caption && <span>{row.caption}</span>}
              </button>
            ))}
        </section>
      ) : (
        <section className="panel personal-empty">
          <Camera size={32} />
          <h2>
            {all.length
              ? 'No matching photographs'
              : 'Start with one photograph'}
          </h2>
          <p>
            {all.length
              ? 'Try a different date range or tag.'
              : 'Choose a picture from your device or use your camera.'}
          </p>
        </section>
      )}
      {view === 'wall' && rows.length > limit && (
        <button className="secondary" onClick={() => setLimit(limit + 36)}>
          Load more photographs
        </button>
      )}
      {current && (
        <div className="memory-viewer">
          <Dialog
            title={formatDay(current.date, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            close={closeViewer}
          >
            <div
              className="viewer-inner"
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  play(false)
                  move(e.key === 'ArrowLeft' ? -1 : 1)
                }
              }}
            >
              <Photo
                key={current.id}
                db={db}
                id={photoId(current.id)}
                alt={current.caption || 'Daily photograph'}
              />
              <p>
                {[current.caption, current.location, current.tags.join(', ')]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <div className="actions">
                <button
                  className="secondary"
                  onClick={() => {
                    play(false)
                    move(-1)
                  }}
                >
                  Previous
                </button>
                <button className="secondary" onClick={() => play(!playing)}>
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    play(false)
                    move(1)
                  }}
                >
                  Next
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    closeViewer()
                    setParams({ edit: current.date })
                  }}
                >
                  Edit photograph
                </button>
              </div>
            </div>
          </Dialog>
        </div>
      )}
      {editing && (
        <MemoryEditor
          key={editing + create}
          {...props}
          initialDate={editing}
          create={create}
          close={() => setParams({})}
        />
      )}
      {collage && (
        <Dialog title="Export a photo collage" close={() => setCollage(false)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              void action.run(async () => {
                const selection = all.filter(
                  (r) =>
                    f.get('range') === 'arc' ||
                    (f.get('range') === 'month'
                      ? r.date.startsWith(String(f.get('month')))
                      : r.date >= String(f.get('start')) &&
                        r.date <= String(f.get('end'))),
                )
                if (!selection.length)
                  throw Error('Choose a range with photographs.')
                await exportCollage(db, selection, {
                  title: String(f.get('title')),
                  dates: f.has('dates'),
                  captions: f.has('captions'),
                  format: f.get('format') === 'jpeg' ? 'jpeg' : 'png',
                })
                setCollage(false)
              })
            }}
          >
            <label>
              Range
              <select name="range">
                <option value="month">Month</option>
                <option value="custom">Custom dates</option>
                <option value="arc">Entire arc</option>
              </select>
            </label>
            <label>
              Month
              <input name="month" type="month" defaultValue={month} />
            </label>
            <div className="personal-fields">
              <label>
                From
                <input
                  name="start"
                  type="date"
                  defaultValue={start || all[0]?.date}
                />
              </label>
              <label>
                Through
                <input name="end" type="date" defaultValue={end || today} />
              </label>
            </div>
            <label>
              Title
              <input
                name="title"
                defaultValue="Winter memories"
                maxLength={100}
              />
            </label>
            <label>
              Format
              <select name="format">
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
            </label>
            <label className="check">
              <input name="dates" type="checkbox" defaultChecked /> Include
              dates
            </label>
            <label className="check">
              <input name="captions" type="checkbox" defaultChecked /> Include
              captions
            </label>
            <p className="hint">
              Large collages download as a ZIP of image pages, with up to 12
              photographs per page.
            </p>
            {action.error}
            <button className="primary" disabled={action.busy}>
              Download collage
            </button>
          </form>
        </Dialog>
      )}
    </>
  )
}

function MemoryEditor({
  db,
  data,
  arcId,
  initialDate,
  create,
  close,
  saved,
}: PersonalProps & {
  initialDate: string
  create: boolean
  close: () => void
}) {
  const original = create
    ? undefined
    : data.memories.find((r) => r.date === initialDate)
  const [date, setDate] = useState(initialDate)
  const [file, setFile] = useState<File>()
  const action = useAction()
  return (
    <Dialog
      title={original ? 'Edit daily photograph' : 'Add a daily photograph'}
      close={close}
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          void action.run(async () => {
            if (!file && !original) throw Error('Choose a photograph.')
            const id = original?.id ?? newId()
            const picture = file && (await processPhoto(file, photoId(id)))
            let conflict = await db
              .rows('memories')
              .where('[arcId+date]')
              .equals([arcId, date])
              .first()
            if ((conflict && conflict.id !== id) || (original && file)) {
              if (!window.confirm('Replace the saved photograph?')) return
            }
            const confirmed = conflict
            await db.transaction('rw', db.tables, async () => {
              conflict = await db
                .rows('memories')
                .where('[arcId+date]')
                .equals([arcId, date])
                .first()
              const latest = original && (await db.rows('memories').get(id))
              if (
                conflict?.updated !== confirmed?.updated ||
                (original && latest?.updated !== original.updated)
              )
                throw Error(
                  'The photograph changed in another tab. Reopen the editor and try again.',
                )
              if (conflict && conflict.id !== id) {
                await db.pictures.delete(photoId(conflict.id))
                await db.rows('memories').delete(conflict.id)
              }
              if (picture) await db.pictures.put(picture)
              await db.rows('memories').put(
                schemas.memories.parse({
                  ...stampRow(id, original?.created),
                  arcId,
                  date,
                  caption: String(form.get('caption')),
                  location: String(form.get('location')),
                  tags: [
                    ...new Set(
                      String(form.get('tags'))
                        .split(',')
                        .map((tag) => tag.trim())
                        .filter(Boolean),
                    ),
                  ],
                  bytes: picture
                    ? picture.image.size + picture.thumbnail.size
                    : latest?.bytes,
                }),
              )
            })
            close()
            await saved('Photograph saved')
          })
        }}
      >
        <label>
          Date
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Choose photo
          <input
            aria-label="Choose photo"
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        <label>
          Use camera
          <input
            aria-label="Use camera"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        {file && <p className="hint">{file.name}</p>}
        <label>
          Caption
          <input
            name="caption"
            defaultValue={original?.caption}
            maxLength={500}
          />
        </label>
        <label>
          Location label
          <input
            name="location"
            defaultValue={original?.location}
            maxLength={160}
          />
        </label>
        <label>
          Tags separated by commas
          <input
            name="tags"
            defaultValue={original?.tags.join(', ')}
            maxLength={600}
          />
        </label>
        {action.error}
        <div className="actions">
          <button className="primary" disabled={action.busy}>
            Save photograph
          </button>
          {original && (
            <button
              type="button"
              className="danger"
              disabled={action.busy}
              onClick={() => {
                if (!window.confirm('Delete this daily photograph?')) return
                void action.run(async () => {
                  await db.transaction('rw', db.tables, async () => {
                    const latest = await db.rows('memories').get(original.id)
                    if (latest?.updated !== original.updated)
                      throw Error('The photograph changed. Reopen the editor.')
                    await db.rows('memories').delete(original.id)
                    await db.pictures.delete(photoId(original.id))
                  })
                  close()
                  await saved('Photograph deleted')
                })
              }}
            >
              Delete photograph
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
