import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { stampRow } from '../../core/identity'
import { saveLibraryItem, type LibraryItem } from './repository'
import { Field, Form, Header, Modal, root, value, type Context } from './ui'

const labels = {
  exercise: 'Exercises',
  routine: 'Workout routines',
  meal: 'Meal templates',
  recipe: 'Recipes',
  sport: 'Sports',
  goal: 'Personal goals',
} as const
type Kind = keyof typeof labels
function Editor({
  db,
  row,
  kind,
  done,
}: Pick<Context, 'db'> & { row?: LibraryItem; kind: Kind; done: () => void }) {
  const catalogue = useLiveQuery(
    () =>
      db
        .rows('vitalityLibrary')
        .where('kind')
        .equals('exercise')
        .filter((item) => !item.archived)
        .toArray(),
    [db],
    [],
  )
  const [selected, select] = useState('')
  const [exerciseList, setExerciseList] = useState(row?.exercises ?? [])
  function move(index: number, by: number) {
    const other = index + by
    if (other < 0 || other >= exerciseList.length) return
    const next = [...exerciseList]
    ;[next[index], next[other]] = [next[other], next[index]]
    setExerciseList(next)
  }
  return (
    <Form
      label="Save item"
      submit={async (data) => {
        if (kind === 'routine' && !exerciseList.length)
          throw Error('Choose at least one exercise for the routine.')
        await saveLibraryItem(db, {
          ...row,
          ...stampRow(row?.id, row?.created),
          kind,
          title: value(data, 'title'),
          details: value(data, 'details') || undefined,
          archived: data.has('archived'),
          exercises: kind === 'routine' ? exerciseList : undefined,
        })
        done()
      }}
    >
      <Field name="title" label="Name" initial={row?.title} required />
      <label>
        {kind === 'recipe' ? 'Ingredients and preparation' : 'Details'}
        <textarea name="details" defaultValue={row?.details} />
      </label>
      {kind === 'routine' && (
        <>
          <label>
            Exercise catalogue
            <select
              value={selected}
              onChange={(event) => select(event.target.value)}
            >
              <option value="">Choose an exercise</option>
              {catalogue.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!selected}
            onClick={() => {
              const item = catalogue.find((entry) => entry.id === selected)
              if (item)
                setExerciseList([
                  ...exerciseList,
                  { id: item.id, name: item.title },
                ])
            }}
          >
            Add to routine
          </button>
          <ol>
            {exerciseList.map((item, index) => (
              <li key={index}>
                {item.name}
                <div className="vit-actions">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={index === exerciseList.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExerciseList(
                        exerciseList.filter((_, i) => i !== index),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {row && (
        <label className="vit-check">
          <input
            type="checkbox"
            name="archived"
            defaultChecked={row.archived}
          />
          Archived
        </label>
      )}
    </Form>
  )
}
export default function Library({ db }: Context) {
  const [params, setParams] = useSearchParams()
  const raw = params.get('kind')
  const kind: Kind =
    raw && Object.hasOwn(labels, raw) ? (raw as Kind) : 'exercise'
  const [search, query] = useState('')
  const [archived, include] = useState(false)
  const id = params.get('edit')
  const rows = useLiveQuery(
    () => db.rows('vitalityLibrary').where('kind').equals(kind).toArray(),
    [db, kind],
    [],
  )
  const current = rows.find((item) => item.id === id)
  const filtered = rows.filter(
    (item) =>
      (archived || !item.archived) &&
      item.title.toLowerCase().includes(search.toLowerCase()),
  )
  const close = () => setParams({ kind })
  return (
    <>
      <Header title={labels[kind]}>
        <Link className="vit-primary" to={'?kind=' + kind + '&new=1'}>
          Add item
        </Link>
      </Header>
      <nav className="vit-actions" aria-label="Vitality catalogues">
        {(Object.keys(labels) as Kind[]).map((item) => (
          <Link
            key={item}
            to={'?kind=' + item}
            aria-current={item === kind ? 'page' : undefined}
          >
            {labels[item]}
          </Link>
        ))}
      </nav>
      <div className="vit-fields">
        <label>
          Search
          <input
            value={search}
            onChange={(event) => query(event.target.value)}
          />
        </label>
        <label className="vit-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(event) => include(event.target.checked)}
          />
          Include archived
        </label>
      </div>
      {!filtered.length && <p>No entries in this catalogue.</p>}
      {filtered.map((item) => (
        <article className="vit-section" key={item.id}>
          <h2>{item.title}</h2>
          {item.details && <p className="vit-prose">{item.details}</p>}
          {item.exercises && (
            <p>{item.exercises.map((exercise) => exercise.name).join(' · ')}</p>
          )}
          <div className="vit-actions">
            <Link to={'?kind=' + kind + '&edit=' + encodeURIComponent(item.id)}>
              Edit {item.title}
            </Link>
            {kind === 'exercise' && (
              <Link
                to={
                  root +
                  '/analytics?kind=workout&exercise=' +
                  encodeURIComponent(item.id)
                }
              >
                Exercise progression
              </Link>
            )}
            {kind === 'routine' && !item.archived && (
              <Link
                to={
                  root +
                  '/training?log=workout&template=' +
                  encodeURIComponent(item.id)
                }
              >
                Start this routine
              </Link>
            )}
          </div>
        </article>
      ))}
      {(params.has('new') || current) && (
        <Modal title={current ? 'Edit item' : 'Add item'} close={close}>
          <Editor
            key={current?.id ?? kind}
            db={db}
            row={current}
            kind={kind}
            done={close}
          />
        </Modal>
      )}
    </>
  )
}
