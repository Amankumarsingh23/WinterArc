import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { circleKeys, validateCircle } from '../../core/circle-schema'
import { pictureKey } from '../../core/attachment-record'
import { project } from '../calendar/projection'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { saveDraft } from '../time-capsule/repository'
import { save as saveCareer, remove as removeCareer } from '../career/repository'
import { composeHeritage, composePostcard, composeStory, composeTree, type StoryEntry } from './compose'
import {
  calendarEvents, Conflict, duplicates, family, findPerson, generationName, link, markDistinct, merge, occasionsBetween, peoplePage, remove, resolve, retrospective, save,
  sharedWith, story, unlink,
} from './repository'

// Every person, family, place and story in this file is fictional.
let db = new WinterDB(), demo = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await demo.delete()
  db = new WinterDB(); demo = new WinterDB(true)
})
const T = '2026-01-01T00:00:00.000Z'
const jpeg = new Blob([Uint8Array.of(255, 216, 255, 217)], { type: 'image/jpeg' })
const person = (displayName: string, extra: Record<string, unknown> = {}) => save(db, 'circlePeople', { displayName, ...extra })
async function photo(id: string, date: string) {
  await db.rows('memories').add({ id, created: T, updated: T, date, caption: 'Fictional photo ' + id, location: '', tags: [], kind: 'gallery', bytes: 8 } as never)
  await db.pictures.put({ id: pictureKey('memory', id), image: jpeg, thumbnail: jpeg })
}

describe('people catalogue', () => {
  it('creates, edits, archives and restores people with partial birthdays and several groups', async () => {
    const family_ = await save(db, 'circleGroups', { name: 'Family' })
    const uni = await save(db, 'circleGroups', { name: 'University friends', order: 1 })
    const asha = await person('Fictional Asha Rao', { preferredName: 'Ashu', birthMonth: 3, birthDay: 14, groups: [family_.id, uni.id], interests: ['Carnatic music'] })
    expect(asha.birthYear).toBeUndefined()
    expect(asha.birthMD).toBe('03-14')
    expect(asha.groups).toHaveLength(2)
    const edited = await save(db, 'circlePeople', { location: 'Fictional Pune' }, asha)
    expect(edited.history).toHaveLength(1)
    await expect(save(db, 'circlePeople', { location: 'stale' }, asha)).rejects.toBeInstanceOf(Conflict)
    const archived = await save(db, 'circlePeople', { archived: true }, edited, 'Archived')
    expect((await peoplePage(db, {})).rows).toHaveLength(0)
    expect((await peoplePage(db, { show: 'archived' })).rows.map((p) => p.id)).toEqual([asha.id])
    await save(db, 'circlePeople', { archived: false }, archived, 'Restored')
    expect((await peoplePage(db, { q: 'ashu' })).rows.map((p) => p.id)).toEqual([asha.id])
    expect((await peoplePage(db, { q: 'carnatic rao' })).rows.map((p) => p.id)).toEqual([asha.id])
    expect((await peoplePage(db, { group: uni.id })).rows).toHaveLength(1)
    // Birthdays: 29 February without a year is real; 30 February and 29 February 2023 are not.
    await expect(person('Leap baby', { birthMonth: 2, birthDay: 29 })).resolves.toBeTruthy()
    await expect(person('Impossible', { birthMonth: 2, birthDay: 30 })).rejects.toThrow('not a real calendar date')
    await expect(person('Impossible', { birthMonth: 2, birthDay: 29, birthYear: 2023 })).rejects.toThrow('not a real calendar date')
    await expect(person('Day without month', { birthDay: 4 })).rejects.toThrow()
    expect(await demo.rows('circlePeople').count()).toBe(0)
  })

  it('allows only one person marked as yourself', async () => {
    await person('Fictional Me', { self: true })
    await expect(person('Someone else', { self: true })).rejects.toThrow('already marked')
  })

  it('suggests duplicates without merging, then merges with every reference preserved', async () => {
    const a = await person('Fictional Kabir Shah', { birthMonth: 7, birthDay: 2, interests: ['chess'] })
    const b = await person('fictional kabir  shah', { location: 'Fictional Surat', interests: ['tabla'], notes: 'second note' })
    const c = await person('Fictional Kabir Shah')
    const mother = await person('Fictional Meera Shah')
    expect((await duplicates(db)).length).toBe(3)
    expect(await db.rows('circlePeople').count()).toBe(4)
    await markDistinct(db, a.id, c.id)
    await markDistinct(db, b.id, c.id)
    expect((await duplicates(db)).map(([x, y]) => [x.id, y.id].sort())).toEqual([[a.id, b.id].sort()])
    // References on the record to be merged away.
    await save(db, 'circleBonds', { from: mother.id, to: b.id, kind: 'Parent' })
    await save(db, 'circleBonds', { from: mother.id, to: a.id, kind: 'Parent', certainty: 'Remembered' })
    const m = await save(db, 'circleMoments', { kind: 'Reunion', title: 'Fictional reunion', people: [b.id, mother.id], start: '2025-12' })
    await photo('p1', '2025-12-20')
    await link(db, [a.id, b.id], 'memories', 'p1')
    await merge(db, a.id, b.id)
    const kept = (await db.rows('circlePeople').get(a.id))!
    expect(await db.rows('circlePeople').get(b.id)).toBeUndefined()
    expect(kept).toMatchObject({ location: 'Fictional Surat', birthMonth: 7, aliases: [b.id] })
    expect(kept.interests.sort()).toEqual(['chess', 'tabla'])
    expect(kept.notes).toContain('second note')
    expect(kept.history.at(-1)!.note).toContain('Merged')
    expect((await findPerson(db, b.id))!.id).toBe(a.id)
    expect((await db.rows('circleMoments').get(m.id))!.people).toEqual([a.id, mother.id])
    // The two parent edges collapse into one; the photo link is not duplicated; the photo itself is untouched.
    expect(await db.rows('circleBonds').where('to').equals(a.id).count()).toBe(1)
    expect(await db.rows('circleShared').count()).toBe(1)
    expect(await db.rows('memories').count()).toBe(1)
    expect((await duplicates(db)).length).toBe(0)
  })
})

