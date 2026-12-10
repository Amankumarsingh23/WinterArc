import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Compass, List, Plus, Waypoints } from 'lucide-react'
import { Dialog } from './forms'
import { formatDay, schemas, stampRow, type Row } from './model'
import { states } from './personal-data'
import { useAction, type PersonalProps } from './personal-ui'
import { PageHead } from './screens'

type Skill = Row<'skills'>
type Domain = Row<'domains'>
const starter = {
  'Distributed Systems':
    'Reliability, scalability and maintainability|Load and performance metrics|Vertical and horizontal scaling|Data models|Storage engines|Indexing|Encoding and schema evolution|Replication|Leader-based replication|Leaderless replication|Partitioning|Transactions|Isolation levels|Distributed system failures|Consistency models|Consensus|Batch processing|Stream processing',
  'Data Engineering':
    'SQL|Data modelling|ETL and ELT|Data warehouses|Data lakes|Lakehouse architecture|Apache Spark|PySpark|Apache Kafka|Airflow|Delta Lake|Data quality|Data lineage|Data governance',
  'Data Structures and Algorithms':
    'Arrays and strings|Hashing|Two pointers|Sliding window|Binary search|Linked lists|Stacks and queues|Trees|Heaps|Graphs|Greedy algorithms|Dynamic programming|Backtracking|Disjoint set union|Advanced data structures',
  'Machine Learning and AI':
    'Probability|Statistics|Statistical inference|Linear models|Tree-based models|Ensemble learning|Model evaluation|Feature engineering|Deep learning|Transformers|Embeddings|RAG|LLM agents|MLOps|Model monitoring',
  'Banking and Finance':
    'Banking fundamentals|Credit risk|Fraud detection|Anti-money laundering|Payments|Financial markets|Financial instruments|Portfolio fundamentals|Risk management',
  'Cloud and Platforms':
    'AWS IAM|S3|EC2|Lambda|Glue|Athena|SageMaker|Databricks|Unity Catalog|Snowflake|MLflow',
}
const starterOrder = new Map(
  Object.values(starter)
    .flatMap((branch) => branch.split('|'))
    .map((topic, index) => [topic, index]),
)
const parentNames: Record<string, string> = {
  'Leader-based replication': 'Replication',
  'Leaderless replication': 'Replication',
  'Isolation levels': 'Transactions',
  Indexing: 'Storage engines',
  Consensus: 'Consistency models',
  PySpark: 'Apache Spark',
  'Delta Lake': 'Lakehouse architecture',
  'Disjoint set union': 'Graphs',
  Heaps: 'Trees',
  Transformers: 'Deep learning',
  RAG: 'Embeddings',
  'Unity Catalog': 'Databricks',
}
const blankSkill = {
  status: 'Not started',
  description: '',
  notes: '',
  evidence: '',
  prerequisites: [],
  books: [],
  chapters: [],
  sessions: [],
  resource: '',
} as const

