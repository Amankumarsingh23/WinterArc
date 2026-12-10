import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Picture } from './attachment-record'
import type { WinterDB } from './database'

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
  db: Pick<WinterDB, 'pictures'>,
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
