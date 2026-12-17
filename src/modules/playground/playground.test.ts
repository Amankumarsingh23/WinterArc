import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore, validateData, zipFiles } from '../../core/backup'
import { attachmentKey, savePhoto } from '../memories/repository'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { project } from '../calendar/projection'
import { collect } from '../press/reporting'
import { read, save, timeline, wrapped } from './repository'

let db = new WinterDB(), demo = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await demo.delete()
  db = new WinterDB(); demo = new WinterDB(true)
})
const time = '2026-03-01T10:00:00.000Z'
const stamp = (id: string) => ({ id, created: time, updated: time })
const blob = new Blob([Uint8Array.of(255, 216, 255, 217)], { type: 'image/jpeg' })
const hobby = { ...stamp('kite'), title: 'Kites', category: 'Craft', status: 'Exploring', discovered: '2009', tags: [], entries: [] }
const project_ = {
  ...stamp('sail'), title: 'Paper sail', category: 'DIY', status: 'Paused', selected: true, tags: [], hobbyId: 'kite',
  start: '2026-02', end: undefined, reflection: 'Private reflection',
  entries: [{ id: 'm1', date: '2026-03-08', kind: 'Milestone', text: 'First flight' }],
}

async function seed() {
  await save(db, 'hobbies', hobby)
  await save(db, 'creativeProjects', project_)
  await save(db, 'hobbySessions', { ...stamp('s1'), title: 'Beach flight', hobbyId: 'kite', projectId: 'sail', date: '2026-03-08', minutes: 40 })
  await save(db, 'experiments', { ...stamp('e1'), title: 'Does wind speed matter?', hypothesis: 'Stronger is better', entries: [], start: '2026-03-01', sessionId: 's1' })
}

it('stores approximate dates, derives indexed days and enforces references', async () => {
  await seed()
  expect(await db.rows('hobbies').get('kite')).toMatchObject({ discovered: '2009', status: 'Exploring' })
  expect((await db.rows('creativeProjects').get('sail'))?.days).toEqual(['2026-03-08'])
  expect((await db.rows('experiments').get('e1'))?.days).toEqual(['2026-03-01'])
  await expect(save(db, 'hobbySessions', { ...stamp('s2'), title: 'Orphan', hobbyId: 'missing', date: '2026-03-09' })).rejects.toThrow('saved hobby')
  await expect(save(db, 'creativeProjects', { ...project_, id: 'x', skillId: 'missing' })).rejects.toThrow('Skill Universe')
  await expect(save(db, 'creativeProjects', { ...project_, id: 'y', photoIds: ['nope'] })).rejects.toThrow('photograph')
  await expect(save(db, 'creativeProjects', { ...project_, id: 'z', start: '2026-05', end: '2026-01' })).rejects.toThrow()
})

it('rejects stale edits and keeps the original hypothesis', async () => {
  await seed()
  const later = '2026-03-02T10:00:00.000Z'
  await save(db, 'hobbies', { ...hobby, status: 'Active', updated: later }, time)
  await expect(save(db, 'hobbies', { ...hobby, status: 'Paused', updated: later }, time)).rejects.toThrow('changed elsewhere')
  const e = (await db.rows('experiments').get('e1'))!
  await expect(save(db, 'experiments', { ...e, hypothesis: 'Rewritten', updated: later }, e.updated)).rejects.toThrow('original hypothesis')
  await save(db, 'experiments', { ...e, conclusion: 'Inconclusive', updated: later }, e.updated)
  expect(await db.rows('experiments').get('e1')).toMatchObject({ hypothesis: 'Stronger is better', conclusion: 'Inconclusive' })
})

it('builds timelines and Wrapped only from recorded rows', async () => {
  await seed()
  const rows = await read(db)
  const all = timeline(rows)
  // The approximate 2009 discovery is excluded when it does not fit the range.
  const march = timeline(rows, '2026-03-01', '2026-03-31')
  expect(all.some(m => m.label === 'Discovered')).toBe(true)
  expect(march.some(m => m.label === 'Discovered')).toBe(false)
  expect(wrapped(march)).toEqual({ 'Hobbies explored': 1, 'Sessions documented': 1, 'Projects attempted': 1, 'Creations completed': 0 })
  expect(wrapped(timeline(rows, '2025-01-01', '2025-12-31'))).toEqual({ 'Hobbies explored': 0, 'Sessions documented': 0, 'Projects attempted': 0, 'Creations completed': 0 })
})