export function Skills(props: PersonalProps) {
  const { db, data, arcId, saved } = props
  const [params] = useSearchParams()
  const chapter = params.get('chapter')
  const [domainId, setDomain] = useState('')
  const [query, search] = useState('')
  const [status, filter] = useState('')
  const [list, setList] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [page, setPage] = useState(0)
  const [selected, select] = useState<string>()
  const [editor, edit] = useState<Skill | 'new'>()
  const [domainEditor, editDomain] = useState<Domain | 'new'>()
  const [pulse, setPulse] = useState('')
  const action = useAction()
  const domains = [...data.domains].sort(
    (a, b) =>
      a.created.localeCompare(b.created) || a.name.localeCompare(b.name),
  )
  const domain =
    data.domains.find((r) => r.id === domainId) ??
    domains.find((r) => r.name === 'Distributed Systems') ??
    domains[0]
  const current = data.skills.find((r) => r.id === selected)
  const all = data.skills.filter(
    (r) =>
      (!query && !chapter ? r.domainId === domain?.id : true) &&
      (!chapter ||
        r.chapters.includes(chapter) ||
        r.books.includes(
          data.chapters.find((c) => c.id === chapter)?.bookId ?? '',
        )) &&
      (!status || r.status === status) &&
      (r.name + ' ' + r.description)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  all.sort(
    (a, b) =>
      (starterOrder.get(a.name) ?? 100) - (starterOrder.get(b.name) ?? 100) ||
      a.name.localeCompare(b.name),
  )
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(all.length / 24) - 1))
  const visible = all.slice(pageIndex * 24, pageIndex * 24 + 24)
  const books = new Map(data.books.map((r) => [r.id, r.title]))
  const completed = new Set(
    data.books.filter((r) => r.status === 'Completed').map((r) => r.id),
  )
  const stageCount = (value: Skill['status']) =>
    data.skills.filter((r) => r.status === value).length
  const recent = [...data.learning].sort((a, b) =>
    b.created.localeCompare(a.created),
  )
  const results = new Map(data.skills.map((r) => [r.id, r.name]))

  function selectDomain(id: string) {
    setDomain(id)
    select(undefined)
    search('')
    setPage(0)
  }

  async function addStarter() {
    await db.transaction('rw', db.tables, async () => {
      for (const [name, values] of Object.entries(starter)) {
        const domains = await db
          .rows('domains')
          .where('arcId')
          .equals(arcId)
          .toArray()
        const branch = domains.find((row) => row.name === name) ?? {
          ...stampRow(),
          arcId,
          name,
        }
        await db.rows('domains').put(branch)
        const existing = await db
          .rows('skills')
          .where('domainId')
          .equals(branch.id)
          .toArray()
        const known = new Map(existing.map((row) => [row.name, row.id]))
        const added = values
          .split('|')
          .filter((topic) => !known.has(topic))
          .map((topic) => {
            const row = {
              ...stampRow(),
              ...blankSkill,
              arcId,
              domainId: branch.id,
              name: topic,
            }
            known.set(topic, row.id)
            return row
          })
        await db.rows('skills').bulkAdd(
          added.map((row) =>
            schemas.skills.parse({
              ...row,
              parent: known.get(parentNames[row.name]),
            }),
          ),
        )
      }
    })
    await saved('Starter domains added')
  }

  return (
    <>
      <PageHead
        eyebrow="Personal space"
        title="Knowledge Universe"
        description="Connect the ideas you’re learning, understanding and putting to work."
        action={
          <button className="primary" onClick={() => editDomain('new')}>
            <Plus size={17} /> Add domain
          </button>
        }
      />
      {chapter && (
        <p className="panel chapter-prompt">
          Review concepts linked to this chapter or its book. Status changes are
          yours to make.
        </p>
      )}
      <div className="actions skill-summary">
        {states.map((value, index) => (
          <button
            className={'secondary skill-state state-' + index}
            key={value}
            aria-pressed={status === value}
            onClick={() => filter(status === value ? '' : value)}
          >
            <i />
            {stageCount(value)} {value}
          </button>
        ))}
      </div>
      {!data.domains.length ? (
        <div className="panel personal-empty">
          <Compass size={34} />
          <h2>Build your first constellation</h2>
          <p>
            Start with six editable domains covering engineering, algorithms,
            AI, finance and cloud platforms.
          </p>
          <button
            className="primary"
            disabled={action.busy}
            onClick={() => void action.run(addStarter)}
          >
            Add starter template
          </button>
          {action.error}
        </div>
      ) : (
        <>
          <div className="knowledge-layout">
            <aside className="panel domain-list" aria-label="Domains">
              <h2>Domains</h2>
              <label className="mobile-domains personal-fields">
                Domain
                <select
                  value={domain?.id}
                  onChange={(e) => selectDomain(e.target.value)}
                >
                  {domains.map((branch) => {
                    const skills = data.skills.filter(
                      (r) => r.domainId === branch.id,
                    )
                    const understood = skills.filter(
                      (r) => states.indexOf(r.status) >= 2,
                    ).length
                    return (
                      <option key={branch.id} value={branch.id}>
                        {branch.name} ({understood}/{skills.length})
                      </option>
                    )
                  })}
                </select>
              </label>
              {domains.map((branch) => {
                const skills = data.skills.filter(
                  (r) => r.domainId === branch.id,
                )
                return (
                  <button
                    key={branch.id}
                    className={domain?.id === branch.id ? 'current' : ''}
                    onClick={() => selectDomain(branch.id)}
                  >
                    <strong>{branch.name}</strong>
                    <small>
                      {
                        skills.filter((r) => states.indexOf(r.status) >= 2)
                          .length
                      }{' '}
                      / {skills.length} understood or applied
                    </small>
                  </button>
                )
              })}
              <button
                className="secondary"
                disabled={action.busy}
                onClick={() => void action.run(addStarter)}
              >
                Add starter template
              </button>
              {action.error}
            </aside>
            <section className="panel constellation">
              <div className="section-title">
                <h2>{query || chapter ? 'Matching concepts' : domain?.name}</h2>
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => domain && editDomain(domain)}
                  >
                    Edit domain
                  </button>
                  <button className="primary" onClick={() => edit('new')}>
                    <Plus size={16} /> Add skill
                  </button>
                </div>
              </div>
              <div className="personal-fields skill-controls">
                <label>
                  Search concepts
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => {
                      search(e.target.value)
                      setPage(0)
                    }}
                  />
                </label>
                <label>
                  Status
                  <select
                    value={status}
                    onChange={(e) => {
                      filter(e.target.value)
                      setPage(0)
                    }}
                  >
                    <option value="">All statuses</option>
                    {states.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <button className="secondary" onClick={() => setList(!list)}>
                  {list ? <Waypoints size={16} /> : <List size={16} />}
                  {list ? 'Graph view' : 'List view'}
                </button>
                {!list && (
                  <div
                    className="actions zoom-controls"
                    aria-label="Graph zoom"
                  >
                    <button
                      className="secondary"
                      aria-label="Zoom out"
                      disabled={zoom <= 0.65}
                      onClick={() => setZoom(Math.max(0.65, zoom - 0.2))}
                    >
                      −
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setZoom(1)}
                      aria-label="Reset zoom"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      className="secondary"
                      aria-label="Zoom in"
                      disabled={zoom >= 2}
                      onClick={() => setZoom(Math.min(2, zoom + 0.2))}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              {!all.length ? (
                <p className="hint">No skills match this view.</p>
              ) : list ? (
                <ul className="concept-list">
                  {visible.map((row) => (
                    <li key={row.id}>
                      <button
                        className={
                          'secondary skill-state state-' +
                          states.indexOf(row.status)
                        }
                        aria-pressed={selected === row.id}
                        onClick={() => select(row.id)}
                      >
                        <i />
                        {row.name}
                        <small>{row.status}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Graph
                  rows={visible}
                  branch={
                    query || chapter ? 'Concepts' : (domain?.name ?? 'Concepts')
                  }
                  zoom={zoom}
                  selected={selected}
                  select={select}
                  pulse={pulse}
                />
              )}
              {all.length > 24 && (
                <div className="actions">
                  <button
                    className="secondary"
                    disabled={pageIndex === 0}
                    onClick={() => setPage(pageIndex - 1)}
                  >
                    Previous concepts
                  </button>
                  <span className="hint">
                    {pageIndex * 24 + 1}–{pageIndex * 24 + visible.length} of{' '}
                    {all.length}
                  </span>
                  <button
                    className="secondary"
                    disabled={(pageIndex + 1) * 24 >= all.length}
                    onClick={() => setPage(pageIndex + 1)}
                  >
                    Next concepts
                  </button>
                </div>
              )}
              {current && (
                <div className="skill-detail">
                  <div className="section-title">
                    <div>
                      <span className="hint">{current.status}</span>
                      <h3>{current.name}</h3>
                    </div>
                    <button className="secondary" onClick={() => edit(current)}>
                      Edit skill
                    </button>
                  </div>
                  <p>{current.description}</p>
                  {current.notes && (
                    <p className="skill-note">{current.notes}</p>
                  )}
                  {current.evidence && (
                    <p className="skill-note">
                      <strong>Evidence</strong> {current.evidence}
                    </p>
                  )}
                  {current.parent && (
                    <p>Parent · {results.get(current.parent)}</p>
                  )}
                  {!!current.prerequisites.length && (
                    <p>
                      Prerequisites ·{' '}
                      {current.prerequisites
                        .map((id) => results.get(id))
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  {!!current.books.length && (
                    <p>
                      Books ·{' '}
                      {current.books
                        .map((id) => books.get(id))
                        .filter(Boolean)
                        .join(', ') || 'Removed from library'}
                    </p>
                  )}
                  {!!current.chapters.length && (
                    <p>
                      Chapters ·{' '}
                      {current.chapters
                        .map(
                          (id) => data.chapters.find((r) => r.id === id)?.title,
                        )
                        .filter(Boolean)
                        .join(', ') || 'Removed from library'}
                    </p>
                  )}
                  {!!current.sessions.length && (
                    <p>
                      Reading sessions ·{' '}
                      {current.sessions
                        .map(
                          (id) => data.reading.find((r) => r.id === id)?.date,
                        )
                        .filter(Boolean)
                        .join(', ') || 'Removed from library'}
                    </p>
                  )}
                  {current.resource && (
                    <a href={current.resource} target="_blank" rel="noreferrer">
                      Open learning resource ↗
                    </a>
                  )}
                  <p className="hint">
                    {[
                      current.started && 'Started ' + current.started,
                      current.understood && 'Understood ' + current.understood,
                      current.applied && 'Applied ' + current.applied,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              )}
            </section>
          </div>
          <div className="knowledge-analytics">
            <section className="panel dashboard-panel">
              <h2>Learning history</h2>
              {recent.length ? (
                <ul className="learning-events">
                  {recent.slice(0, 12).map((row) => (
                    <li key={row.id}>
                      <time>{formatDay(row.date)}</time>
                      <strong>{results.get(row.skillId)}</strong>
                      <span>{row.status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">Status changes will appear here.</p>
              )}
            </section>
            <section className="panel dashboard-panel">
              <h2>Learning highlights</h2>
              {(['Understood', 'Applied'] as const).map((value) => (
                <p key={value}>
                  <strong>Recently {value.toLowerCase()}</strong>
                  <br />
                  {[
                    ...new Set(
                      recent
                        .filter((r) => r.status === value)
                        .map((r) => results.get(r.skillId)),
                    ),
                  ]
                    .slice(0, 5)
                    .join(', ') || 'No concepts yet'}
                </p>
              ))}
              <p>
                <strong>Linked to completed books</strong>
                <br />
                {data.skills
                  .filter((r) =>
                    [
                      ...r.books,
                      ...data.chapters
                        .filter((c) => r.chapters.includes(c.id))
                        .map((c) => c.bookId),
                      ...data.reading
                        .filter((s) => r.sessions.includes(s.id))
                        .map((s) => s.bookId),
                    ].some((id) => completed.has(id)),
                  )
                  .map((r) => r.name)
                  .join(', ') || 'No linked concepts yet'}
              </p>
              {domain && (
                <details>
                  <summary>{domain.name} over time</summary>
                  <DomainHistory
                    history={recent.filter((r) =>
                      data.skills.some(
                        (s) => s.id === r.skillId && s.domainId === domain.id,
                      ),
                    )}
                  />
                </details>
              )}
            </section>
          </div>
        </>
      )}
      {domainEditor && (
        <Dialog
          title={domainEditor === 'new' ? 'Add a domain' : 'Edit domain'}
          close={() => editDomain(undefined)}
        >
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              const name = new FormData(e.currentTarget).get('name')
              void action.run(async () => {
                const row = schemas.domains.parse({
                  ...stampRow(
                    domainEditor === 'new' ? undefined : domainEditor.id,
                    domainEditor === 'new' ? undefined : domainEditor.created,
                  ),
                  arcId,
                  name,
                })
                await db.rows('domains').put(row)
                setDomain(row.id)
                editDomain(undefined)
                await saved('Domain saved')
              })
            }}
          >
            <label>
              Domain name
              <input
                name="name"
                required
                maxLength={160}
                defaultValue={domainEditor === 'new' ? '' : domainEditor.name}
              />
            </label>
            {action.error}
            <button className="primary" disabled={action.busy}>
              Save domain
            </button>
          </form>
        </Dialog>
      )}
      {editor && domain && (
        <SkillEditor
          {...props}
          initial={editor === 'new' ? undefined : editor}
          domain={domain}
          close={() => edit(undefined)}
          onSave={(id, advanced) => {
            edit(undefined)
            select(id)
            if (advanced) {
              setPulse(id)
              window.setTimeout(() => setPulse(''), 800)
            }
          }}
        />
      )}
    </>
  )
}

function DomainHistory({ history }: { history: Row<'learning'>[] }) {
  const bySkill = new Map<string, boolean>()
  const dates = new Map<string, number>()
  let understood = 0
  for (const entry of [...history].reverse()) {
    const next = states.indexOf(entry.status) >= 2
    understood += Number(next) - Number(bySkill.get(entry.skillId) ?? false)
    bySkill.set(entry.skillId, next)
    dates.set(entry.date, understood)
  }
  return dates.size ? (
    <ul className="learning-events">
      {[...dates]
        .reverse()
        .slice(0, 12)
        .map(([date, count]) => (
          <li key={date}>
            <time>{formatDay(date)}</time>
            <span>{count} understood or applied</span>
          </li>
        ))}
    </ul>
  ) : (
    <p className="hint">No recorded status changes.</p>
  )
}

function Graph({
  rows,
  branch,
  zoom,
  selected,
  select,
  pulse,
}: {
  rows: Skill[]
  branch: string
  zoom: number
  selected?: string
  select: (id: string) => void
  pulse: string
}) {
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(
    undefined,
  )
  const width = 720
  const height = Math.max(340, 110 + Math.ceil(rows.length / 3) * 92)
  const points = new Map(
    rows.map((row, index) => [
      row.id,
      { x: 126 + (index % 3) * 234, y: 115 + Math.floor(index / 3) * 92 },
    ]),
  )
  const short = (name: string) =>
    name.length > 28 ? name.slice(0, 26) + '…' : name
  return (
    <div
      className="graph-scroll"
      tabIndex={0}
      aria-label="Skill graph. Scroll to pan."
      onPointerDown={(e) => {
        if (
          e.pointerType !== 'mouse' ||
          (e.target as Element).closest('[role=button]')
        )
          return
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          left: e.currentTarget.scrollLeft,
          top: e.currentTarget.scrollTop,
        }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        e.currentTarget.scrollLeft =
          drag.current.left - e.clientX + drag.current.x
        e.currentTarget.scrollTop =
          drag.current.top - e.clientY + drag.current.y
      }}
      onPointerUp={() => {
        drag.current = undefined
      }}
      onPointerCancel={() => {
        drag.current = undefined
      }}
    >
      <svg
        width={width * zoom}
        height={height * zoom}
        viewBox={'0 0 ' + width + ' ' + height}
        role="group"
        aria-label={branch + ' constellation'}
      >
        <text x="360" y="43" textAnchor="middle" className="graph-branch">
          {branch}
        </text>
        {rows.map((row) => {
          const point = points.get(row.id)!
          const parent = (row.parent && points.get(row.parent)) || {
            x: 360,
            y: 55,
          }
          return (
            <g key={row.id} aria-hidden="true">
              <line
                x1={parent.x}
                y1={parent.y}
                x2={point.x}
                y2={point.y}
                className="graph-edge"
              />
              {row.prerequisites.map((id) => {
                const prerequisite = points.get(id)
                return (
                  prerequisite && (
                    <line
                      key={id}
                      x1={prerequisite.x}
                      y1={prerequisite.y}
                      x2={point.x}
                      y2={point.y}
                      className="graph-prerequisite"
                    />
                  )
                )
              })}
            </g>
          )
        })}
        {rows.map((row) => {
          const point = points.get(row.id)!
          return (
            <g
              key={row.id}
              transform={'translate(' + point.x + ' ' + point.y + ')'}
              role="button"
              tabIndex={0}
              aria-label={row.name + ', ' + row.status}
              aria-pressed={selected === row.id}
              className={
                'skill-node state-' +
                states.indexOf(row.status) +
                (pulse === row.id ? ' skill-pulse' : '')
              }
              onClick={() => select(row.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  select(row.id)
                }
              }}
            >
              <rect x="-104" y="-21" width="208" height="44" rx="11" />
              <circle r="5" cx="-87" cy="1" />
              <text x="-75" y="5">
                {short(row.name)}
              </text>
              <title>
                {row.name} · {row.status}
              </title>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function SkillEditor({
  db,
  data,
  arcId,
  today,
  saved,
  initial,
  domain,
  close,
  onSave,
}: PersonalProps & {
  initial?: Skill
  domain: Domain
  close: () => void
  onSave: (id: string, advanced: boolean) => void
}) {
  const action = useAction()
  const [branch, setBranch] = useState(initial?.domainId ?? domain.id)
  const related = data.skills.filter((r) => r.id !== initial?.id)
  const options = (rows: { id: string; name: string }[]) =>
    rows.map((r) => (
      <option value={r.id} key={r.id}>
        {r.name}
      </option>
    ))
  const linked = (
    label: string,
    field: 'prerequisites' | 'books' | 'chapters' | 'sessions',
    rows: { id: string; name: string }[],
  ) => (
    <label>
      {label}
      <select
        multiple
        name={field}
        defaultValue={initial?.[field]}
        size={Math.max(2, Math.min(4, rows.length))}
      >
        {options(rows)}
      </select>
    </label>
  )
  return (
    <Dialog title={initial ? 'Edit skill' : 'Add skill'} close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          void action.run(async () => {
            const status = f.get('status') as Skill['status']
            const level = states.indexOf(status)
            const row = schemas.skills.parse({
              ...stampRow(initial?.id, initial?.created),
              arcId,
              domainId: branch,
              name: f.get('name'),
              status,
              description: f.get('description'),
              notes: f.get('notes'),
              evidence: f.get('evidence'),
              resource: f.get('resource'),
              parent: f.get('parent') || undefined,
              prerequisites: f.getAll('prerequisites'),
              books: f.getAll('books'),
              chapters: f.getAll('chapters'),
              sessions: f.getAll('sessions'),
              started: initial?.started ?? (level >= 1 ? today : undefined),
              understood:
                initial?.understood ?? (level >= 2 ? today : undefined),
              applied: initial?.applied ?? (level >= 3 ? today : undefined),
            })
            const advanced =
              level > states.indexOf(initial?.status ?? 'Not started')
            await db.transaction('rw', db.tables, async () => {
              const latest = await db.rows('skills').get(row.id)
              if (latest?.updated !== initial?.updated)
                throw Error(
                  'The skill changed in another tab. Reopen the editor.',
                )
              const skills = new Map(
                (
                  await db.rows('skills').where('arcId').equals(arcId).toArray()
                ).map((item) => [item.id, item]),
              )
              const visited = new Set([row.id])
              for (
                let parent = row.parent;
                parent;
                parent = skills.get(parent)?.parent
              ) {
                if (visited.has(parent))
                  throw Error(
                    'Select a parent outside this skill’s own branch.',
                  )
                visited.add(parent)
              }
              await db.rows('skills').put(row)
              if (status !== (initial?.status ?? 'Not started'))
                await db.rows('learning').add({
                  ...stampRow(),
                  arcId,
                  skillId: row.id,
                  date: today,
                  status,
                })
            })
            onSave(row.id, advanced)
            await saved('Skill saved')
          })
        }}
      >
        <label>
          Skill name
          <input
            name="name"
            required
            maxLength={160}
            defaultValue={initial?.name}
          />
        </label>
        <div className="personal-fields">
          <label>
            Domain
            <select value={branch} onChange={(e) => setBranch(e.target.value)}>
              {options(data.domains)}
            </select>
          </label>
          <label>
            Learning status
            <select name="status" defaultValue={initial?.status}>
              {states.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Parent skill
            <select name="parent" key={branch} defaultValue={initial?.parent}>
              <option value="">None</option>
              {options(related.filter((r) => r.domainId === branch))}
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            name="description"
            rows={2}
            defaultValue={initial?.description}
          />
        </label>
        <label>
          Notes
          <textarea name="notes" rows={3} defaultValue={initial?.notes} />
        </label>
        <label>
          Learning evidence
          <textarea name="evidence" rows={3} defaultValue={initial?.evidence} />
        </label>
        <label>
          Resource URL
          <input name="resource" type="url" defaultValue={initial?.resource} />
        </label>
        <details
          open={Boolean(
            initial?.prerequisites.length ||
            initial?.books.length ||
            initial?.chapters.length ||
            initial?.sessions.length,
          )}
        >
          <summary>Prerequisites and reading links</summary>
          <div className="personal-fields linked-fields">
            {linked('Prerequisites', 'prerequisites', related)}
            {linked(
              'Books',
              'books',
              data.books.map((r) => ({ id: r.id, name: r.title })),
            )}
            {linked(
              'Chapters',
              'chapters',
              data.chapters.map((r) => ({ id: r.id, name: r.title })),
            )}
            {linked(
              'Reading sessions',
              'sessions',
              data.reading.map((r) => ({
                id: r.id,
                name:
                  r.date +
                  ' · ' +
                  (data.books.find((b) => b.id === r.bookId)?.title ?? ''),
              })),
            )}
          </div>
        </details>
        {action.error}
        <button className="primary" disabled={action.busy}>
          Save skill
        </button>
      </form>
    </Dialog>
  )
}
