import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { keys, schemas, WinterDB, type Key } from '../../core/database'
import { editionSchema } from '../../core/press-schema'
import { accept, currentText, defaultTarget, importResponse, offeredDepartments, prepare, readResponse, reject, reconsider, review, seenOf, stale, unavailable, type Order, type Proposal } from './bridge'
import { designs, essayRows, layoutFor, resolve, textColumns } from './layouts'
import { blankPiece, findings, homeOf, photosUsed } from './pieces'
import { birthdayYear, chapterPeriod, periodFor, periodText, precedingPeriod, purposes } from './purposes'
import { collect, type Edition } from './reporting'
import { archive, coversFor, createDraft, fromEarlierYears, saveEdition } from './repository'

// Every title and figure is fictional. Expected values were worked out by hand from the rows below.
const zone = 'Asia/Kolkata'
const week = { from: '2031-06-02', to: '2031-06-08' }
const through = week.to
const stamp = (id: string, created = '2031-05-10T06:00:00.000Z') => ({ id, created, updated: created })
let db: WinterDB
async function put(key: Key, row: Record<string, unknown>) {
  await db.rows(key).put(schemas[key].parse(row) as never)
}
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 4, 56, 7, 128, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1, 0xff, 0xd9])], { type: 'image/jpeg' })
beforeEach(async () => {
  db = new WinterDB()
  await put('books', { ...stamp('b1'), title: 'Fictional Systems', author: 'A. Author', category: 'Technical', total: 600, starting: 0, current: 35, start: '2031-05-20', status: 'Reading' })
  // 20 + 15 = 35 pages in two sessions inside the week; 9 pages the day after it.
  for (const [id, date, pages] of [['r1', '2031-06-03', 20], ['r2', '2031-06-05', 15], ['r3', '2031-06-09', 9]] as const) await put('reading', { ...stamp(id), date, bookId: 'b1', from: 0, to: pages, pages, minutes: 30, chapters: [] })
  await put('media', { ...stamp('f1'), title: 'The Last Signal', type: 'Movie', status: 'Completed' })
  await put('watch', { ...stamp('w1'), date: '2031-06-07', mediaId: 'f1', outcome: 'completed', minutes: 100 })
  await put('commonplace', { ...stamp('cp'), bookId: 'b1', kind: 'Passage', date: '2031-06-04', text: 'A queue is a promise about order.' })
  await put('journal', { ...stamp('j'), arcId: 'arc', date: '2031-06-04', mood: 'Calm', notes: 'SECRET journal page' })
  await put('arcs', { ...stamp('arc'), name: 'Fictional Arc', start: '2031-06-01', archived: false })
  await db.rows('settings').put({ ...stamp('preferences'), name: 'Reader', zone, theme: 'Dark', animation: false, active: 'arc' } as never)
  for (const [id, hidden] of [['m1', false], ['m2', true]] as const) {
    await put('memories', { ...stamp(id), kind: 'gallery', date: '2031-06-06', caption: hidden ? 'SECRET picture' : 'PRIVATE CAPTION', location: 'PRIVATE PLACE', tags: [], bytes: jpeg().size * 2, ...(hidden ? { hidden } : {}) })
    await db.pictures.put({ id: 'memory/' + id, image: jpeg(), thumbnail: jpeg() })
  }
})
afterEach(() => db.delete())

