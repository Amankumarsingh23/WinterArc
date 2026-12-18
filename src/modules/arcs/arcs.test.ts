import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { preferences, updatePreferences } from '../../core/settings'
import { commit, newDraft, prepare } from '../capture/engine'
import { saveArc } from './repository'

const T = '2031-05-14T03:00:00.000Z'
let db: WinterDB
beforeEach(async () => {
  db = new WinterDB()
  await db.rows('arcs').put({ id: 'arc', created: T, updated: T, name: 'Fictional Arc', start: '2031-05-01', archived: false, state: 'Active', milestones: [] })
  await db.rows('settings').put({ ...preferences(), active: 'arc' })
})
afterEach(() => db.delete())

it('an arc form opened before a milestone was captured cannot erase the milestone', async () => {
  const opened = (await db.rows('arcs').get('arc'))!
  const captured = await prepare(db, newDraft('arcs.milestone.create', { arcId: 'arc', title: 'First talk', date: '2031-05-10' }))
  await commit(db, captured, { confirmed: true, acknowledged: true })
  await expect(saveArc(db, { ...opened, name: 'Renamed' }, true, undefined, opened.updated)).rejects.toThrow('changed')
  const stored = (await db.rows('arcs').get('arc'))!
  expect(stored.name).toBe('Fictional Arc')
  expect(stored.milestones!.map((m) => m.title)).toEqual(['First talk'])
  // Reopened, the same edit saves and keeps the milestone.
  await saveArc(db, { ...stored, name: 'Renamed', updated: '2031-06-01T00:00:00.000Z' }, true, undefined, stored.updated)
  expect((await db.rows('arcs').get('arc'))!).toMatchObject({ name: 'Renamed', milestones: [{ title: 'First talk' }] })
})

it('preferences changed at the same moment from two screens are both kept', async () => {
  const hide = (world: 'Cinema' | 'Library') => updatePreferences(db, (now) => ({ calendarHidden: [...(now.calendarHidden ?? []), world] }))
  await Promise.all([hide('Cinema'), hide('Library'), updatePreferences(db, () => ({ name: 'Reader' }))])
  expect((await db.rows('settings').get('preferences'))!).toMatchObject({ name: 'Reader', active: 'arc', calendarHidden: ['Cinema', 'Library'] })
})
