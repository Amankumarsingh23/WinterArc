import { useState } from 'react'
import { newId } from '../../core/identity'
import type { Row, WinterDB } from '../../core/database'
import { coverData, Editor } from './library-forms'
import { activeJourney, position, type Journey } from './reading-model'
import {
  saveJourney,
  type Book,
  type Edition,
  type Session,
} from './repository'

type Props = {
  book: Book
  db: WinterDB
  today: string
  arcs: Row<'arcs'>[]
  sessions: Session[]
}
type Mode = { prior?: Journey; finish?: boolean; book: Book }

export function JourneyHistory(props: Props) {
  const { book, sessions, arcs } = props
  const [mode, setMode] = useState<Mode>()
  const active = activeJourney(book)
  const legacy = sessions.filter((s) => !s.journeyId)
  return (
    <section className="lib-section lib-journeys">
      <header>
        <h2>Reading journeys</h2>
        {!active && (
          <button onClick={() => setMode({ book })}>Start journey</button>
        )}
      </header>
      {!book.journeys?.length && (
        <p>
          Keep each reading, translation or revisit here with its own bookmark
          and reflection.
        </p>
      )}
      {book.journeys
        ?.slice()
        .reverse()
        .sort((a, b) => Number(b === active) - Number(a === active))
        .map((j) => {
          const rows = sessions.filter((s) => s.journeyId === j.id)
          const edition = book.editions?.find((e) => e.id === j.editionId)
          const total = edition?.total ?? book.total
          const arc = arcs.find((a) => a.id === j.arcId)
          return (
            <article key={j.id} tabIndex={-1} id={'journey-' + j.id}>
              <div>
                <strong>
                  {j.kind} · {j.status}
                </strong>
                <small>
                  {[
                    j.start + (j.completed ? ' to ' + j.completed : ''),
                    edition?.label ?? book.edition,
                    arc?.name,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <p>
                  Page {position(book, rows, j)}
                  {total ? ' of ' + total : ''} · {rows.length} sessions ·{' '}
                  {rows.length && rows.every((r) => r.pagesRecorded === false)
                    ? 'Pages unrecorded'
                    : rows.reduce(
                        (n, r) => n + (r.pagesRecorded === false ? 0 : r.pages),
                        0,
                      ) + ' pages read'}
                </p>
                {j.intention && <p>{j.intention}</p>}
                {j.reason && j.status !== 'Reading' && <p>{j.reason}</p>}
                {j.rating !== undefined && <p>{j.rating} / 10</p>}
                {(j.reflection ||
                  j.takeaway ||
                  j.reread ||
                  edition ||
                  rows.length > 0) && (
                  <details>
                    <summary>Edition, sessions and reflections</summary>
                    {edition?.image && (
                      <img width={72} src={edition.image} alt={edition.label} />
                    )}
                    {edition && (
                      <p>
                        {[
                          edition.label,
                          edition.language,
                          edition.translator &&
                            'Translated by ' + edition.translator,
                          edition.format,
                          edition.publisher,
                          edition.published,
                          edition.isbn,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {j.reflection && <blockquote>{j.reflection}</blockquote>}
                    {j.takeaway && <p>Takeaway · {j.takeaway}</p>}
                    {j.reread && <p>Read again? {j.reread}</p>}
                    {rows.map((r) => (
                      <small key={r.id}>
                        {r.date} ·{' '}
                        {r.pagesRecorded === false
                          ? 'Pages unrecorded'
                          : r.pages + ' pages'}{' '}
                        · {r.chapters.length} chapters
                      </small>
                    ))}
                  </details>
                )}
              </div>
              <div className="lib-actions">
                {j.status === 'Reading' && (
                  <button
                    className="lib-button lib-primary"
                    onClick={() => setMode({ book, prior: j, finish: true })}
                  >
                    Finish journey
                  </button>
                )}
                <button
                  className="lib-button"
                  onClick={() => setMode({ book, prior: j })}
                >
                  {j.status === 'Finished'
                    ? 'Edit reflection'
                    : j.status === 'Reading'
                      ? 'Manage journey'
                      : 'Resume or edit'}
                </button>
              </div>
            </article>
          )
        })}
      {legacy.length > 0 && (
        <small>
          {legacy.length} unassigned sessions · Original bookmark at page{' '}
          {position(book, legacy)}. Edit a session to link it.
        </small>
      )}
      {mode && (
        <JourneyEditor {...props} {...mode} close={() => setMode(undefined)} />
      )}
    </section>
  )
}

function JourneyEditor({
  book,
  prior,
  sessions,
  finish,
  db,
  today,
  arcs,
  close,
}: Props & Mode & { close: () => void }) {
  const [edition, setEdition] = useState('')
  const [status, setStatus] = useState<Journey['status']>(
    finish ? 'Finished' : (prior?.status ?? 'Reading'),
  )
  const first =
    !book.completed &&
    book.status !== 'Completed' &&
    !book.journeys?.some((j) => j.kind === 'First reading')
  const [kind, setKind] = useState(first ? 'First reading' : 'Reread')
  const done = status === 'Finished'
  return (
    <Editor
      title={
        prior
          ? done
            ? 'Finish and reflect'
            : 'Manage journey'
          : 'Start journey'
      }
      close={close}
      submit={
        done ? 'Save completion' : prior ? 'Save journey' : 'Begin reading'
      }
      save={async (data) => {
        const field = (name: string) =>
          String(data.get(name) ?? '').trim() || undefined
        const cover = data.get('editionCover')
        const extra: Edition | undefined =
          edition === 'new'
            ? {
                id: newId(),
                image:
                  cover instanceof File && cover.size
                    ? await coverData(cover, book.id)
                    : undefined,
                label: field('label') ?? '',
                total: Number(field('total') ?? 0),
                language: field('language'),
                translator: field('translator'),
                isbn: field('isbn'),
                publisher: field('publisher'),
                published: field('published'),
                format: field('format'),
              }
            : undefined
        const journey: Journey = {
          id: prior?.id ?? newId(),
          kind: prior?.kind ?? (field('kind') as Journey['kind']),
          status,
          start: prior?.start ?? field('start')!,
          initial: prior?.initial ?? Number(field('initial') ?? 0),
          arcId: field('arc'),
          intention: field('intention'),
          editionId: prior?.editionId ?? extra?.id ?? (edition || undefined),
          completed: done ? field('completed') : undefined,
          reason: done || status === 'Reading' ? undefined : field('reason'),
          rating: field('rating') ? Number(field('rating')) : undefined,
          reflection: field('reflection'),
          takeaway: field('takeaway'),
          reread: field('reread') as Journey['reread'],
        }
        const total =
          extra?.total ??
          book.editions?.find((e) => e.id === journey.editionId)?.total ??
          book.total
        if (total && journey.initial > total)
          throw Error('The starting page exceeds this edition’s length.')
        await saveJourney(db, book, journey, extra)
      }}
    >
      <strong>{book.title}</strong>
      {!prior && (
        <>
          <label>
            Journey type
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {first && <option>First reading</option>}
              <option>Reread</option>
              <option>Selective revisit</option>
            </select>
          </label>
          <div className="lib-form-row">
            <label>
              Start date
              <input
                type="date"
                name="start"
                required
                defaultValue={today}
                max={today}
              />
            </label>
            <label>
              Initial bookmark
              <input
                type="number"
                min={0}
                name="initial"
                key={kind + edition}
                defaultValue={
                  kind === 'First reading' && !edition
                    ? position(book, sessions)
                    : 0
                }
              />
            </label>
          </div>
          <label>
            Edition
            <select
              value={edition}
              onChange={(e) => setEdition(e.target.value)}
            >
              <option value="">{book.edition ?? 'Original edition'}</option>
              {book.editions?.map((e) => (
                <option value={e.id} key={e.id}>
                  {e.label}
                </option>
              ))}
              <option value="new">Add an edition</option>
            </select>
          </label>
          {edition === 'new' && (
            <>
              <label>
                Edition cover
                <input type="file" name="editionCover" accept="image/*" />
              </label>
              <div className="lib-form-row">
                <label>
                  Edition name
                  <input required name="label" />
                </label>
                <label>
                  Page count
                  <input type="number" name="total" min={0} />
                </label>
              </div>
              <div className="lib-form-row">
                <label>
                  Language
                  <input name="language" />
                </label>
                <label>
                  Translator
                  <input name="translator" />
                </label>
              </div>
              <div className="lib-form-row">
                <label>
                  Publisher
                  <input name="publisher" />
                </label>
                <label>
                  Publication date
                  <input name="published" />
                </label>
              </div>
              <div className="lib-form-row">
                <label>
                  ISBN
                  <input name="isbn" />
                </label>
                <label>
                  Format
                  <input name="format" placeholder="Paperback, digital…" />
                </label>
              </div>
            </>
          )}
        </>
      )}
      {prior && !finish && prior.status !== 'Finished' && (
        <label>
          Journey status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Journey['status'])}
          >
            <option>Reading</option>
            <option>Paused</option>
            <option>Set aside</option>
            <option>Did not finish</option>
            <option>Finished</option>
          </select>
        </label>
      )}
      {!done && status !== 'Reading' && (
        <label>
          Reason (optional)
          <input name="reason" defaultValue={prior?.reason} />
        </label>
      )}
      {done && (
        <>
          <div className="lib-form-row">
            <label>
              Completion date
              <input
                name="completed"
                type="date"
                required
                min={prior?.start}
                max={today}
                defaultValue={prior?.completed ?? today}
              />
            </label>
            <label>
              Journey rating / 10
              <input
                type="number"
                min={0}
                max={10}
                step="any"
                name="rating"
                defaultValue={prior?.rating}
              />
            </label>
          </div>
          <label>
            Reflection (optional)
            <textarea
              name="reflection"
              defaultValue={prior?.reflection}
              placeholder="What surprised you or changed your thinking?"
            />
          </label>
          <label>
            Biggest takeaway
            <input name="takeaway" defaultValue={prior?.takeaway} />
          </label>
          <label>
            Read again?
            <select name="reread" defaultValue={prior?.reread ?? ''}>
              <option value="">Undecided</option>
              <option>Yes</option>
              <option>Maybe</option>
              <option>No</option>
            </select>
          </label>
        </>
      )}
      <label>
        Reading intention
        <input name="intention" defaultValue={prior?.intention} />
      </label>
      <label>
        Linked arc
        <select name="arc" defaultValue={prior?.arcId ?? ''}>
          <option value="">Outside any arc</option>
          {arcs.map((a) => (
            <option value={a.id} key={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
    </Editor>
  )
}