async function sunday(fields: Partial<Edition> = {}) {
  const draft = await createDraft(db, 'Custom', week, zone, 'PRIVATE HEADLINE', 'Classic', 'sunday')
  return saveEdition(db, { ...draft, reportedThrough: through, reports: await collect(db, week, zone, undefined, through), ...fields })
}
const order = (extra: Partial<Order> = {}): Order => ({ departments: ['literary', 'cinema'], removed: [], excerpts: [], photos: [], kinds: ['lead', 'article', 'brief'], tone: 'Factual', ...extra })
/** A draft whose prompt has been copied, with one excerpt and one photograph. */
async function asked(extra: Partial<Order> = {}, fields: Partial<Edition> = {}) {
  const row = await sunday(fields)
  const ready = await prepare(db, row, order({ excerpts: [{ table: 'commonplace', id: 'cp' }], photos: ['m1'], kinds: ['lead', 'article', 'brief', 'quote', 'photo', 'back'], ...extra }), { request: 'request-1', now: new Date('2031-06-20T06:00:00Z') })
  return { ready, row: await saveEdition(db, { ...row, bridge: ready.bridge }) }
}
const article = (extra: Record<string, unknown> = {}) => ({ id: 'a1', kind: 'article', department: 'literary', headline: 'Thirty-five pages', subheading: '', body: 'I read 35 pages this week.', references: ['E1'], claims: [{ metric: 'library.pages@1', value: 35 }], quotes: [], photographs: [], captions: [], uncertainty: '', notes: '', ...extra })
const answer = (row: Edition, articles: unknown[], extra: Record<string, unknown> = {}) => JSON.stringify({ contract: 'atlas-editorial-response', version: 1, edition: row.bridge!.request, evidence: row.bridge!.fingerprint, articles, notes: '', ...extra })
const only = (row: Edition) => row.bridge!.proposals[0]
async function proposed(articles: unknown[] = [article()], fields: Partial<Edition> = {}) {
  const { row } = await asked({}, fields)
  return { ...row, bridge: (await importResponse(db, row, answer(row, articles))).bridge } as Edition
}

