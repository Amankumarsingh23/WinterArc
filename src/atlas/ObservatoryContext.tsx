import Dexie from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePicture } from '../core/attachments'
import { pictureKey, type Picture } from '../core/attachment-record'
import type { Row, WinterDB } from '../core/database'
import type { Envelope } from '../core/envelope'
import { formatDay, localDay } from '../core/date-label'
import { isDemoWorkspace, workspaceName } from '../core/workspace-identity'

function MemoryNote({
  db,
  memory,
}: {
  db: Pick<WinterDB, 'pictures'>
  memory: Row<'memories'>
}) {
  const url = usePicture(db, pictureKey('memory', memory.id), true)
  return (
    <Link
      className="observatory-memory"
      to={'/atlas/memories/photo/' + encodeURIComponent(memory.id)}
    >
      <span className="observatory-photo">
        {url && <img src={url} alt="" width="120" height="92" loading="lazy" />}
      </span>
      <span>
        <time dateTime={memory.date}>{formatDay(memory.date)}</time>
        <strong>{memory.caption || 'Daily photograph'}</strong>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </Link>
  )
}

const workspaces = [
  new Dexie(workspaceName(false)),
  new Dexie(workspaceName(true)),
] as const

export default function ObservatoryContext({
  showMemories,
  children,
}: {
  showMemories: boolean
  children: React.ReactNode
}) {
  const [demo] = useState(isDemoWorkspace)
  const db = workspaces[Number(demo)]
  const context = useLiveQuery(async () => {
    try {
      if (!db.isOpen()) await db.open()
      const settings = db.table<Row<'settings'>, string>('settings')
      const arcs = db.table<Row<'arcs'>, string>('arcs')
      const memoryTable =
        showMemories && db.tables.find((table) => table.name === 'memories')
      const memories = memoryTable
        ? db.table<Row<'memories'>, string>('memories')
        : undefined
      const collections = memories && db.tables.some((table) => table.name === 'photoCollections')
        ? db.table<Row<'photoCollections'>, string>('photoCollections')
        : undefined
      const envelopes = db.tables.some(table => table.name === 'envelopes') ? db.table<Envelope, string>('envelopes') : undefined
      return await db.transaction(
        'r',
        [settings, arcs, ...(memories ? [memories] : []), ...(collections ? [collections] : []), ...(envelopes ? [envelopes] : [])],
        async () => {
          const preferences = await settings.get('preferences')
          const today = localDay(preferences?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
          const ready = preferences?.capsuleReadiness !== false && Boolean(await envelopes?.where('[state+eligibility]').between(['Sealed', ''], ['Sealed', today], true, true).first())
          const rows = await arcs.toArray()
          const arc =
            rows.find((row) => row.id === preferences?.active) ??
            rows.find((row) => !row.archived) ??
            rows[0]
          if (!arc) return { arc, ready, memories: [] }
          const recent = await memories
            ?.where('[arcId+date]')
            .between([arc.id, Dexie.minKey], [arc.id, Dexie.maxKey], true, true)
            .reverse()
            .filter((row) => !row.hidden && row.kind !== 'gallery')
            .limit(12)
            .toArray()
          const ids = recent?.map((row) => row.id) ?? []
          const related = ids.length ? await collections?.where('photos').anyOf(ids).distinct().toArray() : undefined
          const hidden = new Set(related?.filter((row) => row.kind === 'album' && row.hidden).flatMap((row) => row.photos))
          return { arc, ready, memories: (recent ?? []).filter((row) => !hidden.has(row.id)).slice(0, 2) }
        },
      )
    } catch {
      return null
    }
  }, [db, showMemories])
  return (
    <>
      {context?.arc && (
        <section
          className="observatory-arc"
          aria-label={
            context.arc.archived ? 'Viewing archived arc' : 'Current arc'
          }
        >
          <span>
            {demo
              ? 'Demo workspace'
              : context.arc.archived
                ? 'Viewing archived arc'
                : 'Current arc'}
          </span>
          <Link to="/">
            <strong>{context.arc.name}</strong>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </section>
      )}
      {children}
      {context?.ready && <p><Link to="/atlas/time-capsule/archive?ready=1">Letters are ready to open</Link></p>}
      {context && context.memories.length > 0 && (
        <section className="atlas-section observatory-memories">
          <div className="atlas-section-title">
            <h2>Recent memories</h2>
            <Link to="/atlas/memories">
              Memory Lane <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="observatory-memory-grid">
            {context.memories.map((memory) => (
              <MemoryNote
                key={memory.id}
                memory={memory}
                db={{ pictures: db.table<Picture, string>('pictures') }}
              />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
