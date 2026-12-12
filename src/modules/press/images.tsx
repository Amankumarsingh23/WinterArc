import { useLiveQuery } from 'dexie-react-hooks'
import { usePicture } from '../../core/attachments'
import { pictureKey } from '../../core/attachment-record'
import type { WinterDB } from '../../core/database'
export function PhotoThumb({ db, id }: { db: WinterDB; id: string }) {
  const src = usePicture(db, pictureKey('memory', id), true)
  return src ? (
    <img className="press-thumb" src={src} alt="" loading="lazy" />
  ) : null
}
export function CatalogueArtwork({
  db,
  table,
  id,
  title,
}: {
  db: WinterDB
  table: 'books' | 'media'
  id: string
  title: string
}) {
  const image = useLiveQuery(
    async () => (await db.rows(table).get(id))?.image,
    [db, table, id],
  )
  return image && /^data:image\/(png|jpeg|webp|gif);base64,/.test(image) ? (
    <img
      className="press-catalogue-art"
      src={image}
      alt={'Artwork for ' + title}
    />
  ) : (
    <span className="press-catalogue-placeholder" aria-hidden="true">
      {table === 'books' ? 'Book' : 'Screening'}
    </span>
  )
}
export function Image({
  db,
  id,
  caption,
  eager = false,
}: {
  db: WinterDB
  id: string
  caption: string
  eager?: boolean
}) {
  const src = usePicture(db, pictureKey('memory', id), false)
  return (
    <figure>
      <a href={src} target="_blank" rel="noreferrer">
        {src ? (
          <img
            src={src}
            alt={caption || 'Selected photograph'}
            loading={eager ? 'eager' : 'lazy'}
          />
        ) : (
          <div className="press-missing">Photograph unavailable</div>
        )}
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