describe('family tree', () => {
  it('validates edges, prevents cycles and inverse duplicates, and keeps uncertain or adoptive links honest', async () => {
    const [grandma, mum, me, sister, kid, chosen] = await Promise.all(['Fictional Nani', 'Fictional Mum', 'Fictional Me', 'Fictional Sister', 'Fictional Kid', 'Fictional Chosen Aunt'].map((n) => person(n)))
    await save(db, 'circleBonds', { from: grandma.id, to: mum.id, kind: 'Parent', certainty: 'Documented' })
    await save(db, 'circleBonds', { from: mum.id, to: me.id, kind: 'Parent', nature: 'Adoptive' })
    await save(db, 'circleBonds', { from: me.id, to: kid.id, kind: 'Parent' })
    await save(db, 'circleBonds', { from: me.id, to: sister.id, kind: 'Sibling', certainty: 'Uncertain' })
    await save(db, 'circleBonds', { from: chosen.id, to: me.id, kind: 'Chosen family', label: 'Chosen aunt' })
    await expect(save(db, 'circleBonds', { from: me.id, to: me.id, kind: 'Sibling' })).rejects.toThrow('themselves')
    await expect(save(db, 'circleBonds', { from: sister.id, to: me.id, kind: 'Sibling' })).rejects.toThrow('already recorded')
    await expect(save(db, 'circleBonds', { from: me.id, to: mum.id, kind: 'Parent' })).rejects.toThrow('other way round')
    await expect(save(db, 'circleBonds', { from: kid.id, to: grandma.id, kind: 'Parent' })).rejects.toThrow('own ancestor')
    await expect(save(db, 'circleBonds', { from: me.id, to: 'missing', kind: 'Parent' })).rejects.toThrow('must exist')
    const f = await family(db, me.id)
    const tier = (g: number) => f.tiers.find((t) => t.generation === g)?.people.map((p) => p.displayName)
    expect(tier(-2)).toEqual(['Fictional Nani'])
    expect(tier(-1)).toEqual(['Fictional Mum'])
    expect(tier(0)).toEqual(['Fictional Chosen Aunt', 'Fictional Me', 'Fictional Sister'])
    expect(tier(1)).toEqual(['Fictional Kid'])
    expect(generationName(-3)).toBe('Great-grandparents')
    // Restore-time validation catches cycles and duplicates injected outside the editor.
    const bonds = await db.rows('circleBonds').toArray()
    const people = await db.rows('circlePeople').toArray()
    const cyc = { ...bonds[0], id: 'x', kind: 'Parent' as const, from: kid.id, to: grandma.id, pair: 'Parent|' + kid.id + '|' + grandma.id }
    expect(() => validateCircle({ circlePeople: people, circleBonds: [...bonds, cyc], circleShared: [] })).toThrow('cycle')
    expect(() => validateCircle({ circlePeople: people, circleBonds: [...bonds, { ...bonds[0], id: 'dup' }], circleShared: [] })).toThrow('twice')
    // Deleting a person removes their edges and links, never other people.
    await remove(db, 'circlePeople', sister.id)
    expect(await db.rows('circleBonds').count()).toBe(4)
    expect(await db.rows('circlePeople').count()).toBe(5)
  })

  it('bounds large family graphs', async () => {
    const root = await person('Fictional Root')
    const rows = Array.from({ length: 400 }, (_, i) => ({ id: 'c' + i, created: T, updated: T, displayName: 'Fictional child ' + i, history: [], archived: false, groups: [], self: false, birthMD: '', location: '', metWhen: '', metHow: '', context: '', lessons: '', interests: [], preferences: '', notes: '', visibility: 'Normal', featured: false, deceased: false, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], distinct: [], terms: [] }))
    await db.rows('circlePeople').bulkAdd(rows as never)
    await db.rows('circleBonds').bulkAdd(rows.map((r) => ({ id: 'b' + r.id, created: T, updated: T, history: [], archived: false, from: root.id, to: r.id, kind: 'Parent', nature: '', label: '', certainty: 'Documented', start: '', end: '', notes: '', pair: 'Parent|' + root.id + '|' + r.id })) as never)
    const f = await family(db, root.id)
    expect(f.truncated).toBe(true)
    expect(f.tiers.flatMap((t) => t.people).length).toBe(150)
  })
})

