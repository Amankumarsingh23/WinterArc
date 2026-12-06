import { z } from 'zod'
import {
  keys,
  problemKey,
  schemas,
  type Data,
  type Key,
  type WinterDB,
} from './model'

export const backupSchema = z.object({
  version: z.literal(1),
  exported: z.iso.datetime(),
  data: z.object({
    arcs: z.array(schemas.arcs),
    books: z.array(schemas.books),
    chapters: z.array(schemas.chapters),
    reading: z.array(schemas.reading),
    dsa: z.array(schemas.dsa),
    media: z.array(schemas.media),
    watch: z.array(schemas.watch),
    weight: z.array(schemas.weight),
    journal: z.array(schemas.journal),
    activities: z.array(schemas.activities),
    settings: z.array(schemas.settings),
    achievements: z.array(schemas.achievements),
  }),
})
export type Backup = z.infer<typeof backupSchema>
export function identity(key: Key, row: Data[Key][number]) {
  if ((key === 'weight' || key === 'journal') && 'date' in row)
    return [row.arcId, row.date].join('|')
  if (key === 'dsa' && 'mode' in row)
    return [
      row.arcId,
      row.date,
      row.mode,
      row.mode === 'Detailed' ? problemKey(row) : '',
      row.revision ?? false,
    ].join('|')
  if (key === 'achievements' && 'arcId' in row) return row.arcId
  return row.id
}
export function validateData(data: Data) {
  const arcs = new Set(data.arcs.map((r) => r.id))
  const books = new Map(data.books.map((r) => [r.id, r]))
  const chapters = new Map(data.chapters.map((r) => [r.id, r]))
  const media = new Map(data.media.map((r) => [r.id, r]))
  for (const key of keys) {
    const rows = data[key]
    if (
      new Set(rows.map((r) => r.id)).size !== rows.length ||
      new Set(rows.map((r) => identity(key, r))).size !== rows.length
    )
      throw Error('Duplicate ' + key + ' records.')
    if (rows.some((r) => 'arcId' in r && !arcs.has(r.arcId)))
      throw Error('A ' + key + ' record references a missing arc.')
  }
  if (data.settings.some((r) => r.active && !arcs.has(r.active)))
    throw Error('The active arc is missing.')
  if (
    data.chapters.some(
      (c) =>
        books.get(c.bookId)?.arcId !== c.arcId ||
        c.last > (books.get(c.bookId)?.total ?? 0),
    )
  )
    throw Error('A chapter has a missing book or invalid page range.')
  if (
    data.reading.some(
      (r) =>
        books.get(r.bookId)?.arcId !== r.arcId ||
        Math.max(r.from, r.to) > (books.get(r.bookId)?.total ?? 0) ||
        r.chapters.some((id) => chapters.get(id)?.bookId !== r.bookId),
    )
  )
    throw Error('A reading session references a missing book, page or chapter.')
  if (data.watch.some((r) => media.get(r.mediaId)?.arcId !== r.arcId))
    throw Error('A watch session references a missing title.')
  return data
}
export function parseBackup(raw: string): Backup {
  const backup = backupSchema.parse(JSON.parse(raw))
  validateData(backup.data)
  return backup
}
export async function restore(
  db: WinterDB,
  backup: Backup,
  mode: 'merge' | 'replace',
) {
  await db.transaction('rw', db.tables, async () => {
    const current = await db.snapshot()
    const result = Object.fromEntries(
      keys.map((key) => {
        if (mode === 'replace') return [key, backup.data[key]]
        const existing = new Set(current[key].map((row) => identity(key, row))),
          ids = new Set(current[key].map((row) => row.id))
        return [
          key,
          [
            ...current[key],
            ...backup.data[key].filter(
              (row) => !existing.has(identity(key, row)) && !ids.has(row.id),
            ),
          ],
        ]
      }),
    ) as Data
    validateData(result)
    for (const key of keys) {
      await db.rows(key).clear()
      await db.rows(key).bulkPut(result[key])
    }
  })
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function exportCsv(
  data: Data,
  key: 'reading' | 'dsa' | 'watch' | 'weight',
) {
  const rows = data[key].map((row) => ({
    ...row,
    label:
      'bookId' in row
        ? data.books.find((b) => b.id === row.bookId)?.title
        : 'mediaId' in row
          ? data.media.find((m) => m.id === row.mediaId)?.title
          : undefined,
  }))
  const headers = [
    ...new Set(['date', ...rows.flatMap((row) => Object.keys(row))]),
  ]
  const quote = (value: unknown) =>
    '"' +
    String(
      typeof value === 'string' && /^[\t\r\n ]*[=+@-]/.test(value)
        ? "'" + value
        : (value ?? ''),
    ).replaceAll('"', '""') +
    '"'
  return [
    headers,
    ...rows.map((row) =>
      headers.map((header) => (row as Record<string, unknown>)[header]),
    ),
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n')
}