describe('purposes and periods', () => {
  it('covers the days each purpose means', () => {
    expect(periodFor('daily', '2031-06-04')).toEqual({ from: '2031-06-04', to: '2031-06-04' })
    expect(periodFor('sunday', '2031-06-08')).toEqual(week)
    expect(periodFor('sunday', '2031-06-02')).toEqual(week)
    expect(periodFor('monthly', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(birthdayYear('2031-03-14')).toEqual({ from: '2030-03-14', to: '2031-03-13' })
    expect(birthdayYear('2032-02-29')).toEqual({ from: '2031-03-01', to: '2032-02-28' })
    expect(chapterPeriod({ start: '2029', end: '2030-02' }, '2031-06-20')).toEqual({ from: '2029-01-01', to: '2030-02-28' })
    expect(chapterPeriod({ start: '2031-01', ongoing: true }, '2031-06-20')).toEqual({ from: '2031-01-01', to: '2031-06-20' })
    expect(chapterPeriod({}, '2031-06-20')).toBeUndefined()
    expect(precedingPeriod({ from: '2031-03-01', to: '2031-03-31' })).toMatchObject({ from: '2031-02-01', to: '2031-02-28' })
    expect(precedingPeriod(week)).toMatchObject({ from: '2031-05-26', to: '2031-06-01' })
    expect([periodText(week), periodText({ from: '2031-01-01', to: '2031-12-31' }), periodText({ from: '2030-12-30', to: '2031-01-05' })]).toEqual(['2 to 8 June 2031', '2031', '30 December 2030 to 5 January 2031'])
  })
  it('keeps one edition for each purpose and period, and lets purposes share days', async () => {
    const [a, b] = await Promise.all([createDraft(db, 'Custom', week, zone, 'One', 'Classic', 'sunday'), createDraft(db, 'Custom', week, zone, 'Two', 'Classic', 'sunday')])
    expect(a.id).toBe(b.id)
    const other = await createDraft(db, 'Custom', week, zone, 'Three', 'Classic', 'intellectual')
    expect(other.id).not.toBe(a.id)
    expect([a.number, other.number]).toEqual(['W 2031-06-02', 'I 2031-06-02'])
    expect(other.layout!.style).toBe('literary')
    await expect(createDraft(db, 'Annual', week, zone, 'x', 'Classic', 'daily')).rejects.toThrow('another kind of edition')
    // No purpose preselects money, people, household matters or dreams about the future except where it is the subject.
    for (const p of purposes) expect(p.sections.filter((s) => ['money', 'people', 'practical'].includes(s))).toEqual([])
  })
})

/** An edition exactly as Release 8 stored it: no field from Phase 7A. */
const release8 = (extra: Record<string, unknown> = {}) => ({
  ...stamp('old', '2031-06-01T06:00:00.000Z'), slot: 'month:2031-05', number: 'M 2031-05', kind: 'Monthly', format: 'Classic', theme: 'Illustrated', mode: 'Private', period: { from: '2031-05-01', to: '2031-05-31' }, reportedThrough: '2031-05-31', zone,
  headline: 'An earlier edition', subtitle: 'Kept', coverStory: 'Old story.', captions: {}, back: 'Old back page.', articles: [{ id: 'x', title: 'Old article', body: 'Old words.', sensitive: true }], sections: ['numbers', 'literary', 'back'], hiddenFigures: [], edits: {}, selections: [], excerpts: [], photoOrder: [], charts: true,
  reports: [], snapshot: [{ id: 'literary', version: 1, title: 'The Literary Review', status: 'recorded', metrics: [{ key: 'pages', label: 'Pages read', value: 120 }], sources: [], prose: 'Library records show 120 pages.' }], state: 'Published', published: '2031-06-01T06:00:00.000Z', revision: 0, layoutVersion: 1, ...extra,
})

describe('historical preservation', () => {
  it('reads, marks and corrects a Release 8 edition without changing its layout, figures or words', async () => {
    const old = release8()
    expect(editionSchema.parse(old)).toEqual(old)
    await put('pressEditions', old)
    const liked = await saveEdition(db, (await db.rows('pressEditions').get('old'))!, 'favorite')
    expect(liked).toEqual({ ...old, favorite: true, updated: liked.updated })
    const corrected = await saveEdition(db, { ...liked, subtitle: 'Corrected' }, 'correct')
    expect(corrected).toMatchObject({ layoutVersion: 1, theme: 'Illustrated', revision: 1, subtitle: 'Corrected', published: old.published, favorite: true })
    expect(corrected.layout).toBeUndefined()
  })
  it('never moves a published edition when records change', async () => {
    const row = await sunday({ layout: layoutFor('broadsheet') })
    const issue = await saveEdition(db, row, 'publish')
    const pages = (e: Edition) => e.snapshot!.find((r) => r.id === 'literary')!.metrics.find((m) => m.key === 'pages')!.value
    expect(pages(issue)).toBe(35)
    await put('reading', { ...stamp('late'), date: '2031-06-04', bookId: 'b1', from: 0, to: 50, pages: 50, chapters: [] })
    await db.rows('books').delete('b1')
    expect(await db.rows('pressEditions').get(issue.id)).toEqual(issue)
    await expect(saveEdition(db, issue, 'save')).rejects.toThrow('corrected revision')
  })
})

describe('typed pieces', () => {
  const valid = (articles: unknown[], extra: Record<string, unknown> = {}) => editionSchema.safeParse({ ...release8({ layoutVersion: 2, layout: layoutFor('journal') }), articles, ...extra }).success
  it('accepts the twelve kinds and refuses what it does not know', () => {
    for (const kind of ['article', 'brief', 'reflection', 'photo', 'essay', 'quote', 'timeline', 'facts', 'figures', 'spotlight', 'milestone', 'letter'] as const) expect(valid([blankPiece(kind, { title: 'A title' })]), kind).toBe(true)
    expect(valid([{ ...blankPiece('article', { title: 'T' }), kind: 'widget' }])).toBe(false)
    expect(valid([{ ...blankPiece('article', { title: 'T' }), nature: 'Proven' }])).toBe(false)
    expect(valid([blankPiece('article')])).toBe(false)
    expect(valid([], { crops: { m1: { shape: 'Square', x: 101, y: 0 } } })).toBe(false)
    expect(valid([], { crops: { m1: { shape: 'Square', x: 100, y: 0 } } })).toBe(true)
  })
  it('keeps the original layouts free of them, and layouts with the version that prints them', () => {
    expect(editionSchema.safeParse(release8({ articles: [blankPiece('article', { title: 'T' })] })).success).toBe(false)
    expect(editionSchema.safeParse(release8({ layout: layoutFor('journal') })).success).toBe(false)
    expect(editionSchema.safeParse(release8({ layoutVersion: 2 })).success).toBe(false)
    expect(editionSchema.safeParse(release8({ backTitle: 'A headline' })).success).toBe(false)
  })
  it('keeps markup as characters', () => {
    const body = '<img src=x onerror=alert(1)><b>bold</b>'
    expect(editionSchema.parse({ ...release8({ layoutVersion: 2, layout: layoutFor('journal') }), articles: [blankPiece('article', { title: 'T', body })] }).articles[0].body).toBe(body)
  })
  it('prints a piece somewhere even when its department is left out', () => {
    expect(homeOf(blankPiece('spotlight'), ['literary'])).toBe('literary')
    expect(homeOf(blankPiece('spotlight'), ['cinema'])).toBe('editorial')
  })
  it('names what is missing before publication', async () => {
    const row = await sunday({ cover: 'm1', photoOrder: ['m1'] })
    const level = (fields: Partial<Edition>, id: string) => findings({ ...row, ...fields } as Edition).find((f) => f.id === id)?.level
    expect(level({}, 'captions')).toBe('check')
    expect(level({ captions: { 'photo:m1': 'A caption' } }, 'captions')).toBeUndefined()
    expect(level({ headline: ' ' }, 'headline')).toBe('stop')
    expect(level({ reports: [] }, 'evidence')).toBe('stop')
    expect(level({ articles: [{ ...blankPiece('article'), id: 'p', title: 'Empty' }] }, 'empty-p')).toBe('stop')
    expect(level({ articles: [{ ...blankPiece('article'), id: 'p', title: 'T', body: 'x', origin: 'External draft' }] }, 'unsupported-p')).toBe('check')
    expect(level({ articles: [{ ...blankPiece('figures'), id: 'p', title: 'T', figures: ['gone'] }] }, 'figure-p')).toBe('check')
  })
})

describe('layouts', () => {
  it('prints any stored choice as one the design supports, always the same way', () => {
    expect(resolve({ ...layoutFor('literary'), columns: 3, hero: 'Plate' })).toMatchObject({ columns: 1, hero: 'Above' })
    for (const style of Object.keys(designs) as (keyof typeof designs)[]) expect(resolve(layoutFor(style))).toEqual(layoutFor(style))
    expect([textColumns('x'.repeat(100), 3), textColumns('x'.repeat(900), 3), textColumns('x'.repeat(3000), 3), textColumns('x'.repeat(3000), 1)]).toEqual([1, 2, 3, 1])
  })
  it('places every photograph of an essay once, in order, and leaves no upright picture alone', () => {
    const wide = 1.5, tall = 0.7
    for (const list of [[wide], [tall, tall], [wide, tall, wide, wide, tall], [tall, tall, tall, tall], [wide, wide, wide, wide, wide, wide, tall]]) {
      const rows = essayRows(list)
      expect(rows.flat()).toEqual(list.map((_, i) => i))
      if (list.length > 1) expect(rows.filter((r) => r.length === 1 && list[r[0]] < 1)).toEqual([])
    }
    expect(essayRows([wide, wide])).toEqual([[0, 1]])
  })
})

describe('the outgoing prompt', () => {
  it('holds the evidence of the chosen departments and nothing private', async () => {
    const { ready, row } = await asked()
    expect(ready.prompt).toContain('Fictional Systems')
    expect(ready.prompt).toContain('The Last Signal')
    expect(ready.prompt).toContain('A queue is a promise about order.')
    expect(ready.prompt).toMatch(/library\.pages@1.*\n?.*35/)
    expect(ready.prompt).toContain('P1 (landscape)')
    for (const secret of ['SECRET', 'PRIVATE', row.id, 'm1', 'memory/', 'blob:', 'data:image', '2031-06-09']) expect(ready.prompt).not.toContain(secret)
    // Cinema left out means cinema is absent, not only unlisted.
    expect((await prepare(db, row, order({ departments: ['literary'] }))).prompt).not.toContain('The Last Signal')
  })
  it('never offers money, people, household, career or letters, and never mentions a hidden photograph', async () => {
    const row = await sunday({ sections: ['money', 'people', 'practical', 'career', 'letters', 'ideas', 'editorial', 'literary'] })
    expect(offeredDepartments(row)).toEqual(['literary'])
    await expect(prepare(db, row, order({ departments: ['money', 'people', 'career'] }))).rejects.toThrow('at least one department')
    const hidden = await prepare(db, row, order({ departments: ['literary'], photos: ['m2'], kinds: ['article', 'photo'] }))
    expect(hidden.bridge.photos).toEqual([])
    expect(hidden.bridge.kinds).toEqual(['article'])
    expect(hidden.prompt).not.toContain('P1 (')
  })
  it('gives the same text for the same choices and another for any change', async () => {
    const row = await sunday()
    const make = async (o: Partial<Order> = {}) => (await prepare(db, row, order(o), { request: 'same' })).prompt
    const first = await make()
    expect(await make()).toBe(first)
    for (const change of [{ departments: ['literary'] as const }, { kinds: ['brief'] as const }, { tone: 'Reflective' as const }, { excerpts: [{ table: 'commonplace', id: 'cp' }] }]) expect(await make(change)).not.toBe(first)
    const { keys: events } = await prepare(db, row, order())
    expect(await make({ removed: [events[0]] })).not.toBe(first)
  })
  it('explains when it cannot be used', async () => {
    const row = await sunday()
    expect(unavailable(row)).toBeUndefined()
    expect(unavailable({ ...row, period: { ...week, arcId: 'arc' } })).toMatch('follows one arc')
    expect(unavailable({ ...row, layoutVersion: 1, layout: undefined })).toMatch('new layouts')
    expect(unavailable({ ...row, reports: [] })).toMatch('Gather')
  })
})

describe('reading an answer', () => {
  it('finds it inside a code fence and adds nothing to the edition', async () => {
    const { row } = await asked()
    const { reading } = await importResponse(db, row, 'Here you are:\n```json\n' + answer(row, [article()]) + '\n```\nEnjoy!')
    expect(reading.proposals).toMatchObject([{ state: 'Waiting', headline: 'Thirty-five pages', references: ['E1'] }])
    expect(await db.rows('pressEditions').get(row.id)).toEqual(row)
  })
  it('refuses an answer that is damaged, foreign, outdated or asks for more than articles', async () => {
    const { row } = await asked()
    const whole = answer(row, [article()])
    const fails: [string, string | RegExp][] = [
      ['I cannot help with that.', 'no complete JSON'],
      [whole.slice(0, -40) + '}', 'incomplete or damaged'],
      ['{"articles":[]}', 'not an Atlas editorial response'],
      [answer(row, [article()], { version: 2 }), 'version 2 of the contract'],
      [answer(row, [article()], { edition: 'another' }), 'another edition'],
      [answer(row, [article()], { evidence: '00000000' }), 'does not match the evidence'],
      [answer(row, [article()], { publish: true }), /does not allow: publish/],
      [answer(row, [article()], { database: { delete: 'books' } }), /does not allow: database/],
      [answer(row, Array.from({ length: 13 }, (_, i) => article({ id: 'a' + i }))), 'not an Atlas editorial response'],
      ['{' + 'x'.repeat(200_001) + '}', 'longer than'],
    ]
    for (const [text, why] of fails) expect(() => readResponse(row, text)).toThrow(why)
    expect(() => readResponse({ ...row, bridge: undefined }, whole)).toThrow('Make a prompt')
    expect(await db.rows('pressEditions').get(row.id)).toEqual(row)
  })
  it('keeps the good articles of a partly wrong answer and says why each other one was refused', async () => {
    const { row } = await asked()
    const { proposals, refused } = readResponse(row, answer(row, [
      article(),
      article({ id: 'a2', references: ['E99'] }),
      article({ id: 'a3', claims: [{ metric: 'money.spent@1', value: 5 }] }),
      article({ id: 'a4', photographs: ['P7'] }),
      article({ id: 'a5', department: 'coding' }),
      article({ id: 'a6', kind: 'milestone' }),
      article({ id: 'a7', kind: 'quote', headline: '', body: 'A queue is a promise about chaos.' }),
      article({ id: 'a8', body: '   ' }),
      article({ id: 'a9', html: '<b>' }),
      article({ id: 'a1' }),
      'just text',
    ]))
    expect(proposals).toHaveLength(1)
    expect(refused.map((r) => r.reasons.join(' '))).toEqual([
      expect.stringContaining('never sent: E99'), expect.stringContaining('never sent: money.spent@1'), expect.stringContaining('not offered: P7'), expect.stringContaining('not part of the prompt (coding)'),
      expect.stringContaining('did not ask for'), expect.stringContaining('word for word'), expect.stringContaining('body is empty'), expect.stringContaining('does not allow: html'), expect.stringContaining('same id'), expect.any(String),
    ])
  })
  it('is stale once a record in the evidence changes, and not when something else does', async () => {
    const { row } = await asked()
    const text = answer(row, [article()])
    await put('reading', { ...stamp('outside'), date: '2031-06-20', bookId: 'b1', from: 0, to: 9, pages: 9, chapters: [] })
    expect(await stale(db, row)).toBe(false)
    await put('reading', { ...stamp('r1'), date: '2031-06-03', bookId: 'b1', from: 0, to: 21, pages: 21, minutes: 30, chapters: [] })
    await expect(importResponse(db, row, text)).rejects.toThrow('records of this period have changed')
    expect(await db.rows('pressEditions').get(row.id)).toEqual(row)
  })
  it('reads one answer once, and adds a second answer to the same prompt', async () => {
    const { row } = await asked()
    const once = { ...row, bridge: (await importResponse(db, row, answer(row, [article()]))).bridge }
    // Spacing does not make it another answer.
    await expect(importResponse(db, once, JSON.stringify(JSON.parse(answer(row, [article()])), null, 4))).rejects.toThrow('already read')
    const twice = await importResponse(db, once, answer(row, [article({ headline: 'Another try' })]))
    expect(twice.bridge.proposals.map((p) => p.headline)).toEqual(['Thirty-five pages', 'Another try'])
  })
})

describe('reviewing a draft', () => {
  const text = (p: Proposal) => ({ headline: p.headline, deck: p.deck, body: p.body })
  it('flags wrong figures, altered quotations, loose numbers and missing evidence', async () => {
    const row = await proposed()
    const check = (extra: object) => review(row.bridge!, { ...only(row), ...extra }).map((n) => n.level + ' ' + n.text)
    expect(check({})).toEqual([])
    expect(check({ claims: [{ metric: 'library.pages@1', value: 350 }] })[0]).toMatch(/^problem It says 350\. Atlas has “.*35”/)
    expect(check({ quotes: [{ reference: 'X1', text: 'A queue is a promise.' }] })[0]).toMatch('is not the recorded wording of X1')
    expect(check({ quotes: [{ reference: 'E1', text: 'Anything' }] })[0]).toMatch('holds no recorded words')
    expect(check({ body: 'I read 35 pages and 4,812 more.' })).toEqual(['check Numbers that are not in the evidence: 4,812.'])
    expect(check({ body: 'My friend said “that was a splendid week indeed”.' })[0]).toMatch('is not in the evidence')
    expect(check({ references: [], claims: [] })).toContain('problem It cites no evidence at all.')
    expect(check({ body: 'I read <b>35</b> pages.' })[0]).toMatch('markup')
  })
  it('accepts one article at a time, with its sources and a label, and leaves the rest of the draft alone', async () => {
    const row = await proposed([article(), article({ id: 'a2', headline: 'Second' })], { coverStory: 'My own words.', back: 'Mine too.' })
    const next = accept(row, only(row).id, { headline: 'My headline', deck: '', body: 'Edited by me: 35 pages.' }, { at: 'new' })
    expect(next.articles).toMatchObject([{ title: 'My headline', body: 'Edited by me: 35 pages.', kind: 'article', department: 'literary', origin: 'External draft', nature: 'Interpretation', sensitive: true }])
    expect(next.articles[0].evidence!.some((e) => e.table === 'reading' || e.table === 'books')).toBe(true)
    expect(next.articles[0].evidence!.some((e) => e.metric === 'library.pages@1')).toBe(true)
    expect(next.bridge!.proposals.map((p) => p.state)).toEqual(['Accepted', 'Waiting'])
    expect([next.coverStory, next.back, next.headline, next.state]).toEqual(['My own words.', 'Mine too.', 'PRIVATE HEADLINE', 'Draft'])
    expect(editionSchema.safeParse(next).success).toBe(true)
    expect(() => accept(next, only(row).id, text(only(row)), { at: 'new' })).toThrow('already in the edition')
    const set = reject(row, only(row).id)
    expect(set.articles).toEqual([])
    expect(only(reconsider(set, only(row).id)).state).toBe('Waiting')
  })
  it('fills an empty front page, never a written one, and refuses to replace writing that changed after the comparison', async () => {
    const lead = [article({ kind: 'lead' })]
    const empty = await proposed(lead)
    expect(defaultTarget(empty, only(empty))).toMatchObject({ at: 'replace', what: 'front' })
    const written: Edition = { ...empty, coverStory: 'My own words.' }
    expect(defaultTarget(written, only(written))).toEqual({ at: 'new' })
    const target = { at: 'replace' as const, what: 'front', seen: seenOf(currentText(written, 'front')) }
    expect(accept(written, only(written).id, text(only(written)), target)).toMatchObject({ coverStory: 'I read 35 pages this week.', credits: { front: { origin: 'External draft' } } })
    const later = { ...written, coverStory: 'My own words, and one more.' }
    expect(() => accept(later, only(later).id, text(only(later)), target)).toThrow('has changed since you compared it')
    expect(later.coverStory).toBe('My own words, and one more.')
  })
  it('keeps the headline and standfirst approved for the back page', async () => {
    const lines = (e: Edition) => [e.backTitle, e.backDeck, e.back]
    const row = await proposed([article({ kind: 'back', headline: 'What a Record Can Keep', subheading: 'A closing note' }), article({ id: 'a2', kind: 'back', headline: '', body: 'Another note.' })])
    const [first, second] = row.bridge!.proposals
    expect(defaultTarget(row, first)).toMatchObject({ at: 'replace', what: 'back' })
    const next = accept(row, first.id, text(first), defaultTarget(row, first))
    expect(lines(next)).toEqual(['What a Record Can Keep', 'A closing note', 'I read 35 pages this week.'])
    expect([next.headline, next.subtitle, next.credits!.back!.origin]).toEqual([row.headline, row.subtitle, 'External draft'])
    // Replacing compares the headline too, and a note without one does not stand under the old one.
    const target = { at: 'replace' as const, what: 'back', seen: seenOf(currentText(next, 'back')) }
    expect(() => accept({ ...next, backTitle: 'Retitled' }, second.id, text(second), target)).toThrow('has changed since you compared it')
    expect(lines(accept(next, second.id, text(second), target))).toEqual([undefined, undefined, 'Another note.'])
    // It is published and corrected with the page, and leaves with it.
    const issue = await saveEdition(db, next, 'publish')
    expect(lines(issue)).toEqual(lines(next))
    const corrected = await saveEdition(db, { ...issue, backTitle: 'What a Record Keeps' }, 'correct')
    expect(corrected).toMatchObject({ backTitle: 'What a Record Keeps', back: next.back, credits: issue.credits, published: issue.published, revision: 1 })
    expect(lines(await saveEdition(db, corrected, 'redact'))).toEqual([undefined, undefined, ''])
  })
  it('keeps a pull quote word for word and takes captions only when asked', async () => {
    const row = await proposed([article({ kind: 'quote', headline: '', body: 'a promise about order' }), article({ id: 'p', kind: 'photo', department: 'literary', photographs: ['P1'], captions: [{ photograph: 'P1', text: 'A proposed caption' }] })])
    const [quote, photo] = row.bridge!.proposals
    expect(() => accept(row, quote.id, { headline: '', deck: '', body: 'a promise of order' }, { at: 'new' })).toThrow('recorded words')
    expect(accept(row, quote.id, text(quote), { at: 'new' }).articles[0]).toMatchObject({ kind: 'quote', nature: 'Fact' })
    const plain = accept(row, photo.id, text(photo), { at: 'new' })
    expect([plain.articles[0].photos, plain.captions]).toEqual([['m1'], {}])
    expect(accept(row, photo.id, text(photo), { at: 'new' }, { captions: true }).captions).toEqual({ 'photo:m1': 'A proposed caption' })
  })
  it('keeps no prompt, evidence or unused draft in the published edition', async () => {
    const row = await saveEdition(db, await proposed())
    expect(findings(row).some((f) => f.id === 'waiting')).toBe(true)
    const issue = await saveEdition(db, row, 'publish')
    expect(issue.bridge).toBeUndefined()
    expect(issue.articles).toEqual([])
    expect(() => accept({ ...row, published: issue.published }, only(row).id, text(only(row)), { at: 'new' })).toThrow('published')
  })
})

describe('photographs', () => {
  it('keeps frames in the edition and never touches the picture', async () => {
    const before = [await db.rows('memories').get('m1'), new Uint8Array(await (await db.pictures.get('memory/m1'))!.image.arrayBuffer())]
    const row = await saveEdition(db, await sunday({ cover: 'm1', photoOrder: ['m1'], crops: { m1: { shape: 'Square', x: 20, y: 80 } }, articles: [blankPiece('photo', { title: 'T', body: 'x', photos: ['m1'] })] }), 'publish')
    expect(photosUsed(row)).toEqual(['m1'])
    expect(row.crops).toEqual({ m1: { shape: 'Square', x: 20, y: 80 } })
    expect([await db.rows('memories').get('m1'), new Uint8Array(await (await db.pictures.get('memory/m1'))!.image.arrayBuffer())]).toEqual(before)
    expect(await db.pictures.count()).toBe(2)
    const redacted = await saveEdition(db, row, 'redact')
    expect([redacted.cover, redacted.crops, redacted.articles]).toEqual([undefined, undefined, []])
  })
})

describe('the archive', () => {
  it('filters by purpose and favourites, orders by period, and shows no hidden cover', async () => {
    const make = async (from: string, purpose: 'daily' | 'sunday', extra: Partial<Edition> = {}) => {
      const period = periodFor(purpose, from), d = await createDraft(db, 'Custom', period, zone, purpose + ' ' + from, 'Classic', purpose)
      return saveEdition(db, { ...d, reports: await collect(db, period, zone, undefined, through), reportedThrough: period.to, ...extra }, 'publish')
    }
    const open = await make('2031-06-04', 'daily', { cover: 'm1' }), hidden = await make('2029-06-20', 'daily', { cover: 'm2' }), weekly = await make('2030-06-19', 'sunday', { subtitle: 'Lanterns' })
    await saveEdition(db, weekly, 'favorite')
    await put('pressEditions', release8())
    await db.issueCards.put({ ...(await db.issueCards.get(open.id))!, id: 'old', slot: 'month:2031-05', number: 'M 2031-05', headline: 'An earlier edition', kind: 'Monthly', purpose: undefined, cover: undefined, from: '2031-05-01', to: '2031-05-31', year: '2031' })
    const ids = async (f: Parameters<typeof archive>[1]) => (await archive(db, f, 0)).map((c) => c.id)
    expect(await ids({ order: 'Newest period' })).toEqual([open.id, 'old', weekly.id, hidden.id])
    expect(await ids({ order: 'Oldest period' })).toEqual([hidden.id, weekly.id, 'old', open.id])
    expect(await ids({ purpose: 'daily', order: 'Newest period' })).toEqual([open.id, hidden.id])
    expect(await ids({ purpose: 'monthly' })).toEqual(['old'])
    expect(await ids({ favorite: true })).toEqual([weekly.id])
    expect(await ids({ query: 'lantern' })).toEqual([weekly.id])
    expect([...(await coversFor(db, await archive(db, {}, 0)))]).toEqual([[open.id, 'm1']])
    expect((await fromEarlierYears(db, '2031-06-20')).map((c) => c.id)).toEqual([weekly.id, hidden.id])
  })
})

describe('backup', () => {
  it('restores every part of an edition, drafts with their external drafts included', async () => {
    const draft = await saveEdition(db, { ...(await proposed()), layout: layoutFor('collector', ['literary']), crops: { m1: { shape: 'Wide', x: 1, y: 2 } }, byline: 'Me', back: 'A note.', backTitle: 'A closing headline', backDeck: 'And its standfirst', credits: { front: { nature: 'Reflection' } }, articles: [blankPiece('timeline', { title: 'T', entries: [{ label: '1', text: 'x' }] })] })
    const zip = await makeBackup(db, '2031-06-20T06:00:00.000Z')
    const other = new WinterDB(true)
    try {
      await restore(other, await readBackup(zip), 'replace')
      expect(await other.rows('pressEditions').toArray()).toEqual([draft])
      expect(await other.issueCards.toArray()).toEqual(await db.issueCards.toArray())
    } finally { await other.delete() }
  })
  it('restores a Release 8 backup, and refuses a damaged edition before anything is replaced', async () => {
    await put('pressEditions', release8())
    const rewrite = async (change: (m: { version: number; data: Record<string, Record<string, unknown>[]> }) => void) => {
      const files = unzipSync(new Uint8Array(await (await makeBackup(db, '2031-06-20T06:00:00.000Z')).arrayBuffer())), manifest = JSON.parse(strFromU8(files['manifest.json']))
      change(manifest)
      return new Blob([Uint8Array.from(zipSync({ ...files, 'manifest.json': strToU8(JSON.stringify(manifest)) }))])
    }
    const v21 = await readBackup(await rewrite((m) => { m.version = 21 }))
    expect(v21.data.pressEditions).toEqual([release8()])
    await expect(readBackup(await rewrite((m) => { m.data.pressEditions[0].articles = [{ id: 'x', title: 'T', body: '', sensitive: true, kind: 'script' }] }))).rejects.toThrow()
    expect(await db.rows('pressEditions').count()).toBe(1)
    expect(keys).toContain('pressEditions')
  })
})
