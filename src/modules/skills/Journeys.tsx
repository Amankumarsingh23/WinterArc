import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import type { Row } from '../../core/database'
import { evidenceKinds } from '../../core/skill-schema'
import {
  removeSession,
  saveEvidence,
  saveExpedition,
  saveSession,
} from './repository'
import {
  Area,
  Choice,
  ConceptPicker,
  Form,
  Input,
  Pager,
  Resource,
  Resources,
  conceptIds,
  conceptUrl,
  lines,
  optional,
  references,
  root,
  stamp,
  usePage,
  val,
  type Context,
} from './ui'
import { liveParams } from '../../core/live-params'

export function Chronicle({
  db,
  journal = false,
}: Context & { journal?: boolean }) {
  const [page] = usePage()
  const [params, setParams] = useSearchParams()
  const arc = params.get('arc') ?? ''
  const arcs = useLiveQuery(
    () => db.rows('arcs').orderBy('start').reverse().toArray(),
    [db],
    [],
  )
  const data = useLiveQuery(
    async () => {
      const source = arc
        ? db
            .rows('learning')
            .where('[arcId+date]')
            .between([arc, ''], [arc, '\uffff'], true, true)
        : journal
          ? db
              .rows('learning')
              .where('[kind+date]')
              .between(['session', ''], ['session', '\uffff'], true, true)
          : db.rows('learning').orderBy('date')
      const rows = await source
        .reverse()
        .filter((row) => !journal || row.kind === 'session')
        .offset(page * 24)
        .limit(25)
        .toArray()
      const ids = [
        ...new Set(rows.flatMap((row) => row.conceptIds ?? [row.skillId])),
      ]
      const concepts = await db.rows('skills').bulkGet(ids)
      return {
        rows,
        names: new Map(
          concepts.flatMap((row) => (row ? [[row.id, row.name]] : [])),
        ),
      }
    },
    [db, page, journal, arc],
    { rows: [], names: new Map<string, string>() },
  )
  return (
    <>
      <h1>{journal ? 'Learning Journal' : 'Intellectual Chronicle'}</h1>
      <Link to={root + '/journal/new'}>Log learning</Link>
      <label>
        Filter by historical arc
        <select
          value={arc}
          onChange={(e) => {
            setParams(e.target.value ? { arc: e.target.value } : {})
          }}
        >
          <option value="">All learning</option>
          {arcs.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      {!data.rows.length && <p>No learning records on this page.</p>}
      <ul className="sku-list">
        {data.rows.slice(0, 24).map((row) => (
          <li key={row.id}>
            <time>{row.date}</time>
            <div className="sku-actions">
              {(row.conceptIds ?? [row.skillId]).map((id) => (
                <Link key={id} to={conceptUrl(id)}>
                  {data.names.get(id) ?? 'Concept'}
                </Link>
              ))}
            </div>
            <p>
              {row.kind === 'session'
                ? [
                    row.method ?? 'Learning session',
                    row.minutes ? row.minutes + ' min' : 'Duration unspecified',
                    arcs.find((arc) => arc.id === row.arcId)?.name ??
                      'Lifetime',
                  ].join(' · ')
                : row.from && row.to
                  ? row.from + ' → ' + row.to
                  : 'Historical assessment · ' + row.status}
            </p>
            {row.kind === 'session' && (
              <Link to={root + '/journal/' + encodeURIComponent(row.id)}>
                Open entry
              </Link>
            )}
          </li>
        ))}
      </ul>
      <Pager
        page={page}
        more={data.rows.length > 24}
        set={(value) => {
          const next = liveParams()
          next.set('page', String(value))
          setParams(next)
        }}
      />
    </>
  )
}

export function SessionEditor({ db, today }: Context) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const editing = id !== 'new'
  const row = useLiveQuery(
    async () =>
      editing && id ? db.rows('learning').get(id) : Promise.resolve(null),
    [editing, id, db],
  )
  const arcs = useLiveQuery(
    () => db.rows('arcs').orderBy('start').reverse().toArray(),
    [db],
    [],
  )
  const expeditions = useLiveQuery(
    () => db.rows('expeditions').orderBy('updated').reverse().toArray(),
    [db],
    [],
  )
  if (editing && row?.kind !== 'session') return <h1>Learning entry</h1>
  const preselected = params.get('concept')
  return (
    <>
      <h1>{editing ? 'Edit learning entry' : 'Log learning'}</h1>
      <Form
        key={id}
        save={async (f) => {
          const ids = conceptIds(f)
          if (!ids.length) throw Error('Select at least one studied concept.')
          await saveSession(db, {
            ...stamp(row ?? undefined),
            skillId: ids[0],
            conceptIds: ids,
            kind: 'session',
            status: 'Not started',
            date: val(f, 'date'),
            minutes: optional(f, 'minutes')
              ? Number(val(f, 'minutes'))
              : undefined,
            arcId: optional(f, 'arcId'),
            expeditionId: optional(f, 'expeditionId'),
            method: optional(f, 'method'),
            notes: optional(f, 'notes'),
            difficulties: optional(f, 'difficulties'),
            next: optional(f, 'next'),
          })
          navigate(root + '/journal')
        }}
      >
        <div className="sku-grid">
          <Input
            name="date"
            label="Study date"
            type="date"
            value={row?.date ?? today}
            required
          />
          <Input
            name="minutes"
            label="Recorded minutes"
            type="number"
            value={row?.minutes}
          />
        </div>
        <ConceptPicker
          db={db}
          name="conceptIds"
          label="Studied concepts"
          initial={row?.conceptIds ?? (preselected ? [preselected] : [])}
        />
        <Input name="method" label="Learning method" value={row?.method} />
        <Choice
          key={arcs.length}
          name="arcId"
          label="Historical arc"
          value={row?.arcId}
          empty="Lifetime · no arc"
          options={arcs.map((arc) => ({ id: arc.id, label: arc.name }))}
        />
        <Choice
          key={expeditions.length + ' expeditions'}
          name="expeditionId"
          label="Expedition"
          value={row?.expeditionId ?? params.get('expedition') ?? undefined}
          empty="No expedition"
          options={expeditions.map((item) => ({
            id: item.id,
            label: item.title,
          }))}
        />
        <Area name="notes" label="Notes and discoveries" value={row?.notes} />
        <Area
          name="difficulties"
          label="Difficulties"
          value={row?.difficulties}
        />
        <Input name="next" label="Next action" value={row?.next} />
      </Form>
      {row && (
        <details>
          <summary>Delete entry</summary>
          <Form
            label="Confirm delete entry"
            save={async () => {
              await removeSession(db, row.id)
              navigate(root + '/journal')
            }}
          >
            <p>This removes the learning entry from the journal.</p>
          </Form>
        </details>
      )}
    </>
  )
}

