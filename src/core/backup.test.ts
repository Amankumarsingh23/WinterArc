import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { updateAwards } from '../modules/winter-arc/model'
import { backupVersion, makeBackup, readBackup, restore } from './backup'
import { WinterDB } from './database'
import { preferences } from './settings'

const T = '2031-05-14T03:00:00.000Z'
const stamp = (id: string) => ({ id, created: T, updated: T })
let db: WinterDB
beforeEach(async () => {
  db = new WinterDB()
  await db.rows('arcs').put({ ...stamp('arc'), name: 'Fictional Arc', start: '2031-05-01', archived: false, state: 'Active' })
  await db.rows('settings').put({ ...preferences(), active: 'arc' })
})
afterEach(() => db.delete())
const stray = { ...stamp('gone'), arcId: 'gone', unlocked: [], cabin: 0 }
async function rewritten(zip: Blob, change: (manifest: { version: number; data: Record<string, unknown[]> }) => void) {
  const files = unzipSync(new Uint8Array(await zip.arrayBuffer()))
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  change(manifest)
  return new Blob([Uint8Array.from(zipSync({ ...files, 'manifest.json': strToU8(JSON.stringify(manifest)) }))])
}

it('writes v28, which neither Phase 7 nor the Release 8 Library builds know, still reads v20 to v27, and refuses anything newer', async () => {
  const zip = await makeBackup(db, T)
  expect((await readBackup(zip)).version).toBe(28)
  expect(backupVersion).toBe(28)
  for (const version of [20, 21, 22, 23, 24, 25, 26, 27]) expect((await readBackup(await rewritten(zip, (m) => { m.version = version; delete m.data.yearbooks; delete m.data.yearbookStyles }))).data.arcs).toHaveLength(1)
  await expect(readBackup(await rewritten(zip, (m) => { m.version = 29 }))).rejects.toThrow('This ZIP backup version is unsupported.')
})

it('notes no awards for an arc that a restore has just replaced', async () => {
  expect(await updateAwards(db, 'gone', '2031-05-14')).toEqual([])
  expect(await db.rows('achievements').count()).toBe(0)
  await updateAwards(db, 'arc', '2031-05-14')
  expect((await db.rows('achievements').toArray()).map((r) => r.arcId)).toEqual(['arc'])
})

it('recovers a workspace and a backup that an earlier build left with awards for a missing arc', async () => {
  await updateAwards(db, 'arc', '2031-05-14')
  const clean = await makeBackup(db, T)
  const damaged = await readBackup(await rewritten(clean, (m) => { m.version = 20; m.data.achievements.push(stray) }))
  expect(damaged.data.achievements.map((r) => r.arcId)).toEqual(['arc'])
  await db.rows('achievements').put(stray)
  expect((await readBackup(await makeBackup(db, T))).data.achievements.map((r) => r.arcId)).toEqual(['arc'])
  // Merging into the damaged workspace works, and tidies it. Any other missing reference is still refused.
  await restore(db, damaged, 'merge')
  expect((await db.rows('achievements').toArray()).map((r) => r.arcId)).toEqual(['arc'])
  await expect(readBackup(await rewritten(clean, (m) => { m.data.activities.push({ ...stamp('a'), arcId: 'gone', date: '2031-05-10', title: 'Walk', category: 'Custom', notes: '' }) }))).rejects.toThrow('references a missing arc')
})
