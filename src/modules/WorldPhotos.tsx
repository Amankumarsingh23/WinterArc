import {useState} from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { pictureKey } from '../core/attachment-record'
import { usePicture } from '../core/attachments'
import { isDemoWorkspace } from '../core/workspace-identity'
import { workspace } from '../core/workspace'
import { resurfacing } from './memories/repository'
export type Pictures = Map<string, string>
export function Photo({ id }: { id: string }) {
  const db = workspace(isDemoWorkspace())
  const allowed = useLiveQuery(async () => {
    const row = await db.rows('memories').get(id)
    return row && (await resurfacing(db, [row])).length ? id : null
  }, [db, id])
  const url = usePicture(
    db,
    allowed === id ? pictureKey('memory', id) : undefined,
    false,
  )
  return allowed === id && url ? (
    <img src={url} alt="Linked memory" />
  ) : null
}
export function Gallery({ ids, pics }: { ids?: string[]; pics: Pictures }) {
  return (
    <div className="xp-gallery">
      {ids
        ?.filter((id) => pics.has(id))
        .map((id) => (
          <Link key={id} to={'/atlas/memories/photo/' + encodeURIComponent(id)}>
            <Photo id={id} />
          </Link>
        ))}
    </div>
  )
}
export function Choice({
  label,
  items,
  value = '',
  onChange,
}: {
  label: string
  items: { id: string; title: string }[]
  value?: string
  onChange: (id: string) => void
}) {
  const [q, search] = useState('')
  const chosen = items.find((r) => r.id === value)
  const results = items
    .filter(
      (x) => x.id !== value && x.title.toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, 40)
  return (
    <div>
      {items.length > 40 && (
        <input
          aria-label={'Find ' + label}
          placeholder={'Find ' + label}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <label>
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {value && (
            <option value={value}>{chosen?.title ?? 'Unavailable'}</option>
          )}
          {results.map((r) => (
            <option value={r.id} key={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
export function Photos({
  pics,
  value = [],
  set,
}: {
  pics: Pictures
  value?: string[]
  set: (ids: string[]) => void
}) {
  const [q, search] = useState('')
  const [page, move] = useState(0)
  const matches = [...pics].filter(([, title]) =>
    title.toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <details>
      <summary>
        Memory Lane · {value.filter((id) => pics.has(id)).length} selected
      </summary>
      <input
        placeholder="Find by date or caption"
        aria-label="Filter photos"
        value={q}
        onChange={(e) => {
          search(e.target.value)
          move(0)
        }}
      />
      <div className="xp-grid">
        {matches.slice(page, page + 8).map(([id, title]) => (
          <label key={id}>
            <Photo id={id} />
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...value, id]
                    : value.filter((x) => x !== id),
                )
              }
            />
            {title}
          </label>
        ))}
      </div>
      {!matches.length && <p>No visible photographs.</p>}
      {page > 0 && (
        <button type="button" onClick={() => move(page - 8)}>
          Earlier
        </button>
      )}
      {page + 8 < matches.length && (
        <button type="button" onClick={() => move(page + 8)}>
          More photos
        </button>
      )}
    </details>
  )
}
