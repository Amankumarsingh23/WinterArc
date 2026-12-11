import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { processPhoto } from '../../core/attachments'
import { stampRow } from '../../core/identity'
import {
  attachmentKey,
  dailyAt,
  photoArc,
  savePhoto,
  type Photo,
} from './repository'
import { Form, tags, value, type MemoryContext } from './ui'

export default function PhotoForm({
  db,
  arcs,
  active,
  today,
  row,
  daily,
  done,
}: MemoryContext & {
  row?: Photo
  daily?: boolean
  done: (id: string) => void
}) {
  const [kind, setKind] = useState(
    row?.kind ?? (row || daily ? 'daily' : 'gallery'),
  )
  const [files, setFiles] = useState<File[]>([])
  const [result, setResult] = useState('')
  const albums = useLiveQuery(
    () => db.rows('photoCollections').where('kind').equals('album').toArray(),
    [db],
    [],
  )
  const multiple = !row && kind === 'gallery'
  return (
    <Form
      label="Save photograph"
      submit={async (data) => {
        if (!files.length && !row)
          throw Error('Choose at least one photograph.')
        if (files.length > 30)
          throw Error('Choose up to 30 photographs per batch.')
        if (!multiple && files.length > 1)
          throw Error('Choose one photograph for this entry.')
        const date = value(data, 'date')
        const arcId = value(data, 'arc') || undefined
        const conflict =
          kind === 'daily' ? await dailyAt(db, arcId, date) : undefined
        const existing = row ?? conflict
        if (conflict && conflict.id !== row?.id && !data.has('replaceDaily'))
          throw Error(
            'A daily photograph already exists for this date and arc. Enable replacement to keep its identifier, or choose Gallery photograph.',
          )
        if (row && conflict && conflict.id !== row.id)
          throw Error(
            'That date already has a daily photograph. Edit it directly to replace the image.',
          )
        const failed: string[] = []
        let latest = ''
        let saved = 0
        const queue = files.length ? files : [undefined]
        for (const file of queue) {
          const identity = stampRow(existing?.id, existing?.created)
          try {
            const picture = file
              ? await processPhoto(file, attachmentKey(identity.id))
              : undefined
            await savePhoto(
              db,
              {
                ...existing,
                ...identity,
                date,
                arcId,
                kind,
                caption: value(data, 'caption'),
                description: value(data, 'description') || undefined,
                tags: tags(value(data, 'tags')),
                location: value(data, 'location'),
                favorite: data.has('favorite'),
                hidden: data.has('hidden'),
              },
              picture,
              {
                previous: existing,
                albumId: value(data, 'album') || undefined,
              },
            )
            latest = identity.id
            saved++
          } catch (failure) {
            const message =
              failure instanceof Error && failure.name === 'QuotaExceededError'
                ? 'Browser storage is full. Earlier photographs were preserved.'
                : failure instanceof Error
                  ? failure.message
                  : 'Could not save photograph.'
            failed.push((file ? file.name + ' — ' : '') + message)
          }
        }
        setFiles([])
        if (queue.length === 1 && saved) done(latest)
        else
          setResult(
            saved +
              ' saved. ' +
              (failed.length ? failed.join(' / ') : 'All photographs saved.'),
          )
      }}
    >
      <p className="ml-muted">
        Images are processed on this device. Stored JPEGs are resized to a
        maximum edge of 1,920 pixels. Camera and HEIC support depend on your
        browser.
      </p>
      <div className="ml-fields">
        <label>
          Photograph type
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as typeof kind)}
          >
            <option value="gallery">Gallery photograph</option>
            <option value="daily">Primary daily photograph</option>
          </select>
        </label>
        <label>
          Date
          <input
            required
            type="date"
            name="date"
            defaultValue={row?.date ?? today}
          />
        </label>
        <label>
          Arc
          <select
            name="arc"
            defaultValue={
              row ? (photoArc(row) ?? '') : daily ? (active ?? '') : ''
            }
          >
            <option value="">Outside an arc</option>
            {arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Add to album
          <select name="album">
            <option value="">Choose an album</option>
            {albums
              .filter((album) => !album.archived)
              .map((album) => (
                <option key={album.id} value={album.id}>
                  {album.title}
                </option>
              ))}
          </select>
        </label>
        <label>
          Choose photographs
          <input
            type="file"
            accept="image/*"
            multiple={multiple}
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
        </label>
        <label>
          Use camera
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) =>
              setFiles(Array.from(event.target.files ?? []).slice(0, 1))
            }
          />
        </label>
      </div>
      {files.length > 0 && <p>{files.length} selected</p>}
      <label>
        Caption
        <input name="caption" maxLength={500} defaultValue={row?.caption} />
      </label>
      <label>
        Description
        <textarea
          name="description"
          maxLength={20000}
          defaultValue={row?.description}
        />
      </label>
      <label>
        Location label
        <input name="location" maxLength={160} defaultValue={row?.location} />
      </label>
      <label>
        Tags (comma separated)
        <input name="tags" defaultValue={row?.tags.join(', ')} />
      </label>
      <label className="ml-check">
        <input type="checkbox" name="favorite" defaultChecked={row?.favorite} />
        Favourite
      </label>
      <label className="ml-check">
        <input type="checkbox" name="hidden" defaultChecked={row?.hidden} />
        Exclude from resurfacing and home previews
      </label>
      {kind === 'daily' && !row && (
        <label className="ml-check">
          <input type="checkbox" name="replaceDaily" />
          Replace an existing daily photograph for this date and arc
        </label>
      )}
      {result && <p role="status">{result}</p>}
    </Form>
  )
}
