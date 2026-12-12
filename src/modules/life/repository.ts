import type { z } from 'zod'
import type { Row, WinterDB } from '../../core/database'
import {
  historicalBounds,
  lifeEntry,
  type lifeRef,
} from '../../core/life-schema'
import { stampRow } from '../../core/identity'
import {
  resolveSource,
  sourceLabel,
  targets,
  type Ref,
} from '../brain/repository'
import { resurfacing } from '../memories/repository'

export const lifeRoot = '/atlas/chapters'
export type Life = Row<'lifeEntries'>
export type LifeRef = z.infer<typeof lifeRef>
export const lifePath = (id: string) =>
  lifeRoot + '/entry/' + encodeURIComponent(id)
export const lifeKindsRoute = {
  Chapter: 'library',
  Milestone: 'milestones',
  Story: 'stories',
  Place: 'places',
  Object: 'cabinet',
} as const

export function historicalLabel(value?: string) {
  if (!value) return 'Date unknown'
  if (value.length === 4) return value + ' (year known)'
  if (value.length === 7) return value + ' (month known)'
  return value
}
export function lifePeriod(row: Life) {
  if (!row.start && !row.end) return 'Dates unknown'
  if (row.kind !== 'Chapter' && row.kind !== 'Place' && !row.end)
    return historicalLabel(row.start)
  return (
    historicalLabel(row.start) +
    ' to ' +
    (row.ongoing ? 'present' : historicalLabel(row.end))
  )
}
export function overlaps(row: Life, from: string, to: string) {
  if (!row.start && !row.end) return false
  const start = row.start ? historicalBounds(row.start).from : undefined
  const finish = row.ongoing
    ? undefined
    : row.end
      ? historicalBounds(row.end).to
      : row.kind === 'Chapter' || row.kind === 'Place'
        ? undefined
        : row.start
          ? historicalBounds(row.start).to
          : undefined
  return (!start || start <= to) && (!finish || finish >= from)
}
export function occurrenceWithin(
  value: string | undefined,
  from: string,
  to: string,
) {
  if (!value) return false
  const bounds = historicalBounds(value)
  return bounds.from >= from && bounds.to <= to
}
export function newLife(kind: Life['kind']): Life {
  return {
    ...stampRow(),
    kind,
    beginDay: undefined,
    endDay: undefined,
    title: '',
    body: '',
    ongoing: kind === 'Chapter',
    favorite: false,
    first: false,
    featured: false,
    order: 0,
    tags: [],
    refs: [],
    chapters: [],
  }
}
export async function saveLife(db: WinterDB, value: Life, editing = false) {
  const row = lifeEntry.parse(value)
  return db.transaction('rw', db.rows('lifeEntries'), async () => {
    const previous = await db.rows('lifeEntries').get(row.id)
    if (editing && (!previous || previous.updated !== row.updated))
      throw Error('This entry changed elsewhere. Reopen it before saving.')
    const next = {
      ...row,
      updated: new Date(
        Math.max(Date.now(), Date.parse(row.updated) + 1),
      ).toISOString(),
    }
    await db.rows('lifeEntries').put(next)
    return next
  })
}

export const lifeSources = {
  ...targets,
  reading: { label: 'Reading sessions', path: '/atlas/library/book/' },
  watch: { label: 'Screenings', path: '/atlas/cinema/title/' },
  attempts: { label: 'DSA attempts', path: '/atlas/dsa/problem/' },
  journal: { label: 'Journal entries', path: '/atlas/arcs/journal' },
  letters: { label: 'Opened letters', path: '/atlas/time-capsule/letter/' },
  lifeEntries: { label: 'Life entries', path: lifeRoot + '/entry/' },
}

export async function eligiblePhotos(db: WinterDB, ids: string[]) {
  const rows = (await db.rows('memories').bulkGet([...new Set(ids)])).filter(
    (row) => row !== undefined,
  )
  return new Set((await resurfacing(db, rows)).map((row) => row.id))
}

