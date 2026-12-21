import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { schemas, WinterDB, type Key } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { arrange, beginning, changes } from './content'
import { draftOf, forRevision, keep, saveDraft, saveStyle, shelf } from './repository'
import { firstTicks, review, shareable } from './share'
import { buildPacket } from '../evidence/packet'
import { standardWorlds } from '../evidence/scopes'
import { landmarkKinds, moonsOf, quietRoad, quietWindows, raysOf, readRetrospective } from './model'
import { birthdayYear, readPeriod, type Span } from './period'

// Every title, place and date here is fictional, and the expected values were counted by hand.
const zone = 'Asia/Kolkata', today = '2032-01-04'
const stamp = (id: string, created = '2031-05-10T06:00:00.000Z') => ({ id, created, updated: created })
let db: WinterDB
async function put(key: Key, row: Record<string, unknown>) {
  const parsed = schemas[key].safeParse(row)
  if (!parsed.success) throw Error(key + ' ' + String(row.id) + ': ' + parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; '))
  await db.rows(key).put(parsed.data as never)
}
const photo = (id: string, date: string, extra = {}) => put('memories', { ...stamp(id), kind: 'gallery', date, caption: '', location: '', tags: [], bytes: 100, ...extra })
const life = (id: string, title: string, start: string, extra = {}) => put('lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra })
const period = async (kind: string, key: string, at = today, born?: string) => (await readPeriod(db, kind, key, { today: at, born }))!
const read = async (span: Span, at = today) => readRetrospective(db, span, { zone, today: at })

beforeEach(async () => {
  db = new WinterDB()
  await put('settings', { ...stamp('preferences'), name: 'Reader', zone, theme: 'Dark', animation: false })
})
afterEach(() => db.delete())

describe('periods', () => {
  it('uses inclusive civil dates, in leap years too', async () => {
    expect(await period('year', '2028')).toMatchObject({ from: '2028-01-01', to: '2028-12-31', days: 366, state: 'complete', through: '2028-12-31' })
    expect(await period('month', '2028-02')).toMatchObject({ from: '2028-02-01', to: '2028-02-29', days: 29, partName: 'week', title: 'February 2028' })
    expect(await period('quarter', '2031-2')).toMatchObject({ from: '2031-04-01', to: '2031-06-30', days: 91, title: 'April to June 2031' })
    expect((await period('year', '2031')).parts.map((p) => p.short)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'])
  })
  it('says when a period is not over or has not begun', async () => {
    const now = await period('year', '2032')
    expect([now.state, now.through]).toEqual(['unfinished', '2032-01-04'])
    expect(now.parts.filter((p) => p.ahead)).toHaveLength(11)
    const next = await period('year', '2033')
    expect([next.state, next.through]).toEqual(['future', undefined])
    const r = await read(next)
    expect([r.figures, r.days, r.panes.every((p) => p.state === 'ahead')]).toEqual([[], [], true])
  })
  it('goes from birthday to birthday without drifting, and asks for the date', async () => {
    expect(birthdayYear('1999-08-14', 2031)!.range).toEqual({ from: '2031-08-14', to: '2032-08-13' })
    // 2029 to 2031 have no 29 February, and 2032 has.
    expect([2028, 2029, 2031, 2032].map((y) => birthdayYear('2000-02-29', y)!.range)).toEqual([
      { from: '2028-02-29', to: '2029-02-27' }, { from: '2029-02-28', to: '2030-02-27' }, { from: '2031-02-28', to: '2032-02-28' }, { from: '2032-02-29', to: '2033-02-27' },
    ])
    const span = await period('birthday', '2030', today, '2000-01-31')
    expect(span.parts.map((p) => p.from)).toEqual(['2030-01-31', '2030-02-28', '2030-03-31', '2030-04-30', '2030-05-31', '2030-06-30', '2030-07-31', '2030-08-31', '2030-09-30', '2030-10-31', '2030-11-30', '2030-12-31'])
    expect(await readPeriod(db, 'birthday', '2030', { today })).toBeUndefined()
    expect(birthdayYear('2000-02-29', 1999)).toBeUndefined()
  })
  it('covers every day once, whatever the length', async () => {
    for (const [kind, key] of [['year', '2028'], ['quarter', '2031-1'], ['month', '2031-05'], ['custom', '2031-03-09..2031-03-15'], ['custom', '2031-03-09..2031-08-02'], ['custom', '2020-06-10..2031-03-01'], ['birthday', '2030']]) {
      const span = await period(kind, key, today, '1996-02-29')
      expect([span.parts[0].from, span.parts.at(-1)!.to]).toEqual([span.from, span.to])
      span.parts.slice(1).forEach((p, i) => expect(Date.parse(p.from) - Date.parse(span.parts[i].to)).toBe(864e5))
    }
  })
  it('refuses addresses that are not periods', async () => {
    for (const [kind, key] of [['year', '31'], ['month', '2031-13'], ['quarter', '2031-5'], ['custom', '2031-05-02..2031-05-01'], ['custom', '2031-02-30..2031-03-01'], ['arc', 'nobody'], ['week', '2031-05-01']]) expect(await readPeriod(db, kind, key, { today })).toBeUndefined()
  })
})

describe('the retrospective', () => {
  beforeEach(async () => {
    await put('books', { ...stamp('b1'), title: 'A Fictional Harbour', author: 'A. Author', category: 'Literature', total: 90, starting: 0, current: 90, start: '2031-01-02', status: 'Completed', completed: '2031-03-09' })
    for (const [id, date, pages] of [['r1', '2031-03-08', 40], ['r2', '2031-03-09', 50], ['r3', '2030-12-31', 7]] as const) await put('reading', { ...stamp(id), date, bookId: 'b1', from: 0, to: pages, pages, chapters: [] })
    await put('media', { ...stamp('f1'), title: 'Northbound', type: 'Movie', status: 'Completed' })
    await put('watch', { ...stamp('w1'), mediaId: 'f1', date: '2031-03-09', outcome: 'completed' })
  })
  it('gives the figures of the Research Desk and keeps missing apart from zero', async () => {
    const r = await read(await period('year', '2031'))
    const { packet } = await buildPacket(db, { purpose: 'x', period: { from: '2031-01-01', to: '2031-12-31' }, worlds: standardWorlds }, { scope: 'local' }, { zone, today })
    expect(r.figures).toEqual(packet.metrics)
    const value = (id: string) => r.figures.find((m) => m.metric === id)
    expect(value('library.pages@1')).toMatchObject({ value: 90, state: 'recorded' })
    expect(value('library.books-completed@1')?.value).toBe(1)
    expect(value('library.minutes@1')).toMatchObject({ value: null, state: 'unmeasured' })
  })
  it('draws one ray for each day, as long as the number of worlds recorded on it', async () => {
    const r = await read(await period('year', '2031')), { unit, rays } = raysOf(r)
    expect([unit, rays.length]).toEqual(['day', 365])
    expect(rays.filter((x) => x.worlds).map((x) => [x.from, x.worlds])).toEqual([['2031-01-02', 1], ['2031-03-08', 1], ['2031-03-09', 2]]) // The book was begun on 2 January.
    const long = raysOf(await read(await period('custom', '2030-01-01..2031-12-31')))
    expect([long.unit, long.rays.length, long.rays.filter((x) => x.worlds).map((x) => [x.from.slice(0, 7), x.worlds])]).toEqual(['month', 24, [['2030-12', 1], ['2031-01', 1], ['2031-03', 2]]])
  })
  it('counts nothing private, and nothing after today', async () => {
    await put('arcs', { ...stamp('arc'), name: 'Arc', start: '2031-01-01', archived: false })
    await put('journal', { ...stamp('j'), arcId: 'arc', date: '2031-07-01', mood: 'Calm', notes: 'SECRET' })
    await put('weight', { ...stamp('kg'), date: '2031-07-02', kg: 71.5 })
    await put('reading', { ...stamp('late'), date: '2031-07-09', bookId: 'b1', from: 0, to: 5, pages: 5, chapters: [] })
    const r = await read(await period('year', '2031', '2031-07-05'), '2031-07-05')
    expect(r.days.filter((d) => d.date > '2031-04')).toEqual([])
    expect(JSON.stringify(r)).not.toMatch(/SECRET|71\.5/)
    expect(r.figures.find((m) => m.metric === 'library.pages@1')?.value).toBe(90)
  })
})

describe('the twelve windows', () => {
  it('opens one window for each month with a picture and says why it was chosen', async () => {
    await photo('a', '2031-02-03')
    await photo('b', '2031-02-04', { caption: 'Low tide' })
    await photo('c', '2031-02-05', { favorite: true })
    await photo('d', '2031-06-30', { caption: 'First rain' })
    await photo('e', '2031-07-01')
    const r = await read(await period('year', '2031'))
    expect(r.panes.map((p) => p.moment?.id)).toEqual([undefined, 'c', undefined, undefined, undefined, 'd', 'e', undefined, undefined, undefined, undefined, undefined])
    expect(r.panes.flatMap((p) => (p.moment ? [p.moment.reason] : []))).toEqual(['You marked this as a favourite.', 'You gave it a caption.', 'The first photograph here.'])
    expect(r.panes[1].others).toBe(2)
    expect(r.panes[0].state).toBe('closed')
    expect(quietWindows(r)).toBe(true)
  })
  it('never suggests a hidden photograph, one in a hidden album, or one connected to somebody', async () => {
    await photo('h', '2031-01-03', { hidden: true, favorite: true, caption: 'SECRET' })
    await photo('x', '2031-02-03', { caption: 'SECRET' })
    await put('photoCollections', { ...stamp('album'), kind: 'album', title: 'SECRET', photos: ['x'], hidden: true })
    await photo('p', '2031-03-03')
    await put('circleShared', { ...stamp('s'), key: 'asha|memories|p', person: 'asha', table: 'memories', target: 'p', note: '' })
    const r = await read(await period('year', '2031'))
    expect(r.panes.every((p) => p.state === 'closed')).toBe(true)
    expect(JSON.stringify(r)).not.toContain('SECRET')
  })
  it('keeps the months still to come apart from the months with nothing chosen', async () => {
    const r = await read(await period('year', '2031', '2031-10-15'), '2031-10-15')
    expect(r.panes.map((p) => p.state)).toEqual([...Array(10).fill('closed'), 'ahead', 'ahead'])
  })
})

describe('the long road', () => {
  beforeEach(async () => {
    await put('arcs', { ...stamp('arc'), name: 'The Harbour Arc', start: '2031-02-01', end: '2031-05-10', state: 'Completed', archived: false, milestones: [{ id: 'm', date: '2031-03-01', title: 'Halfway' }] })
    await life('lm', 'First public talk', '2031-03-20', { first: true })
    await life('month', 'Learned to swim', '2031-04')
    await life('vague', 'Changed my mind', '2031')
    await life('ch', 'The shore years', '2030-11', { kind: 'Chapter', end: '2031-06-30' })
    await put('lifeEntries', { ...(await db.rows('lifeEntries').get('lm'))!, id: 'old', start: '2029-03-20', title: 'Years ago' })
  })
  it('sets one landmark for each record, in the month it belongs to', async () => {
    const r = await read(await period('year', '2031')), all = r.stretches.flatMap((s) => s.landmarks.map((l) => [s.part.short, l.kind, l.title]))
    expect(all).toEqual([
      ['Feb', 'arc-began', 'The Harbour Arc'], ['Mar', 'arc-milestone', 'Halfway'], ['Mar', 'first', 'First public talk'], ['Apr', 'milestone', 'Learned to swim'],
      ['May', 'arc-ended', 'The Harbour Arc'], ['Jun', 'chapter-ended', 'The shore years'],
    ])
    for (const [, kind] of all) expect(landmarkKinds).toContain(kind)
    // Known only to the year, so no month may claim it.
    expect(r.undated.map((l) => l.title)).toEqual(['Changed my mind'])
    expect(quietRoad(r)).toBe(false)
  })
  it('tells what belongs to an arc from what happened during it', async () => {
    const span = await period('arc', 'arc'), r = await read(span)
    expect([span.from, span.to, span.title]).toEqual(['2031-02-01', '2031-05-10', 'The Harbour Arc'])
    expect(r.stretches.flatMap((s) => s.landmarks).filter((l) => !l.belongs).map((l) => l.title)).toEqual(['First public talk', 'Learned to swim'])
    await photo('mine', '2031-03-02', { galleryArcId: 'arc' })
    await photo('other', '2031-03-01', { favorite: true })
    expect((await read(span)).panes.flatMap((p) => (p.moment ? [p.moment.id] : []))).toEqual(['mine'])
    expect((await read(await period('chapter', 'ch'))).stretches.flatMap((s) => s.landmarks).every((l) => l.belongs)).toBe(true)
  })
})

describe('what the picture is made from', () => {
  it('is the same for one period and different for the next', async () => {
    const a = await read(await period('year', '2031')), again = await read(await period('year', '2031')), b = await read(await period('year', '2030'))
    expect(again).toEqual(a)
    expect(b.seed).not.toBe(a.seed)
  })
  it('knows the real moon to the day or the one beside it', () => {
    const near = (date: string, phase: number) => moonsOf(date.slice(0, 4) + '-01-01', date.slice(0, 4) + '-12-31').some((m) => m.phase === phase && Math.abs(Date.parse(m.date) - Date.parse(date)) <= 864e5)
    // Solar eclipses happen at a new moon and lunar eclipses at a full one.
    for (const d of ['2009-07-22', '2017-08-21', '2024-04-08', '2026-08-12']) expect(near(d, 0)).toBe(true)
    for (const d of ['1968-04-13', '2018-07-27', '2025-03-14', '2026-08-28']) expect(near(d, 4)).toBe(true)
    const year = moonsOf('2031-01-01', '2031-12-31')
    expect(year.length).toBeGreaterThanOrEqual(49)
    year.slice(1).forEach((m, i) => expect(m.phase).toBe((year[i].phase + 2) % 8))
  })
})

it('keeps one frozen book, rejects stale drafts and restores its binding and words from ZIP', async () => {
  const c = beginning(await read(await period('year', '2031')), 'almanac')
  c.title = 'Personal title'
  c.letter = 'Dear future reader'
  const draft = await saveDraft(db, c, { id: 'draft' })
  await expect(saveDraft(db, c, { id: 'draft' })).rejects.toThrow('another tab')
  const { row } = await keep(db, c, draft)
  expect((await keep(db, c, { id: 'second' })).existing).toBe(true)
  expect((await shelf(db)).kept.map((s) => s.title)).toEqual(['2031'])
  const style = await saveStyle(db, 'My binding', c.style)
  const zip = await readBackup(await makeBackup(db, stamp('now').created))
  await db.rows('yearbooks').clear()
  await db.rows('yearbookStyles').clear()
  await restore(db, zip, 'replace')
  expect(await db.rows('yearbooks').toArray()).toEqual([row])
  expect(await db.rows('yearbookStyles').toArray()).toEqual([style])
})

it('removes a deleted book from the shared picture, day and totals while preserving the original', async () => {
  await put('books', { ...stamp('b1'), title: 'A Fictional Harbour', author: 'A. Author', category: 'Literature', total: 90, starting: 0, current: 90, start: '2031-01-02', status: 'Completed', completed: '2031-03-09' })
  const c = beginning(await read(await period('year', '2031')), 'almanac')
  c.letter = 'Private words'
  const initial = await review(db, c, { zone, today })
  const ticks = firstTicks(initial.parts)
  const before = shareable(c, initial, ticks).content
  expect(before.letter).toBe('')
  expect(before.snapshot.rooms.books.map((x) => x.title)).toEqual(['A Fictional Harbour'])
  await db.rows('books').delete('b1')
  const after = shareable(c, await review(db, c, { zone, today }), ticks).content.snapshot
  expect(after.rooms.books).toEqual([])
  expect(after.days.flatMap((d) => d.worlds)).not.toContain('Library')
  expect(after.figures.some((f) => f.world === 'Library')).toBe(false)
  expect(c.snapshot.rooms.books).toHaveLength(1)
})

it('keeps a closed shutter closed through a refresh and a revised copy', async () => {
  await photo('a', '2031-02-03')
  const span = await period('year', '2031')
  const c = beginning(await read(span), 'almanac')
  c.removed = ['window:2031-02-01', 'memories:a']
  const { row } = await keep(db, c, { id: 'closed' })
  expect(row.photoIds).toEqual([])
  const next = forRevision(row)
  expect(changes(next.snapshot, arrange(await read(span), next))).toEqual([])
  await photo('b', '2031-02-04', { favorite: true })
  expect(arrange(await read(span), next).panes[1].moment).toBeUndefined()
})

it('does not reopen a birthday draft for another birthday in the same year', async () => {
  const c = beginning(await read(await period('birthday', '2031', today, '2000-02-29')), 'almanac')
  await saveDraft(db, c, { id: 'birthday' })
  expect(await draftOf(db, 'birthday', '2031', '2000-05-17')).toBeUndefined()
  expect((await draftOf(db, 'birthday', '2031', '2000-02-29'))?.id).toBe('birthday')
})