describe('shared history', () => {
  it('links one memory to several people without copying it, pages Our Story and never deletes the source', async () => {
    const [a, b, c] = await Promise.all(['Fictional Ira', 'Fictional Dev', 'Fictional Tara'].map((n) => person(n)))
    await photo('beach', '2024-05-01')
    expect(await link(db, [a.id, b.id, c.id], 'memories', 'beach', 'Fictional beach day')).toBe(3)
    expect(await link(db, [a.id], 'memories', 'beach')).toBe(0)
    expect(await db.rows('circleShared').count()).toBe(3)
    expect((await sharedWith(db, 'memories', 'beach')).map((p) => p.displayName).sort()).toEqual(['Fictional Dev', 'Fictional Ira', 'Fictional Tara'])
    for (let i = 0; i < 50; i++) { await photo('p' + i, '2020-01-' + String((i % 28) + 1).padStart(2, '0')); await link(db, [a.id], 'memories', 'p' + i) }
    const chapter = await save(db, 'circleMoments', { kind: 'Shared chapter', title: 'Fictional university years', people: [a.id], start: '2018', end: '2022' })
    await save(db, 'circleMoments', { kind: 'Friendship milestone', title: 'Overlapping chapter', people: [a.id], start: '2020', end: '2021' })
    const page = await story(db, a.id, 20)
    expect(page.more).toBe(true)
    expect(page.items[0]).toMatchObject({ title: 'Fictional photo beach', detail: 'Fictional beach day', photo: 'beach' })
    expect(page.items.some((i) => i.key === chapter.id)).toBe(true)
    // Chapters keep earlier versions instead of being overwritten.
    const edited = await save(db, 'circleMoments', { title: 'Fictional university years (revised)' }, chapter)
    expect(JSON.parse(edited.history[0].data).title).toBe('Fictional university years')
    await unlink(db, b.id, 'memories', 'beach')
    await remove(db, 'circlePeople', c.id)
    expect((await sharedWith(db, 'memories', 'beach')).map((p) => p.id)).toEqual([a.id])
    expect(await db.rows('memories').get('beach')).toBeTruthy()
    expect(await db.pictures.get(pictureKey('memory', 'beach'))).toBeTruthy()
    await expect(link(db, [a.id], 'memories', 'missing')).rejects.toThrow('unavailable')
  })

  it('keeps sealed letters sealed in labels, stories and books', async () => {
    const mum = await person('Fictional Mum')
    const letter = await saveDraft(db, { id: 'L1', created: T, updated: T, title: 'SECRET TITLE', body: 'SECRET BODY', opening: '2030-01-01', color: 'Amber', occasion: '', attachment: false } as never, undefined, undefined, false, '2026-01-02')
    expect(letter.sealed).toBeTruthy()
    await link(db, [mum.id], 'envelopes', 'L1')
    const [r] = await resolve(db, [{ table: 'envelopes', id: 'L1' }])
    expect(r).toMatchObject({ sealed: true, label: 'Sealed letter · opens 2030-01-01' })
    const s = await story(db, mum.id)
    expect(JSON.stringify(s)).not.toContain('SECRET')
    const doc = composeStory(mum, [{ kind: 'ref', ref: r!, note: '' }], new Map(), true)
    expect(JSON.stringify(doc)).not.toContain('SECRET')
    expect(doc.sections[0].items).toHaveLength(0)
    // A postcard of a sealed letter is an empty card, never its contents.
    const card = composePostcard(mum, { kind: 'ref', ref: r!, note: '' }, new Map())
    expect(JSON.stringify(card)).not.toContain('SECRET')
    expect(card.sections).toHaveLength(0)
  })

  it('keeps remembered paraphrases distinct from recorded quotations, and private chapters out of postcards', async () => {
    const a = await person('Fictional Grandfather')
    const m = await save(db, 'circleMoments', { kind: 'Meaningful conversation', title: 'Fictional porch talk', people: [a.id], start: '2019-07', body: 'PRIVATE-BODY', private: true,
      quotes: [{ id: 'q1', text: 'Plant trees you will not sit under.', kind: 'Remembered paraphrase', speaker: a.id }, { id: 'q2', text: 'खेती धैर्य सिखाती है।', kind: 'Recorded quotation', speaker: a.id }] })
    const back = await db.rows('circleMoments').get(m.id)
    expect(back!.quotes.map((q) => [q.kind, q.text])).toEqual([['Remembered paraphrase', 'Plant trees you will not sit under.'], ['Recorded quotation', 'खेती धैर्य सिखाती है।']])
    await expect(save(db, 'circleMoments', { kind: 'Meaningful conversation', title: 'x', people: [a.id], start: '2019', quotes: [{ id: 'q', text: 'x', kind: 'Exact words' }] })).rejects.toThrow()
    const card = composePostcard(a, { kind: 'moment', row: back! }, new Map([[a.id, a]]))
    expect(JSON.stringify(card)).not.toContain('PRIVATE-BODY')
    // Deleting the speaker strips them from the quotation and keeps the words.
    await remove(db, 'circlePeople', a.id)
    expect((await db.rows('circleMoments').get(m.id))!.quotes.map((q) => q.speaker ?? '')).toEqual(['', ''])
  })

  it('links Career people explicitly and never touches Career records', async () => {
    const entry = await saveCareer(db, 'careerJournal', { kind: 'Person', title: 'Fictional mentor Dr. Iyer', relationship: 'Mentor', body: 'Taught me to write clearly.' })
    expect(await db.rows('circlePeople').count()).toBe(0)
    const iyer = await person('Fictional Dr. Iyer', { context: 'Thesis advisor', lessons: 'Write clearly' })
    await link(db, [iyer.id], 'careerJournal', entry.id)
    expect((await sharedWith(db, 'careerJournal', entry.id)).map((p) => p.id)).toEqual([iyer.id])
    expect((await story(db, iyer.id)).items[0]).toMatchObject({ title: 'Fictional mentor Dr. Iyer', kind: 'Career person or note' })
    await remove(db, 'circlePeople', iyer.id)
    expect(await db.rows('careerJournal').get(entry.id)).toEqual(entry)
    const again = await person('Fictional Dr. Iyer')
    await link(db, [again.id], 'careerJournal', entry.id)
    await removeCareer(db, 'careerJournal', entry.id)
    expect((await story(db, again.id)).items[0].title).toBe('Unavailable record')
  })
})

