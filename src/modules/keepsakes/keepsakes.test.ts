import 'fake-indexeddb/auto'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { schemas, WinterDB, type Key } from '../../core/database'
import { keepsake, type Composition } from '../../core/keepsake-schema'
import { summarize } from '../calendar/summary'
import { resolveRefs } from '../discover/records'
import { blank, compositionOf, dateText, follow, move, neutralTitle, plainTitle, suggested, toggle, verbatim } from './compose'
import { findSources, quoteAt, quotesOn, readMaterial, readOffer, readSource, rediscover, sameDate, titlesFor } from './material'
import { alike, browse, drafts, keep, photoStates, removeKeepsake, saveDraft, setFavorite } from './repository'
import { firstTicks, review, shareable } from './share'

// Every person, title and figure here is fictional, and the expected values were counted by hand.
const zone = 'Asia/Kolkata', today = '2031-06-20', day = '2031-06-14'
const stamp = (id: string, created = '2031-05-10T06:00:00.000Z') => ({ id, created, updated: created })
const jpeg = (n: number) => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, n, 0xff, 0xc0, 0, 17, 8, 4, 56, 7, 128, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1, 0xff, 0xd9])], { type: 'image/jpeg' })
let db: WinterDB
async function put(key: Key, row: Record<string, unknown>) {
  const parsed = schemas[key].safeParse(row)
  if (!parsed.success) throw Error(key + ' ' + String(row.id) + ': ' + parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; '))
  await db.rows(key).put(parsed.data as never)
}
async function picture(id: string, date: string, n: number, extra = {}) {
  await put('memories', { ...stamp(id), kind: 'gallery', date, caption: 'Caption ' + id, location: '', tags: [], bytes: jpeg(n).size * 2, ...extra })
  await db.pictures.put({ id: 'memory/' + id, image: jpeg(n), thumbnail: jpeg(n) } as never)
}
const person = (id: string, visibility: string) => put('circlePeople', { ...stamp(id), history: [], archived: false, preferredName: '', groups: [], self: false, birthMD: '', location: '', metWhen: '', metHow: '', context: '', lessons: '', interests: [], preferences: '', notes: '', featured: false, deceased: false, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], refs: [], terms: [], displayName: id === 'asha' ? 'Asha Rao' : 'Ravi Iyer', visibility })
const life = (id: string, title: string, start: string, extra = {}) => put('lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, beginDay: start.padEnd(10, '-01'), body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra })

beforeEach(async () => {
  db = new WinterDB()
  await put('settings', { ...stamp('preferences'), name: 'Reader', zone, theme: 'Dark', animation: false })
  await put('arcs', { ...stamp('arc'), name: 'Fictional Arc', start: '2031-06-01', archived: false })
  await put('books', { ...stamp('b1'), title: 'Fictional Novel', author: 'A. Author', category: 'Literature', total: 200, starting: 0, current: 200, start: '2031-06-01', status: 'Completed', completed: day })
  await put('reading', { ...stamp('r1'), date: day, bookId: 'b1', from: 152, to: 200, pages: 48, chapters: [], minutes: 60 })
  await put('commonplace', { ...stamp('cp'), bookId: 'b1', kind: 'Passage', date: day, text: 'The tide keeps\nno appointments with the shore.' })
  await put('media', { ...stamp('f1'), title: 'Northbound', type: 'Movie', status: 'Completed', completed: '2031-06-10' })
  await put('media', { ...stamp('f2'), title: 'An unwatched film', type: 'Movie', status: 'Watchlist' })
  await put('watch', { ...stamp('w1'), mediaId: 'f1', date: day, outcome: 'completed', minutes: 100 })
  await put('journal', { ...stamp('j1'), arcId: 'arc', date: day, mood: 'Calm', notes: 'A SECRET journal page' })
  await put('weight', { ...stamp('kg'), date: day, kg: 71.5 })
  await put('vitalityEntries', { ...stamp('sl'), date: day, kind: 'sleep', start: '2031-06-13T17:00:00.000Z', end: '2031-06-14T01:00:00.000Z', zone, nap: false })
  for (const [id, title, status, start, end] of [['jn', 'Three days by the sea', 'Completed', '2031-06-01', '2031-06-03'], ['jp', 'A planned crossing', 'Planned', day, day]]) await put('journeys', { ...stamp(id), title, status, start, end, days: status === 'Completed' ? ['2031-06-01', '2031-06-03'] : [], stops: [{ id: 's', placeId: 'shore', date: start, activity: '', journal: '', highlight: '', dish: '', foodNote: '' }], photoIds: id === 'jn' ? ['ph1', 'ph3'] : [], itinerary: '', transport: '', companions: '', lessons: '', archived: false })
  await put('places', { ...stamp('shore'), title: 'Shore town', category: 'Town', status: 'Visited', address: '', motivation: '', description: '', tags: [], favorite: false, archived: false, local: false, home: false })
  await life('lm', 'First public talk', day)
  await picture('ph1', day, 1, { favorite: true })
  await picture('ph2', day, 2)
  await picture('ph3', day, 3, { hidden: true, caption: 'SECRET photograph' })
  await picture('ph4', day, 4)
  await put('photoCollections', { ...stamp('album'), kind: 'album', title: 'SECRET album', description: '', photos: ['ph4'], hidden: true })
})
afterEach(() => db.delete())

const material = () => readMaterial(db, zone, day, today)
const portrait = async (patch: Partial<Composition> = {}): Promise<Composition> => {
  const c = blank('Portrait', { type: 'day' }, [day])
  return { ...c, title: 'A long afternoon', leaves: [suggested(c.leaves[0], await material())], ...patch }
}
const at = (id = 'k1') => ({ id })

describe('what a day offers', () => {
  it('takes its figures from the Day Machine summary and nothing else', async () => {
    const m = await material(), known = (await summarize(db, { from: day, to: day }, zone)).figures
    expect(m.figures.find((f) => f.metric === 'library.pages@1')).toMatchObject({ value: 48, label: 'Pages read' })
    for (const f of m.figures) expect(known.find((k) => k.definition === f.metric)?.value).toBe(f.value)
    expect(m.figures.filter((f) => f.suggested)).toHaveLength(3)
  })
  it('offers what happened, never a plan, a health value, a hidden photograph or a wish', async () => {
    const m = await material(), text = JSON.stringify(m)
    expect(m.items.map((i) => i.kind)).toContain('Book completed')
    for (const word of ['planned crossing', 'unwatched', '71.5', 'SECRET', 'Sleep']) expect(text).not.toContain(word)
    expect(m.photos.map((p) => p.id)).toEqual(['ph1', 'ph2'])
  })
  it('ticks a few ordinary records first and leaves personal ones to the owner', async () => {
    const m = await material(), first = m.items.filter((i) => i.suggested)
    expect(first.length).toBeLessThanOrEqual(4)
    expect(first[0].kind).toBe('Book completed')
    expect(first.every((i) => i.privacy === 'standard')).toBe(true)
    expect(m.items.find((i) => i.world === 'Journal')?.suggested).toBe(false)
    expect(m.photos.filter((p) => p.suggested).map((p) => p.id)).toEqual(['ph1'])
    expect(titlesFor(m)).toEqual(['The day I finished Fictional Novel'])
  })
  it('does not choose a photograph that is connected to somebody', async () => {
    await person('asha', 'Normal')
    await put('circleShared', { ...stamp('s1'), key: 'asha|memories|ph1', person: 'asha', table: 'memories', target: 'ph1', note: '' })
    expect((await material()).photos.filter((p) => p.suggested).map((p) => p.id)).toEqual(['ph2'])
  })
  it('keeps an empty day, a day before any arc and a future day apart', async () => {
    const old = await readMaterial(db, zone, '1998-03-02', today), next = await readMaterial(db, zone, '2031-12-01', today)
    expect([old.items, old.photos, old.figures, old.future]).toEqual([[], [], [], false])
    expect([next.items, next.future]).toEqual([[], true])
    await life('old', 'Moved to the hill house', '1998-03-02')
    expect((await readMaterial(db, zone, '1998-03-02', today)).items.map((i) => i.text)).toEqual(['Moved to the hill house'])
    await life('vague', 'Learned to swim', '1998-04')
    expect((await readMaterial(db, zone, '1998-04-01', today)).items).toEqual([])
  })
  it('uses the local date of a moment', async () => {
    await put('brainEntries', { ...stamp('bn', '2031-06-13T20:00:00.000Z'), kind: 'Note', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false, title: 'After midnight', body: 'Written late.' })
    expect((await quotesOn(db, zone, day)).map((q) => q.text)).toContain('Written late.')
    expect((await quotesOn(db, 'UTC', day)).map((q) => q.text)).not.toContain('Written late.')
  })
})

describe('composing', () => {
  it('states dates only as exactly as they are recorded', () => {
    expect([dateText('2031'), dateText('2031-06'), dateText(day)]).toEqual(['2031', 'June 2031', '14 June 2031'])
    expect([plainTitle(day), plainTitle('2031-06'), plainTitle('')]).toEqual(['A Saturday in June', 'June 2031', 'A postcard'])
  })
  it('orders, chooses and stops at the limit without dropping anything', () => {
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    const same = (a: string, b: string) => a === b
    expect(toggle(['a', 'b'], 'c', same, 2)).toEqual(['a', 'b'])
    expect(toggle(['a', 'b'], 'a', same, 2)).toEqual(['b'])
  })
  it('lets a quotation be shortened but not reworded', () => {
    expect(verbatim('tide keeps no appointments', 'The tide keeps\nno appointments with the shore.')).toBe(true)
    expect(verbatim('the tide kept no appointments', 'The tide keeps no appointments')).toBe(false)
    expect(verbatim('  ', 'anything')).toBe(false)
  })
  it('follows corrected records in a draft and names what has gone', async () => {
    const c = await portrait()
    await db.rows('books').update('b1', { title: 'Fictional Novel, revised' })
    await db.rows('watch').delete('w1')
    const now = follow(c.leaves[0], await material())
    expect(now.changed).toContain('Fictional Novel, revised')
    expect(now.gone.join()).toContain('Northbound')
    expect(JSON.stringify(now.leaf.items)).not.toContain('Northbound')
  })
})

describe('keeping', () => {
  it('stores the composition, reads it back the same, and leaves the records alone', async () => {
    const before = await db.rows('books').toArray(), c = await portrait()
    const { row, existing } = await keep(db, c, at())
    expect(existing).toBe(false)
    expect(await db.rows('keepsakes').get('k1')).toEqual(row)
    expect(row.leaves[0].photos[0].print).toMatch(/^[\da-f]{64}$/)
    expect(compositionOf(row).leaves[0].items).toEqual(c.leaves[0].items)
    expect(await db.rows('books').toArray()).toEqual(before)
    expect(await db.pictures.count()).toBe(4)
  })
  it('does not change when its records are edited or deleted', async () => {
    const { row } = await keep(db, await portrait(), at())
    await db.rows('books').update('b1', { title: 'Another name' })
    await db.rows('reading').delete('r1')
    expect(await db.rows('keepsakes').get('k1')).toEqual(row)
    expect(JSON.stringify(row)).toContain('Fictional Novel')
  })
  it('keeps the same composition once, however often it is asked', async () => {
    const c = await portrait()
    await keep(db, c, at())
    expect(await keep(db, c, at())).toMatchObject({ existing: true, row: { id: 'k1' } })
    const draft = await saveDraft(db, c, at('k2'))
    expect(await keep(db, c, draft)).toMatchObject({ existing: true, row: { id: 'k1' } })
    expect((await db.rows('keepsakes').toArray()).map((r) => r.id)).toEqual(['k1'])
    await Promise.all([keep(db, { ...c, title: 'Twice' }, at('a')), keep(db, { ...c, title: 'Twice' }, at('b'))])
    expect(await db.rows('keepsakes').count()).toBe(2)
  })
  it('cannot edit what is kept, and revises it as a separate draft', async () => {
    const { row } = await keep(db, await portrait(), at())
    await expect(saveDraft(db, { ...compositionOf(row), title: 'Changed' }, row)).rejects.toThrow('revised copy')
    const copy = await saveDraft(db, compositionOf(row), at('k2'), row.id)
    const { row: next } = await keep(db, { ...compositionOf(copy), title: 'Corrected' }, copy)
    expect([next.revises, next.title]).toEqual(['k1', 'Corrected'])
    expect(await db.rows('keepsakes').get('k1')).toEqual(row)
  })
  it('refuses a save over a newer version from another tab', async () => {
    const c = await portrait(), one = await saveDraft(db, c, at())
    await saveDraft(db, { ...c, title: 'Elsewhere' }, one)
    await expect(saveDraft(db, { ...c, title: 'Late' }, one)).rejects.toThrow('another tab')
    await expect(keep(db, { ...c, title: 'Late' }, one)).rejects.toThrow('another tab')
    expect((await drafts(db)).map((r) => r.title)).toEqual(['Elsewhere'])
  })
  it('says what became of a photograph and never swaps it', async () => {
    const c = await portrait()
    c.leaves[0].photos = (await material()).photos.map(({ id, date, caption, print, bytes }) => ({ id, date, caption, print, bytes }))
    const { row } = await keep(db, c, at()), photos = row.leaves[0].photos
    expect([...(await photoStates(db, photos)).values()]).toEqual(['ready', 'ready'])
    await db.rows('memories').update('ph1', { hidden: true })
    await db.pictures.put({ id: 'memory/ph2', image: jpeg(9), thumbnail: jpeg(9) } as never)
    expect([...(await photoStates(db, photos)).values()]).toEqual(['hidden', 'replaced'])
    await db.rows('memories').delete('ph2')
    expect((await photoStates(db, photos)).get('ph2')).toBe('deleted')
    await expect(keep(db, { ...c, title: 'Too late' }, at('k9'))).rejects.toThrow('no longer available')
  })
  it('deletes a keepsake and nothing else', async () => {
    const { row } = await keep(db, await portrait(), at())
    await setFavorite(db, 'k1', true)
    await expect(removeKeepsake(db, row)).rejects.toThrow('another tab')
    await removeKeepsake(db, (await db.rows('keepsakes').get('k1'))!)
    expect([await db.rows('keepsakes').count(), await db.rows('memories').count(), await db.pictures.count(), await db.rows('books').count()]).toEqual([0, 4, 4, 1])
  })
  it('finds keepsakes by title, kind, year and favourite, and never by what they say inside', async () => {
    await keep(db, await portrait({ reflection: 'A private thought about harbours' }), at())
    await keep(db, { ...blank('Postcard', { type: 'custom' }, ['1998']), title: 'An old summer', design: 'Engraving' }, at('k2'))
    await setFavorite(db, 'k2', true)
    const ids = async (f: object) => (await browse(db, f, 0)).rows.map((r) => r.id)
    expect(await ids({})).toEqual(['k1', 'k2'])
    expect(await ids({ order: 'Oldest first' })).toEqual(['k2', 'k1'])
    expect([await ids({ query: 'summer' }), await ids({ kind: 'Portrait' }), await ids({ year: '1998' }), await ids({ favorite: true })]).toEqual([['k2'], ['k1'], ['k2'], ['k2']])
    expect(await ids({ query: 'harbours' })).toEqual([])
    expect(await resolveRefs(db, [{ table: 'keepsakes', id: 'k1' }])).toMatchObject([{ tier: 'personal', title: 'Portrait · 2031-06-14' }])
  })
})

describe('a copy to share', () => {
  const labels = (c: Composition) => JSON.stringify(c)
  it('starts with ordinary facts only, and holds nothing that was left out', async () => {
    const m = await material(), c = await portrait({ reflection: 'Mine alone', subtitle: 'With tea', place: 'Goa' })
    c.leaves[0].items = m.items.map(({ key, table, id, world, kind, text }) => ({ key, table, id, world, kind, text }))
    const { row } = await keep(db, c, at()), parts = await review(db, row, zone), copy = shareable(row, parts, firstTicks(parts))
    expect(copy.title).toBe('A Saturday in June')
    expect([copy.reflection, copy.subtitle, copy.place, copy.quote, copy.leaves[0].photos, copy.source]).toEqual(['', '', '', undefined, [], { type: 'custom' }])
    expect(copy.leaves[0].items.map((i) => i.kind)).toContain('Book completed')
    expect(parts.find((p) => p.label.startsWith('Journal'))?.state).toBe('withheld')
    expect(copy.leaves[0].items.some((i) => i.world === 'Journal')).toBe(false)
    expect(labels(copy)).not.toMatch(/Mine alone|With tea|Goa|Caption/)
  })
  it('never lets a tick release something that is withheld', async () => {
    const { row } = await keep(db, await portrait(), at())
    await db.rows('memories').update('ph1', { hidden: true })
    await db.rows('books').delete('b1')
    const parts = await review(db, row, zone), copy = shareable(row, parts, new Set(parts.map((p) => p.id)))
    expect(copy.leaves[0].photos).toEqual([])
    expect(labels(copy)).not.toContain('Book completed')
    expect(parts.find((p) => p.label.startsWith('Book completed'))).toMatchObject({ state: 'withheld', why: 'The record is no longer there to check.' })
  })
  it('asks about names, and blocks identifiers and private people', async () => {
    await person('asha', 'Normal')
    await person('ravi', 'Private')
    await put('circleShared', { ...stamp('s1'), key: 'ravi|memories|ph1', person: 'ravi', table: 'memories', target: 'ph1', note: '' })
    const c = await portrait({ title: 'Lunch with Asha Rao', reflection: 'Card 4111 1111 1111 1111' })
    c.leaves[0].photos = [{ id: 'ph1', date: day, caption: '', print: '', bytes: 0 }]
    const { row } = await keep(db, c, at())
    const parts = await review(db, row, zone), part = (id: string) => parts.find((p) => p.id.startsWith(id))
    expect(part('title')).toMatchObject({ state: 'ask', why: expect.stringContaining('may name a person') })
    expect(part('reflection')?.state).toBe('withheld')
    expect(part('photo:')).toMatchObject({ state: 'withheld', why: 'It is connected to a private person.' })
  })
  it('keeps private excerpts and cards made from private records on this device', async () => {
    const quote = (await quotesOn(db, zone, day)).find((q) => q.key.table === 'journal')!
    const { row } = await keep(db, await portrait({ quote: { text: quote.text, nature: 'reflection', credit: '', table: 'journal', id: 'j1' } }), at())
    expect((await review(db, row, zone)).find((p) => p.id === 'quote')?.state).toBe('withheld')
    const { row: open } = await keep(db, await portrait({ quote: { text: 'The tide keeps', nature: 'quotation', credit: 'Fictional Novel', table: 'commonplace', id: 'cp' } }), at('k2'))
    expect((await review(db, open, zone)).find((p) => p.id === 'quote')?.state).toBe('ask')
    const { row: card } = await keep(db, { ...blank('Postcard', { type: 'milestone', table: 'lifeEntries', id: 'lm' }, [day]), title: 'First public talk', design: 'Lettering' }, at('k3'))
    const parts = await review(db, card, zone)
    const tier = (await resolveRefs(db, [{ table: 'lifeEntries', id: 'lm' }]))[0].tier
    expect(parts.find((p) => p.id === 'title')?.state).toBe(tier === 'standard' ? 'ask' : 'withheld')
    expect(neutralTitle(card)).toBe('A Saturday in June')
  })
})

describe('postcards', () => {
  it('offers only things that happened', async () => {
    const titles = async (type: Composition['source']['type']) => (await findSources(db, type, '')).map((r) => r.title)
    expect(await titles('journey')).toEqual(['Three days by the sea'])
    expect(await titles('film')).toEqual(['Northbound'])
    expect(await titles('book')).toEqual(['Fictional Novel'])
    expect(await titles('milestone')).toEqual(['First public talk'])
    expect(await titles('photograph')).toEqual(['Caption ph1', 'Caption ph2'])
    expect(await titles('custom')).toEqual([])
    expect(await readSource(db, zone, { type: 'photograph', table: 'memories', id: 'ph3' })).toBeUndefined()
    expect(await readSource(db, zone, { type: 'journey', table: 'journeys', id: 'jp' })).toBeUndefined()
  })
  it('brings the period and visible photographs of a journey, and no place that was not recorded', async () => {
    const journey = await readSource(db, zone, { type: 'journey', table: 'journeys', id: 'jn' })
    expect(journey).toMatchObject({ date: '2031-06-01', through: '2031-06-03', places: ['Shore town'] })
    expect(journey!.photos.map((p) => p.id)).toEqual(['ph1'])
    await db.rows('memories').update('ph1', { location: 'North beach' })
    expect((await readOffer(db, zone, today, 'Postcard', { type: 'journey', table: 'journeys', id: 'jn' }, ['']))).toMatchObject({ places: ['Shore town', 'North beach'], titles: ['Three days by the sea'], missing: false })
    expect((await readOffer(db, zone, today, 'Postcard', { type: 'journey', table: 'journeys', id: 'nope' }, [''])).missing).toBe(true)
  })
  it('offers the passages of a book', async () => {
    expect((await readSource(db, zone, { type: 'book', table: 'books', id: 'b1' }))!.quotes.map((q) => [q.nature, q.title])).toEqual([['quotation', 'Fictional Novel']])
    expect(await quoteAt(db, { table: 'journal', id: 'j1' }, zone, 'shareable')).toBeUndefined()
  })
})

describe('other years', () => {
  it('lists each year with records, and names the quiet ones', async () => {
    await life('y28', 'A first garden', '2028-06-14')
    const years = await sameDate(db, zone, day, today)
    expect(years.days.map((d) => d.date)).toEqual(['2031-06-14', '2028-06-14'])
    expect([years.quiet, years.absent]).toEqual([['2030', '2029'], []])
  })
  it('never moves 29 February to another date', async () => {
    await life('leap', 'A leap day walk', '2028-02-29')
    const years = await sameDate(db, zone, '2028-02-29', today)
    expect(years.days.map((d) => d.date)).toEqual(['2028-02-29'])
    expect([years.quiet, years.absent]).toEqual([[], ['2031', '2030', '2029']])
  })
  it('stops at today in the current year', async () => {
    expect((await sameDate(db, zone, '2030-12-25', today)).quiet).not.toContain('2031')
  })
  it('comes back to an eligible past day, gives its date and worlds only, and honours what is switched off', async () => {
    await picture('old', '2024-03-05', 7)
    await put('journal', { ...stamp('only'), arcId: 'arc', date: '2023-01-01', mood: 'Calm', notes: 'SECRET' })
    const picks = new Set<string>()
    for (const n of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.99]) {
      const found = (await rediscover(db, zone, today, '', () => n))!
      expect(JSON.stringify(found)).not.toContain('SECRET')
      picks.add(found.date)
    }
    expect(picks.has('2024-03-05') && picks.has(day)).toBe(true)
    expect(picks.has('2023-01-01')).toBe(false)
    expect((await rediscover(db, zone, today, '2024-03-05', () => 0))!.date).not.toBe('2024-03-05')
    await db.rows('settings').update('preferences', { calendarHidden: ['Memory Lane'] } as never)
    for (const n of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) expect((await rediscover(db, zone, today, '', () => n))!.date).not.toBe('2024-03-05')
  })
  it('says nothing is there in a new workspace', async () => {
    const empty = new WinterDB(true)
    expect(await rediscover(empty, zone, today)).toBeUndefined()
    await empty.delete()
  })
})

