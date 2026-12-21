import type Dexie from 'dexie'
import type { Row } from '../core/database'
export const objects = {
  library: ['reading', 'date', 'Library'],
  cinema: ['watch', 'date', 'Cinema Club'],
  memories: ['memories', 'date', 'Memory Lane'],
  playground: ['hobbySessions', 'date', 'Playground'],
  explorer: ['journeys', 'start', 'Explorer'],
} as const
export type Kind = keyof typeof objects
export function permitted(allowed: string[]) {
  return (Object.keys(objects) as Kind[]).filter((k) => allowed.includes(k))
}
export async function signals(db: Dexie, allowed: string[], day: number) {
  try {
    if (!db.isOpen()) await db.open()
    const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10)
    const recent = await Promise.all(
      permitted(allowed).map(async (kind) => {
        const [name, index] = objects[kind]
        if (!db.tables.some((t) => t.name === name)) return []
        const hidden =
          kind === 'memories'
            ? new Set(
                (
                  await db
                    .table<Row<'photoCollections'>>('photoCollections')
                    .filter((a) => !!a.hidden)
                    .toArray()
                ).flatMap((a) => a.photos),
              )
            : new Set<string>()
        const row = await db
          .table(name)
          .where(index)
          .between(iso(day - 6), iso(day), true, true)
          .reverse()
          .filter((r) => !r.hidden && !hidden.has(r.id))
          .first()
        return row ? [{ kind, date: String(row[index]) }] : []
      }),
    )
    return recent
      .flat()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .map((x) => x.kind)
  } catch {
    return []
  }
}
