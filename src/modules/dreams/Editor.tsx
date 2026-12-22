import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import { sources, states } from '../../core/dream-schema'
import { resurfacing } from '../memories/repository'
import {
  blank,
  save,
  key,
  paths,
  root,
  type Dream,
  type Ref,
} from './repository'

function Connections({
  db,
  refs,
  change,
}: {
  db: World['db']
  refs: Ref[]
  change: (refs: Ref[]) => void
}) {
  const [table, setTable] = useState<Ref['table']>(
    refs[0]?.table ?? 'lifeEntries',
  )
  const [query, search] = useState('')
  const options = useLiveQuery(async () => {
    const rows =
      table === 'letters'
        ? await db.envelopes.toArray()
        : table === 'memories'
          ? await resurfacing(db, await db.rows('memories').toArray())
          : await db.rows(table).toArray()
    return {
      table,
      items: rows.map((r) => ({
        id: r.id,
        label:
          ('first' in r && r.first ? 'First · ' : '') +
          (table === 'letters' && 'sealed' in r && r.sealed && !r.opened
            ? 'Sealed letter · ' + r.created.slice(0, 10)
            : 'title' in r && r.title
              ? r.title
              : 'name' in r
                ? r.name
                : 'date' in r
                  ? r.date + ('caption' in r ? ' ' + (r.caption || '') : '')
                  : r.id),
      })),
    }
  }, [db, table])
  const records = options?.table === table ? options.items : []
  return (
    <section>
      <h3>Across Atlas</h3>
      {refs.map((r) => (
        <p key={key(r)}>
          <Link
            to={'/atlas/' + paths[r.table][1] + '/' + encodeURIComponent(r.id)}
          >
            {paths[r.table][0]} ·{' '}
            {r.table === table
              ? records.find((o) => o.id === r.id)?.label || 'Unavailable'
              : r.id.slice(0, 8)}
          </Link>{' '}
          <button
            type="button"
            onClick={() => change(refs.filter((x) => key(x) !== key(r)))}
          >
            Unlink
          </button>
        </p>
      ))}
      <div className="row">
        <select
          aria-label="Source world"
          value={table}
          onChange={(e) => {
            setTable(e.target.value as Ref['table'])
            search('')
          }}
        >
          {sources.map((s) => (
            <option key={s} value={s}>
              {paths[s][0]}
            </option>
          ))}
        </select>
        <input
          placeholder="Find a record"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Link record"
          value=""
          onChange={(e) => change([...refs, { table, id: e.target.value }])}
        >
          <option disabled value="">
            Link a record…
          </option>
          {records
            .filter(
              (o) =>
                o.label.toLowerCase().includes(query.toLowerCase()) &&
                !refs.some((r) => r.table === table && r.id === o.id),
            )
            .slice(0, 50)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
        </select>
      </div>
    </section>
  )
}

export function Editor({
  world,
  initial,
  categories,
}: {
  world: World
  initial?: Dream
  categories: string[]
}) {
  const [params] = useSearchParams()
  const [d, set] = useState<Dream>(() => {
    if (initial) return initial
    const book = params.get('book')
    const draft = blank()
    if (book) draft.refs = [{table:'books', id:book}]
    return draft
  })
  const [error, fail] = useState('')
  const go = useNavigate()
  const update = (patch: Partial<Dream>) => set({ ...d, ...patch })
  const original = d.history[0] ?? initial
  function field(name: keyof Dream, label: string, type = 'text') {
    const props = {
      value: String(d[name] ?? ''),
      onChange: (e: { target: { value: string } }) => {
        const v = e.target.value
        update({
          [name]:
            type === 'number'
              ? v
                ? Number(v)
                : undefined
              : type === 'date'
                ? v || undefined
                : v,
        })
      },
    }
    return (
      <label>
        {label}
        {type === 'long' ? (
          <textarea rows={3} {...props} />
        ) : (
          <input
            {...props}
            type={type}
            required={name === 'title'}
            list={name === 'category' ? 'categories' : undefined}
            min={type === 'number' ? 0 : undefined}
            step={type === 'number' ? 'any' : undefined}
          />
        )}
      </label>
    )
  }
  const flags = {
    selected: '30 Before 30',
    small: 'Small Adventures',
    loved: 'For the People I Love',
    first: 'Firsts of My Life',
    wish: 'Life Wishlist',
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          if (!d.title.trim()) return fail('Give this dream a title.')
          for (const ref of d.refs) {
            if (!initial && ref.table==='books' && !await world.db.rows('books').get(ref.id))
              return fail('Remove the unavailable book before saving.')
          }
          await save(world.db, d)
          go(root + '/catalogue')
        } catch (err) {
          fail(String(err))
        }
      }}
    >
      <h1>{initial ? 'Revisit a dream' : 'Capture a dream'}</h1>
      {field('title', 'Title')}
      {field('why', 'Why this matters', 'long')}
      <div className="row">
        <label>
          Status
          <select
            value={d.status}
            onChange={(e) =>
              update({ status: e.target.value as Dream['status'] })
            }
          >
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {field('category', 'Category or new name')}
        <datalist id="categories">
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </datalist>
      </div>
      <div className="row">
        {Object.entries(flags).map(([k, v]) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={Boolean(d[k as keyof Dream])}
              onChange={(e) => update({ [k]: e.target.checked })}
            />{' '}
            {v}
          </label>
        ))}
      </div>
      {d.loved && (
        <p>
          Kept off the home page, calendar and newspaper. Visible in your
          private catalogue and complete backups.
        </p>
      )}
      {d.status === 'Fulfilled' && (
        <section>
          <h2>Dream to Reality</h2>
          <p>{original?.why || d.why}</p>
          {field('completed', 'Achievement date', 'date')}
          {field('actual', 'What happened', 'long')}
          {field('reflection', 'How it felt', 'long')}
          <p>Choose Memory Lane below to link photographs.</p>
        </section>
      )}
      <details open={!!initial}>
        <summary>Details, steps & sources</summary>
        {field('description', 'Description', 'long')}
        {field('tags', 'Tags')}
        <div className="row">
          {field('target', 'Personal target', 'date')}
          {field('cost', 'Estimated cost', 'number')}
          {field('currency', 'Currency')}
        </div>
        {field('steps', 'Steps & milestones', 'long')}
        {field('links', 'Sources & references · one per line', 'long')}
        {d.links
          .split('\n')
          .filter((s) => /^https?:\/\//i.test(s))
          .map((s, i) => (
            <p key={i}>
              <a href={s} target="_blank" rel="noreferrer">
                {s}
              </a>
            </p>
          ))}
      </details>
      <Connections
        db={world.db}
        refs={d.refs}
        change={(refs) => update({ refs })}
      />
      {d.history.length > 0 && (
        <details>
          <summary>How my intentions changed</summary>
          {d.history.map((h) => (
            <section key={h.updated}>
              <small>
                {h.updated.slice(0, 10)} · {h.status} {h.target}
              </small>
              <h3>{h.title}</h3>
              <p>{h.why}</p>
              <p>{h.description}</p>
              <p>
                {h.completed} {h.actual}
              </p>
              <p>{h.reflection}</p>
            </section>
          ))}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button className="primary">Save dream</button>{' '}
        <Link to={root}>Cancel</Link>
      </footer>
    </form>
  )
}