it('registers dated sessions, milestones and experiments with Life Calendar', async () => {
  await seed()
  const events = await project({ db, zone: 'UTC', range: { from: '2026-03-01', to: '2026-03-31' }, worlds: ['Playground'] })
  expect(events.map(e => [e.date, e.category, e.href]).sort()).toEqual([
    ['2026-03-01', 'Experiment', '/atlas/playground/experiments/e1'],
    ['2026-03-08', 'Creative milestone', '/atlas/playground/creativeProjects/sail'],
    ['2026-03-08', 'Hobby session', '/atlas/playground/hobbySessions/s1'],
  ])
  // Neutral categories only: titles and private reflections are not projected.
  expect(JSON.stringify(events)).not.toContain('Private reflection')
})

it('adds an optional Creativity & Hobbies department without altering other reports', async () => {
  await seed()
  const reports = await collect(db, { from: '2026-03-01', to: '2026-03-31' }, 'UTC')
  const creativity = reports.find(r => r.id === 'creativity')
  expect(creativity?.metrics?.[0]).toMatchObject({ key: 'creative-sessions', value: 1 })
})

it('round-trips ZIP v16 with Playground rows and intact photograph bytes, and reads older ZIPs', async () => {
  await savePhoto(db, { ...stamp('p1'), date: '2026-03-08', caption: 'Kite on the beach', location: '', tags: [] }, { id: attachmentKey('p1'), image: blob, thumbnail: blob })
  await seed()
  const withPhoto = { ...(await db.rows('creativeProjects').get('sail'))!, photoIds: ['p1'], updated: '2026-03-03T00:00:00.000Z' }
  await save(db, 'creativeProjects', withPhoto, time)
  const snapshot = await db.snapshot()
  const zip = await makeBackup(db, time)
  const files = unzipSync(new Uint8Array(await zip.arrayBuffer()))
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  expect(manifest.version).toBe(17)
  // Playground stores references only; attachment bytes are not duplicated.
  expect(JSON.stringify(manifest.data.creativeProjects)).not.toContain('image')
  expect(Object.keys(files).filter(k => k.includes('p1')).length).toBeGreaterThan(0)
  const restored = await readBackup(zip)
  await restore(demo, restored, 'replace')
  expect(await demo.snapshot()).toEqual(snapshot)
  expect(await (await demo.pictures.get(attachmentKey('p1')))?.image.arrayBuffer()).toEqual(await blob.arrayBuffer())
  // Demo workspace stays isolated from the personal workspace.
  expect(demo.name).toBe('WinterArcDemo')
  await demo.rows('hobbies').delete('kite')
  expect(await db.rows('hobbies').get('kite')).toBeDefined()
  // A v15 archive without Playground stores restores with empty collections.
  const old = { ...manifest, version: 15, data: { ...manifest.data } }
  for (const k of ['hobbies', 'creativeProjects', 'experiments', 'hobbySessions']) delete old.data[k]
  files['manifest.json'] = strToU8(JSON.stringify(old))
  const v15 = await readBackup(await zipFiles(files))
  expect(v15.data.hobbies).toEqual([])
  await restore(demo, v15, 'replace')
  expect(await demo.rows('creativeProjects').count()).toBe(0)
  expect(await demo.rows('memories').count()).toBe(1)
  // Broken Playground references are rejected before restore.
  expect(() => validateData({ ...snapshot, hobbySessions: [{ ...snapshot.hobbySessions[0], hobbyId: 'gone' }] })).toThrow('Playground')
})

it('imports, deduplicates and safely undoes hobby catalogue batches', async () => {
  const plan = await preview(db, 'hobbies', [{ title: 'Origami', category: 'Paper' }, { title: 'Origami', category: 'Paper' }])
  expect(plan.map(p => p.action)).toEqual(['Add', 'Skip'])
  const batch = await commit(db, 'hobbies', plan)
  const [row] = await db.rows('hobbies').toArray()
  expect(row).toMatchObject({ title: 'Origami', status: 'Curious', entries: [] })
  expect((await preview(db, 'hobbies', [{ title: 'Origami', category: 'Paper' }]))[0].action).toBe('Skip')
  await save(db, 'hobbySessions', { ...stamp('fold'), title: 'Crane', hobbyId: row.id, date: '2026-03-08' })
  await expect(undo(db, batch.id)).rejects.toThrow('hobbySessions')
  await db.rows('hobbySessions').delete('fold')
  await undo(db, batch.id)
  expect(await db.rows('hobbies').count()).toBe(0)
  const ideas = await commit(db, 'creativeProjects', await preview(db, 'creativeProjects', [{ title: 'Zine', category: 'Writing' }]))
  expect((await db.rows('creativeProjects').toArray())[0]).toMatchObject({ status: 'Idea', selected: false, days: [] })
  await undo(db, ideas.id)
  expect(await db.rows('creativeProjects').count()).toBe(0)
})
