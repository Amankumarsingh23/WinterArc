import { z } from 'zod'
import { type Row, type WinterDB } from '../../core/database'
import {
  brainRef,
  brainSchemas,
  type brainKinds,
} from '../../core/brain-schema'
import { stampRow } from '../../core/identity'

export const root = '/atlas/second-brain'
export type Entry = Row<'brainEntries'>
export type Ref = z.infer<typeof brainRef>
export const entryPath = (id: string) =>
  root + '/note/' + encodeURIComponent(id)
export const titleOf = (row: Entry) =>
  row.title || row.body.split('\n')[0].slice(0, 83) || row.url || 'Untitled'
export const newEntry = (
  kind: (typeof brainKinds)[number],
  body = '',
): Entry => ({
  ...stampRow(),
  kind,
  title: '',
  body,
  tags: [],
  refs: [],
  collections: [],
  inbox: true,
  archived: false,
  favorite: false,
  excluded: true,
})

export async function saveEntry(
  db: WinterDB,
  value: Entry,
  requireExisting = false,
) {
  const next = brainSchemas.brainEntries.parse(value)
  const entries = db.rows('brainEntries')
  return db.transaction('rw', [entries], async () => {
    const old = await entries.get(next.id)
    if (requireExisting && !old)
      throw Error('This entry was deleted in another tab.')
    if (old && old.updated !== next.updated)
      throw Error('This note changed in another tab. Reopen it before saving.')
    if (
      next.refs.some(
        (ref) => ref.table === 'brainEntries' && ref.id === next.id,
      )
    )
      throw Error('Choose a different note.')
    const row = {
      ...next,
      decision: old?.decision ?? next.decision,
      updated: new Date(
        Math.max(Date.now(), Date.parse(next.updated) + 1),
      ).toISOString(),
    }
    await entries.put(row)
    return row
  })
}

export const targets: Record<Ref['table'], { label: string; path: string }> = {
  brainEntries: { label: 'Notes', path: root + '/note/' },
  books: { label: 'Books', path: '/atlas/library/book/' },
  chapters: { label: 'Chapters', path: '/atlas/library/book/' },
  commonplace: { label: 'Library Commonplace', path: '/atlas/library/book/' },
  media: { label: 'Cinema titles and videos', path: '/atlas/cinema/title/' },
  skills: { label: 'Skill Universe concepts', path: '/atlas/skills/concepts/' },
  expeditions: {
    label: 'Learning expeditions',
    path: '/atlas/skills/expeditions/',
  },
  problems: { label: 'DSA problems', path: '/atlas/dsa/problem/' },
  memories: { label: 'Photographs', path: '/atlas/memories/photo/' },
  photoCollections: {
    label: 'Photo collections',
    path: '/atlas/memories/collection/',
  },
  arcs: { label: 'Arcs', path: '/atlas/arcs/arc/' },
  pressEditions: { label: 'Published editions', path: '/atlas/press/issue/' },
  careerExperiences: { label: 'Career experiences', path: '/atlas/career/experiences/' },
  careerAchievements: { label: 'Career achievements', path: '/atlas/career/achievements/' },
  careerProjects: { label: 'Career projects', path: '/atlas/career/projects/' },
  circlePeople: { label: 'Inner Circle people', path: '/atlas/circle/people/' },
  circleHeritage: { label: 'Family heritage', path: '/atlas/circle/heritage/' },
  adminHandbook: { label: 'Life Admin handbook', path: '/atlas/admin/handbook/' },
  adminPossessions: { label: 'Life Admin possessions', path: '/atlas/admin/household/' },
}
export const refKey = (row: Ref) => row.table + ':' + row.id
export function sourceLabel(row: Row<Ref['table']>) {
  if ('inbox' in row) return titleOf(row)
  if ('title' in row) return row.title
  if ('name' in row) return row.name
  if ('displayName' in row) return row.displayName
  if ('organization' in row) return row.organization + (row.roles.length ? ' · ' + row.roles[row.roles.length - 1].title : '')
  if ('caption' in row) return row.caption || row.date
  return 'kind' in row && 'date' in row ? row.kind + ' ' + row.date : row.id
}
export async function resolveSource(db: WinterDB, ref: Ref) {
  // A person merged in Inner Circle keeps the removed ID as an alias.
  const row =
    (await db.rows(ref.table).get(ref.id)) ??
    (ref.table === 'circlePeople'
      ? await db.rows('circlePeople').where('aliases').equals(ref.id).first()
      : undefined)
  if (
    !row ||
    (ref.table === 'pressEditions' && (!('published' in row) || !row.published))
  )
    return undefined
  const id = 'bookId' in row ? row.bookId : row.id
  return {
    label: sourceLabel(row),
    path: targets[ref.table].path + encodeURIComponent(id) +
      (ref.table === 'chapters' ? '?chapter=' + encodeURIComponent(ref.id) :
        ref.table === 'commonplace' ? '?entry=' + encodeURIComponent(ref.id) : ''),
  }
}

const transfer = z.object({
  format: z.literal('atlas-notes-v1'),
  entries: z.array(brainSchemas.brainEntries).max(10000),
  collections: z.array(brainSchemas.brainCollections).max(5000).default([]),
})
export const parseNotes = (text: string) => transfer.parse(JSON.parse(text))
export async function importNotes(
  db: WinterDB,
  value: z.infer<typeof transfer>,
) {
  const batch = transfer.parse(value)
  const entries = db.rows('brainEntries'),
    collections = db.rows('brainCollections')
  return db.transaction('rw', [entries, collections], async () => {
    const known = new Set(await entries.toCollection().primaryKeys())
    const prior = new Set(await collections.toCollection().primaryKeys())
    for (const collection of batch.collections) {
      if (prior.has(collection.id)) continue
      await collections.add(collection)
      prior.add(collection.id)
    }
    let count = 0
    for (const entry of batch.entries) {
      if (known.has(entry.id)) continue
      await entries.add(entry)
      known.add(entry.id)
      count++
    }
    return count
  })
}

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
