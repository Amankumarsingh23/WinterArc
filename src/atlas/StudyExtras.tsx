import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { isDemoWorkspace } from '../core/workspace-identity'
import { pictureKey, type Picture } from '../core/attachment-record'
import type { Row } from '../core/database'
import { workspaces } from './ObservatoryContext'
import { ObservatoryArtwork, DeskCompass } from './ObservatoryArtwork'
import type { Destination } from './destinations'
import { rooms, views, type Study, type Choices } from './study'

type Props = {
  items: Destination[]
  choices: Choices
  study: Study
  now: Date
  panel: boolean
  setPanel: (v: boolean) => void
  saved: boolean
  updateStudy: (v: Choices) => void
  quiet: boolean
  setQuiet: (v: boolean) => void
}
function Modal({
  close,
  children,
  label,
}: {
  close: () => void
  children: ReactNode
  label: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const trigger = document.activeElement
    const el = ref.current!
    el.showModal()
    return () => {
      el.close()
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="study-modal"
      onCancel={close}
    >
      {children}
    </dialog>
  )
}
function useUrl(blob?: Blob) {
  const [image, set] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    set({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return image?.blob === blob ? image?.url : undefined
}
function Thumbnail({ blob }: { blob: Blob }) {
  const src = useUrl(blob)
  return src ? <img src={src} alt="" width="76" height="52" /> : null
}
export default function StudyExtras({
  items,
  choices: c,
  study,
  now,
  panel,
  setPanel,
  saved,
  updateStudy,
  quiet,
  setQuiet,
}: Props) {
  const [demo] = useState(isDemoWorkspace)
  const [browse, setBrowse] = useState(false)
  const [limit, setLimit] = useState(24)
  const choosing = panel && browse
  const db = workspaces[Number(demo)]
  const allowed = items.map((item) => item.id)
  const memories = allowed.includes('memories')

  const photo = memories ? c.photo : ''
  const photos = useLiveQuery(async () => {
    if (!memories || (!photo && !choosing)) return []
    try {
      if (!db.isOpen()) await db.open()
      const rows = db.table<Row<'memories'>, string>('memories')
      const albums = db.table<Row<'photoCollections'>, string>(
        'photoCollections',
      )
      const pics = db.table<Picture, string>('pictures')
      return await db.transaction('r', [rows, albums, pics], async () => {
        const hidden = new Set(
          (await albums.filter((a) => a.hidden === true).toArray()).flatMap(
            (a) => a.photos,
          ),
        )
        const choices = choosing
          ? await rows
              .orderBy('date')
              .reverse()
              .filter((m) => !m.hidden && !hidden.has(m.id))
              .limit(limit)
              .toArray()
          : [await rows.get(photo)]
        if (choosing && photo && !choices.some((m) => m?.id === photo))
          choices.push(await rows.get(photo))
        const visible = choices.flatMap((m) =>
          m && !m.hidden && !hidden.has(m.id) ? [m.id] : [],
        )
        const list = await pics.bulkGet(
          visible.map((id) => pictureKey('memory', id)),
        )
        return list.flatMap((p, i) =>
          p
            ? [
                {
                  id: visible[i],
                  thumbnail: p.thumbnail,
                  image: visible[i] === photo ? p.image : undefined,
                },
              ]
            : [],
        )
      })
    } catch {
      return []
    }
  }, [db, memories, photo, choosing, limit])
  const url = useUrl(photos?.find((p) => p.id === photo)?.image)
  const change = (patch: Partial<Choices>) => updateStudy({ ...c, ...patch })
  const art = (
    <ObservatoryArtwork
      date={now}
      study={study}
      shape={c.shape}
      ink={c.ink}
      photo={url}
    />
  )
  const select = (
    field: 'room' | 'view' | 'shape' | 'tint' | 'lamp',
    label: string,
    options: string[],
  ) => (
    <label>
      {label}
      <select
        value={c[field]}
        onChange={(e) =>
          change({
            [field]: Number(e.target.value),
            ...(field === 'view' ? { photo: '', offset: 0 } : {}),
          })
        }
      >
        {options.map((option, i) => (
          <option key={option} value={i - (field === 'shape' ? 0 : 1)}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <>
      {art}{' '}
      {quiet && (
        <Modal label="Quiet mode" close={() => setQuiet(false)}>
          <div className="study-quiet">
            {art}
            <DeskCompass />
            <button className="study-close" onClick={() => setQuiet(false)}>
              Leave quiet mode
            </button>
          </div>
        </Modal>
      )}
      {panel && (
        <Modal
          label="Change the view"
          close={() => {
            setBrowse(false)
            setPanel(false)
          }}
        >
          <div className="study-panel">
            <h2>Change the view</h2>
            <p>
              {rooms[study.room]} · {url ? 'My photograph' : views[study.view]}
            </p>
            <button
              onClick={() =>
                change({
                  offset: (c.offset + 1) % 1000000,
                  room: -1,
                  view: -1,
                  photo: '',
                })
              }
            >
              Surprise me
            </button>
            <button
              onClick={() =>
                change({ room: -1, view: -1, offset: 0, photo: '' })
              }
            >
              Today's view
            </button>
            {select('lamp', 'Lamp', ['Automatic', 'Off', 'On'])}
            {select('room', 'Room', ['Rotate daily', ...rooms])}
            {select('view', 'Landscape', ["Today's view", ...views])}
            {select('shape', 'Window', ['Arch', 'Square', 'Round'])}
            {select('tint', 'Room colour', [
              'Match room',
              'Forest',
              'Terracotta',
              'Midnight',
              'Sage',
            ])}
            {memories && (
              <details onToggle={(e) => setBrowse(e.currentTarget.open)}>
                <summary>My photograph</summary>
                <div className="study-photos">
                  {photos?.map((p, i) => (
                    <button
                      key={p.id}
                      aria-label={'Choose photograph ' + (i + 1)}
                      aria-pressed={p.id === photo}
                      onClick={() => change({ photo: p.id })}
                    >
                      <Thumbnail blob={p.thumbnail} />
                    </button>
                  ))}
                </div>
                {!photos?.length && <p>No visible photographs available.</p>}
                {photos && photos.length >= limit && (
                  <button onClick={() => setLimit(limit + 24)}>
                    More photographs
                  </button>
                )}
                <button onClick={() => change({ photo: '' })}>
                  Use landscape
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={c.ink}
                    onChange={() => change({ ink: !c.ink })}
                  />{' '}
                  Atlas ink
                </label>
              </details>
            )}
            <label>
              <input
                type="checkbox"
                checked={c.objects}
                onChange={() => change({ objects: !c.objects })}
              />{' '}
              Recent desk objects
            </label>
            <label>
              <input
                type="checkbox"
                checked={c.motion}
                onChange={() => change({ motion: !c.motion })}
              />{' '}
              Movement
            </label>
            {!saved && <p role="alert">Changes apply only until you reload.</p>}
            <button
              onClick={() => {
                setBrowse(false)
                setPanel(false)
              }}
            >
              Done
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
