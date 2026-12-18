import { schemas, type Row, type WinterDB } from '../../core/database'
import type { goalKinds } from '../../core/practice-schema'
import { stampRow } from '../../core/identity'

export type Arc = Row<'arcs'>
export const arcState = (row: Arc) =>
  row.state ?? (row.archived ? 'Archived' : 'Active')
export function selectPrimary(rows: Arc[], preferred?: string) {
  return (
    rows.find((row) => row.id === preferred && arcState(row) === 'Active') ??
    rows.find((row) => row.state === 'Active') ??
    rows.find((row) => arcState(row) === 'Active')
  )
}

export async function saveArc(
  db: WinterDB,
  value: Arc,
  activate = false,
  closePrevious?: { id: string; today: string },
  /** The arc's `updated` when editing began. A milestone or goal added since then must not be written over. */
  opened?: string,
) {
  const row = schemas.arcs.parse(value)
  await db.transaction('rw', ['arcs', 'settings'], async () => {
    if (opened && (await db.rows('arcs').get(row.id))?.updated !== opened)
      throw Error(
        'This arc changed after you opened it. Reopen it before saving.',
      )
    const prefs = await db.rows('settings').get('preferences')
    if (closePrevious && closePrevious.id !== row.id) {
      const prior = await db.rows('arcs').get(closePrevious.id)
      if (prior && !prior.archived)
        await db.rows('arcs').put({
          ...prior,
          ...stampRow(prior.id, prior.created),
          archived: true,
          state: 'Archived',
          end:
            prior.end ??
            (closePrevious.today < prior.start
              ? prior.start
              : closePrevious.today),
        })
    }
    if (activate && arcState(row) === 'Active') {
      const previous = (await db.rows('arcs').toArray()).filter(
        (prior) => prior.id !== row.id && arcState(prior) === 'Active',
      )
      await db.rows('arcs').bulkPut(
        previous.map((prior) => ({
          ...prior,
          ...stampRow(prior.id, prior.created),
          archived: true,
          state: 'Paused',
        })),
      )
    }
    await db.rows('arcs').put(row)
    if (activate)
      await db.rows('settings').put({
        name: '',
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        theme: 'Dark',
        animation: true,
        ...prefs,
        ...stampRow('preferences', prefs?.created),
        id: 'preferences',
        active: row.id,
      })
  })
}
export async function viewArc(db: WinterDB, id: string) {
  await db.transaction('rw', ['arcs', 'settings'], async () => {
    if (!(await db.rows('arcs').get(id)))
      throw Error('This arc is unavailable.')
    const prefs = await db.rows('settings').get('preferences')
    await db.rows('settings').put({
      name: '',
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      theme: 'Dark',
      animation: true,
      ...prefs,
      ...stampRow('preferences', prefs?.created),
      id: 'preferences',
      active: id,
    })
  })
}

export async function saveJournal<K extends 'journal' | 'activities'>(
  db: WinterDB,
  key: K,
  input: Row<K>,
) {
  const row = schemas[key].parse(input) as Row<K>
  await db.transaction('rw', [key, 'arcs'], async () => {
    if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
      throw Error('The arc no longer exists.')
    if (
      key === 'journal' &&
      (await db
        .rows(key)
        .where('date')
        .equals(row.date)
        .filter((other) => other.id !== row.id && other.arcId === row.arcId)
        .count())
    )
      throw Error(
        'An entry already exists. Edit it from the timeline or journal.',
      )
    await db.rows(key).put(row)
  })
}

export const goalProgress = (
  kind: (typeof goalKinds)[number],
  totals: {
    pages: number
    books: number
    problems: number
    learning: number
    vitality: number
    photos: number
  },
  manual?: number,
) =>
  kind === 'Custom'
    ? manual
    : {
        'Pages read': totals.pages,
        'Books finished': totals.books,
        'Problems solved': totals.problems,
        'Learning sessions': totals.learning,
        'Workouts and sports': totals.vitality,
        'Daily photographs': totals.photos,
      }[kind]