describe('the store and backups', () => {
  it('rejects a keepsake that does not hold together', async () => {
    const { row } = await keep(db, await portrait(), at())
    for (const bad of [{ design: 'Engraving' }, { size: 'Card' }, { kind: 'Then & Now' }, { mark: '' }, { kept: undefined }, { photoIds: [] }, { date: '2031-06-15' }]) expect(keepsake.safeParse({ ...row, ...bad }).success, JSON.stringify(bad)).toBe(false)
  })
  it('travels in a version 24 archive and restores exactly, also where the photograph has gone', async () => {
    const { row } = await keep(db, await portrait(), at())
    await saveDraft(db, await portrait({ title: 'Unfinished' }), at('k2'))
    await db.rows('memories').delete('ph1')
    await db.pictures.delete('memory/ph1')
    const backup = await readBackup(await makeBackup(db, '2031-06-20T06:00:00.000Z')), other = new WinterDB(true)
    expect(backup.version).toBe(28)
    await restore(other, backup, 'replace')
    expect(await other.rows('keepsakes').get('k1')).toEqual(row)
    expect((await drafts(other)).map((r) => r.title)).toEqual(['Unfinished'])
    expect((await photoStates(other, row.leaves[0].photos)).get('ph1')).toBe('deleted')
    await other.delete()
  })
  it('keeps as many pages of one day as the owner likes, and a backup carries how each was drawn', async () => {
    const art = { season: 'Monsoon', light: 'Dusk', moon: 3, seed: 41 } as const
    const one = await keep(db, await portrait({ art, scene: 'Village' }), at('k1')), two = await keep(db, await portrait({ art: { ...art, seed: 42 }, scene: 'Village', inked: true }), at('k2'))
    expect([one.existing, two.existing]).toEqual([false, false])
    await saveDraft(db, await portrait({ title: 'Unfinished' }), at('k3'))
    await keep(db, { ...(await portrait()), leaves: [{ date: '2031-01-02', items: [], figures: [], photos: [] }] }, at('k4'))
    expect((await alike(db, await portrait())).map((r) => r.id)).toEqual(['k1', 'k2'])
    const other = new WinterDB(true)
    await restore(other, await readBackup(await makeBackup(db, '2031-06-20T06:00:00.000Z')), 'replace')
    expect(await other.rows('keepsakes').toArray()).toEqual(await db.rows('keepsakes').toArray())
    expect(compositionOf((await other.rows('keepsakes').get('k2'))!)).toMatchObject({ art: { ...art, seed: 42 }, inked: true })
    await other.delete()
  })
  it('reads a Phase 7A archive, which has no keepsakes, and merging it removes none', async () => {
    const files = unzipSync(new Uint8Array(await (await makeBackup(db, '2031-06-20T06:00:00.000Z')).arrayBuffer())), manifest = JSON.parse(strFromU8(files['manifest.json']))
    manifest.version = 22
    delete manifest.data.keepsakes
    files['manifest.json'] = strToU8(JSON.stringify(manifest))
    const old = await readBackup(new Blob([zipSync(files) as never]))
    expect([old.version, old.data.keepsakes]).toEqual([22, []])
    const { row } = await keep(db, await portrait(), at())
    await restore(db, old, 'merge')
    expect(await db.rows('keepsakes').get('k1')).toEqual(row)
  })
  it('stays inside its own workspace', async () => {
    const demo = new WinterDB(true)
    await keep(db, await portrait(), at())
    expect(await demo.rows('keepsakes').count()).toBe(0)
    await demo.delete()
  })
})
