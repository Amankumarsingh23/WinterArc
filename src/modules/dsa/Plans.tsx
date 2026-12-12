import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import type { Row } from '../../core/database'
import { platforms, timeStatuses } from '../../core/practice-schema'
import {
  Area,
  Check,
  Choice,
  Form,
  Input,
  Pager,
  Picker,
  dsaRoot,
  lines,
  num,
  opt,
  selected,
  stamp,
  val,
  type World,
} from '../../core/practice-ui'
import { newId } from '../../core/identity'
import { exactLocalTime, localInput } from '../vitality/metrics'
import { saveContest, savePattern, saveRoadmap } from './repository'

const names = {
  patterns: ['Pattern Atlas', 'patterns', 'Add pattern'],
  practiceRoadmaps: ['Practice Roadmaps', 'roadmaps', 'Create roadmap'],
  practiceContests: ['Contest Arena', 'contests', 'Record contest'],
} as const
type Kind = keyof typeof names
const destination = (kind: Kind) => dsaRoot + '/' + names[kind][1]
const patternStarters = [
  'Arrays and hashing',
  'Two pointers and sliding window',
  'Binary search',
  'Recursion and backtracking',
  'Trees',
  'Graphs',
  'Dynamic programming',
  'Greedy algorithms',
  'Heaps',
  'Disjoint set union',
  'Segment trees and Fenwick trees',
  'Strings',
  'Mathematics and number theory',
]
function List({ db, kind }: World & { kind: Kind }) {
  const [page, set] = useState(0)
  const data = useLiveQuery(
    () =>
      db
        .rows(kind)
        .orderBy(
          kind === 'practiceContests'
            ? 'start'
            : kind === 'patterns'
              ? 'title'
              : 'updated',
        )
        .reverse()
        .offset(page * 24)
        .limit(25)
        .toArray(),
    [db, kind, page],
    [],
  )
  return (
    <>
      <h1>{names[kind][0]}</h1>
      <Link to={destination(kind) + '/new'}>{names[kind][2]}</Link>
      {kind === 'patterns' && (
        <details>
          <summary>Editable starter patterns</summary>
          <Form
            label="Add starter patterns"
            action={async () => {
              await db.transaction('rw', db.rows('patterns'), async () => {
                const existing = new Set(
                  await db.rows('patterns').orderBy('title').keys(),
                )
                await db
                  .rows('patterns')
                  .bulkAdd(
                    patternStarters
                      .filter((title) => !existing.has(title))
                      .map((title) => ({ ...stamp(), title, conceptIds: [] })),
                  )
              })
            }}
          >
            <p>{patternStarters.join(' · ')}</p>
          </Form>
        </details>
      )}
      <ul className="pw-list">
        {data.slice(0, 24).map((row) => (
          <li key={row.id}>
            <Link to={destination(kind) + '/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>
            {'state' in row && (
              <small>
                {row.state} · {row.items.filter((item) => item.done).length}/
                {row.items.length} complete
              </small>
            )}
            {'start' in row && (
              <small>
                {new Intl.DateTimeFormat(undefined, {
                  timeZone: row.zone,
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(row.start))}{' '}
                · {row.platform} · {row.status}
              </small>
            )}
          </li>
        ))}
      </ul>
      <Pager page={page} set={set} more={data.length > 24} />
    </>
  )
}

function Pattern({ db }: World) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('patterns').get(id) : undefined),
    [db, id],
  )
  const patterns = useLiveQuery(
    () => db.rows('patterns').orderBy('title').toArray(),
    [db],
    [],
  )
  const concepts = useLiveQuery(
    async () => (row ? db.rows('skills').bulkGet(row.conceptIds) : []),
    [db, row],
    [],
  )
  const progress = useLiveQuery(async () => {
    if (!id) return null
    const problems = await db
      .rows('problems')
      .where('patternIds')
      .equals(id)
      .primaryKeys()
    const solved = !problems.length
      ? []
      : await db
          .rows('attempts')
          .where('problemId')
          .anyOf(problems)
          .filter((row) => row.outcome === 'Solved')
          .toArray()
    return {
      problems: problems.length,
      solved: new Set(solved.map((row) => row.problemId)).size,
    }
  }, [db, id])
  if (id !== 'new' && !row) return <h1>Pattern</h1>
  return (
    <>
      <h1>{row?.title ?? 'Add pattern'}</h1>
      {row && (
        <>
          <p>
            {progress?.solved ?? 0} solved in {progress?.problems ?? 0}{' '}
            catalogue problems.
          </p>
          <Link
            to={dsaRoot + '/problems?pattern=' + encodeURIComponent(row.id)}
          >
            View pattern problems
          </Link>
          <ul className="pw-list">
            {patterns
              .filter((item) => item.parent === row.id)
              .map((item) => (
                <li key={item.id}>
                  <Link
                    to={
                      destination('patterns') +
                      '/' +
                      encodeURIComponent(item.id)
                    }
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            {concepts.map(
              (item) =>
                item && (
                  <li key={item.id}>
                    <Link
                      to={
                        '/atlas/skills/concepts/' + encodeURIComponent(item.id)
                      }
                    >
                      {item.name}
                    </Link>
                  </li>
                ),
            )}
          </ul>
        </>
      )}
      <Form
        key={id}
        label="Save pattern"
        action={async (f) => {
          const updated = {
            ...stamp(row),
            title: val(f, 'title'),
            parent: opt(f, 'parent'),
            description: opt(f, 'description'),
            conceptIds: selected(f, 'conceptIds'),
          }
          await savePattern(db, updated)
          navigate(
            destination('patterns') + '/' + encodeURIComponent(updated.id),
          )
        }}
      >
        <Input name="title" label="Pattern name" value={row?.title} required />
        <Choice
          name="parent"
          label="Parent pattern"
          key={patterns.length}
          options={[
            { id: '', label: 'None' },
            ...patterns
              .filter((item) => item.id !== id)
              .map((item) => ({ id: item.id, label: item.title })),
          ]}
          value={row?.parent ?? ''}
        />
        <Area
          name="description"
          label="Description and recognition cues"
          value={row?.description}
        />
        <Picker
          db={db}
          table="skills"
          name="conceptIds"
          label="Skill Universe concepts"
          initial={row?.conceptIds}
        />
      </Form>
    </>
  )
}

type Checkpoint = Row<'practiceRoadmaps'>['items'][number]
function RoadmapForm({ db, row }: World & { row?: Row<'practiceRoadmaps'> }) {
  const navigate = useNavigate()
  const [items, set] = useState<Checkpoint[]>(row?.items ?? [])
  const [bulk, type] = useState('')
  const [preview, show] = useState<string[]>([])
  function move(index: number, by: number) {
    const copy = [...items]
    const [item] = copy.splice(index, 1)
    copy.splice(index + by, 0, item)
    set(copy)
  }
  return (
    <Form
      label="Save roadmap"
      action={async (f) => {
        const updated: Row<'practiceRoadmaps'> = {
          ...stamp(row),
          title: val(f, 'title'),
          objective: opt(f, 'objective'),
          reflection: opt(f, 'reflection'),
          state: val(f, 'state') as Row<'practiceRoadmaps'>['state'],
          expeditionId: selected(f, 'expedition')[0],
          items: items.map((item) => ({
            id: item.id,
            title: val(f, 'title-' + item.id),
            section: opt(f, 'section-' + item.id),
            problemId: selected(f, 'problem-' + item.id)[0],
            patternId: selected(f, 'pattern-' + item.id)[0],
            done: f.has('done-' + item.id),
          })),
        }
        await saveRoadmap(db, updated)
        navigate(
          destination('practiceRoadmaps') +
            '/' +
            encodeURIComponent(updated.id),
        )
      }}
    >
      <Input name="title" label="Roadmap title" value={row?.title} required />
      <Choice
        name="state"
        label="Roadmap state"
        value={row?.state}
        options={timeStatuses}
      />
      <Area name="objective" label="Objective" value={row?.objective} />
      <Picker
        db={db}
        table="expeditions"
        name="expedition"
        label="Skill Universe expedition"
        single
        initial={row?.expeditionId ? [row.expeditionId] : []}
      />
      <fieldset>
        <legend>Ordered checkpoints</legend>
        {items.map((item, index) => (
          <fieldset key={item.id}>
            <legend>Checkpoint {index + 1}</legend>
            <Input
              name={'title-' + item.id}
              label="Checkpoint title"
              value={item.title}
              required
            />
            <Input
              name={'section-' + item.id}
              label="Section"
              value={item.section}
            />
            <Picker
              db={db}
              table="problems"
              name={'problem-' + item.id}
              label="Problem"
              single
              initial={item.problemId ? [item.problemId] : []}
            />
            <Picker
              db={db}
              table="patterns"
              name={'pattern-' + item.id}
              label="Pattern"
              single
              initial={item.patternId ? [item.patternId] : []}
            />
            <Check
              name={'done-' + item.id}
              label="Complete checkpoint"
              value={item.done}
            />
            <div className="pw-actions">
              <button
                type="button"
                disabled={!index}
                onClick={() => move(index, -1)}
              >
                Move up
              </button>
              <button
                type="button"
                disabled={index === items.length - 1}
                onClick={() => move(index, 1)}
              >
                Move down
              </button>
              <button
                type="button"
                onClick={() =>
                  set(items.filter((other) => other.id !== item.id))
                }
              >
                Remove checkpoint
              </button>
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={items.length >= 250}
          onClick={() =>
            set([...items, { id: newId(), title: '', done: false }])
          }
        >
          Add checkpoint
        </button>
        <details>
          <summary>Bulk checkpoint entry</summary>
          <label>
            One checkpoint per line
            <textarea
              value={bulk}
              onChange={(e) => {
                type(e.target.value)
                show([])
              }}
            />
          </label>
          <button type="button" onClick={() => show(lines(bulk))}>
            Preview checkpoints
          </button>
          {!!preview.length && (
            <>
              <ol>
                {preview.map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ol>
              <button
                type="button"
                disabled={
                  items.length + preview.length > 250 ||
                  preview.some((item) => item.length > 160)
                }
                onClick={() => {
                  set([
                    ...items,
                    ...preview.map((title) => ({
                      id: newId(),
                      title,
                      done: false,
                    })),
                  ])
                  type('')
                  show([])
                }}
              >
                Use checkpoints
              </button>
            </>
          )}
        </details>
      </fieldset>
      <Area
        name="reflection"
        label="Private roadmap reflection"
        value={row?.reflection}
      />
    </Form>
  )
}
function Roadmap(props: World) {
  const { id } = useParams()
  const row = useLiveQuery(
    () =>
      id && id !== 'new'
        ? props.db.rows('practiceRoadmaps').get(id)
        : undefined,
    [props.db, id],
  )
  if (id !== 'new' && !row) return <h1>Practice roadmap</h1>
  return (
    <>
      <h1>{row?.title ?? 'Create roadmap'}</h1>
      {row && (
        <>
          <p>
            {row.items.filter((item) => item.done).length} / {row.items.length}{' '}
            completed
          </p>
          <Link
            to={dsaRoot + '/attempt/new?roadmap=' + encodeURIComponent(row.id)}
          >
            Log roadmap practice
          </Link>
        </>
      )}
      <RoadmapForm key={id} {...props} row={row} />
    </>
  )
}

function exportContest(row: Row<'practiceContests'>) {
  const date = (value: string) =>
    value.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Atlas//Workshop//EN',
    'BEGIN:VEVENT',
    'UID:' + row.id + '@atlas.local',
    'DTSTAMP:' + date(new Date().toISOString()),
    'DTSTART:' + date(row.start),
    'SUMMARY:Programming contest',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'atlas-contest.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function Contest({ db }: World) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () =>
      id && id !== 'new' ? db.rows('practiceContests').get(id) : undefined,
    [db, id],
  )
  const names = useLiveQuery(
    async () => (row ? db.rows('problems').bulkGet(row.upsolve) : []),
    [db, row],
    [],
  )
  if (id !== 'new' && !row) return <h1>Contest</h1>
  return (
    <>
      <h1>{row?.title ?? 'Record contest'}</h1>
      {row && (
        <div className="pw-actions">
          <button onClick={() => exportContest(row)}>
            Download contest calendar event
          </button>
          <Link
            to={dsaRoot + '/attempt/new?contest=' + encodeURIComponent(row.id)}
          >
            Log contest attempt
          </Link>
        </div>
      )}
      {names.length > 0 && (
        <section>
          <h2>Upsolving queue</h2>
          <ul className="pw-list">
            {names.map(
              (item) =>
                item && (
                  <li key={item.id}>
                    <Link
                      to={
                        dsaRoot +
                        '/attempt/new?contest=' +
                        encodeURIComponent(row!.id) +
                        '&problem=' +
                        encodeURIComponent(item.id)
                      }
                    >
                      {item.title}
                    </Link>
                  </li>
                ),
            )}
          </ul>
        </section>
      )}
      <Form
        key={id}
        label="Save contest"
        action={async (f) => {
          const input = val(f, 'start')
          const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
          const prior =
            row && localInput(new Date(row.start)) === input && !f.has('later')
          const updated: Row<'practiceContests'> = {
            ...stamp(row),
            title: val(f, 'title'),
            start: prior
              ? row.start
              : exactLocalTime(input, f.has('later') ? 'later' : 'earlier'),
            zone: prior ? row.zone : zone,
            platform: val(f, 'platform') as Row<'practiceContests'>['platform'],
            externalId: opt(f, 'external'),
            status: val(f, 'status') as Row<'practiceContests'>['status'],
            rank: num(f, 'rank'),
            before: num(f, 'before'),
            after: num(f, 'after'),
            attempted: selected(f, 'attempted'),
            solved: selected(f, 'solved'),
            upsolve: selected(f, 'upsolve'),
            reflection: opt(f, 'reflection'),
            source: row?.source ?? 'manual',
          }
          await saveContest(db, updated)
          navigate(
            destination('practiceContests') +
              '/' +
              encodeURIComponent(updated.id),
          )
        }}
      >
        <Input name="title" label="Contest title" value={row?.title} required />
        <div className="pw-grid">
          <Input
            name="start"
            label="Contest time in this device’s time zone"
            type="datetime-local"
            value={row ? localInput(new Date(row.start)) : undefined}
            required
          />
          <Choice
            name="status"
            label="Participation"
            value={row?.status}
            options={['Upcoming', 'Participated', 'Skipped']}
          />
          <Choice
            name="platform"
            label="Platform"
            value={row?.platform ?? 'Custom'}
            options={platforms}
          />
          <Input
            name="external"
            label="Platform contest identifier"
            value={row?.externalId}
          />
          <Input name="rank" label="Rank" type="number" value={row?.rank} />
          <Input
            name="before"
            label="Rating before"
            type="number"
            value={row?.before}
          />
          <Input
            name="after"
            label="Rating after"
            type="number"
            value={row?.after}
          />
        </div>
        <Check
          name="later"
          label="Use the later occurrence during a repeated clock hour"
        />
        <Picker
          db={db}
          table="problems"
          name="attempted"
          label="Attempted problems"
          initial={row?.attempted}
        />
        <Picker
          db={db}
          table="problems"
          name="solved"
          label="Solved problems"
          initial={row?.solved}
        />
        <Picker
          db={db}
          table="problems"
          name="upsolve"
          label="Upsolving queue"
          initial={row?.upsolve}
        />
        <Area
          name="reflection"
          label="Private contest reflection"
          value={row?.reflection}
        />
      </Form>
    </>
  )
}
export default function Plans(props: World & { kind: Kind }) {
  return (
    <Routes>
      <Route index element={<List {...props} />} />
      <Route
        path=":id"
        element={
          props.kind === 'patterns' ? (
            <Pattern {...props} />
          ) : props.kind === 'practiceRoadmaps' ? (
            <Roadmap {...props} />
          ) : (
            <Contest {...props} />
          )
        }
      />
    </Routes>
  )
}
