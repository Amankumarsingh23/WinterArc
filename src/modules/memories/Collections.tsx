import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { stampRow } from '../../core/identity'
import {
  gallery,
  removeCollection,
  saveCollection,
  transferAlbumPhotos,
  type Photo,
  type PhotoCollection,
} from './repository'
import {
  CollectionCards,
  Form,
  Grid,
  Header,
  Image,
  Modal,
  collectionPath,
  memoryRoot as root,
  tags,
  value,
  type MemoryContext,
} from './ui'

type Kind = PhotoCollection['kind']
const names = {
  album: 'Lifetime Albums',
  story: 'Photo Stories',
  exhibition: 'Memory Museum',
}
const sections = { album: 'albums', story: 'stories', exhibition: 'museum' }
const one = { album: 'album', story: 'photo story', exhibition: 'exhibition' }

function Editor({
  db,
  arcs,
  row,
  kind,
  done,
}: MemoryContext & {
  row?: PhotoCollection
  kind: Kind
  done: (id: string) => void
}) {
  const [selected, setSelected] = useState(row?.photos ?? [])
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(24)
  const [objectQuery, setObjectQuery] = useState('')
  const [objectIds, setObjects] = useState(row?.objectIds ?? [])
  const objects = useLiveQuery(
    async () => {
      if (kind !== 'exhibition') return []
      const prior = (await db.rows('lifeEntries').bulkGet(objectIds)).filter(
        (item) => item !== undefined,
      )
      const term = objectQuery.trim().toLowerCase()
      const found = term
        ? await db
            .rows('lifeEntries')
            .where('kind')
            .equals('Object')
            .filter(
              (item) =>
                item.title.toLowerCase().includes(term) &&
                !objectIds.includes(item.id),
            )
            .limit(12)
            .toArray()
        : []
      return [...prior, ...found]
    },
    [db, kind, objectIds, objectQuery],
    [],
  )
  const [cover, setCover] = useState(row?.cover ?? '')
  const photos = useLiveQuery(
    () => gallery(db, { query }, limit + 1),
    [db, query, limit],
    [],
  )
  const chosen = useLiveQuery(
    () => db.rows('memories').bulkGet(selected),
    [db, selected],
    [],
  )
  const albums = useLiveQuery(
    () => db.rows('photoCollections').where('kind').equals('album').toArray(),
    [db],
    [],
  )
  function move(index: number, by: number) {
    const next = [...selected]
    const target = index + by
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setSelected(next)
  }
  return (
    <Form
      label="Save collection"
      submit={async (data) => {
        const identity = stampRow(row?.id, row?.created)
        const captions = Object.fromEntries(
          selected.flatMap((id) => {
            const caption = value(data, 'caption-' + id)
            return caption ? [[id, caption]] : []
          }),
        )
        await saveCollection(
          db,
          {
            ...row,
            ...identity,
            kind,
            title: value(data, 'title'),
            intro: value(data, 'intro') || undefined,
            narrative: value(data, 'narrative') || undefined,
            location: value(data, 'location') || undefined,
            arcId: value(data, 'arc') || undefined,
            albumId: value(data, 'album') || undefined,
            objectIds: kind === 'exhibition' ? objectIds : undefined,
            start: value(data, 'start') || undefined,
            end: value(data, 'end') || undefined,
            tags: tags(value(data, 'tags')),
            photos: selected,
            cover: selected.includes(cover) ? cover : undefined,
            captions,
            hidden: data.has('hidden'),
            archived: data.has('archived'),
          },
          row,
        )
        done(identity.id)
      }}
    >
      <label>
        Title
        <input
          name="title"
          required
          maxLength={160}
          defaultValue={row?.title}
        />
      </label>
      <label>
        {kind === 'album' ? 'Description' : 'Introduction'}
        <textarea name="intro" defaultValue={row?.intro} />
      </label>
      {kind !== 'album' && (
        <label>
          {kind === 'story' ? 'Narrative' : 'Exhibition notes'}
          <textarea name="narrative" defaultValue={row?.narrative} />
        </label>
      )}
      <div className="ml-fields">
        <label>
          From
          <input type="date" name="start" defaultValue={row?.start} />
        </label>
        <label>
          Through
          <input type="date" name="end" defaultValue={row?.end} />
        </label>
        <label>
          Location label
          <input name="location" defaultValue={row?.location} />
        </label>
        <label>
          Tags
          <input name="tags" defaultValue={row?.tags?.join(', ')} />
        </label>
        <label>
          Arc
          <select name="arc" defaultValue={row?.arcId ?? ''}>
            <option value="">Outside an arc</option>
            {arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name}
              </option>
            ))}
          </select>
        </label>
        {kind !== 'album' && (
          <label>
            Related album
            <select name="album" defaultValue={row?.albumId ?? ''}>
              <option value="">No related album</option>
              {albums.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className="ml-check">
        <input type="checkbox" name="archived" defaultChecked={row?.archived} />
        Archived
      </label>
      <label className="ml-check">
        <input type="checkbox" name="hidden" defaultChecked={row?.hidden} />
        Exclude from resurfacing
      </label>
      {kind === 'exhibition' && (
        <fieldset>
          <legend>Cabinet objects</legend>
          <label>
            Find an object
            <input
              value={objectQuery}
              onChange={(e) => setObjectQuery(e.target.value)}
            />
          </label>
          {objects.map((item) => (
            <label key={item.id}>
              <input
                type="checkbox"
                checked={objectIds.includes(item.id)}
                onChange={(e) =>
                  setObjects(
                    e.target.checked
                      ? [...objectIds, item.id]
                      : objectIds.filter((id) => id !== item.id),
                  )
                }
              />
              {item.title}
            </label>
          ))}
        </fieldset>
      )}
      <h3>Select photographs</h3>
      <label>
        Find photographs
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setLimit(24)
          }}
        />
      </label>
      <div className="ml-select">
        {photos.slice(0, limit).map((photo) => (
          <label key={photo.id} className="ml-check">
            <input
              type="checkbox"
              checked={selected.includes(photo.id)}
              onChange={(event) =>
                setSelected((old) =>
                  event.target.checked
                    ? [...old, photo.id]
                    : old.filter((id) => id !== photo.id),
                )
              }
            />
            {photo.caption || photo.date}
          </label>
        ))}
      </div>
      <div className="ml-actions">
        <button
          type="button"
          onClick={() =>
            setSelected([
              ...new Set([
                ...selected,
                ...photos.slice(0, limit).map((photo) => photo.id),
              ]),
            ])
          }
        >
          Select visible
        </button>
        {photos.length > limit && (
          <button type="button" onClick={() => setLimit(limit + 24)}>
            More photographs
          </button>
        )}
      </div>
      {selected.length > 0 && (
        <>
          <label>
            Cover photograph
            <select
              value={cover}
              onChange={(event) => setCover(event.target.value)}
            >
              <option value="">First photograph</option>
              {chosen.flatMap((photo) =>
                photo
                  ? [
                      <option key={photo.id} value={photo.id}>
                        {photo.caption || photo.date}
                      </option>,
                    ]
                  : [],
              )}
            </select>
          </label>
          <ol className="ml-order">
            {selected.map((id, index) => (
              <li key={id}>
                <strong>
                  {chosen[index]?.caption ||
                    chosen[index]?.date ||
                    'Photograph'}
                </strong>
                <div className="ml-actions">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={index === selected.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(selected.filter((item) => item !== id))
                    }
                  >
                    Remove from collection
                  </button>
                </div>
                {kind !== 'album' && (
                  <label>
                    Photograph caption
                    <input
                      name={'caption-' + id}
                      defaultValue={row?.captions?.[id]}
                      maxLength={500}
                    />
                  </label>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </Form>
  )
}
function Index(props: MemoryContext & { kind: Kind }) {
  const { db, kind } = props
  const [params, setParams] = useSearchParams()
  const [query, search] = useState('')
  const [archived, include] = useState(false)
  const [limit, setLimit] = useState(24)
  const navigate = useNavigate()
  const data = useLiveQuery(async () => {
    const rows = await db
      .rows('photoCollections')
      .where('kind')
      .equals(kind)
      .filter(
        (row) =>
          (archived || !row.archived) &&
          [row.title, ...(row.tags ?? [])].some((text) =>
            text.toLowerCase().includes(query.toLowerCase()),
          ),
      )
      .sortBy('updated')
    const visible = rows.reverse().slice(0, limit)
    const photos = await db
      .rows('memories')
      .bulkGet(visible.map((row) => row.cover ?? row.photos[0] ?? ''))
    return {
      visible,
      total: rows.length,
      covers: new Map(photos.flatMap((row) => (row ? [[row.id, row]] : []))),
    }
  }, [db, kind, archived, query, limit])
  return (
    <>
      <Header title={names[kind]}>
        <Link className="ml-primary" to="?new=1">
          Create {one[kind]}
        </Link>
      </Header>
      <div className="ml-fields">
        <label>
          Search collections
          <input
            value={query}
            onChange={(event) => search(event.target.value)}
          />
        </label>
        <label className="ml-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(event) => include(event.target.checked)}
          />
          Include archived
        </label>
      </div>
      <CollectionCards
        db={db}
        rows={data?.visible ?? []}
        covers={data?.covers ?? new Map()}
      />
      {(data?.total ?? 0) > limit && (
        <button onClick={() => setLimit(limit + 24)}>
          Show more collections
        </button>
      )}
      {params.has('new') && (
        <Modal title={'Create ' + one[kind]} close={() => setParams({})}>
          <Editor {...props} done={(id) => navigate(collectionPath(id))} />
        </Modal>
      )}
    </>
  )
}
function Transfer({
  db,
  row,
  photos,
  done,
}: Pick<MemoryContext, 'db'> & {
  row: PhotoCollection
  photos: Photo[]
  done: () => void
}) {
  const albums = useLiveQuery(
    () =>
      db
        .rows('photoCollections')
        .where('kind')
        .equals('album')
        .filter((album) => album.id !== row.id && !album.archived)
        .toArray(),
    [db, row.id],
    [],
  )
  return (
    <Form
      label="Apply transfer"
      submit={async (data) => {
        await transferAlbumPhotos(
          db,
          row,
          value(data, 'destination'),
          data.getAll('photo').map(String),
          value(data, 'operation') === 'move',
        )
        done()
      }}
    >
      <label>
        Destination album
        <select name="destination" required>
          <option value="">Choose an album</option>
          {albums.map((album) => (
            <option value={album.id} key={album.id}>
              {album.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Action
        <select name="operation">
          <option value="copy">Add to both albums</option>
          <option value="move">Move to destination</option>
        </select>
      </label>
      <div className="ml-select">
        {photos.map((photo) => (
          <label className="ml-check" key={photo.id}>
            <input type="checkbox" name="photo" value={photo.id} />
            {photo.caption || photo.date}
          </label>
        ))}
      </div>
    </Form>
  )
}

function Detail(props: MemoryContext) {
  const { db } = props
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const [limit, setLimit] = useState(24)
  const [privateText, setPrivate] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const data = useLiveQuery(async () => {
    const row = await db.rows('photoCollections').get(id)
    if (!row) return { row }
    return {
      row,
      photos: (
        await db.rows('memories').bulkGet(row.photos.slice(0, limit))
      ).filter((photo): photo is Photo => Boolean(photo)),
    }
  }, [db, id, limit])
  const items = useLiveQuery(
    () => db.rows('lifeEntries').bulkGet(data?.row?.objectIds ?? []),
    [db, data?.row?.objectIds],
    [],
  )
  const album = data?.row?.kind === 'album'
  useEffect(() => {
    if (!album) return
    try {
      const key = 'atlas.memories.visited.' + db.name
      const old = (
        JSON.parse(localStorage.getItem(key) ?? '[]') as string[]
      ).filter((item) => item !== id)
      localStorage.setItem(key, JSON.stringify([id, ...old].slice(0, 8)))
    } catch {
      /* Recent album navigation is optional. */
    }
  }, [album, db, id])
  if (!data) return <p role="status">Opening collection…</p>
  const { row, photos = [] } = data
  if (!row) return <Header title="Collection unavailable" />
  return (
    <article
      className={
        'ml-collection ml-' + row.kind + (privateText ? ' ml-share-text' : '')
      }
    >
      <Header title={row.title}>
        <Link to={root + '/' + sections[row.kind]}>
          Back to {names[row.kind]}
        </Link>
        <button onClick={() => setParams({ edit: '1' })}>
          Edit {one[row.kind]}
        </button>
        {row.kind === 'album' ? (
          <Link to={root + '/exports?collection=' + encodeURIComponent(row.id)}>
            Export album
          </Link>
        ) : (
          <button onClick={() => window.print()}>Print {one[row.kind]}</button>
        )}
      </Header>
      <p className="ml-muted">
        {row.kind} · {row.photos.length} photographs · created{' '}
        {row.created.slice(0, 10)}
      </p>
      {row.albumId && (
        <Link to={collectionPath(row.albumId)}>Related album</Link>
      )}
      {row.start && (
        <p>
          {row.start}
          {row.end ? ' to ' + row.end : ''}
        </p>
      )}
      {row.location && <p className="ml-private">{row.location}</p>}
      {row.intro && <p className="ml-prose ml-private">{row.intro}</p>}
      {!!items.length && !privateText && (
        <section className="ml-private">
          <h2>Cabinet objects</h2>
          <ul>
            {items.map((item, i) => (
              <li key={item?.id ?? i}>
                {item ? (
                  <Link
                    to={'/atlas/chapters/entry/' + encodeURIComponent(item.id)}
                  >
                    {item.title}
                  </Link>
                ) : (
                  'Object unavailable'
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {row.narrative && <p className="ml-prose ml-private">{row.narrative}</p>}
      {row.kind === 'album' ? (
        <Grid db={db} rows={photos} />
      ) : (
        <div className="ml-essay">
          {photos.map((photo) => (
            <figure key={photo.id}>
              <Image db={db} photo={photo} />
              <figcaption>
                <Link
                  className="ml-private"
                  to={root + '/photo/' + encodeURIComponent(photo.id)}
                >
                  {row.captions?.[photo.id] || photo.caption || photo.date}
                </Link>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {row.photos.length > limit && (
        <button onClick={() => setLimit(limit + 24)}>
          Show more photographs
        </button>
      )}
      {row.kind === 'album' && photos.length > 0 && (
        <button onClick={() => setParams({ transfer: '1' })}>
          Transfer photographs
        </button>
      )}
      {row.kind !== 'album' && (
        <label className="ml-check ml-no-print">
          <input
            type="checkbox"
            checked={privateText}
            onChange={(event) => setPrivate(event.target.checked)}
          />
          Include private text when printing
        </label>
      )}
      {confirm ? (
        <div className="ml-actions ml-no-print">
          Delete this collection? Its photographs will remain in the gallery.
          <button
            onClick={async () => {
              try {
                await removeCollection(db, row)
                navigate(root + '/' + sections[row.kind])
              } catch (failure) {
                setError(
                  failure instanceof Error
                    ? failure.message
                    : 'Could not delete collection.',
                )
              }
            }}
          >
            Confirm deletion
          </button>
          <button onClick={() => setConfirm(false)}>Keep collection</button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)}>Delete {one[row.kind]}</button>
      )}
      {error && <p role="alert">{error}</p>}
      {params.has('edit') && (
        <Modal title={'Edit ' + one[row.kind]} close={() => setParams({})}>
          <Editor
            {...props}
            row={row}
            kind={row.kind}
            done={() => setParams({})}
          />
        </Modal>
      )}
      {params.has('transfer') && row.kind === 'album' && (
        <Modal title="Transfer photographs" close={() => setParams({})}>
          <Transfer
            db={db}
            row={row}
            photos={photos}
            done={() => setParams({})}
          />
        </Modal>
      )}
    </article>
  )
}
export default function Collections(props: MemoryContext & { kind?: Kind }) {
  return props.kind ? (
    <Index key={props.kind} {...props} kind={props.kind} />
  ) : (
    <Detail {...props} />
  )
}
