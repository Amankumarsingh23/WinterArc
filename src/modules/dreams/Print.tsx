import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import { pictureKey } from '../../core/attachment-record'
import { usePicture } from '../../core/attachments'
import { resurfacing } from '../memories/repository'
import { stamp, type Dream } from './repository'
import { Art } from './Art'
function Photo({ db, id }: { db: World['db']; id: string }) {
  const allowed = useLiveQuery(async () => {
    const row = await db.rows('memories').get(id)
    return row && (await resurfacing(db, [row])).length ? id : null
  }, [db, id])
  const url = usePicture(
    db,
    allowed === id ? pictureKey('memory', id) : undefined,
    false,
  )
  return allowed === id && url ? (
    <img src={url} alt="Linked memory" />
  ) : (
    <p>{allowed === null ? 'Photograph unavailable' : 'Loading photograph…'}</p>
  )
}
export default function Print({
  rows,
  world,
  postcard,
}: {
  rows: Dream[]
  world: World
  postcard: boolean
}) {
  const [selection, set] = useState<string[]>(
    postcard && rows.length ? [rows[0].id] : [],
  )
  const [writing, write] = useState(false)
  const [photos, show] = useState(false)
  const [query, search] = useState('')
  const [page, move] = useState(0)
  const results = rows.filter((d) =>
    d.title.toLowerCase().includes(query.toLowerCase()),
  )
  const chosen = rows.filter((d) => selection.includes(d.id))
  return (
    <>
      <div className="tools">
        <h1>{postcard ? 'Experience postcard' : 'The Book of Experiences'}</h1>
        {!postcard && (
          <>
            <input
              placeholder="Find fulfilled dreams"
              onChange={(e) => {
                search(e.target.value)
                move(0)
              }}
            />
            {results.slice(page * 20, page * 20 + 20).map((d) => (
              <label key={d.id}>
                <input
                  type="checkbox"
                  checked={selection.includes(d.id)}
                  onChange={(e) => {
                    write(false)
                    show(false)
                    set(
                      e.target.checked
                        ? [...selection, d.id]
                        : selection.filter((id) => id !== d.id),
                    )
                  }}
                />{' '}
                {d.title}
              </label>
            ))}
            {page > 0 && (
              <button onClick={() => move(page - 1)}>Previous</button>
            )}
            {results.length > (page + 1) * 20 && (
              <button onClick={() => move(page + 1)}>More</button>
            )}
          </>
        )}
        <p>
          Selected titles and dates print by default. Extra material applies to
          all selected dreams.
        </p>
        <label>
          <input
            type="checkbox"
            checked={writing}
            onChange={(e) => write(e.target.checked)}
          />{' '}
          Include private writing
        </label>
        <label>
          <input
            type="checkbox"
            checked={photos}
            onChange={(e) => show(e.target.checked)}
          />{' '}
          Include linked photographs
        </label>
        <button
          className="primary"
          disabled={!chosen.length}
          onClick={() => window.print()}
        >
          Print preview
        </button>
      </div>
      {chosen.map((d) => (
        <article className="leaf" key={d.id}>
          <small>
            {postcard ? 'Postcard' : 'The Book of Experiences'}  / {' '}
            {stamp(d).toString(36).toUpperCase()}
          </small>
          <h2>{d.title}</h2>
          <p>{d.completed}</p>
          <Art seed={stamp(d)} />
          {writing &&
            [d.history[0]?.why ?? d.why, d.actual, d.reflection].map(
              (s, i) =>
                s && (
                  <section key={i}>
                    <h3>
                      {
                        [
                          'Why I dreamed of this',
                          'What happened',
                          'How it felt',
                        ][i]
                      }
                    </h3>
                    <p>{s}</p>
                  </section>
                ),
            )}
          {photos &&
            d.refs
              .filter((r) => r.table === 'memories')
              .map((r) => <Photo db={world.db} key={r.id} id={r.id} />)}
        </article>
      ))}
    </>
  )
}
