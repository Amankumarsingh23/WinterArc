import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import type { Row } from '../../core/database'
import { shift } from '../../core/dates'
import { saveRevision } from './repository'
import {
  Area,
  Choice,
  ConceptPicker,
  Form,
  Input,
  Pager,
  conceptIds,
  conceptUrl,
  optional,
  root,
  stamp,
  usePage,
  val,
  type Context,
} from './ui'
import { liveParams } from '../../core/live-params'

export default function Revision({ db, today }: Context) {
  const [params, setParams] = useSearchParams()
  const concept = params.get('concept')
  const [page] = usePage()
  const records = useLiveQuery(
    async () => {
      const rows = await db
        .rows('revisions')
        .filter((row) => !row.dismissed)
        .offset(page * 24)
        .limit(25)
        .toArray()
      const concepts = await db
        .rows('skills')
        .bulkGet(rows.map((row) => row.conceptId))
      return rows.map((row, index) => ({
        row,
        name: concepts[index]?.name ?? 'Concept',
      }))
    },
    [db, page],
    [],
  )
  const focused = useLiveQuery(
    async () =>
      concept ? db.rows('skills').get(concept) : Promise.resolve(null),
    [db, concept],
  )
  const current = useLiveQuery(
    async () =>
      concept
        ? db.rows('revisions').where('conceptId').equals(concept).first()
        : Promise.resolve(null),
    [db, concept],
  )
  const history = useLiveQuery(
    async () =>
      concept
        ? await db
            .rows('skillReviews')
            .where('[conceptId+date]')
            .between([concept, ''], [concept, '\uffff'], true, true)
            .reverse()
            .limit(24)
            .toArray()
        : [],
    [db, concept],
    [],
  )
  return (
    <>
      <h1>Revision Room</h1>
      <p>Set a date, or leave a concept marked for practice.</p>
      <ul className="sku-list">
        {records.slice(0, 24).map(({ row, name }) => (
          <li key={row.id}>
            <Link
              to={
                root + '/revision?concept=' + encodeURIComponent(row.conceptId)
              }
            >
              {name}
            </Link>
            <small>
              {row.due ?? 'Unscheduled'}
              {row.practice ? ' Â· Further practice' : ''}
            </small>
          </li>
        ))}
      </ul>
      <Pager
        page={page}
        more={records.length > 24}
        set={(value) => {
          const next = liveParams()
          next.set('page', String(value))
          setParams(next)
        }}
      />
      <Form
        key={(concept ?? 'new') + (current?.updated ?? '')}
        label="Save revision plan"
        save={async (f) => {
          const id = conceptIds(f)[0]
          if (!id) throw Error('Select a concept for revision.')
          await saveRevision(db, {
            ...stamp(current ?? undefined),
            conceptId: id,
            due: optional(f, 'due'),
            question: val(f, 'question'),
            answer: val(f, 'answer'),
            practice: f.has('practice'),
            dismissed: false,
          })
          setParams({ concept: id })
        }}
      >
        {focused ? (
          <>
            <input type="hidden" name="conceptIds" value={focused.id} />
            <Link to={conceptUrl(focused.id)}>{focused.name}</Link>
            <Link to={root + '/revision'}>Choose another concept</Link>
          </>
        ) : (
          <ConceptPicker
            db={db}
            name="conceptIds"
            label="Revision concept"
            single
          />
        )}
        <Input
          name="due"
          label="Review date"
          type="date"
          value={current?.due}
        />
        <Area name="question" label="Recall prompt" value={current?.question} />
        <Area name="answer" label="Your answer" value={current?.answer} />
        <label className="sku-check">
          <input
            type="checkbox"
            name="practice"
            defaultChecked={current?.practice}
          />{' '}
          Mark for further practice
        </label>
      </Form>
      {current && (
        <section>
          <h2>Active recall</h2>
          <p className="sku-text">
            {current.question || 'Explain the concept in your own words.'}
          </p>
          {current.answer && (
            <details>
              <summary>Reveal your answer</summary>
              <p className="sku-text">{current.answer}</p>
            </details>
          )}
          <Form
            label="Record review"
            save={async (f) => {
              const difficulty = optional(
                f,
                'difficulty',
              ) as Row<'skillReviews'>['difficulty']
              await saveRevision(
                db,
                {
                  ...current,
                  ...stamp(current),
                  due: optional(f, 'next'),
                  practice: difficulty === 'Further practice',
                },
                {
                  ...stamp(),
                  conceptId: current.conceptId,
                  date: val(f, 'reviewed'),
                  difficulty,
                },
              )
            }}
          >
            <Input
              name="reviewed"
              label="Reviewed on"
              type="date"
              value={today}
              required
            />
            <Choice
              name="difficulty"
              label="Recall difficulty"
              options={['Easy recall', 'Some effort', 'Further practice']}
              empty="Unspecified"
            />
            <Input name="next" label="Optional next review" type="date" />
          </Form>
          <div className="sku-grid">
            <Form
              label="Snooze 7 days"
              save={async () =>
                saveRevision(db, {
                  ...current,
                  ...stamp(current),
                  due: shift(
                    current.due && current.due > today ? current.due : today,
                    7,
                  ),
                  dismissed: false,
                })
              }
            >
              <span>Move the review date forward.</span>
            </Form>
            <Form
              label="Dismiss reminder"
              save={async () =>
                saveRevision(db, {
                  ...current,
                  ...stamp(current),
                  dismissed: true,
                })
              }
            >
              <span>Keep the review history.</span>
            </Form>
          </div>
          <h2>Review history</h2>
          <ul className="sku-list">
            {history.map((item) => (
              <li key={item.id}>
                {item.date} Â· {item.difficulty ?? 'Reviewed'}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