export function Expeditions({ db }: Context) {
  const [page, set] = usePage()
  const [params] = useSearchParams()
  const resume = params.has('continue')
  const active = useLiveQuery(
    async () =>
      resume
        ? ((await db
            .rows('expeditions')
            .where('[state+updated]')
            .between(['Active', ''], ['Active', '\uffff'], true, true)
            .reverse()
            .first()) ?? null)
        : null,
    [db, resume],
  )
  const rows = useLiveQuery(
    () =>
      db
        .rows('expeditions')
        .orderBy('updated')
        .reverse()
        .offset(page * 24)
        .limit(25)
        .toArray(),
    [db, page],
    [],
  )
  if (resume && active)
    return (
      <Navigate
        replace
        to={root + '/expeditions/' + encodeURIComponent(active.id)}
      />
    )
  return (
    <>
      <h1>Learning Expeditions</h1>
      <Link to={root + '/expeditions/new'}>Create expedition</Link>
      {!rows.length && (
        <p>Plan a journey around a capability you want to develop.</p>
      )}
      <ul className="sku-list">
        {rows.slice(0, 24).map((row) => (
          <li key={row.id}>
            <Link to={root + '/expeditions/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>
            <small>
              {row.state} ·{' '}
              {row.checkpoints.filter((task) => task.complete).length}/
              {row.checkpoints.length} checkpoints
            </small>
          </li>
        ))}
      </ul>
      <Pager page={page} more={rows.length > 24} set={set} />
    </>
  )
}

type Task = Row<'expeditions'>['checkpoints'][number]

function Checkpoints({ db, initial }: { db: Context['db']; initial: Task[] }) {
  const [tasks, set] = useState(initial)
  const [bulk, setBulk] = useState('')
  const [preview, setPreview] = useState<string[]>([])
  function replace(index: number, patch: Partial<Task>) {
    set(tasks.map((task, i) => (i === index ? { ...task, ...patch } : task)))
  }
  function move(index: number, direction: number) {
    const next = [...tasks]
    const target = index + direction
    ;[next[index], next[target]] = [next[target], next[index]]
    set(next)
  }
  return (
    <fieldset>
      <legend>Ordered checkpoints</legend>
      {tasks.map((task, index) => (
        <fieldset key={task.id}>
          <legend>Checkpoint {index + 1}</legend>
          <input type="hidden" name="taskId" value={task.id} />
          <label>
            Checkpoint title
            <input
              name={'title-' + task.id}
              value={task.title}
              onChange={(e) => replace(index, { title: e.target.value })}
              required
            />
          </label>
          <Input
            name={'section-' + task.id}
            label="Section or milestone"
            value={task.section}
          />
          <ConceptPicker
            db={db}
            name={'concept-' + task.id}
            label="Checkpoint concept"
            single
            initial={task.conceptId ? [task.conceptId] : []}
          />
          <label className="sku-check">
            <input
              type="checkbox"
              name={'done-' + task.id}
              defaultChecked={task.complete}
            />{' '}
            Complete
          </label>
          <div className="sku-actions">
            <button
              type="button"
              disabled={!index}
              onClick={() => move(index, -1)}
            >
              Move up
            </button>
            <button
              type="button"
              disabled={index === tasks.length - 1}
              onClick={() => move(index, 1)}
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() => set(tasks.filter((row) => row.id !== task.id))}
            >
              Remove checkpoint
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() =>
          set([...tasks, { id: stamp().id, title: '', complete: false }])
        }
      >
        Add checkpoint
      </button>
      <details>
        <summary>Add checkpoints from text</summary>
        <label>
          One checkpoint per line
          <textarea
            value={bulk}
            onChange={(e) => {
              setBulk(e.target.value)
              setPreview([])
            }}
          />
        </label>
        <button type="button" onClick={() => setPreview(lines(bulk))}>
          Preview checkpoints
        </button>
        {!!preview.length && (
          <>
            <ol>
              {preview.map((title, index) => (
                <li key={index}>{title}</li>
              ))}
            </ol>
            <button
              type="button"
              disabled={
                preview.some((title) => title.length > 160) ||
                tasks.length + preview.length > 250
              }
              onClick={() => {
                set([
                  ...tasks,
                  ...preview.map((title) => ({
                    id: stamp().id,
                    title,
                    complete: false,
                  })),
                ])
                setPreview([])
                setBulk('')
              }}
            >
              Use these checkpoints
            </button>
          </>
        )}
      </details>
    </fieldset>
  )
}

export function Expedition({ db }: Context) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    async () =>
      id && id !== 'new'
        ? db.rows('expeditions').get(id)
        : Promise.resolve(null),
    [db, id],
  )
  if (id !== 'new' && !row) return <h1>Expedition</h1>
  return (
    <>
      <h1>{row?.title ?? 'Create expedition'}</h1>
      {row && (
        <div className="sku-actions">
          <span>
            {row.checkpoints.filter((task) => task.complete).length} of{' '}
            {row.checkpoints.length} complete
          </span>
          <Link
            to={root + '/journal/new?expedition=' + encodeURIComponent(row.id)}
          >
            Log expedition learning
          </Link>
        </div>
      )}
      <Form
        key={id}
        save={async (f) => {
          const updated = {
            ...stamp(row ?? undefined),
            title: val(f, 'title'),
            objective: val(f, 'objective'),
            start: optional(f, 'start'),
            target: optional(f, 'target'),
            state: val(f, 'state') as Row<'expeditions'>['state'],
            checkpoints: f
              .getAll('taskId')
              .map(String)
              .map((id) => ({
                id,
                title: val(f, 'title-' + id),
                section: optional(f, 'section-' + id),
                conceptId: conceptIds(f, 'concept-' + id)[0],
                complete: f.has('done-' + id),
              })),
            prerequisites: conceptIds(f, 'prerequisites'),
            resources: references(f),
            reflection: val(f, 'reflection'),
          }
          await saveExpedition(db, updated)
          navigate(root + '/expeditions/' + encodeURIComponent(updated.id))
        }}
      >
        <Input
          name="title"
          label="Expedition title"
          value={row?.title}
          required
        />
        <Area name="objective" label="Objective" value={row?.objective} />
        <div className="sku-grid">
          <Input
            name="start"
            label="Start date"
            type="date"
            value={row?.start}
          />
          <Input
            name="target"
            label="Target date"
            type="date"
            value={row?.target}
          />
          <Choice
            name="state"
            label="State"
            options={['Active', 'Paused', 'Completed', 'Archived']}
            value={row?.state}
          />
        </div>
        <Checkpoints db={db} initial={row?.checkpoints ?? []} />
        <ConceptPicker
          db={db}
          name="prerequisites"
          label="Prerequisites"
          initial={row?.prerequisites}
        />
        <Resources db={db} initial={row?.resources} />
        <Area
          name="reflection"
          label="Private reflection"
          value={row?.reflection}
        />
      </Form>
    </>
  )
}