describe('occasions', () => {
  it('projects annual dates across a year boundary, 29 February, unknown years and bereavement', async () => {
    const asha = await person('Fictional Asha', { birthMonth: 12, birthDay: 31 })
    const leap = await person('Fictional Leap', { birthMonth: 2, birthDay: 29, birthYear: 2000 })
    await person('Fictional Month only', { birthMonth: 1 })
    await person('Fictional Hidden', { birthMonth: 1, birthDay: 2, visibility: 'Hidden' })
    await person('Fictional Archived', { birthMonth: 1, birthDay: 3, archived: true })
    const nana = await person('Fictional Nana', { birthMonth: 1, birthDay: 4, deceased: true, died: '2020' })
    const parents = await save(db, 'circleOccasions', { title: 'Fictional parents anniversary', kind: 'Anniversary', month: 1, day: 5, year: 1994, people: [asha.id] })
    await save(db, 'circleOccasions', { title: 'Hidden occasion', kind: 'Other', month: 1, day: 6, hidden: true })
    await save(db, 'circleOccasions', { title: 'Fictional reunion', kind: 'Reunion', recurrence: 'Once', year: 2027, month: 1, day: 7 })
    await expect(save(db, 'circleOccasions', { title: 'Bad once', kind: 'Other', recurrence: 'Once', month: 1 })).rejects.toThrow('full date')
    const window = await occasionsBetween(db, '2026-12-30', '2027-01-10')
    expect(window.map((u) => [u.date, u.title])).toEqual([
      ['2026-12-31', 'Birthday · Fictional Asha'],
      ['2027-01-05', 'Fictional parents anniversary'],
      ['2027-01-07', 'Fictional reunion'],
    ])
    expect(window[0].age).toBeUndefined()
    // Remembrance is opt-in after a bereavement.
    await save(db, 'circlePeople', { remember: true }, nana)
    expect((await occasionsBetween(db, '2027-01-04', '2027-01-04')).map((u) => u.title)).toEqual(['Remembering Fictional Nana'])
    expect((await occasionsBetween(db, '2019-01-04', '2019-01-04')).map((u) => u.kind)).toEqual(['Birthday'])
    // 29 February falls on the 28th in common years, with an age only because the year is known.
    expect((await occasionsBetween(db, '2027-02-28', '2027-02-28')).map((u) => [u.title, u.age])).toEqual([['Birthday · Fictional Leap', 27]])
    expect((await occasionsBetween(db, '2028-02-28', '2028-02-29')).map((u) => u.date)).toEqual(['2028-02-29'])
    expect((await occasionsBetween(db, '1999-02-28', '1999-02-28'))).toEqual([])
    // Celebrations keep planned and celebrated separately.
    const planned = await save(db, 'circleOccasions', { celebrations: [{ id: 'c', year: 2026, status: 'Planned', note: '' }] }, parents)
    const done = await save(db, 'circleOccasions', { celebrations: [{ id: 'c', year: 2026, status: 'Celebrated', note: 'Fictional dinner' }] }, planned)
    expect(JSON.parse(done.history.at(-1)!.data).celebrations[0].status).toBe('Planned')
    expect(leap.birthMD).toBe('02-29')
  })

  it('gives Life Calendar and the Day Machine generic labels only and nothing to resurfacing', async () => {
    const named = await person('Fictional Named', { birthMonth: 3, birthDay: 1, birthdayCalendar: 'Named' })
    await person('Fictional Private', { birthMonth: 3, birthDay: 2, birthdayCalendar: 'Named', visibility: 'Private' })
    await person('Fictional Generic', { birthMonth: 3, birthDay: 3 })
    await person('Fictional Off', { birthMonth: 3, birthDay: 4, birthdayCalendar: 'Off' })
    await save(db, 'circleOccasions', { title: 'SECRET anniversary', kind: 'Anniversary', month: 3, day: 5 })
    const range = { from: '2026-03-01', to: '2026-03-31' }
    const events = (await project({ db, range, zone: 'UTC', worlds: ['Inner Circle'] }))
    expect(events.map((e) => [e.date, e.title])).toEqual([['2026-03-01', 'Birthday · Fictional Named'], ['2026-03-02', 'Birthday'], ['2026-03-03', 'Birthday'], ['2026-03-05', 'Anniversary']])
    expect(events[0].href).toBe('/atlas/circle/people/' + named.id)
    expect(JSON.stringify(events)).not.toMatch(/Private|SECRET|Generic/)
    expect(await project({ db, range, zone: 'UTC', resurfacing: true, worlds: ['Inner Circle'] })).toEqual([])
    const day = await project({ db, range: { from: '2010-03-03', to: '2010-03-03' }, zone: 'UTC' })
    expect(day.filter((e) => e.world === 'Inner Circle').map((e) => e.title)).toEqual(['Birthday'])
    expect((await calendarEvents(db, '2026-03-04', '2026-03-04'))).toEqual([])
  })
})

