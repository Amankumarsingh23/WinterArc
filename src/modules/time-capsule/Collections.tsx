import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Row } from '../../core/database'
import { schemas } from '../../core/database'
import { delivery } from '../../core/envelope'
import { newId, stampRow } from '../../core/identity'
import { changeBox } from './repository'
import {
  Area,
  Choice,
  Form,
  Input,
  LinkedPhoto,
  letterUrl,
  optional,
  root,
  val,
  type Context,
} from './ui'

const kinds = [
  'letter',
  'photo',
  'reflection',
  'date',
  'milestone',
  'quote',
  'song',
] as const
const templates = [
  ['matters', 'What matters most to me right now?'],
  ['anticipation', 'What am I looking forward to?'],
  ['thinking', 'What has changed about my thinking?'],
  ['pride', 'What am I proud of?'],
  ['uncertainty', 'What am I uncertain about?'],
  ['influence', 'Who has influenced me?'],
  ['good-life', 'What does a good life mean to me?'],
  ['remember', 'What would I like my future self to remember?'],
] as const

export function Collections({
  db,
  room,
}: Context & { room: 'capsuleBoxes' | 'predictions' | 'interviews' }) {
  const [page, set] = useState(0)
  const items = useLiveQuery(
    () =>
      db
        .rows(room)
        .orderBy(room === 'interviews' ? 'date' : 'created')
        .reverse()
        .offset(page * 18)
        .limit(19)
        .toArray(),
    [db, room, page],
    [],
  )
  const path = room === 'capsuleBoxes' ? 'boxes' : room
  const title =
    room === 'capsuleBoxes'
      ? 'Memory Boxes'
      : room === 'predictions'
        ? 'Predictions and Promises'
        : 'Annual Life Interview'
  return (
    <>
      <h1>{title}</h1>
      <Link to={root + '/' + path + '/new'}>
        {room === 'capsuleBoxes'
          ? 'Create a Memory Box'
          : room === 'predictions'
            ? 'Record a prediction'
            : 'Start annual interview'}
      </Link>
      <ul className="tc-list">
        {items.slice(0, 18).map((row) => (
          <li key={row.id}>
            <Link to={root + '/' + path + '/' + encodeURIComponent(row.id)}>
              {'title' in row ? row.title : row.date + ' · ' + row.kind}
            </Link>
            {'sealed' in row && (
              <small>
                {row.opened ? 'Opened' : row.sealed ? 'Sealed' : 'Draft'}
              </small>
            )}
          </li>
        ))}
      </ul>
      <div className="tc-actions">
        <button disabled={!page} onClick={() => set(page - 1)}>
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button disabled={items.length <= 18} onClick={() => set(page + 1)}>
          Next
        </button>
      </div>
    </>
  )
}

