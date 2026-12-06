import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { download, zipFiles } from './backup'
import type { Zippable } from 'fflate'
import type { Picture } from './personal-data'
import type { Row, WinterDB } from './model'

export const maxPhoto = 25_000_000

export function canvasBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality = 0.88,
) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(Error('Could not encode the image.'))
      },
      type,
      quality,
    ),
  )
}

export async function processPhoto(file: Blob, id: string): Promise<Picture> {
  if (file.size > maxPhoto) throw Error('Choose a photo under 25 MB.')
  if (!/^image\/(jpeg|png|webp|gif|avif|bmp|heic|heif)$/.test(file.type))
    throw Error('Choose a supported photograph, such as JPEG, PNG or WebP.')
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  }).catch(() => {
    throw Error('This photo could not be decoded. Try JPEG or PNG.')
  })
  try {
    async function resize(limit: number, quality: number) {
      const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return canvasBlob(canvas, 'image/jpeg', quality)
    }
    return {
      id,
      image: await resize(1920, 0.86),
      thumbnail: await resize(360, 0.76),
    }
  } finally {
    bitmap.close()
  }
}

export function usePicture(
  db: WinterDB,
  id: string | undefined,
  thumbnail: boolean,
) {
  const blob = useLiveQuery(async () => {
    if (!id) return
    const picture = await db.pictures.get(id)
    return thumbnail ? picture?.thumbnail : picture?.image
  }, [db, id, thumbnail])
  const [image, setImage] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    setImage({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return image && image.blob === blob ? image.url : undefined
}

export async function exportCollage(
  db: WinterDB,
  rows: Row<'memories'>[],
  options: {
    title: string
    dates: boolean
    captions: boolean
    format: 'png' | 'jpeg'
  },
) {
  const size = 12
  const pages: Zippable = {}
  for (let start = 0; start < rows.length; start += size) {
    const batch = rows.slice(start, start + size)
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 128 + Math.ceil(batch.length / 3) * 360
    const c = canvas.getContext('2d')!
    c.fillStyle = '#eee4d5'
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.fillStyle = '#3e3129'
    c.font = '42px Georgia'
    c.fillText(options.title, 36, 70, 1128)
    const pictures = await db.pictures.bulkGet(
      batch.map((row) => 'memory/' + row.id),
    )
    for (const [i, row] of batch.entries()) {
      const picture = pictures[i]
      if (!picture) throw Error('A photo is missing from this collage.')
      const image = await createImageBitmap(picture.image)
      const x = 34 + (i % 3) * 382,
        y = 108 + Math.floor(i / 3) * 360
      c.fillStyle = '#fffaf1'
      c.fillRect(x, y, 366, 342)
      const scale = Math.min(340 / image.width, 248 / image.height)
      const width = image.width * scale,
        height = image.height * scale
      c.drawImage(
        image,
        x + (366 - width) / 2,
        y + 12 + (248 - height) / 2,
        width,
        height,
      )
      image.close()
      c.fillStyle = '#3e3129'
      c.font = '18px sans-serif'
      if (options.dates) c.fillText(row.date, x + 14, y + 285)
      if (options.captions && row.caption)
        c.fillText(row.caption.slice(0, 72), x + 14, y + 315, 338)
    }
    const blob = await canvasBlob(canvas, 'image/' + options.format)
    const name = 'winter-memories-' + (start / size + 1) + '.' + options.format
    if (rows.length <= size) download(blob, name)
    else pages[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }]
  }
  if (rows.length > size) download(await zipFiles(pages), 'winter-memories.zip')
}