describe('gifts, intentions, gratitude and heritage', () => {
  it('references MoneyOS without creating or counting spending', async () => {
    const mum = await person('Fictional Mum')
    await db.rows('moneyTransactions').add({ id: 'tx1' } as never)
    const before = await db.rows('moneyTransactions').toArray()
    const gift = await save(db, 'circleGifts', { title: 'Fictional shawl', people: [mum.id], budget: 250000, transactions: ['tx1'], status: 'Given', target: '2026-02' })
    expect(gift.budget).toBe(250000)
    expect(await db.rows('moneyTransactions').toArray()).toEqual(before)
    await save(db, 'circleGifts', { title: 'Fictional handwritten letter', people: [mum.id], form: 'Letter' })
    await remove(db, 'circleGifts', gift.id)
    expect(await db.rows('moneyTransactions').toArray()).toEqual(before)
    await expect(save(db, 'circleGifts', { title: 'Negative', budget: -1 })).rejects.toThrow()
  })

  it('lets intentions change, pause or be let go, and never implies agreement', async () => {
    const sis = await person('Fictional Sister')
    const i = await save(db, 'circleIntentions', { title: 'Help with a fictional exam', people: [sis.id], dreamId: 'dream-1', status: 'Active' })
    expect(i.agreed).toBe(false)
    const paused = await save(db, 'circleIntentions', { status: 'Paused' }, i)
    const let_go = await save(db, 'circleIntentions', { status: 'Let go', reflection: 'Fictional reflection' }, paused)
    expect(let_go.history.map((h) => JSON.parse(h.data).status)).toEqual(['Active', 'Paused'])
    expect(i.target).toBe('')
  })

  it('keeps multilingual heritage exactly, searches it and prints it with private records excluded', async () => {
    const nani = await person('नानी (Fictional)')
    const hindi = 'नानी गाँव में सुबह चार बजे उठती थीं। 🌾'
    const gujarati = 'દાદાની વાર્તા — કાલ્પનિક'
    const tamil = 'பாட்டியின் கதை'
    const h1 = await save(db, 'circleHeritage', { kind: 'Childhood memory', title: 'गाँव की सुबह', body: hindi, language: 'Hindi', people: [nani.id], storyteller: nani.id, recorded: '2026-01-10', reliability: 'Remembered story', when: '1962', place: 'Fictional village' })
    await save(db, 'circleHeritage', { kind: 'Family story', title: 'Gujarati story', body: gujarati + '\n' + tamil, language: 'Gujarati', reliability: 'Uncertain account' })
    await save(db, 'circleHeritage', { kind: 'Recipe', title: 'Private recipe', private: true, ingredients: ['fictional spice'] })
    expect((await db.rows('circleHeritage').get(h1.id))!.body).toBe(hindi)
    expect((await db.rows('circleHeritage').where('terms').startsWith('गाँव').toArray()).map((h) => h.id)).toEqual([h1.id])
    const rows = await db.rows('circleHeritage').toArray()
    const people = new Map([[nani.id, nani]])
    const book = composeHeritage(rows, people, false, new Map())
    const text = JSON.stringify(book)
    expect(text).toContain(hindi)
    expect(text).toContain(tamil)
    expect(text).toContain('Uncertain account')
    expect(text).toContain('Told by नानी (Fictional), recorded 2026-01-10')
    expect(text).not.toContain('Private recipe')
    expect(JSON.stringify(composeHeritage(rows, people, true, new Map()))).toContain('Private recipe')
    const g = await save(db, 'circleGratitude', { title: 'Fictional tuition fees paid', people: [nani.id], date: '2019', why: 'I understood later', reflection: 'PRIVATE' })
    const out = composeStory(nani, [{ kind: 'gratitude', row: g } as StoryEntry], people, false)
    expect(JSON.stringify(out)).not.toContain('PRIVATE')
  })
})

