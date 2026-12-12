import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import { Markdown } from '../../core/Markdown'
import { LifePhoto } from './Life'
import { lifePeriod } from './repository'

export default function Autobiography({ db }: World) {
  const chapters = useLiveQuery(
    () =>
      db
        .rows('lifeEntries')
        .where('[kind+order]')
        .between(
          ['Chapter', 0],
          ['Chapter', Number.MAX_SAFE_INTEGER],
          true,
          true,
        )
        .toArray(),
    [db],
    [],
  )
  const [title, setTitle] = useState('The Story So Far')
  const [intro, setIntro] = useState('')
  const [choice, select] = useState<string[]>([])
  const [privateText, setText] = useState(false)
  const [photos, setPhotos] = useState(false)
  const [preview, prepare] = useState(false)
  const data = useLiveQuery(
    async () => {
      if (!preview) return []
      return Promise.all(
        choice.map(async (id) => ({
          chapter: await db.rows('lifeEntries').get(id),
          entries: await db
            .rows('lifeEntries')
            .where('chapters')
            .equals(id)
            .filter(
              (row) =>
                row.featured &&
                (row.kind === 'Story' || row.kind === 'Milestone'),
            )
            .sortBy('order'),
        })),
      )
    },
    [db, choice, preview],
    [],
  )
  function up(index: number) {
    const next = [...choice]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    select(next)
  }
  return (
    <>
      <section className="life-no-print">
        <h1>Autobiography Press</h1>
        <label>
          Book title
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Introduction
          <textarea value={intro} onChange={(e) => setIntro(e.target.value)} />
        </label>
        <fieldset>
          <legend>Choose chapters</legend>
          {chapters.map((row) => (
            <label key={row.id}>
              <input
                type="checkbox"
                checked={choice.includes(row.id)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...choice, row.id]
                      : choice.filter((id) => id !== row.id),
                  )
                }
              />
              {row.title}
            </label>
          ))}
        </fieldset>
        {!!choice.length && (
          <ol>
            {choice.map((id, i) => (
              <li key={id}>
                {chapters.find((row) => row.id === id)?.title}{' '}
                <button onClick={() => up(i)} disabled={!i}>
                  Move chapter earlier
                </button>
              </li>
            ))}
          </ol>
        )}
        <label>
          <input
            type="checkbox"
            checked={privateText}
            onChange={(e) => setText(e.target.checked)}
          />
          Include reflections and featured story text
        </label>
        <label>
          <input
            type="checkbox"
            checked={photos}
            onChange={(e) => setPhotos(e.target.checked)}
          />
          Include selected photographs
        </label>
        <p>
          The preview uses live chapter records. Exported PDFs can contain
          private information.
        </p>
        <button disabled={!choice.length} onClick={() => prepare(true)}>
          Prepare book preview
        </button>
        {preview && !!data.length && (
          <button
            onClick={async () => {
              await document.fonts.ready
              await Promise.all(
                Array.from(
                  document.querySelectorAll<HTMLImageElement>('.life-book img'),
                  (image) => image.decode().catch(() => {}),
                ),
              )
              window.print()
            }}
          >
            Print or save PDF
          </button>
        )}
      </section>
      {preview && !!data.length && (
        <article className="life-book" aria-label="Autobiography preview">
          <style>
            {
              '@page { size: A4; margin: 17mm 18mm; @bottom-right { content: counter(page); color:#514132; font-size:9pt; } }'
            }
          </style>
          <header className="life-title-page">
            <p className="life-kicker">Life in Chapters</p>
            <h1>{title || 'The Story So Far'}</h1>
            {intro && <Markdown text={intro} />}
          </header>
          <nav aria-label="Book contents" className="life-paper">
            <h2>Contents</h2>
            <ol>
              {data.map(
                ({ chapter }, i) =>
                  chapter && (
                    <li key={chapter.id}>
                      <a
                        href={'#book-section-' + i}
                        onClick={(e) => {
                          e.preventDefault()
                          document
                            .getElementById('book-section-' + i)
                            ?.scrollIntoView()
                        }}
                      >
                        {chapter.title}
                      </a>
                    </li>
                  ),
              )}
            </ol>
          </nav>
          {data.map(
            ({ chapter, entries }, i) =>
              chapter && (
                <section
                  className="life-book-chapter"
                  key={chapter.id}
                  id={'book-section-' + i}
                >
                  <p className="life-kicker">Chapter {i + 1}</p>
                  <h2>{chapter.title}</h2>
                  <p>{lifePeriod(chapter)}</p>
                  {chapter.subtitle && <p>{chapter.subtitle}</p>}
                  {photos && chapter.cover && (
                    <LifePhoto db={db} id={chapter.cover} />
                  )}
                  {privateText && <Markdown text={chapter.body} />}
                  {photos &&
                    chapter.refs
                      .filter(
                        (ref) =>
                          ref.table === 'memories' && ref.id !== chapter.cover,
                      )
                      .slice(0, 12)
                      .map((ref) => (
                        <LifePhoto key={ref.id} db={db} id={ref.id} />
                      ))}
                  {entries.map((row) => (
                    <section key={row.id}>
                      <h3>{row.title}</h3>
                      <p>{lifePeriod(row)}</p>
                      {privateText && <Markdown text={row.body} />}
                      {photos &&
                        row.refs
                          .filter((ref) => ref.table === 'memories')
                          .slice(0, 4)
                          .map((ref) => (
                            <LifePhoto key={ref.id} db={db} id={ref.id} />
                          ))}
                    </section>
                  ))}
                  {privateText && chapter.closing && (
                    <section>
                      <h3>Closing reflection</h3>
                      <Markdown text={chapter.closing} />
                    </section>
                  )}
                </section>
              ),
          )}
        </article>
      )}
    </>
  )
}
