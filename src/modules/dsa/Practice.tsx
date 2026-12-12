import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { guidance, outcomes, platforms } from '../../core/practice-schema'
import {
  arcOptions,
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
import {
  pageSize,
  saveAttempt,
  saveProblem,
  searchProblems,
  type Problem,
} from './repository'

const status = ['To try', 'Practising', 'Solved', 'Archived'] as const
const problemLink = (id: string) =>
  dsaRoot + '/problem/' + encodeURIComponent(id)
const attemptLink = (id: string) =>
  dsaRoot + '/attempt/' + encodeURIComponent(id)

export function Bank({ db, revision = false }: World & { revision?: boolean }) {
  const [params] = useSearchParams()
  const [query, search] = useState('')
  const [platform, selectPlatform] = useState('')
  const [state, selectState] = useState('')
  const [difficulty, selectDifficulty] = useState('')
  const [pattern, selectPattern] = useState(params.get('pattern') ?? '')
  const [page, set] = useState(0)
  const patterns = useLiveQuery(
    () => db.rows('patterns').orderBy('title').toArray(),
    [db],
    [],
  )
  const rows = useLiveQuery(
    () =>
      searchProblems(
        db,
        query,
        { platform, status: state, pattern, revision, difficulty },
        page,
      ),
    [db, query, platform, state, pattern, revision, difficulty, page],
    [],
  )
  return (
    <>
      <h1>{revision ? 'Revision Room and Error Notebook' : 'Problem Bank'}</h1>
      <div className="pw-actions">
        <Link to={problemLink('new')}>Add a problem</Link>
        <Link to={dsaRoot + '/import'}>Import records</Link>
      </div>
      <div className="pw-grid">
        <label>
          Search problems
          <input
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              set(0)
            }}
          />
        </label>
        <label>
          Platform
          <select
            value={platform}
            onChange={(e) => {
              selectPlatform(e.target.value)
              set(0)
            }}
          >
            <option value="">All platforms</option>
            {platforms.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={state}
            onChange={(e) => {
              selectState(e.target.value)
              set(0)
            }}
          >
            <option value="">All statuses</option>
            {status.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Pattern
          <select
            value={pattern}
            onChange={(e) => {
              selectPattern(e.target.value)
              set(0)
            }}
          >
            <option value="">All patterns</option>
            {patterns.map((row) => (
              <option value={row.id} key={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Difficulty or rating
          <input
            value={difficulty}
            onChange={(e) => {
              selectDifficulty(e.target.value)
              set(0)
            }}
          />
        </label>
      </div>
      {revision && (
        <p>
          Review dates are optional. Logged revisions remain in your attempt
          history.
        </p>
      )}
      <ul className="pw-list">
        {rows.slice(0, pageSize).map((row) => (
          <li key={row.id}>
            <Link to={problemLink(row.id)}>{row.title}</Link>
            <small>
              {[
                row.platform,
                row.rating ?? row.difficulty,
                row.status,
                row.review && 'Review ' + row.review,
                row.favourite && 'Favourite',
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </li>
        ))}
      </ul>
      {!rows.length && <p>No matching problems.</p>}
      <Pager page={page} set={set} more={rows.length > pageSize} />
    </>
  )
}

export function ProblemEditor({ db }: World) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('problems').get(id) : undefined),
    [db, id],
  )
  const [page, set] = useState(0)
  const attempts = useLiveQuery(
    () =>
      id && id !== 'new'
        ? db
            .rows('attempts')
            .where('[problemId+date]')
            .between([id, ''], [id, '\uffff'], true, true)
            .reverse()
            .offset(page * pageSize)
            .limit(pageSize + 1)
            .toArray()
        : [],
    [db, id, page],
    [],
  )
  if (id !== 'new' && !row) return <h1>Problem</h1>
  return (
    <>
      <h1>{row?.title ?? 'Add a problem'}</h1>
      {row && (
        <div className="pw-actions">
          <Link
            to={attemptLink('new') + '?problem=' + encodeURIComponent(row.id)}
          >
            Log an attempt
          </Link>
          {row.url && (
            <a href={row.url} rel="noreferrer" target="_blank">
              Open problem source
            </a>
          )}
        </div>
      )}
      <Form
        key={id}
        label="Save problem"
        action={async (f) => {
          const updated: Problem = {
            ...stamp(row),
            title: val(f, 'title'),
            platform: val(f, 'platform') as Problem['platform'],
            externalId: opt(f, 'external'),
            status: val(f, 'status') as Problem['status'],
            url: opt(f, 'url'),
            difficulty: opt(f, 'difficulty'),
            rating: num(f, 'rating'),
            tags: lines(val(f, 'tags')),
            patternIds: selected(f, 'patternIds'),
            conceptIds: selected(f, 'conceptIds'),
            favourite: f.has('favourite'),
            revision: f.has('revision'),
            review: opt(f, 'review'),
            recall: opt(f, 'recall') as Problem['recall'],
            notes: opt(f, 'notes'),
            solution: opt(f, 'solution'),
            code: opt(f, 'code'),
            source: row?.source ?? 'manual',
          }
          await saveProblem(db, updated)
          navigate(problemLink(updated.id))
        }}
      >
        <Input name="title" label="Problem title" value={row?.title} required />
        <div className="pw-grid">
          <Choice
            name="platform"
            label="Platform"
            value={row?.platform ?? 'Custom'}
            options={platforms}
          />
          <Input
            name="external"
            label="Platform problem identifier"
            value={row?.externalId}
          />
          <Input name="url" label="Source URL" type="url" value={row?.url} />
          <Choice
            name="status"
            label="Practice status"
            value={row?.status}
            options={status}
          />
          <Input name="difficulty" label="Difficulty" value={row?.difficulty} />
          <Input
            name="rating"
            label="Rating"
            type="number"
            value={row?.rating}
          />
        </div>
        <Area
          name="tags"
          label="Topics, one per line"
          value={row?.tags.join('\n')}
        />
        <Picker
          db={db}
          table="patterns"
          label="Patterns"
          name="patternIds"
          initial={row?.patternIds}
        />
        <Picker
          db={db}
          table="skills"
          label="Related concepts"
          name="conceptIds"
          initial={row?.conceptIds}
        />
        <div className="pw-grid">
          <Check
            name="favourite"
            label="Favourite problem"
            value={row?.favourite}
          />
          <Check
            name="revision"
            label="Mark for revision"
            value={row?.revision}
          />
          <Input
            name="review"
            label="Review date"
            type="date"
            value={row?.review}
          />
          <Choice
            name="recall"
            label="Recall difficulty"
            value={row?.recall ?? ''}
            options={[
              { id: '', label: 'Unspecified' },
              'Comfortable',
              'Some effort',
              'Needs practice',
            ]}
          />
        </div>
        <Area
          name="notes"
          label="Private notes and pitfalls"
          value={row?.notes}
        />
        <Area
          name="solution"
          label="Solution explanation or alternative approach"
          value={row?.solution}
        />
        <Area name="code" label="Code snippet" value={row?.code} />
      </Form>
      {row && (
        <section>
          <h2>Attempt history</h2>
          <ul className="pw-list">
            {attempts.slice(0, pageSize).map((item) => (
              <li key={item.id}>
                <Link to={attemptLink(item.id)}>
                  {item.date} · {item.outcome}
                  {item.revision ? ' · Revision' : ''}
                </Link>
                {item.mistakes && <p className="pw-text">{item.mistakes}</p>}
              </li>
            ))}
          </ul>
          <Pager page={page} set={set} more={attempts.length > pageSize} />
        </section>
      )}
    </>
  )
}

export function Sessions({ db, arcs }: World) {
  const [params] = useSearchParams()
  const [legacy, setLegacy] = useState(false)
  const [arc, setArc] = useState(params.get('arc') ?? '')
  const [page, set] = useState(0)
  const data = useLiveQuery(async () => {
    const filter = (row: { arcId?: string }) =>
      arc === 'lifetime' ? !row.arcId : !arc || row.arcId === arc
    if (legacy)
      return {
        legacy: await db
          .rows('dsa')
          .orderBy('date')
          .reverse()
          .filter(filter)
          .offset(page * pageSize)
          .limit(pageSize + 1)
          .toArray(),
        attempts: [],
        names: new Map<string, string>(),
      }
    const source =
      arc && arc !== 'lifetime'
        ? db
            .rows('attempts')
            .where('[arcId+date]')
            .between([arc, ''], [arc, '\uffff'], true, true)
        : db.rows('attempts').orderBy('date')
    const attempts = await source
      .reverse()
      .filter(filter)
      .offset(page * pageSize)
      .limit(pageSize + 1)
      .toArray()
    const names = new Map(
      (
        await db.rows('problems').bulkGet(attempts.map((row) => row.problemId))
      ).flatMap((row) => (row ? [[row.id, row.title]] : [])),
    )
    return { legacy: [], attempts, names }
  }, [db, arc, legacy, page])
  return (
    <>
      <h1>{legacy ? 'Legacy practice history' : 'Practice history'}</h1>
      <div className="pw-actions">
        <Link to={attemptLink('new')}>Log an attempt</Link>
        <button
          onClick={() => {
            setLegacy(!legacy)
            set(0)
          }}
        >
          {legacy ? 'View identified attempts' : 'View legacy history'}
        </button>
      </div>
      <label>
        Arc
        <select
          value={arc}
          onChange={(e) => {
            setArc(e.target.value)
            set(0)
          }}
        >
          <option value="">All records</option>
          <option value="lifetime">Outside arcs</option>
          {arcs.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      {legacy && (
        <p>
          Aggregate counts and legacy named entries are preserved separately
          from identified attempts.
        </p>
      )}
      <ul className="pw-list">
        {data?.attempts.slice(0, pageSize).map((row) => (
          <li key={row.id}>
            <Link to={attemptLink(row.id)}>
              {data.names.get(row.problemId) ?? 'Problem'}
            </Link>
            <small>
              {row.date} · {row.outcome}
              {row.revision ? ' · Revision' : ''}
              {row.upsolved ? ' · Upsolved' : ''}
            </small>
          </li>
        ))}
        {data?.legacy.slice(0, pageSize).map((row) => (
          <li key={row.id}>
            {row.date} ·{' '}
            {row.mode === 'Quick'
              ? (row.count ?? 0) + ' aggregate problems'
              : row.title}
            <small>{arcs.find((arc) => arc.id === row.arcId)?.name}</small>
          </li>
        ))}
      </ul>
      <Pager
        page={page}
        set={set}
        more={
          Math.max(data?.legacy.length ?? 0, data?.attempts.length ?? 0) >
          pageSize
        }
      />
    </>
  )
}

export function AttemptEditor({ db, arcs, today }: World) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('attempts').get(id) : undefined),
    [db, id],
  )
  const [draft] = useState(() => stamp())
  if (id !== 'new' && !row) return <h1>Attempt</h1>
  const problem = row?.problemId ?? params.get('problem')
  const roadmap = row?.roadmapId ?? params.get('roadmap')
  const contest = row?.contestId ?? params.get('contest')
  return (
    <>
      <h1>{row ? 'Edit attempt' : 'Log an attempt'}</h1>
      <Form
        key={id}
        label="Save attempt"
        action={async (f) => {
          const problemId = selected(f, 'problem')[0]
          if (!problemId) throw Error('Select a problem.')
          await saveAttempt(db, {
            ...row,
            ...(row ? stamp(row) : draft),
            problemId,
            date: val(f, 'date'),
            minutes: num(f, 'minutes'),
            arcId: opt(f, 'arc'),
            roadmapId: selected(f, 'roadmap')[0],
            contestId: selected(f, 'contest')[0],
            outcome: val(f, 'outcome') as (typeof outcomes)[number],
            guidance: opt(f, 'guidance') as
              (typeof guidance)[number] | undefined,
            language: opt(f, 'language'),
            approach: opt(f, 'approach'),
            mistakes: opt(f, 'mistakes'),
            revisionNotes: opt(f, 'revisionNotes'),
            revision: f.has('revision'),
            upsolved: f.has('upsolved'),
          })
          navigate(dsaRoot + '/history')
        }}
      >
        <Picker
          db={db}
          table="problems"
          name="problem"
          label="Problem"
          initial={problem ? [problem] : []}
          single
        />
        <div className="pw-grid">
          <Input
            name="date"
            label="Attempt date"
            type="date"
            value={row?.date ?? today}
            required
          />
          <Choice
            name="arc"
            label="Arc"
            value={row?.arcId ?? ''}
            options={arcOptions(arcs)}
          />
          <Choice
            name="outcome"
            label="Outcome"
            options={outcomes}
            value={row?.outcome ?? 'Attempted'}
          />
          <Choice
            name="guidance"
            label="Solution assistance"
            value={row?.guidance ?? ''}
            options={[{ id: '', label: 'Unspecified' }, ...guidance]}
          />
          <Input
            name="minutes"
            label="Recorded minutes"
            type="number"
            value={row?.minutes}
          />
          <Input name="language" label="Language" value={row?.language} />
        </div>
        <Area name="approach" label="Approach" value={row?.approach} />
        <Area
          name="mistakes"
          label="Mistakes, edge cases or implementation pitfalls"
          value={row?.mistakes}
        />
        <Area
          name="revisionNotes"
          label="Revision observations"
          value={row?.revisionNotes}
        />
        <Check name="revision" label="Revision session" value={row?.revision} />
        <Check
          name="upsolved"
          label="Upsolved contest problem"
          value={row?.upsolved ?? Boolean(contest)}
        />
        <details open={Boolean(roadmap || contest)}>
          <summary>Roadmap or contest association</summary>
          <Picker
            db={db}
            table="practiceRoadmaps"
            name="roadmap"
            label="Roadmap"
            single
            initial={roadmap ? [roadmap] : []}
          />
          <Picker
            db={db}
            table="practiceContests"
            name="contest"
            label="Contest"
            single
            initial={contest ? [contest] : []}
          />
        </details>
      </Form>
      {row && (
        <details>
          <summary>Delete this attempt</summary>
          <Form
            label="Confirm deletion"
            action={async () => {
              await db.rows('attempts').delete(row.id)
              navigate(dsaRoot + '/history')
            }}
          >
            <p>The problem remains in your catalogue.</p>
          </Form>
        </details>
      )}
    </>
  )
}