type Item = Row<'capsuleBoxes'>['items'][number]
function BoxItems({ db, initial }: { db: Context['db']; initial: Item[] }) {
  const [items, set] = useState(initial)
  const [kind, choose] = useState<Item['kind']>('letter')
  const [input, change] = useState('')
  const [page, setPage] = useState(0)
  const records = useLiveQuery(
    async () => {
      if (kind === 'letter')
        return (
          await db.envelopes
            .orderBy('updated')
            .reverse()
            .offset(page * 18)
            .limit(19)
            .toArray()
        ).map((row) => ({ id: row.id, label: row.title || 'Draft' }))
      if (kind === 'photo')
        return (
          await db
            .rows('memories')
            .orderBy('date')
            .reverse()
            .offset(page * 18)
            .limit(19)
            .toArray()
        ).map((row) => ({ id: row.id, label: row.caption || row.date }))
      return []
    },
    [db, kind, page],
    [],
  )
  const select = kind === 'letter' || kind === 'photo'
  return (
    <fieldset>
      <legend>Enclosures</legend>
      <ul className="tc-list">
        {items.map((item, index) => (
          <li key={index}>
            <input type="hidden" name="item" value={JSON.stringify(item)} />
            <BoxItem db={db} item={item} />
            <button
              type="button"
              onClick={() => set(items.filter((_, i) => i !== index))}
            >
              Remove item
            </button>
          </li>
        ))}
      </ul>
      <label>
        Item type
        <select
          value={kind}
          onChange={(e) => {
            choose(e.target.value as Item['kind'])
            change('')
            setPage(0)
          }}
        >
          {kinds.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      {select ? (
        <label>
          Choose record
          <select value={input} onChange={(e) => change(e.target.value)}>
            <option value="">Choose an item</option>
            {records.slice(0, 18).map((row) => (
              <option key={row.id} value={row.id}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Item content
          <textarea value={input} onChange={(e) => change(e.target.value)} />
        </label>
      )}
      {select && (
        <div className="tc-actions">
          <button
            type="button"
            disabled={!page}
            onClick={() => {
              setPage(page - 1)
              change('')
            }}
          >
            Previous records
          </button>
          <button
            type="button"
            disabled={records.length <= 18}
            onClick={() => {
              setPage(page + 1)
              change('')
            }}
          >
            More records
          </button>
        </div>
      )}
      <button
        type="button"
        disabled={!input.trim() || items.length >= 100}
        onClick={() => {
          set([...items, { kind, value: input.trim() }])
          change('')
        }}
      >
        Add item
      </button>
    </fieldset>
  )
}

function BoxItem({ db, item }: { db: Context['db']; item: Item }) {
  const letter = useLiveQuery(
    () => (item.kind === 'letter' ? db.envelopes.get(item.value) : undefined),
    [db, item],
  )
  if (item.kind === 'letter')
    return letter ? (
      <Link to={letterUrl(letter.id)}>{letter.title || 'Letter draft'}</Link>
    ) : (
      <span>Letter unavailable</span>
    )
  if (item.kind === 'photo') return <LinkedPhoto db={db} id={item.value} />
  if (item.kind === 'song' && /^https?:\/\//i.test(item.value))
    return (
      <a href={item.value} rel="noreferrer" target="_blank">
        Open song or playlist
      </a>
    )
  return <p className="tc-body">{item.value}</p>
}

export function BoxView({ db, today }: Context) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('capsuleBoxes').get(id) : undefined),
    [db, id],
  )
  if (id !== 'new' && !row) return <h1>Memory Box</h1>
  const stage = row && delivery(row, today)
  return (
    <>
      <h1>{row?.title ?? 'Create a Memory Box'}</h1>
      <p>
        Photographs and letters keep their own records. Sealing a box hides its
        contents here. It does not change their visibility elsewhere or encrypt
        them.
      </p>
      {!row?.sealed ? (
        <Form
          key={id}
          action={async (f) => {
            const next = schemas.capsuleBoxes.parse({
              ...stampRow(row?.id, row?.created),
              title: val(f, 'title'),
              introduction: val(f, 'intro'),
              opening: optional(f, 'opening'),
              condition: optional(f, 'condition'),
              items: f.getAll('item').map((value) => JSON.parse(String(value))),
            })
            await db.transaction('rw', db.rows('capsuleBoxes'), async () => {
              const latest = await db.rows('capsuleBoxes').get(next.id)
              if (latest?.sealed || latest?.updated !== row?.updated)
                throw Error('This box changed in another tab.')
              await db.rows('capsuleBoxes').put(next)
            })
            navigate(root + '/boxes/' + encodeURIComponent(next.id))
          }}
          label="Save Memory Box"
        >
          <Input name="title" label="Box title" value={row?.title} required />
          <Area name="intro" label="Introduction" value={row?.introduction} />
          <Input
            name="opening"
            label="Intended opening date"
            type="date"
            value={row?.opening}
          />
          <Input name="condition" label="Open when" value={row?.condition} />
          <BoxItems db={db} initial={row?.items ?? []} />
        </Form>
      ) : (
        <p>
          {stage} · {row.opening ?? 'Open When'}
        </p>
      )}
      {row && !row.sealed && (
        <Form
          label="Seal Memory Box"
          action={() => changeBox(db, row, 'seal', today)}
        >
          <label className="tc-check">
            <input required type="checkbox" /> Confirm sealing this box
          </label>
        </Form>
      )}
      {row && stage === 'Ready to open' && (
        <Form
          label="Open Memory Box"
          action={(f) => changeBox(db, row, 'open', today, f.has('ready'))}
        >
          <label className="tc-check">
            <input name="ready" required type="checkbox" />{' '}
            {row.condition
              ? 'Confirm the opening condition · ' + row.condition
              : 'Open this box now'}
          </label>
        </Form>
      )}
      {row?.opened && (
        <section>
          <p className="tc-body">{row.introduction}</p>
          <ul className="tc-list">
            {row.items.map((item, index) => (
              <li key={index}>
                <BoxItem db={db} item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export function Prediction({ db, today }: Context) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('predictions').get(id) : undefined),
    [db, id],
  )
  if (id !== 'new' && !row) return <h1>Prediction</h1>
  return (
    <>
      <h1>{row?.title ?? 'Record a prediction or promise'}</h1>
      {row ? (
        <>
          <p>
            Written {row.written} · Review {row.review}
          </p>
          <article className="tc-paper tc-body">{row.answer}</article>
          {row.review <= today ? (
            <Form
              label="Save outcome"
              action={async (f) => {
                await db.rows('predictions').update(row.id, {
                  outcome: val(f, 'outcome'),
                  reflection: val(f, 'reflection'),
                  updated: new Date().toISOString(),
                })
              }}
            >
              <Area name="outcome" label="What happened" value={row.outcome} />
              <Area
                name="reflection"
                label="What do you make of it now?"
                value={row.reflection}
              />
            </Form>
          ) : (
            <p>Return on your review date to add an outcome.</p>
          )}
        </>
      ) : (
        <Form
          label="Keep prediction"
          action={async (f) => {
            const next = schemas.predictions.parse({
              ...stampRow(),
              title: val(f, 'title'),
              answer: val(f, 'answer'),
              written: val(f, 'written'),
              review: val(f, 'review'),
            })
            await db.rows('predictions').add(next)
            navigate(root + '/predictions/' + encodeURIComponent(next.id))
          }}
        >
          <Input name="title" label="Question or prediction" required />
          <Area name="answer" label="Original answer" required />
          <Input
            name="written"
            label="Writing date"
            type="date"
            value={today}
            required
          />
          <Input name="review" label="Review date" type="date" required />
        </Form>
      )}
    </>
  )
}

type Question = { id: string; question: string }
function Questionnaire({ initial }: { initial: Question[] }) {
  const [questions, set] = useState(initial)
  return (
    <fieldset>
      <legend>Questions</legend>
      {questions.map(({ id, question }, index) => (
        <fieldset key={id}>
          <legend>Question {index + 1}</legend>
          <input type="hidden" name="questionId" value={id} />
          <Input
            name={'question-' + id}
            label="Question wording"
            value={question}
            required
          />
          <Area name={'answer-' + id} label="Your answer, optional" />
          <button
            type="button"
            onClick={() => set(questions.filter((item) => item.id !== id))}
          >
            Skip question
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        disabled={questions.length >= 60}
        onClick={() => set([...questions, { id: newId(), question: '' }])}
      >
        Add question
      </button>
    </fieldset>
  )
}

export function Interview({ db, today }: Context) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [compareId, choose] = useState('')
  const data = useLiveQuery(async () => {
    const row =
      id && id !== 'new' ? await db.rows('interviews').get(id) : undefined
    const previous = await db
      .rows('interviews')
      .orderBy('date')
      .reverse()
      .limit(40)
      .toArray()
    const compare = compareId
      ? await db.rows('interviews').get(compareId)
      : undefined
    return { row, previous, compare }
  }, [db, id, compareId])
  if (!data) return <h1>Annual Life Interview</h1>
  const { row, previous, compare } = data
  if (row)
    return (
      <>
        <h1>Interview · {row.date}</h1>
        <div className="tc-actions tc-no-print">
          <label>
            Compare with
            <select value={compareId} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose an earlier interview</option>
              {previous
                .filter((item) => item.id !== row.id)
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.date} · {item.kind}
                  </option>
                ))}
            </select>
          </label>
          <Link to={root + '/print?interview=' + encodeURIComponent(row.id)}>
            Prepare interview print
          </Link>
        </div>
        {row.answers.map((item) => {
          const earlier = compare?.answers.find(
            (answer) => answer.id === item.id,
          )
          return (
            <section key={item.id}>
              <h2>{item.question}</h2>
              <p className="tc-body">{item.answer || 'Skipped'}</p>
              {earlier && (
                <blockquote>
                  <strong>
                    {compare?.date} · {earlier.question}
                  </strong>
                  <p className="tc-body">{earlier.answer || 'Skipped'}</p>
                </blockquote>
              )}
            </section>
          )
        })}
      </>
    )
  if (id !== 'new') return <h1>Interview unavailable</h1>
  const previousQuestions = previous[0]?.answers.map(({ id, question }) => ({
    id,
    question,
  }))
  return (
    <>
      <h1>Start annual interview</h1>
      <Form
        label="Keep interview"
        action={async (f) => {
          const next = schemas.interviews.parse({
            ...stampRow(),
            date: val(f, 'date'),
            kind: val(f, 'kind'),
            answers: f
              .getAll('questionId')
              .map(String)
              .map((id) => ({
                id,
                question: val(f, 'question-' + id),
                answer: val(f, 'answer-' + id),
              })),
          })
          await db.rows('interviews').add(next)
          navigate(root + '/interviews/' + encodeURIComponent(next.id))
        }}
      >
        <Input
          name="date"
          label="Interview date"
          type="date"
          value={today}
          required
        />
        <Choice
          name="kind"
          label="Interview type"
          options={['Annual', 'Birthday', 'Personal']}
        />
        <Questionnaire
          initial={
            previousQuestions ??
            templates.map(([id, question]) => ({ id, question }))
          }
        />
      </Form>
    </>
  )
}