export async function lifeSource(db: WinterDB, ref: LifeRef) {
  switch (ref.table) {
    case 'letters': {
      const row = await db.envelopes.get(ref.id)
      return row?.opened
        ? {
            label: 'Opened letter',
            path: lifeSources.letters.path + encodeURIComponent(row.id),
          }
        : undefined
    }
    case 'reading': {
      const row = await db.rows('reading').get(ref.id)
      return row
        ? {
            label: 'Reading session on ' + row.date,
            path: lifeSources.reading.path + encodeURIComponent(row.bookId),
          }
        : undefined
    }
    case 'watch': {
      const row = await db.rows('watch').get(ref.id)
      return row
        ? {
            label: 'Screening on ' + row.date,
            path: lifeSources.watch.path + encodeURIComponent(row.mediaId),
          }
        : undefined
    }
    case 'attempts': {
      const row = await db.rows('attempts').get(ref.id)
      return row
        ? {
            label: 'Practice on ' + row.date,
            path: lifeSources.attempts.path + encodeURIComponent(row.problemId),
          }
        : undefined
    }
    case 'journal': {
      const row = await db.rows('journal').get(ref.id)
      return row
        ? {
            label: 'Selected journal entry on ' + row.date,
            path: lifeSources.journal.path,
          }
        : undefined
    }
    case 'lifeEntries': {
      const row = await db.rows('lifeEntries').get(ref.id)
      return row ? { label: row.title, path: lifePath(row.id) } : undefined
    }
    case 'memories': {
      if (!(await eligiblePhotos(db, [ref.id])).has(ref.id)) return undefined
      return resolveSource(db, { id: ref.id, table: ref.table })
    }
    case 'photoCollections': {
      const row = await db.rows('photoCollections').get(ref.id)
      if (!row || row.archived || row.hidden) return undefined
      return resolveSource(db, { id: ref.id, table: ref.table })
    }
    default:
      return resolveSource(db, { id: ref.id, table: ref.table })
  }
}

export async function selectSources(
  db: WinterDB,
  table: LifeRef['table'],
  search: string,
) {
  const query = search.trim().toLowerCase()
  if (!query) return []
  const dateRows = (rows: { id: string; date: string }[]) =>
    rows.map((row) => ({ id: row.id, label: row.date }))
  if (table === 'letters') {
    const rows = await db.envelopes
      .orderBy('opened')
      .reverse()
      .filter((row) => row.opened?.includes(query) ?? false)
      .limit(12)
      .toArray()
    return rows.map((row) => ({
      id: row.id,
      label: 'Opened ' + row.opened!.slice(0, 10),
    }))
  }
  if (
    table === 'reading' ||
    table === 'journal' ||
    table === 'watch' ||
    table === 'attempts'
  ) {
    return dateRows(
      await db
        .rows(table)
        .orderBy('date')
        .reverse()
        .filter((row) => row.date.includes(query))
        .limit(12)
        .toArray(),
    )
  }
  if (table === 'lifeEntries')
    return (
      await db
        .rows(table)
        .filter((row) => row.title.toLowerCase().includes(query))
        .limit(12)
        .toArray()
    ).map((row) => ({ id: row.id, label: row.title }))
  if (table === 'memories') {
    const rows = await db
      .rows(table)
      .orderBy('date')
      .reverse()
      .filter((row) =>
        (row.caption + ' ' + row.date).toLowerCase().includes(query),
      )
      .limit(36)
      .toArray()
    return (await resurfacing(db, rows))
      .slice(0, 12)
      .map((row) => ({ id: row.id, label: row.caption || row.date }))
  }
  return (
    await db
      .rows(table as Ref['table'])
      .filter(
        (row) =>
          (table !== 'pressEditions' ||
            ('published' in row && !!row.published)) &&
          sourceLabel(row).toLowerCase().includes(query),
      )
      .limit(12)
      .toArray()
  ).map((row) => ({ id: row.id, label: sourceLabel(row) }))
}

// Date suggestions use bounded canonical queries and carry no personal prose.
export async function suggestions(
  db: WinterDB,
  from: string,
  to: string,
): Promise<LifeRef[]> {
  const [books, arcs, photos] = await Promise.all([
    db
      .rows('books')
      .where('completed')
      .between(from, to, true, true)
      .limit(8)
      .primaryKeys(),
    db
      .rows('arcs')
      .where('start')
      .between(from, to, true, true)
      .limit(8)
      .primaryKeys(),
    db
      .rows('memories')
      .where('date')
      .between(from, to, true, true)
      .limit(24)
      .toArray(),
  ])
  const safe = await resurfacing(db, photos)
  return [
    ...books.map((id) => ({ table: 'books' as const, id })),
    ...arcs.map((id) => ({ table: 'arcs' as const, id })),
    ...safe
      .slice(0, 8)
      .map((row) => ({ table: 'memories' as const, id: row.id })),
  ]
}