describe('privacy and retrospectives', () => {
  it('names only normal people, leaves private moments out and keeps trees private by default', async () => {
    const a = await person('Fictional Public', { birthYear: 1961, birthMonth: 3, birthDay: 4 })
    const p = await person('Fictional Private', { visibility: 'Private' })
    await save(db, 'circleMoments', { kind: 'Reunion', title: 'Fictional reunion', people: [a.id, p.id], start: '2026-04-02' })
    await save(db, 'circleMoments', { kind: 'Reflection', title: 'PRIVATE reflection', people: [a.id], start: '2026-04-03', private: true })
    await save(db, 'circleGratitude', { title: 'Fictional thanks', people: [p.id], date: '2026-05' })
    const w = await retrospective(db, '2026-01-01', '2026-12-31')
    expect(w.moments.map((m) => m.title)).toEqual(['Fictional reunion'])
    expect(w.people.map((x) => x.displayName)).toEqual(['Fictional Public'])
    expect(w.gratitude).toHaveLength(1)
    const r = await retrospective(db, '2026-01-01', '2026-12-31', [p.id])
    expect(r.moments).toHaveLength(1)
    await save(db, 'circleBonds', { from: a.id, to: p.id, kind: 'Sibling' })
    const f = await family(db, a.id)
    const tree = composeTree(a, f.tiers, f.edges, false, generationName)
    expect(JSON.stringify(tree)).not.toContain('Fictional Private')
    expect(tree.note).toContain('1 private person')
    // Birth years stay out of a printed tree unless private details are included.
    expect(JSON.stringify(tree)).not.toContain('1961')
    expect(JSON.stringify(composeTree(a, f.tiers, f.edges, true, generationName))).toContain('b. 1961')
  })
})

