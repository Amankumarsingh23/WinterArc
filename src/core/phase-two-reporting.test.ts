import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { WinterDB } from './database'
import { practiceReport } from './phase-two-reporting'

const stamp = (id: string, at = '2031-01-01T00:00:00.000Z') => ({ id, created: at, updated: at })
let db: WinterDB
let n = 0
beforeEach(async () => {
  db = new WinterDB()
  Object.defineProperty(db, 'name', { value: 'PracticeTest' + n++ })
  await db.open()
})
afterEach(async () => {
  db.close()
  await Dexie.delete(db.name)
})
const problem = (id: string) =>
  db.rows('problems').put({ ...stamp(id), title: 'Fictional ' + id, platform: 'LeetCode', status: 'Solved', difficulty: 'Easy', patternIds: ['two-pointer'], conceptIds: [], tags: [], favourite: false } as never)
const attempt = (id: string, problemId: string, date: string, more: object = {}) =>
  db.rows('attempts').put({ ...stamp(id), problemId, date, outcome: 'Solved', source: 'Manual', ...more } as never)

/*
 * Hand-calculated June 2031:
 *   a  solved 3 May (other arc), solved again 5 June            → a re-solve in June
 *   b  failed 1 May, solved 2 June, solved 9 June               → first solve 2 June, one re-solve
 *   c  solved twice on 10 June; the earlier time was entered last → first is c-early, one re-solve
 *   d  attempted, not solved, 12 June                           → an attempt only
 *   e  solved 1 July                                            → outside June
 * June: 6 attempts (a2 b1 b2 c-late c-early d1), 3 unique solves (a, b, c), 2 new (b, c),
 * 3 re-solves (a2 b2 c-late), 35 timed minutes.
 */
async function seed() {
  for (const id of ['a', 'b', 'c', 'd', 'e']) await problem(id)
  await attempt('a1', 'a', '2031-05-03', { arcId: 'other' })
  await attempt('a2', 'a', '2031-06-05', { minutes: 20, revision: true, arcId: 'arc' })
  await attempt('b0', 'b', '2031-05-01', { outcome: 'Failed' })
  await attempt('b1', 'b', '2031-06-02', { arcId: 'arc' })
  await attempt('b2', 'b', '2031-06-09', { minutes: 15, upsolved: true })
  await attempt('c-late', 'c', '2031-06-10', { occurred: '2031-06-10T18:00:00.000Z' })
  await attempt('c-early', 'c', '2031-06-10', { occurred: '2031-06-10T08:00:00.000Z', arcId: 'arc' })
  await attempt('d1', 'd', '2031-06-12', { outcome: 'Failed' })
  await attempt('e1', 'e', '2031-07-01')
  await db.rows('dsa').put({ ...stamp('q'), arcId: 'arc', date: '2031-06-03', mode: 'Quick', count: 12 } as never)
  await db.rows('dsa').put({ ...stamp('named'), arcId: 'arc', date: '2031-06-04', mode: 'Detailed', title: 'Fictional named', platform: 'LeetCode' } as never)
}
const june = { from: '2031-06-01', to: '2031-06-30' }

it('reports a period exactly without reading the whole history', async () => {
  await seed()
  const report = await practiceReport(db, june)
  expect(report).toMatchObject({ attempts: 6, unique: 3, newlySolved: 2, resolves: 3, upsolved: 1, revisions: 1, minutes: 35, legacyAggregate: 12, legacyDetailed: 1, patterns: { 'two-pointer': 3 }, difficulty: { Easy: 3 } })
  // First solves are judged across every arc: in this arc, a is a re-solve and b and c are new.
  expect(await practiceReport(db, { ...june, arcId: 'arc' })).toMatchObject({ attempts: 3, unique: 3, newlySolved: 2, resolves: 1 })
  expect(await practiceReport(db, { from: '2031-05-01', to: '2031-05-31' })).toMatchObject({ attempts: 2, unique: 1, newlySolved: 1, resolves: 0, minutes: undefined })
  // The whole history: a, b, c and e were each solved for the first time once.
  expect(await practiceReport(db, { from: '0000-01-01', to: '9999-12-31' }, 'Asia/Kolkata')).toMatchObject({ attempts: 9, unique: 4, newlySolved: 4, resolves: 3, legacyAggregate: 12 })
})

it('gives the same answer whether earlier solves are looked up singly or in bulk', async () => {
  // 300 problems solved in June; every third one was first solved in May.
  for (let i = 0; i < 300; i++) {
    await problem('p' + i)
    await attempt('june' + i, 'p' + i, '2031-06-15')
    if (i % 3 === 0) await attempt('may' + i, 'p' + i, '2031-05-15')
  }
  expect(await practiceReport(db, june)).toMatchObject({ unique: 300, newlySolved: 200, resolves: 100 })
  expect(await practiceReport(db, { from: '2031-05-01', to: '2031-05-31' })).toMatchObject({ unique: 100, newlySolved: 100, resolves: 0 })
})

it('places a contest on the workspace day, like the Day Machine', async () => {
  // 20:00 UTC on 30 June is already 1 July in India.
  await db.rows('practiceContests').put({ ...stamp('late'), platform: 'Codeforces', title: 'Fictional Round', zone: 'Asia/Kolkata', start: '2031-06-30T20:00:00.000Z', status: 'Participated', attempted: [], solved: [], upsolve: [] } as never)
  expect((await practiceReport(db, june, 'Asia/Kolkata')).contests).toEqual([])
  expect((await practiceReport(db, june, 'UTC')).contests).toMatchObject([{ id: 'late', day: '2031-06-30' }])
  expect((await practiceReport(db, { from: '2031-07-01', to: '2031-07-31' }, 'Asia/Kolkata')).contests).toMatchObject([{ id: 'late', day: '2031-07-01' }])
})
