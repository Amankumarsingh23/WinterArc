import { lazy, Suspense } from 'react'
import { signals } from './desk-signals'
import { windowLight } from './local-sky'
import { openCapture } from './capture-trigger'
import type { Choices, Study } from './study'
import type { Destination } from './destinations'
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

export const workspaces = [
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
      const collections =
        memories && db.tables.some((table) => table.name === 'photoCollections')
          ? db.table<Row<'photoCollections'>, string>('photoCollections')
          : undefined
      const envelopes = db.tables.some((table) => table.name === 'envelopes')
        ? db.table<Envelope, string>('envelopes')
        : undefined
      return await db.transaction(
        'r',
        [
          settings,
          arcs,
          ...(memories ? [memories] : []),
          ...(collections ? [collections] : []),
          ...(envelopes ? [envelopes] : []),
        ],
        async () => {
          const preferences = await settings.get('preferences')
          const today = localDay(
            preferences?.zone ??
              Intl.DateTimeFormat().resolvedOptions().timeZone,
          )
          const ready =
            preferences?.capsuleReadiness !== false &&
            Boolean(
              await envelopes
                ?.where('[state+eligibility]')
                .between(['Sealed', ''], ['Sealed', today], true, true)
                .first(),
            )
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
          const related = ids.length
            ? await collections?.where('photos').anyOf(ids).distinct().toArray()
            : undefined
          const hidden = new Set(
            related
              ?.filter((row) => row.kind === 'album' && row.hidden)
              .flatMap((row) => row.photos),
          )
          return {
            arc,
            ready,
            memories: (recent ?? [])
              .filter((row) => !hidden.has(row.id))
              .slice(0, 2),
          }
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
      {context?.ready && (
        <p>
          <Link to="/atlas/time-capsule/archive?ready=1">
            Letters are ready to open
          </Link>
        </p>
      )}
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

const DeskItems = lazy(() => import('./desk-items'))
export function DeskLinks({
  choices: c,
  items,
  study,
  now,
  updateStudy,
}: {
  choices: Choices
  items: Destination[]
  study: Study
  now: Date
  updateStudy: (value: Choices) => void
}) {
  const [demo] = useState(isDemoWorkspace)
  const db = workspaces[Number(demo)]
  const allowed = items.map((item) => item.id)
  const libraryVisible = allowed.includes('library')
  const hasTimer = useLiveQuery(async () => {
    if (!libraryVisible) return false
    try {
      if (!db.isOpen()) await db.open()
      if (!db.tables.some(t=>t.name==='settings')) return false
      return Boolean((await db.table<Row<'settings'>,string>('settings').get('preferences'))?.readingTimer)
    } catch { return false }
  }, [db,libraryVisible])
  const day = windowLight(now).day
  const change = (patch: Partial<Choices>) => updateStudy({ ...c, ...patch })
  const recent = useLiveQuery(
    () => (c.objects ? signals(db, allowed, day) : Promise.resolve([])),
    [db, items, day, c.objects],
  )
  const align = (x: number, w: number) => ({
    left: (study.flip ? 630 - x - w : x) / 6.3 + '%',
    width: w / 6.3 + '%',
  })
  return (
    <>
      <button
        className="study-hit"
        title="Toggle desk lamp"
        aria-label="Toggle desk lamp"
        aria-pressed={c.lamp < 0 ? windowLight(now).dark > 0.2 : !!c.lamp}
        style={{
          ...align(study.variant === 2 ? 68 : 28, 88),
          bottom: '19%',
          height: '26%',
        }}
        onClick={() =>
          change({
            lamp:
              c.lamp < 0 ? Number(windowLight(now).dark <= 0.2) : 1 - c.lamp,
          })
        }
      />
      <button
        className="study-hit"
        style={align(218 + [0, 33, -17][study.variant], 142)}
        aria-label="Capture from notebook"
        title="Quick capture"
        onClick={() => openCapture()}
      />
      <Link
        className="study-hit"
        style={{ ...align(483, 119), height: '29%', bottom: '7%' }}
        to="/atlas/discover"
        aria-label="Explore with telescope"
        title="Discover"
      />
      {allowed.includes('library') && (
        <Link
          className="study-hit"
          style={align(10, 106)}
          to={hasTimer ? '/atlas/library?action=resume' : '/atlas/library'}
          aria-label={hasTimer ? 'Return to reading timer' : 'Open Library'}
          title={hasTimer ? 'Return to reading timer' : 'Library'}
        />
      )}
      {allowed.includes('life-calendar') &&
        (now.getHours() < 5 || now.getHours() >= 12) && (
          <Link
            className="study-hit"
            style={{ ...align(165, 50), bottom: '22%', height: '13%' }}
            to="/atlas/calendar/day"
            aria-label="Open Day Machine"
            title="Day Machine"
          />
        )}
      {c.objects && recent?.length ? (
        <Suspense fallback={null}>
          <DeskItems recent={recent ?? []} allowed={allowed} study={study} />
        </Suspense>
      ) : null}
    </>
  )
}
