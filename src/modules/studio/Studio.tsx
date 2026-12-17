import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { download } from '../../core/backup'
import {
  contracts,
  kinds,
  fields,
  prompt,
  bytes,
  type Input,
  type Kind,
} from './contracts'
import { parse, encode, mapRows } from './formats'
import { preview, message, type Decision, type Action } from './engine'
import { commit, undo, history } from './journal'
import './studio.css'

export default function Studio() {
  const [params, set] = useSearchParams()
  const k = kinds.find((x) => x === params.get('dataset')) ?? 'books'
  return (
    <main className="studio">
      <div>
        <header>
          <Link to="/atlas">Atlas</Link> / <Link to="/settings">Settings</Link>
          <h1>Data Studio</h1>
          <p>
            {isDemoWorkspace() ? 'Demo workspace' : 'Local workspace'} · CSV,
            TSV and JSON · Version 1
          </p>
        </header>
        <label>
          Destination
          <select value={k} onChange={(e) => set({ dataset: e.target.value })}>
            {kinds.map((x) => (
              <option key={x} value={x}>
                {contracts[x].world} / {contracts[x].name}
              </option>
            ))}
          </select>
        </label>
        <Desk key={k} k={k} />
      </div>
    </main>
  )
}
const size = 20
function Desk({ k }: { k: Kind }) {
  const [db] = useState(() => workspace(isDemoWorkspace()))
  const batches = useLiveQuery(() => history(db), [db])
  const c = contracts[k]
  const [text, setText] = useState(''),
    [status, tell] = useState(''),
    [error, fail] = useState('')
  const [rows, setRows] = useState<Input[]>([]),
    [mapping, map] = useState<Record<string, string>>({})
  const [plan, show] = useState<Decision[]>([]),
    [page, turn] = useState(0),
    [busy, lock] = useState(false),
    [include, privacy] = useState(false)
  const count = (action: Action) =>
    plan.filter((d) => d.action === action).length
  const added = count('Add'),
    updated = count('Update')
  async function run(task: () => Promise<void>) {
    fail('')
    tell('')
    lock(true)
    try {
      await task()
    } catch (e) {
      fail(message(e))
    } finally {
      lock(false)
    }
  }
  function reset(value: string) {
    setText(value)
    show([])
    setRows([])
    turn(0)
    fail('')
    tell('')
  }
  function read() {
    const data = parse(text, k)
    const headers = [...new Set(data.flatMap(Object.keys))]
    map(
      Object.fromEntries(
        headers.map((h) => [
          h,
          c.columns.find((x) => x.toLowerCase() === h.trim().toLowerCase()) ??
            '',
        ]),
      ),
    )
    setRows(data)
    show([])
  }
  async function save(csv: boolean, template = false) {
    const data = template ? [] : await db.rows(k).toArray()
    if (!template && !data.length) throw Error('This dataset is empty.')
    const content = encode(k, data, csv, include, template)
    download(
      new Blob([content], {
        type: csv ? 'text/csv;charset=utf-8' : 'application/json',
      }),
      k + (template ? '-template' : '') + (csv ? '.csv' : '.json'),
    )
  }
  function decide(action: Action, index?: number) {
    show(
      plan.map((row, i) =>
        (index === undefined || index === i) &&
        (action === 'Skip' || (action === 'Add' ? row.add : row.update))
          ? { ...row, action }
          : row,
      ),
    )
  }
  return (
    <>
      <fieldset disabled={busy}>
        <section>
          <div className="st-tools">
            <button onClick={() => run(() => save(true, true))}>
              CSV template
            </button>
            <button onClick={() => run(() => save(false, true))}>
              JSON template
            </button>
            <button
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(prompt(k))
                  tell('Prompt copied.')
                })
              }
            >
              Copy AI Prompt
            </button>
          </div>
          <details>
            <summary>Fields &amp; allowed values</summary>
            <p>
              {c.rules} Match references with IDs from your workspace. Duplicate
              check uses {c.match.join(', ')} and stable identifiers.
            </p>
            {fields(k).map((f) => (
              <p key={f.key}>
                <b>{f.key}</b> · {f.description}
              </p>
            ))}
          </details>
          <details>
            <summary>Export {c.name}</summary>
            <p>
              Exports all supported rows. Use JSON for exact lists and
              references. Use workspace backup for attachments. Files larger
              than 10 MiB or 5,000 records need splitting before import.
            </p>
            <label>
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => privacy(e.target.checked)}
              />{' '}
              Include private notes, addresses, coordinates, reviews and solutions
            </label>
            <div className="st-tools">
              <button onClick={() => run(() => save(true))}>Export CSV</button>
              <button onClick={() => run(() => save(false))}>
                Export JSON
              </button>
            </div>
          </details>
        </section>
        <section>
          <h2>1 · Bring in records</h2>
          <label>
            Paste CSV, TSV or JSON
            <textarea
              rows={plan.length ? 2 : 5}
              value={text}
              onChange={(e) => reset(e.target.value)}
              placeholder={c.columns.slice(2, 7).join(',')}
            />
          </label>
          <div className="st-tools">
            <input
              type="file"
              aria-label="Choose data file"
              accept=".csv,.tsv,.json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file)
                  void run(async () => {
                    if (file.size > bytes) throw Error('Maximum 10 MiB.')
                    reset(await file.text())
                  })
              }}
            />
            <button
              className="st-go"
              disabled={!text.trim()}
              onClick={() => run(async () => read())}
            >
              Map columns
            </button>
          </div>
          <small>Up to 5,000 rows · 10 MiB · 100 columns</small>
        </section>
        {!!rows.length && (
          <section>
            <h2>2 · Map {rows.length} rows</h2>
            <details open={!plan.length}>
              <summary>Column mapping</summary>
              <div className="st-grid">
                {Object.entries(mapping).map(([key, value]) => (
                  <label key={key}>
                    {key}
                    <select
                      value={value}
                      onChange={(e) => {
                        map({ ...mapping, [key]: e.target.value })
                        show([])
                      }}
                    >
                      <option value="">Ignore</option>
                      {c.columns.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </details>
            <button
              className="st-go"
              onClick={() =>
                run(async () => {
                  show(await preview(db, k, mapRows(rows, mapping)))
                  turn(0)
                })
              }
            >
              Preview records
            </button>
          </section>
        )}
        {!!plan.length && (
          <section>
            <h2>3 · Review changes</h2>
            <p>
              {c.world} / {c.name} · {added} additions · {updated} updates ·{' '}
              {count('Skip')} skipped ·{' '}
              {plan.filter((d) => !d.add && !d.update).length} blocked
            </p>
            <div className="st-tools">
              <button onClick={() => decide('Skip')}>Skip all</button>
              <button onClick={() => decide('Add')}>
                Add all eligible separately
              </button>
              <button onClick={() => decide('Update')}>
                Update all matches
              </button>
            </div>
            {plan.slice(page, page + size).map((d, j) => {
              const i = page + j
              return (
                <article key={i + JSON.stringify(d.input)}>
                  <div className="st-row">
                    <div>
                      <b>
                        {i + 1} ·{' '}
                        {String(
                          d.input.title ||
                            d.input.displayName ||
                            d.input.date ||
                            d.input.id ||
                            'Record',
                        )}
                      </b>
                      <br />
                      {d.message}
                      {d.action === 'Update' && d.before && (
                        <p>
                          Updating{' '}
                          {String(
                            d.before.title ?? d.before.date ?? d.before.id,
                          )}{' '}
                          · {d.before.id}
                        </p>
                      )}
                    </div>
                    <select
                      aria-label={'Decision ' + (i + 1)}
                      value={d.action}
                      onChange={(e) => decide(e.target.value as Action, i)}
                    >
                      <option>Skip</option>
                      {d.add && <option>Add</option>}
                      {d.update && <option>Update</option>}
                    </select>
                  </div>
                  <details>
                    <summary>Inspect or edit row</summary>
                    {d.before && <p>Existing record · {d.before.id}</p>}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        const form = new FormData(e.currentTarget)
                        void run(async () => {
                          const input = Object.fromEntries(form)
                          const next = await preview(
                            db,
                            k,
                            plan.map((r, n) => (n === i ? input : r.input)),
                          )
                          show(next)
                          tell('Revalidated all rows. Review decisions again.')
                        })
                      }}
                    >
                      <div className="st-grid">
                        {c.columns.map((key) => (
                          <label key={key}>
                            {key}
                            <textarea
                              name={key}
                              rows={1}
                              defaultValue={display(d.input[key])}
                            />
                            {d.before && (
                              <small>Existing · {display(d.before[key])}</small>
                            )}
                          </label>
                        ))}
                      </div>
                      <button>Apply edit &amp; recheck</button>
                    </form>
                  </details>
                </article>
              )
            })}
            <div className="st-tools">
              {plan.length > size && (
                <>
                  <button disabled={!page} onClick={() => turn(page - size)}>
                    Previous
                  </button>
                  {page + 1}–{Math.min(page + size, plan.length)} /{' '}
                  {plan.length}
                  <button
                    disabled={page + size >= plan.length}
                    onClick={() => turn(page + size)}
                  >
                    Next
                  </button>
                </>
              )}
              <button
                className="st-go"
                disabled={!added && !updated}
                onClick={() =>
                  run(async () => {
                    if (
                      !confirm(
                        c.world +
                          ' / ' +
                          c.name +
                          ' — Add ' +
                          added +
                          ', update ' +
                          updated +
                          ', skip ' +
                          count('Skip') +
                          '?',
                      )
                    )
                      return
                    const result = await commit(db, k, plan)
                    reset('')
                    tell(
                      'Imported ' +
                        (result.added + result.updated) +
                        ' records. See history below.',
                    )
                  })
                }
              >
                Confirm import ({added + updated})
              </button>
            </div>
          </section>
        )}
        <section>
          <h2>Import history</h2>
          <p>
            Last 10 batches on this device. Restoring a workspace clears undo
            history.
          </p>
          {batches?.map((b) => (
            <article key={b.id} className="st-row">
              <div>
                <b>{contracts[b.dataset].name}</b> ·{' '}
                {new Date(b.at).toLocaleString()}
                <br />
                {b.added} added · {b.updated} updated · {b.skipped} skipped
              </div>
              <button
                onClick={() =>
                  run(async () => {
                    if (confirm('Undo this entire batch?')) {
                      await undo(db, b.id)
                      show([])
                      tell('Batch undone.')
                    }
                  })
                }
              >
                Undo
              </button>
            </article>
          ))}
        </section>
      </fieldset>
      {(error || status || busy) && (
        <aside role={error ? 'alert' : 'status'}>
          {error || (busy ? 'Working locally…' : status)}
        </aside>
      )}
    </>
  )
}
function display(v: unknown) {
  return typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')
}
