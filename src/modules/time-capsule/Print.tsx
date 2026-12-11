import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router-dom'
import { Photo } from '../winter-arc/personal-ui'
import { archive, attachmentId, pageSize } from './repository'
import type { Context } from './ui'

export default function Print({ db }: Context) {
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<string[]>(() =>
    params.get('letter') ? [params.get('letter')!] : [],
  )
  const interviewId = params.get('interview')
  const [includeInterview, showInterview] = useState(false)
  const [photos, showPhotos] = useState(false)
  const [reflections, showReflections] = useState(false)
  const [page, setPage] = useState(0)
  const items = useLiveQuery(
    async () => {
      const [opened, archived] = await Promise.all([
        archive(db, { state: 'Opened' }, page),
        db.envelopes
          .where('[state+updated]')
          .between(['Archived', ''], ['Archived', '\uffff'], true, true)
          .reverse()
          .filter((item) => Boolean(item.opened))
          .offset(page * pageSize)
          .limit(pageSize + 1)
          .toArray(),
      ])
      return { opened, archived }
    },
    [db, page],
    { opened: [], archived: [] },
  )
  const rows = useLiveQuery(
    async () => {
      const metadata = await db.envelopes.bulkGet(selected)
      const ids = metadata.flatMap((row) => (row?.opened ? [row.id] : []))
      return (await db.rows('letters').bulkGet(ids)).filter(
        (row) => row?.opened,
      )
    },
    [db, selected],
    [],
  )
  const interview = useLiveQuery(
    () =>
      interviewId && includeInterview
        ? db.rows('interviews').get(interviewId)
        : undefined,
    [db, interviewId, includeInterview],
  )
  return (
    <>
      <h1>
        {interviewId
          ? 'Interview print preview'
          : 'Opened correspondence print'}
      </h1>
      <div className="tc-no-print">
        {interviewId ? (
          <label className="tc-check">
            <input
              type="checkbox"
              checked={includeInterview}
              onChange={(e) => showInterview(e.target.checked)}
            />{' '}
            Include private interview answers
          </label>
        ) : (
          <>
            <fieldset>
              <legend>Select opened letters</legend>
              {[
                ...items.opened.slice(0, pageSize),
                ...items.archived.slice(0, pageSize),
              ].map((row) => (
                <label className="tc-check" key={row.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(row.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, row.id]
                          : selected.filter((id) => id !== row.id),
                      )
                    }
                  />{' '}
                  {row.title}
                </label>
              ))}
              <div className="tc-actions">
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <button
                  disabled={
                    items.opened.length <= pageSize &&
                    items.archived.length <= pageSize
                  }
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            </fieldset>
            <label className="tc-check">
              <input
                type="checkbox"
                checked={photos}
                onChange={(e) => showPhotos(e.target.checked)}
              />{' '}
              Include enclosed photographs
            </label>
            <label className="tc-check">
              <input
                type="checkbox"
                checked={reflections}
                onChange={(e) => showReflections(e.target.checked)}
              />{' '}
              Include private reflections
            </label>
          </>
        )}
        <button
          disabled={!rows.length && !interview}
          onClick={() => window.print()}
        >
          Print selection
        </button>
      </div>
      {rows.map(
        (row) =>
          row && (
            <article
              key={row.id}
              className={
                'tc-paper tc-print-letter tc-' +
                (row.stationery ?? 'Parchment').toLowerCase()
              }
            >
              <h2>{row.title}</h2>
              <p>{row.created.slice(0, 10)}</p>
              {row.recipient && <p>To {row.recipient}</p>}
              <p className="tc-body">{row.body}</p>
              {photos && row.attachment && (
                <Photo
                  id={attachmentId(row.id)}
                  db={db}
                  alt="Enclosed photograph"
                />
              )}
              {reflections && row.reflection && (
                <p className="tc-body">{row.reflection}</p>
              )}
            </article>
          ),
      )}
      {interview && (
        <article className="tc-paper">
          <h2>{interview.date}</h2>
          {interview.answers.map((item) => (
            <section key={item.id}>
              <h3>{item.question}</h3>
              <p className="tc-body">{item.answer}</p>
            </section>
          ))}
        </article>
      )}
    </>
  )
}