describe('Data Studio', () => {
  it('imports people, occasions and heritage with reference checks, duplicate review and undo', async () => {
    const existing = await person('Fictional Rohan Mehta')
    const plan = await preview(db, 'circlePeople', [{ displayName: 'Fictional Rohan Mehta' }, { id: 'imp-1', displayName: 'Fictional Zoya Khan', birthMonth: '6', birthDay: '9', interests: 'poetry|cricket' }])
    expect(plan.map((p) => p.action)).toEqual(['Skip', 'Add'])
    const batch = await commit(db, 'circlePeople', plan)
    const zoya = (await db.rows('circlePeople').get('imp-1'))!
    expect(zoya).toMatchObject({ birthMD: '06-09', interests: ['poetry', 'cricket'] })
    expect((await peoplePage(db, { q: 'zoya' })).rows.map((p) => p.id)).toEqual(['imp-1'])
    const occ = await preview(db, 'circleOccasions', [{ title: 'Fictional wedding', kind: 'Anniversary', month: 2, day: 14, people: ['imp-1'] }, { title: 'Ghost', kind: 'Other', month: 1, people: ['nobody'] }])
    expect(occ[0].action).toBe('Add')
    expect(occ[1].message).toContain('Unresolved people')
    const occBatch = await commit(db, 'circleOccasions', occ)
    expect((await db.rows('circleOccasions').toArray())[0].md).toBe('02-14')
    const her = await preview(db, 'circleHeritage', [{ kind: 'Tradition', title: 'दिवाली की रंगोली', body: 'हर साल', language: 'Hindi' }])
    await commit(db, 'circleHeritage', her)
    expect((await db.rows('circleHeritage').toArray())[0].terms).toContain('दिवाली')
    // Conflict-aware undo: the person cannot be removed while an imported occasion refers to them.
    await expect(undo(db, batch.id)).rejects.toThrow('Undo cancelled')
    expect(await db.rows('circlePeople').get('imp-1')).toBeTruthy()
    await undo(db, occBatch.id)
    await undo(db, batch.id)
    expect(await db.rows('circlePeople').get('imp-1')).toBeUndefined()
    expect(await db.rows('circlePeople').get(existing.id)).toEqual(existing)
  })
})

