import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { arcReport } from '../../core/phase-two-reporting'
import {
  Artwork,
  Area,
  Form,
  Picker,
  arcsRoot,
  opt,
  selected,
  stamp,
  type World,
} from '../../core/practice-ui'
import { pictureKey } from '../../core/attachment-record'
import { usePicture } from '../../core/attachments'
import { goalProgress, saveArc } from './repository'

const labels = {
  pages: 'Pages read',
  screenings: 'Screenings',
  problems: 'Identified problems solved',
  legacy: 'Legacy problems counted',
  learning: 'Learning sessions',
  photos: 'Daily photographs',
  journal: 'Journal entries',
  activity: 'Activities',
  vitality: 'Workouts and sports sessions',
} as const
function PostcardPhoto({ db, id }: { db: World['db']; id: string }) {
  const src = usePicture(db, pictureKey('memory', id), false)
  return src ? (
    <img src={src} alt="Selected photograph for the arc postcard" />
  ) : (
    <p>Selected photograph unavailable</p>
  )
}
export default function Ceremony({ db, arcs, today }: World) {
  const { id } = useParams()
  const arc = arcs.find((row) => row.id === id)
  const [include, setInclude] = useState(false)
  const [photo, setPhoto] = useState(false)
  const [vitality, setVitality] = useState(false)
  const totals = useLiveQuery(
    () =>
      arc
        ? arcReport(db, {
            from: arc.start,
            to: arc.end ?? today,
            arcId: arc.id,
          })
        : undefined,
    [db, arc, today],
  )
  if (!arc) return <h1>Closing Ceremony</h1>
  const closing = arc.closing
  const numbers = closing?.snapshot ?? totals
  async function keep(data: FormData) {
    if (!arc || !totals) throw Error('Wait for the arc history to load.')
    const close = arc.end ?? (arc.start > today ? arc.start : today)
    const {
      pages,
      books,
      screenings,
      problems,
      legacy,
      learning,
      photos,
      journal,
      activity,
      vitality,
    } = totals
    await saveArc(db, {
      ...arc,
      ...stamp(arc),
      state: 'Completed',
      archived: true,
      end: close,
      closing: {
        date: close,
        reflection: opt(data, 'reflection'),
        lessons: opt(data, 'lessons'),
        next: opt(data, 'next'),
        photoId: selected(data, 'photo')[0],
        snapshot: {
          pages,
          books,
          screenings,
          problems,
          legacy,
          learning,
          photos,
          journal,
          activity,
          vitality,
        },
      },
    }, false, undefined, arc.updated)
  }
  return (
    <>
      <div className="pw-no-print">
        <h1>Closing Ceremony</h1>
        <p>
          Close this arc and keep a snapshot of its linked activity. Saving
          again refreshes the snapshot with later corrections.
        </p>
        <Link to={arcsRoot + '/arc/' + encodeURIComponent(arc.id)}>
          Return to arc
        </Link>
        <Form label="Save closing reflection and snapshot" action={keep}>
          <Area
            name="reflection"
            label="Private closing reflection"
            value={closing?.reflection}
          />
          <Area
            name="lessons"
            label="Lessons to carry forward"
            value={closing?.lessons}
          />
          <Area
            name="next"
            label="Message to the next arc"
            value={closing?.next}
          />
          <Picker
            db={db}
            table="memories"
            name="photo"
            label="Postcard photograph"
            initial={closing?.photoId ? [closing.photoId] : []}
            single
          />
        </Form>
        <div className="pw-actions">
          <label className="pw-check">
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => setInclude(e.target.checked)}
            />{' '}
            Include private reflections
          </label>
          <label className="pw-check">
            <input
              type="checkbox"
              checked={photo}
              onChange={(e) => setPhoto(e.target.checked)}
            />{' '}
            Include selected photograph
          </label>
          <label className="pw-check">
            <input
              type="checkbox"
              checked={vitality}
              onChange={(e) => setVitality(e.target.checked)}
            />{' '}
            Include Vitality activity totals
          </label>
          <button onClick={() => window.print()}>
            Print postcard and Arc Wrapped
          </button>
        </div>
      </div>
      <article className="pw-hero">
        <div>
          <p>Arc Wrapped</p>
          <h2>{arc.name}</h2>
          <p>
            {arc.start} – {arc.end ?? today}
          </p>
          {include && arc.intention && <p>{arc.intention}</p>}
        </div>
        <Artwork theme={arc.theme} />
      </article>
      {photo && closing?.photoId && (
        <PostcardPhoto db={db} id={closing.photoId} />
      )}
      {numbers && (
        <ul className="pw-list">
          {Object.entries(labels)
            .filter(([key]) => key !== 'vitality' || vitality)
            .map(([key, label]) => (
              <li key={key}>
                {label} · {numbers[key as keyof typeof numbers]}
              </li>
            ))}
        </ul>
      )}
      {!!arc.goals?.length && (
        <section className="pw-card">
          <h2>Goals considered</h2>
          <ul className="pw-list">
            {arc.goals.map((row) => (
              <li key={row.id}>
                {row.label}
                {numbers &&
                  ' / ' +
                    (goalProgress(
                      row.kind,
                      { ...numbers, books: numbers.books ?? 0 },
                      row.progress,
                    ) ?? 'Progress unspecified')}
                {row.target ? ' of ' + row.target : ''}
                {include && row.reflection && <p>{row.reflection}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!arc.milestones?.length && (
        <section className="pw-card">
          <h2>Milestones</h2>
          <ul className="pw-list">
            {arc.milestones
              .filter((row) => include || row.editorial)
              .map((row) => (
                <li key={row.id}>
                  {row.date} · {row.title}
                </li>
              ))}
          </ul>
        </section>
      )}
      {include && closing && (
        <section className="pw-card">
          <h2>Looking back</h2>
          <p className="pw-text">{closing.reflection}</p>
          <p className="pw-text">{closing.lessons}</p>
          <p className="pw-text">{closing.next}</p>
        </section>
      )}
    </>
  )
}
