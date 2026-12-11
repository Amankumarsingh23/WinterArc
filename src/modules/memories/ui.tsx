import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { Camera } from 'lucide-react'
import { usePicture } from '../../core/attachments'
import type { Row, WinterDB } from '../../core/database'
import {
  attachmentKey,
  isDaily,
  photoArc,
  type Photo,
  type PhotoCollection,
} from './repository'

export const memoryRoot = '/atlas/memories'
export const photoPath = (id: string) =>
  memoryRoot + '/photo/' + encodeURIComponent(id)
export const collectionPath = (id: string) =>
  memoryRoot + '/collection/' + encodeURIComponent(id)
export type MemoryContext = {
  db: WinterDB
  today: string
  arcs: Row<'arcs'>[]
  active?: string
  lastBackup?: string
}
export const value = (data: FormData, key: string) =>
  String(data.get(key) ?? '').trim()
export const tags = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean),
  ),
]

export function Image({
  db,
  photo,
  full = false,
}: {
  db: WinterDB
  photo: Photo
  full?: boolean
}) {
  const src = usePicture(db, attachmentKey(photo.id), !full)
  return (
    <div className={'ml-image' + (full ? ' ml-image-full' : '')}>
      {src ? (
        <img
          src={src}
          alt={photo.caption || 'Photograph from ' + photo.date}
          loading={full ? 'eager' : 'lazy'}
        />
      ) : (
        <Camera aria-hidden="true" />
      )}
    </div>
  )
}
export function Grid({
  db,
  rows,
  compact = false,
}: {
  db: WinterDB
  rows: Photo[]
  compact?: boolean
}) {
  if (!rows.length)
    return <p className="ml-muted">No photographs in this view.</p>
  return (
    <div className={'ml-grid' + (compact ? ' ml-contact' : '')}>
      {rows.map((photo) => (
        <Link className="ml-print" key={photo.id} to={photoPath(photo.id)}>
          <Image db={db} photo={photo} />
          <span>
            <time dateTime={photo.date}>{photo.date}</time>
            {photo.favorite && ' · Favourite'}
          </span>
          {photo.caption && <strong>{photo.caption}</strong>}
        </Link>
      ))}
    </div>
  )
}
export function Label({ photo, arcs }: { photo: Photo; arcs: Row<'arcs'>[] }) {
  return (
    <p className="ml-muted">
      {photo.date} ·{' '}
      {isDaily(photo) ? 'Daily photograph' : 'Gallery photograph'} ·{' '}
      {arcs.find((arc) => arc.id === photoArc(photo))?.name ?? 'Outside an arc'}
    </p>
  )
}
export function Header({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <header className="ml-heading">
      <h1>{title}</h1>
      {children && <div className="ml-actions">{children}</div>}
    </header>
  )
}
export function CollectionCards({
  db,
  rows,
  covers,
}: {
  db: WinterDB
  rows: PhotoCollection[]
  covers: Map<string, Photo>
}) {
  if (!rows.length) return <p className="ml-muted">No collections yet.</p>
  return (
    <div className="ml-grid">
      {rows.map((row) => {
        const cover = covers.get(row.cover ?? row.photos[0])
        return (
          <Link className="ml-print" key={row.id} to={collectionPath(row.id)}>
            {cover ? (
              <Image db={db} photo={cover} />
            ) : (
              <div className="ml-image">
                <Camera aria-hidden="true" />
              </div>
            )}
            <strong>{row.title}</strong>
            <span>
              {row.photos.length} photographs{row.archived ? ' · Archived' : ''}
            </span>
          </Link>
        )
      })}
    </div>
  )
}
export function Form({
  children,
  submit,
  label,
}: {
  children: ReactNode
  submit: (data: FormData) => Promise<void>
  label: string
}) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await submit(new FormData(event.currentTarget))
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not save changes.',
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <form className="ml-form" onSubmit={save}>
      <fieldset disabled={busy}>{children}</fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="ml-primary" disabled={busy}>
        {busy ? 'Working…' : label}
      </button>
    </form>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const node = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = node.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      className="ml-modal"
      ref={node}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <header className="ml-heading">
        <h2>{title}</h2>
        <button onClick={close}>Close</button>
      </header>
      {children}
    </dialog>
  )
}