export function Portfolio({ db }: Context) {
  const [page, set] = usePage()
  const rows = useLiveQuery(
    () =>
      db
        .rows('skillEvidence')
        .orderBy('date')
        .reverse()
        .offset(page * 24)
        .limit(25)
        .toArray(),
    [db, page],
    [],
  )
  return (
    <>
      <h1>Evidence Portfolio</h1>
      <Link to={root + '/evidence/new'}>Add evidence</Link>
      {!rows.length && (
        <p>Keep examples of how you have used what you learned.</p>
      )}
      <ul className="sku-list">
        {rows.slice(0, 24).map((row) => (
          <li key={row.id}>
            <Link to={root + '/evidence/' + encodeURIComponent(row.id)}>
              {row.title}
            </Link>
            <small>
              {row.kind} · {row.date}
            </small>
          </li>
        ))}
      </ul>
      <Pager page={page} more={rows.length > 24} set={set} />
    </>
  )
}

export function Evidence({ db, today }: Context) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    async () =>
      id && id !== 'new'
        ? db.rows('skillEvidence').get(id)
        : Promise.resolve(null),
    [db, id],
  )
  if (id !== 'new' && !row) return <h1>Evidence</h1>
  const preselected = params.get('concept')
  return (
    <>
      <h1>{row?.title ?? 'Add evidence'}</h1>
      {row?.url && (
        <a href={row.url} target="_blank" rel="noreferrer">
          Open evidence link
        </a>
      )}
      {!!row?.resources.length && (
        <ul className="sku-list">
          {row.resources.map((item, index) => (
            <li key={index}>
              <Resource db={db} item={item} />
            </li>
          ))}
        </ul>
      )}
      <Form
        key={id}
        save={async (f) => {
          const ids = conceptIds(f)
          if (!ids.length)
            throw Error('Select at least one demonstrated concept.')
          const updated = {
            ...stamp(row ?? undefined),
            title: val(f, 'title'),
            kind: val(f, 'kind') as Row<'skillEvidence'>['kind'],
            date: val(f, 'date'),
            description: val(f, 'description'),
            url: optional(f, 'url'),
            resources: references(f),
            conceptIds: ids,
          }
          await saveEvidence(db, updated)
          navigate(root + '/evidence/' + encodeURIComponent(updated.id))
        }}
      >
        <Input
          name="title"
          label="Evidence title"
          value={row?.title}
          required
        />
        <div className="sku-grid">
          <Input
            name="date"
            type="date"
            label="Evidence date"
            value={row?.date ?? today}
            required
          />
          <Choice
            name="kind"
            label="Evidence type"
            options={evidenceKinds}
            value={row?.kind}
          />
        </div>
        <Area name="description" label="Description" value={row?.description} />
        <Input name="url" label="Optional URL" type="url" value={row?.url} />
        <ConceptPicker
          db={db}
          name="conceptIds"
          label="Demonstrated concepts"
          initial={row?.conceptIds ?? (preselected ? [preselected] : [])}
        />
        <Resources db={db} initial={row?.resources} />
      </Form>
    </>
  )
}
