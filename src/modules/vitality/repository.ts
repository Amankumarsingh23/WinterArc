import { schemas, type Row, type WinterDB } from '../../core/database'
import { preferences } from '../../core/settings'
import { stampRow } from '../../core/identity'
export type Weight = Row<'weight'>
export type Entry = Row<'vitalityEntries'>
export type LibraryItem = Row<'vitalityLibrary'>
export type Category = 'weight' | Entry['kind']

export async function saveWeight(db: WinterDB, value: Weight) {
  const row = schemas.weight.parse(value)
  const weight = db.rows('weight')
  await db.transaction('rw', [weight, db.rows('arcs')], async () => {
    if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
      throw Error('The selected arc no longer exists.')
    const conflict = await weight
      .where('date')
      .equals(row.date)
      .filter((other) => other.arcId === row.arcId && other.id !== row.id)
      .first()
    if (conflict)
      throw Error(
        'A weight measurement already exists for this date and arc. Edit the existing measurement.',
      )
    await weight.put(row)
  })
}
export async function saveEntry(db: WinterDB, value: Entry) {
  const row = schemas.vitalityEntries.parse(value)
  const entries = db.rows('vitalityEntries')
  await db.transaction('rw', [entries, db.rows('arcs')], async () => {
    if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
      throw Error('The selected arc no longer exists.')
    await entries.put(row)
  })
}
export function saveLibraryItem(db: WinterDB, value: LibraryItem) {
  return db.rows('vitalityLibrary').put(schemas.vitalityLibrary.parse(value))
}
export async function saveVitalitySettings(
  db: WinterDB,
  patch: Pick<
    Partial<Row<'settings'>>,
    'target' | 'vitalityHidden' | 'vitalityNutrition'
  >,
) {
  const settings = db.rows('settings')
  await db.transaction('rw', settings, async () => {
    const old = (await settings.get('preferences')) ?? preferences()
    await settings.put(
      schemas.settings.parse({
        ...old,
        ...patch,
        ...stampRow('preferences', old.created),
      }),
    )
  })
}
export type Range = { from?: string; to?: string; arc?: string }
export function weights(
  db: WinterDB,
  range: Range = {},
  limit = 25,
  offset = 0,
) {
  const { from = '0000', to = '9999', arc } = range
  const table = db.rows('weight')
  const query =
    arc && arc !== 'outside'
      ? table.where('[arcId+date]').between([arc, from], [arc, to], true, true)
      : table.where('date').between(from, to, true, true)
  return query
    .reverse()
    .filter((row) => arc !== 'outside' || !row.arcId)
    .offset(offset)
    .limit(limit)
    .toArray()
}
export function entries(
  db: WinterDB,
  range: Range = {},
  kind?: Entry['kind'],
  limit = 25,
  offset = 0,
) {
  const { from = '0000', to = '9999', arc } = range
  const table = db.rows('vitalityEntries')
  const query = kind
    ? table.where('[kind+date]').between([kind, from], [kind, to], true, true)
    : table.where('date').between(from, to, true, true)
  return query
    .reverse()
    .filter(
      (row) => !arc || (arc === 'outside' ? !row.arcId : row.arcId === arc),
    )
    .offset(offset)
    .limit(limit)
    .toArray()
}
export const removeWeight = (db: WinterDB, id: string) =>
  db.rows('weight').delete(id)
export const removeEntry = (db: WinterDB, id: string) =>
  db.rows('vitalityEntries').delete(id)
export function vitalityEvent(row: Entry) {
  return {
    source: 'vitality' as const,
    sourceId: row.id,
    kind: row.kind,
    date: row.date,
    arcId: row.arcId,
  }
}
