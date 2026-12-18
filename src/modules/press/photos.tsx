import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import { jpegSize } from '../evidence/selection'
import { attachmentKey, resurfacing } from '../memories/repository'
import { shapeRatio, wholePhoto, type Crop } from './layouts'
import type { Edition } from './reporting'

/** A photograph ready to print. `null` means Memory Lane no longer has it. */
export type Plate = { url: string; small: string; ratio: number } | null
export type Plates = ReadonlyMap<string, Plate>
/**
 * The pictures of one edition, read from Memory Lane by key. No copy is made or stored. Undefined until every
 * picture has been read, so a page is never printed half loaded.
 */
export function usePlates(db: WinterDB, ids: readonly string[]): Plates | undefined {
  const key = ids.join('\n')
  const rows = useLiveQuery(async () => {
    const list = key ? key.split('\n') : []
    const pictures = await db.pictures.bulkGet(list.map(attachmentKey))
    return Promise.all(pictures.map(async (p, i) => ({ id: list[i], picture: p, size: p && (await jpegSize(p.image)) })))
  }, [db, key])
  const [plates, set] = useState<{ rows: typeof rows; map: Plates }>()
  useEffect(() => {
    if (!rows) return
    const urls: string[] = []
    const address = (blob: Blob) => {
      const url = URL.createObjectURL(blob)
      urls.push(url)
      return url
    }
    set({ rows, map: new Map(rows.map(({ id, picture, size }) => [id, picture ? { url: address(picture.image), small: address(picture.thumbnail), ratio: size ? size.width / size.height : 3 / 2 } : null])) })
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [rows])
  return plates && plates.rows === rows ? plates.map : undefined
}
export const cropOf = (row: Pick<Edition, 'crops'>, id: string): Crop => row.crops?.[id] ?? wholePhoto
/** The proportion a photograph is printed in: its own, unless the owner chose a frame. */
export const printedRatio = (crop: Crop, plate: Plate | undefined) => shapeRatio[crop.shape] ?? plate?.ratio ?? 3 / 2

/** One picture inside its frame. The frame and focal point are drawn by the page; the photograph is untouched. */
export function Framed({ plate, crop, alt, small = false }: { plate: Plate | undefined; crop: Crop; alt: string; small?: boolean }) {
  if (!plate) return <span className="press-missing">{plate === null ? 'Photograph unavailable' : 'Opening photograph…'}</span>
  const whole = crop.shape === 'Whole'
  return (
    <img
      src={small ? plate.small : plate.url}
      alt={alt}
      style={{ aspectRatio: String(printedRatio(crop, plate)), objectFit: whole ? 'contain' : 'cover', objectPosition: crop.x + '% ' + crop.y + '%' }}
    />
  )
}

export type Suggestion = { id: string; why: string }
/**
 * Photographs worth considering first, from what is recorded and nothing else: a favourite, a caption, a date
 * inside the period, and a shape that suits the front page. Atlas never looks at what a picture shows.
 */
export async function suggest(db: WinterDB, row: Edition, wide: boolean, limit = 6): Promise<Suggestion[]> {
  const through = row.reportedThrough && row.reportedThrough < row.period.to ? row.reportedThrough : row.period.to
  const all = await db.rows('memories').where('date').between(row.period.from, through, true, true)
    .filter((m) => !row.period.arcId || m.arcId === row.period.arcId || m.galleryArcId === row.period.arcId).toArray()
  const marked = (await resurfacing(db, all)).map((m) => ({ m, score: (m.favorite ? 4 : 0) + (m.caption?.trim() ? 2 : 0) }))
    .sort((a, b) => b.score - a.score || b.m.date.localeCompare(a.m.date) || a.m.id.localeCompare(b.m.id)).slice(0, 40)
  const sized = await Promise.all(marked.map(async ({ m, score }) => {
    const picture = await db.pictures.get(attachmentKey(m.id))
    const size = picture && (await jpegSize(picture.image))
    const landscape = !!size && size.width > size.height
    return { m, landscape, score: score + (size && landscape === wide ? 1 : 0) }
  }))
  return sized.sort((a, b) => b.score - a.score || b.m.date.localeCompare(a.m.date) || a.m.id.localeCompare(b.m.id)).slice(0, limit)
    .map(({ m, landscape }) => ({ id: m.id, why: [m.favorite && 'favourite', m.caption?.trim() && 'has a caption', landscape ? 'landscape' : 'upright'].filter(Boolean).join(', ') }))
}