describe('backup and migration', () => {
  it('round-trips every Inner Circle store with photographs, keeps newspapers intact and restores pre-Inner Circle archives', async () => {
    const a = await person('Fictional Ana', { birthMonth: 5, birthDay: 5 })
    const b = await person('Fictional Ben')
    await save(db, 'circleGroups', { name: 'Fictional friends' })
    await save(db, 'circleBonds', { from: a.id, to: b.id, kind: 'Partner', start: '2020' })
    await photo('wed', '2020-05-05')
    await link(db, [a.id, b.id], 'memories', 'wed')
    await save(db, 'circleOccasions', { title: 'Fictional anniversary', kind: 'Anniversary', month: 5, day: 5, people: [a.id, b.id] })
    await save(db, 'circleHeritage', { kind: 'Recipe', title: 'Fictional dal', body: 'தமிழ் · हिंदी' })
    await save(db, 'circleGratitude', { title: 'Fictional thanks', people: [a.id] })
    await save(db, 'circleIntentions', { title: 'Fictional trip', people: [a.id] })
    await save(db, 'circleGifts', { title: 'Fictional book', people: [b.id] })
    await save(db, 'circleMoments', { kind: 'First meeting', title: 'Fictional cafe', people: [a.id, b.id], start: '2019' })
    const press = { id: 'ed1', slot: 'x' }
    await db.table('pressEditions').add(press)
    await link(db, [a.id], 'pressEditions', 'ed1')
    await remove(db, 'circlePeople', b.id)
    expect(await db.table('pressEditions').get('ed1')).toEqual(press)
    await db.table('pressEditions').delete('ed1')
    await db.rows('circleShared').filter((s) => s.target === 'ed1').delete()
    const backup = await readBackup(await makeBackup(db, new Date().toISOString()))
    expect(backup.version).toBe(19)
    await restore(demo, backup, 'replace')
    for (const k of circleKeys) expect(await demo.rows(k).toArray(), k).toEqual(await db.rows(k).toArray())
    expect(await demo.pictures.get(pictureKey('memory', 'wed'))).toBeTruthy()
    const old = structuredClone(backup)
    for (const k of circleKeys) delete (old.data as Record<string, unknown>)[k]
    const { backupSchema } = await import('../../core/backup')
    expect(backupSchema.shape.data.parse(old.data).circlePeople).toEqual([])
  })

  it('upgrades a populated v20 Career workspace in place', async () => {
    const career = await saveCareer(demo, 'careerExperiences', { type: 'Employment', organization: 'Fictional Optics', start: '2024-07' })
    const journal = await saveCareer(demo, 'careerJournal', { kind: 'Person', title: 'Fictional mentor', relationship: 'Mentor' })
    await db.delete()
    const v20 = new Dexie('WinterArc')
    const versions = (new WinterDB(true) as unknown as { _versions: { _cfg: { version: number; storesSource: Record<string, string> } }[] })._versions
    for (const v of versions) if (v._cfg.version <= 20) v20.version(v._cfg.version).stores(v._cfg.storesSource)
    await v20.open()
    expect(v20.verno).toBe(20)
    expect(v20.tables.some((x) => x.name.startsWith('circle'))).toBe(false)
    await v20.table('careerExperiences').put(career)
    await v20.table('careerJournal').put(journal)
    v20.close()
    db = new WinterDB()
    await db.open()
    expect(db.verno).toBe(21)
    expect(await db.rows('careerExperiences').get(career.id)).toEqual(career)
    expect(await db.rows('careerJournal').get(journal.id)).toEqual(journal)
    for (const k of circleKeys) expect(await db.rows(k).count()).toBe(0)
  })
})
