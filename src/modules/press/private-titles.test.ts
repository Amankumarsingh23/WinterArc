import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { schemas, WinterDB, type Key } from '../../core/database'
import { save as saveCareer } from '../career/repository'
import { search } from '../discover/search'
import { saveJourney, savePlace } from '../explorer/repository'
import { firstDepartments, offeredDepartments, prepare, type Order } from './bridge'
import { collect, type Edition } from './reporting'
import { archive, createDraft, publishableSources, saveEdition } from './repository'

/**
 * The privacy policy for titles that name private life (Phase 7A): offered in the Studio on this device,
 * printed only when ticked, never in a shareable view, and never sent because an edition prints them.
 * Every title is fictional and unlike any other text, so finding one anywhere is a leak.
 */
const zone = 'Asia/Kolkata'
const week = { from: '2031-06-02', to: '2031-06-08' }
const stamp = (id: string) => ({ id, created: '2031-05-10T06:00:00.000Z', updated: '2031-05-10T06:00:00.000Z' })
const titles = {
  dreams: 'Zephyrdream', travel: 'Quillvoyage', place: 'Mossharbour', creativity: 'Inkwellopus', photographs: 'Lanternalbum',
  achievement: 'Cobaltlaunch', credential: 'Brassdiploma', project: 'Umberproject',
}
const all = Object.values(titles)
const career = [titles.achievement, titles.credential, titles.project]
const sections: Edition['sections'] = ['numbers', 'editorial', 'literary', 'photographs', 'creativity', 'travel', 'dreams', 'career', 'back']
const found = (value: unknown) => { const text = typeof value === 'string' ? value : JSON.stringify(value); return all.filter((t) => text.includes(t)) }
let db: WinterDB
const put = (key: Key, row: Record<string, unknown>) => db.rows(key).put(schemas[key].parse(row) as never)
beforeEach(async () => {
  db = new WinterDB()
  await put('books', { ...stamp('b1'), title: 'Fictional Systems', author: 'A. Author', category: 'Technical', total: 600, starting: 0, current: 20, start: '2031-05-20', status: 'Reading' })
  await put('reading', { ...stamp('r1'), date: '2031-06-03', bookId: 'b1', from: 0, to: 20, pages: 20, minutes: 30, chapters: [] })
  await put('dreams', { ...stamp('dr'), title: titles.dreams, category: 'Adventure', status: 'Fulfilled', why: '', description: '', actual: '', reflection: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [], completed: '2031-06-04' })
  await savePlace(db, { ...stamp('pl'), title: titles.place, category: 'Park', status: 'Visited', archived: false, local: false, home: false, tags: [], favorite: false } as never)
  await saveJourney(db, { ...stamp('trip'), title: titles.travel, archived: false, status: 'Completed', start: '2031-06-05', end: '2031-06-06', stops: [{ id: 's', placeId: 'pl', date: '2031-06-05' }] } as never)
  await put('creativeProjects', { ...stamp('cp'), title: titles.creativity, category: 'Art', tags: [], status: 'Completed', selected: false, entries: [], end: '2031-06-06', days: ['2031-06-06'] })
  await put('memories', { ...stamp('m1'), kind: 'gallery', date: '2031-06-06', caption: '', location: '', tags: [], bytes: 2 })
  await put('photoCollections', { ...stamp('al'), kind: 'story', title: titles.photographs, description: '', photos: ['m1'], start: '2031-06-06' })
  await saveCareer(db, 'careerAchievements', { id: 'ac', title: titles.achievement, date: '2031-06-04' })
  await saveCareer(db, 'careerCredentials', { id: 'cr', name: titles.credential, issued: '2031-06-05' })
  await saveCareer(db, 'careerProjects', { id: 'cj', title: titles.project, status: 'Completed', end: '2031-06-06' })
})
afterEach(() => db.delete())

async function edition(tick: boolean) {
  const draft = await createDraft(db, 'Custom', week, zone, 'The week', 'Collector', 'sunday')
  const reports = await collect(db, week, zone, undefined, week.to)
  const named = reports.flatMap((r) => r.sources).filter((s) => found(s.title).length)
  return { named, row: await saveEdition(db, { ...draft, reportedThrough: week.to, reports, sections, selections: tick ? named.map((s) => s.key) : [] }) }
}
const order = (departments: Order['departments']): Order => ({ departments, removed: [], excerpts: [], photos: [], kinds: ['lead', 'article'], tone: 'Factual' })
const printed = (row: Edition, share: boolean) => found(row.reports.concat(row.snapshot ?? []).flatMap((r) => publishableSources(row, r, share)))

describe('private titles', () => {
  it('are offered in the Studio, every one marked private', async () => {
    const { named } = await edition(false)
    expect(new Set(named.map((s) => s.title))).toEqual(new Set(all))
    expect(named.every((s) => s.sensitive)).toBe(true)
  })
  it('are printed only when ticked, and stay out of every shareable view even then', async () => {
    const plain = (await edition(false)).row
    expect([printed(plain, false), printed(plain, true)]).toEqual([[], []])
    // What was not ticked is not even stored in the published edition.
    expect(found(await saveEdition(db, plain, 'publish'))).toEqual([])
    await db.rows('pressEditions').clear()
    const chosen = (await edition(true)).row
    expect(new Set(printed(chosen, false))).toEqual(new Set(all))
    expect(printed(chosen, true)).toEqual([])
    const published = await saveEdition(db, chosen, 'publish')
    expect(printed(published, true)).toEqual([])
    expect(found(await saveEdition(db, published, 'redact'))).toEqual([])
  })
  it('do not enter a prompt because an edition prints them', async () => {
    const { row } = await edition(true)
    expect(found((await prepare(db, row, order(firstDepartments(row)))).prompt)).toEqual([])
    // Career can never be sent. The others need their own tick in the prompt, on top of the one for the newspaper.
    const { prompt, bridge } = await prepare(db, row, order(sections))
    expect(offeredDepartments(row)).not.toContain('career')
    expect(found([prompt, bridge]).filter((t) => career.includes(t))).toEqual([])
  })
  it('do not reach search or the archive through an edition', async () => {
    const { row } = await edition(true)
    for (const at of ['draft', 'published']) {
      if (at === 'published') await saveEdition(db, row, 'publish')
      for (const title of all) {
        const { hits } = await search(db, { query: title, scope: 'personal' })
        expect([title, hits.filter((h) => h.ref.table === 'pressEditions')]).toEqual([title, []])
        expect(await archive(db, { query: title }, 0)).toEqual([])
      }
      expect(found(await archive(db, {}, 0))).toEqual([])
    }
    // Career titles need the deliberate switch to personal worlds, as before Phase 7A.
    for (const title of career) expect((await search(db, { query: title })).hits).toEqual([])
  })
})
