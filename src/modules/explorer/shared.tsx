import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { pictureKey } from '../../core/attachment-record'
import { usePicture } from '../../core/attachments'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { workspace } from '../../core/workspace'
import { resurfacing } from '../memories/repository'
import type { Journey, Place } from './repository'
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
    <img src={url} alt="Linked travel memory" />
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
export const locale = (p: Place) =>
  [p.city, p.region, p.country].filter(Boolean).join(' · ')
export function Connections({ row }: { row: Place | Journey }) {
  return (
    <div className="xp-bar">
      {[
        ['Arc Hall', 'arcs/arc', row.arcId],
        ['Life in Chapters', 'chapters/entry', row.lifeId],
        ['Before 30', 'before-30/edit', row.dreamId],
        ['Second Brain', 'second-brain/note', row.brainId],
      ].map(([label, path, id]) =>
        id ? (
          <Link
            key={label}
            to={'/atlas/' + path + '/' + encodeURIComponent(id)}
          >
            {label} ↗
          </Link>
        ) : null,
      )}
    </div>
  )
}
export function Stamp({ p, date }: { p: Place; date: string }) {
  const seed = [...p.id].reduce((a, b) => (a * 31 + b.charCodeAt(0)) >>> 0, 0)
  return (
    <div
      className={'xp-stamp ink' + (seed % 3)}
      style={{ transform: 'rotate(' + ((seed % 11) - 5) + 'deg)' }}
    >
      <small>{p.country || 'EXPLORER'}</small>
      <svg viewBox="0 0 100 28" width="100" aria-hidden="true">
        <path
          stroke="currentColor"
          fill="none"
          strokeWidth="2"
          d={
            [
              'M5 26L30 7L46 22L65 2L95 26ZM56 12l10 3 8-6',
              'M5 23q15-8 30 0t30 0t30 0M40 18l12-15v15ZM56 18V7l10 11Z',
              'M6 25h88M28 24V13h44v11M39 13Q50 -7 61 13M20 24V4m60 0v20',
            ][seed % 3]
          }
        />
      </svg>
      <strong>{p.title}</strong>
      <small>{date}</small>
    </div>
  )
}
