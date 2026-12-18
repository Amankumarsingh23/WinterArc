import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { mastery } from '../../core/skill-schema'
import {
  blank,
  findConcepts,
  legacyStage,
  saveConcept,
  saveDomain,
  stage,
  type Skill,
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
  optional,
  references,
  root,
  stamp,
  unique,
  val,
  type Context,
} from './ui'
import { liveParams } from '../../core/live-params'

const fields = [
  ['description', 'Short explanation'],
  ['notes', 'Personal notes'],
  ['examples', 'Examples'],
  ['terminology', 'Terminology'],
  ['implementation', 'Implementation observations'],
  ['mistakes', 'Common mistakes'],
  ['tradeoffs', 'Trade-offs'],
] as const

export function ConceptResults({
  db,
  galaxy = false,
}: Context & { galaxy?: boolean }) {
  const [params, change] = useSearchParams()
  const query = params.get('q') ?? ''
  const domain = params.get('domain') ?? ''
  const status = params.get('status') ?? ''
  const page = Math.max(0, Number(params.get('page')) || 0)
  const domains = useLiveQuery(
    () => db.rows('domains').orderBy('name').toArray(),
    [db],
    [],
  )
  const results = useLiveQuery(
    () => findConcepts(db, query, domain, status, page),
    [db, query, domain, status, page],
  )
  function update(key: string, value: string) {
    const next = liveParams()
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    change(next, { replace: true })
  }
  return (
    <>
      <div className="sku-grid sku-filters">
        <label>
          Search concepts
          <input
            type="search"
            value={query}
            onChange={(e) => update('q', e.target.value)}
          />
        </label>
        <label>
          Filter by domain
          <select
            value={domain}
            onChange={(e) => update('domain', e.target.value)}
          >
            <option value="">All domains</option>
            {domains.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Filter by mastery
          <select
            value={status}
            onChange={(e) => update('status', e.target.value)}
          >
            <option value="">All stages</option>
            {mastery.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      {!results ? (
        <p role="status">Finding concepts…</p>
      ) : !results.length ? (
        <p>No concepts on this page.</p>
      ) : (
        <ul className="sku-list sku-results">
          {results.slice(0, 24).map((item) => (
            <li key={item.id}>
              <Link
                to={
                  galaxy
                    ? root + '/galaxy?focus=' + encodeURIComponent(item.id)
                    : conceptUrl(item.id)
                }
              >
                {item.name}
              </Link>
              <small>{stage(item)}</small>
            </li>
          ))}
        </ul>
      )}
      <Pager
        page={page}
        set={(value) => update('page', String(value))}
        more={(results?.length ?? 0) > 24}
      />
    </>
  )
}

export function Concepts(props: Context) {
  const { db } = props
  const domains = useLiveQuery(
    () => db.rows('domains').orderBy('name').toArray(),
    [db],
    [],
  )
  return (
    <>
      <h1>Concept Atlas</h1>
      <div className="sku-actions">
        <Link to={root + '/concepts/new'}>Add a concept</Link>
        <Link to={root + '/domains/new'}>Add a domain</Link>
      </div>
      <details>
        <summary>Browse domains</summary>
        <ul className="sku-list">
          {domains.map((row) => (
            <li key={row.id}>
              <Link to={root + '/domains/' + encodeURIComponent(row.id)}>
                {row.name}
              </Link>
            </li>
          ))}
        </ul>
      </details>
      <ConceptResults {...props} />
    </>
  )
}

export function DomainView({ db }: Context) {
  const { id } = useParams()
  const edit = id === 'new'
  const row = useLiveQuery(
    async () =>
      id && !edit ? db.rows('domains').get(id) : Promise.resolve(null),
    [db, id, edit],
  )
  const navigate = useNavigate()
  if (!edit && !row) return <h1>Domain</h1>
  return (
    <>
      <h1>{row?.name ?? 'Add a domain'}</h1>
      {row && (
        <div className="sku-actions">
          <Link to={root + '/concepts?domain=' + encodeURIComponent(row.id)}>
            Browse concepts
          </Link>
          <Link
            to={root + '/concepts/new?domain=' + encodeURIComponent(row.id)}
          >
            Add a concept here
          </Link>
          <Link to={root + '/galaxy?domain=' + encodeURIComponent(row.id)}>
            Open in the Galaxy
          </Link>
        </div>
      )}
      <Form
        key={id}
        save={async (f) => {
          const updated = {
            ...row,
            ...stamp(row ?? undefined),
            name: val(f, 'name'),
            description: val(f, 'description'),
          }
          await saveDomain(db, updated)
          navigate(root + '/domains/' + encodeURIComponent(updated.id))
        }}
      >
        <Input name="name" label="Domain name" value={row?.name} required />
        <Area name="description" label="Description" value={row?.description} />
      </Form>
    </>
  )
}

function Relations({ db, row }: { db: Context['db']; row: Skill }) {
  const groups = [
    ['Hierarchy parent', row.parent ? [row.parent] : []],
    ['Prerequisites', row.prerequisites],
    ['Related concepts', row.related ?? []],
  ] as const
  const nodes = useLiveQuery(
    async () =>
      new Map(
        (await db.rows('skills').bulkGet(groups.flatMap(([, ids]) => [...ids])))
          .filter((node) => node !== undefined)
          .map((node) => [node.id, node.name]),
      ),
    [db, row],
    new Map(),
  )
  return (
    <>
      {groups.map(
        ([label, ids]) =>
          ids.length > 0 && (
            <section key={label}>
              <h2>{label}</h2>
              <ul className="sku-list">
                {ids.map((id) => (
                  <li key={id}>
                    <Link to={conceptUrl(id)}>
                      {nodes.get(id) ?? 'Concept'}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  )
}

export function ConceptView({ db, today }: Context) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [editing, edit] = useState(false)
  const isNew = id === 'new'
  const row = useLiveQuery(
    async () =>
      id && !isNew ? db.rows('skills').get(id) : Promise.resolve(null),
    [db, id, isNew],
  )
  const domains = useLiveQuery(
    () => db.rows('domains').orderBy('name').toArray(),
    [db],
    [],
  )
  const evidence = useLiveQuery(
    async () =>
      id && !isNew
        ? db
            .rows('skillEvidence')
            .where('conceptIds')
            .equals(id)
            .limit(12)
            .toArray()
        : Promise.resolve([]),
    [db, id, isNew],
    [],
  )
  if (!isNew && !row)
    return (
      <>
        <h1>Concept unavailable</h1>
        <Link to={root + '/concepts'}>Browse concepts</Link>
      </>
    )
  if (!domains.length && isNew)
    return (
      <>
        <h1>Add a concept</h1>
        <Link to={root + '/domains/new'}>Create your first domain</Link>
      </>
    )
  if (!isNew && !editing && row)
    return (
      <>
        <h1>{row.name}</h1>
          <Link to={'/atlas/second-brain/capture?source=skills&id=' + encodeURIComponent(row.id)}>Capture a connected note</Link>
        <p>
          {stage(row)} · Self-assessed
          {row.confidence ? ' · ' + row.confidence : ''}
        </p>
        <div className="sku-actions">
          <button onClick={() => edit(true)}>Edit concept</button>
          <Link to={root + '/galaxy?focus=' + encodeURIComponent(row.id)}>
            Focus in Galaxy
          </Link>
          <Link
            to={root + '/journal/new?concept=' + encodeURIComponent(row.id)}
          >
            Log learning
          </Link>
          <Link to={root + '/revision?concept=' + encodeURIComponent(row.id)}>
            Schedule review
          </Link>
        </div>
        <Link to={root + '/domains/' + encodeURIComponent(row.domainId)}>
          {domains.find((domain) => domain.id === row.domainId)?.name ??
            'Domain'}
        </Link>
        {fields.map(
          ([name, label]) =>
            row[name] && (
              <section key={name}>
                <h2>{label}</h2>
                <p className="sku-text">{row[name]}</p>
              </section>
            ),
        )}
        {row.aliases?.length ? <p>Aliases · {row.aliases.join(', ')}</p> : null}
        {row.tags?.length ? <p>Tags · {row.tags.join(', ')}</p> : null}
        <Relations db={db} row={row} />
        <h2>Evidence</h2>
        {row.evidence && <p className="sku-text">{row.evidence}</p>}
        <ul className="sku-list">
          {evidence.map((item) => (
            <li key={item.id}>
              <Link to={root + '/evidence/' + encodeURIComponent(item.id)}>
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
        <Link to={root + '/evidence/new?concept=' + encodeURIComponent(row.id)}>
          Add evidence
        </Link>
        <h2>Resources</h2>
        <ul className="sku-list">
          {allResources(row).map((item, index) => (
            <li key={index}>
              <Resource db={db} item={item} />
            </li>
          ))}
        </ul>
        <ConnectionsPanel table="skills" id={row.id} />
      </>
    )
  return (
    <>
      <h1>{row ? 'Edit concept' : 'Add a concept'}</h1>
      <Form
        key={id}
        save={async (f) => {
          const domainId = val(f, 'domainId')
          const selection =
            mastery.find((item) => item === val(f, 'mastery')) ?? 'Unexplored'
          const refs = references(f)
          const level = mastery.indexOf(selection)
          const updated = {
            ...blank,
            ...row,
            ...stamp(row ?? undefined),
            domainId,
            arcId: domains.find((domain) => domain.id === domainId)?.arcId,
            name: val(f, 'name'),
            mastery: selection,
            status: legacyStage(selection),
            confidence: optional(f, 'confidence') as Skill['confidence'],
            description: val(f, 'description'),
            notes: val(f, 'notes'),
            examples: val(f, 'examples'),
            terminology: val(f, 'terminology'),
            implementation: val(f, 'implementation'),
            mistakes: val(f, 'mistakes'),
            tradeoffs: val(f, 'tradeoffs'),
            aliases: unique(val(f, 'aliases')),
            tags: unique(val(f, 'tags')),
            parent: conceptIds(f, 'parent')[0],
            prerequisites: conceptIds(f, 'prerequisites'),
            related: conceptIds(f, 'related'),
            books: refs
              .filter((item) => item.kind === 'books')
              .map((item) => item.value),
            chapters: refs
              .filter((item) => item.kind === 'chapters')
              .map((item) => item.value),
            sessions: refs
              .filter((item) => item.kind === 'reading')
              .map((item) => item.value),
            resource:
              row?.resource &&
              refs.some(
                (item) => item.kind === 'link' && item.value === row.resource,
              )
                ? row.resource
                : '',
            resources: refs.filter(
              (item) =>
                item.kind !== 'books' &&
                item.kind !== 'chapters' &&
                item.kind !== 'reading' &&
                !(item.kind === 'link' && item.value === row?.resource),
            ),
            started: row?.started ?? (level >= 2 ? today : undefined),
            understood: row?.understood ?? (level >= 3 ? today : undefined),
            applied: row?.applied ?? (level >= 4 ? today : undefined),
          }
          await saveConcept(db, updated, row ?? undefined, today, updated.arcId)
          edit(false)
          navigate(conceptUrl(updated.id))
        }}
      >
        <Input name="name" label="Concept name" value={row?.name} required />
        <Choice
          name="domainId"
          label="Domain"
          value={row?.domainId ?? params.get('domain') ?? undefined}
          options={domains
            .filter((domain) => !row || domain.arcId === row.arcId)
            .map((domain) => ({
              id: domain.id,
              label: domain.name + (domain.arcId ? ' · Winter Arc' : ''),
            }))}
        />
        <div className="sku-grid">
          <Choice
            name="mastery"
            label="Mastery"
            value={stage(row ?? undefined)}
            options={mastery}
          />
          <Choice
            name="confidence"
            label="Confidence"
            value={row?.confidence}
            options={['Unsure', 'Developing', 'Confident']}
            empty="Unspecified"
          />
        </div>
        {fields.map(([name, label]) => (
          <Area key={name} name={name} label={label} value={row?.[name]} />
        ))}
        <Area
          name="aliases"
          label="Aliases, one per line"
          value={row?.aliases?.join('\n')}
        />
        <Area
          name="tags"
          label="Tags, one per line"
          value={row?.tags?.join('\n')}
        />
        <ConceptPicker
          db={db}
          name="parent"
          label="Parent"
          single
          exclude={row?.id}
          initial={row?.parent ? [row.parent] : []}
        />
        <ConceptPicker
          db={db}
          name="prerequisites"
          label="Prerequisites"
          exclude={row?.id}
          initial={row?.prerequisites}
        />
        <ConceptPicker
          db={db}
          name="related"
          label="Related concepts"
          exclude={row?.id}
          initial={row?.related}
        />
        <Resources db={db} initial={row ? allResources(row) : []} />
      </Form>
      {row && (
        <button type="button" onClick={() => edit(false)}>
          Cancel
        </button>
      )}
    </>
  )
}

function allResources(row: Skill) {
  const linked = [
    ...(row.resources ?? []),
    ...row.books.map((value) => ({ kind: 'books' as const, value })),
    ...row.chapters.map((value) => ({ kind: 'chapters' as const, value })),
    ...row.sessions.map((value) => ({ kind: 'reading' as const, value })),
  ]
  if (row.resource) linked.push({ kind: 'link', value: row.resource })
  return [
    ...new Map(
      linked.map((item) => [item.kind + ':' + item.value, item]),
    ).values(),
  ]
}
