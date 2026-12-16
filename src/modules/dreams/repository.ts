import { dream } from '../../core/dream-schema'
import type { WinterDB, Row } from '../../core/database'
export type Dream = Row<'dreams'>
export type Ref = Dream['refs'][number]
export const root = '/atlas/before-30'
export function blank(): Dream {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    title: '',
    created: now,
    updated: now,
    why: '',
    description: '',
    category: '',
    tags: '',
    status: 'Someday',
    currency: '',
    steps: '',
    links: '',
    selected: false,
    small: false,
    loved: false,
    first: false,
    wish: false,
    actual: '',
    reflection: '',
    refs: [],
    history: [],
  }
}
export async function save(db: WinterDB, draft: Dream) {
  const table = db.rows('dreams')
  return db.transaction('rw', table, async () => {
    const prior = await table.get(draft.id)
    if (prior && prior.updated !== draft.updated)
      throw Error('This dream changed elsewhere. Reopen it before editing.')
    if (
      draft.selected &&
      !prior?.selected &&
      (await table.filter((d) => d.selected).count()) >= 30
    )
      throw Error(
        'Your 30 are chosen. Remove one from the collection or save this dream without selecting it.',
      )
    const row = dream.parse({ ...draft, updated: new Date().toISOString() })
    if (
      prior &&
      (
        [
          'title',
          'why',
          'description',
          'status',
          'target',
          'actual',
          'completed',
          'reflection',
        ] as const
      ).some((k) => prior[k] !== row[k])
    ) {
      row.history = dream.shape.history.parse([...prior.history, prior])
    }
    await table.put(row)
  })
}
export function stamp(d: Dream) {
  return Array.from(d.id).reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, 0)
}
export const paths = {
  lifeEntries: ['Life in Chapters', 'chapters/entry'],
  memories: ['Memory Lane', 'memories/photo'],
  books: ['Library', 'library/book'],
  media: ['Cinema', 'cinema/title'],
  skills: ['Concepts', 'skills/concepts'],
  expeditions: ['Expeditions', 'skills/expeditions'],
  brainEntries: ['Second Brain', 'second-brain/note'],
  arcs: ['Arcs', 'arcs/arc'],
  letters: ['Time Capsule', 'time-capsule/letter'],
}
export const key = (r: Ref) => r.table + ':' + r.id
