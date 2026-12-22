import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { schemas, WinterDB, type Key } from '../../core/database'
import { envelope } from '../../core/envelope'
import { excerpt, highlights, normalize, parseQuery, tokens } from '../../core/text-search'
import { matchesSearch } from '../../core/search'
import { blank } from '../skills/repository'
import { save as saveCareer } from '../career/repository'
import { save as saveCircle, link as share, merge, reconcileShared, story } from '../circle/repository'
import { search, indexStats, sharingTags } from './search'
import { connections, neighbourhood } from './graph'
import { addLink, removeLink } from './links'
import { parseRef, refKey, resolveRefs, specs } from './records'
import { getRecords, relatedWithin, relationshipsOf, searchRecords } from './contract'
import { refTargets as careerTargets } from '../career/repository'
import { refTargets as circleTargets } from '../circle/repository'
import { refTargets as adminTargets } from '../admin/repository'
import { targets as brainTargets } from '../brain/repository'
import { project } from '../calendar/projection'

const T = '2031-05-14T03:00:00.000Z'
const stamp = (id: string) => ({ id, created: T, updated: T })
async function put(db: WinterDB, key: Key, row: Record<string, unknown>) {
  const parsed = schemas[key].safeParse(row)
  if (!parsed.success) throw new Error(key + ' ' + String(row.id) + ': ' + parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; '))
  await db.rows(key).put(parsed.data as never)
}
const note = (id: string, title: string, body = '', extra: Record<string, unknown> = {}) => ({
  ...stamp(id), kind: 'Note', title, body, tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false, ...extra,
})
const book = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  ...stamp(id), title, author: 'Fictional Author', category: 'Technical', total: 500, starting: 0, current: 0, start: '2031-01-01', status: 'Reading', ...extra,
})

// A fictional archive. Every expected result below is written by hand, not computed.
async function seed(db: WinterDB) {
  await put(db, 'books', book('ddia', 'Designing Data-Intensive Applications', { tags: ['distributed systems', 'databases'], description: 'Replication, partitioning and consistency.', completed: '2031-03-02', status: 'Completed', current: 500 }))
  await put(db, 'books', book('dist', 'Distributed Algorithms', { tags: ['theory'] }))
  await put(db, 'books', book('novel', 'A Quiet Novel', { category: 'Fiction', tags: ['fiction'] }))
  await put(db, 'books', book('hindi', 'क्षितिज की ओर', { category: 'Literature', tags: ['हिंदी'] }))
  await put(db, 'reading', { ...stamp('r1'), date: '2031-02-01', bookId: 'ddia', from: 0, to: 40, pages: 40, chapters: [] })
  await put(db, 'reading', { ...stamp('r2'), date: '2031-03-01', bookId: 'ddia', from: 40, to: 500, pages: 460, chapters: [] })
  await put(db, 'commonplace', { ...stamp('cp'), bookId: 'ddia', kind: 'Passage', date: '2031-02-01', text: 'Consensus is hard in distributed systems.' })
  await put(db, 'brainEntries', note('n1', 'Replication and consistency', 'Notes on leader election and distributed consensus.', { tags: ['distributed systems'], refs: [{ table: 'books', id: 'ddia' }] }))
  await put(db, 'brainEntries', note('n2', 'Shopping list', 'Milk, bread and a distributed tray.'))
  await put(db, 'brainEntries', note('n3', 'Old idea', 'Distributed cache sketch.', { archived: true }))
  await put(db, 'brainEntries', note('n4', 'कषाय notes', 'A different word.'))
  await put(db, 'domains', { ...stamp('dom'), name: 'Computing' })
  await put(db, 'skills', { ...stamp('consensus'), domainId: 'dom', name: 'Distributed consensus', ...blank, books: ['ddia'], tags: ['distributed systems'] })
  await put(db, 'media', { ...stamp('lecture'), title: 'Distributed systems lecture', type: 'YouTube Video', status: 'Completed', conceptIds: ['consensus'] })
  await put(db, 'creativeProjects', { ...stamp('durable'), title: 'DurableFlow', category: 'Software', tags: ['distributed systems'], status: 'In progress', selected: false, entries: [], days: [], bookId: 'ddia' })
  // Personal worlds.
  await saveCareer(db, 'careerProjects', { ...stamp('proj'), title: 'Distributed processing project', refs: [{ table: 'books', id: 'ddia' }], description: 'CONFIDENTIAL employer detail' })
  await saveCircle(db, 'circlePeople', { ...stamp('asha'), displayName: 'Asha Distributed' })
  await saveCircle(db, 'circlePeople', { ...stamp('secret'), displayName: 'Hidden Person', visibility: 'Hidden' })
  await saveCircle(db, 'circleMoments', { ...stamp('moment'), kind: 'Reunion', title: 'Private distributed reunion', people: ['asha'], private: true, refs: [{ table: 'brainEntries', id: 'n1' }] })
  // Restricted records: never searchable, never shown as a connection.
  await db.envelopes.put(envelope({ ...stamp('sealed'), title: 'Distributed sealed letter', color: 'Amber', sealed: T, opening: '2040-01-01' }))
  await db.envelopes.put(envelope({ ...stamp('opened'), title: 'Opened letter about systems', color: 'Amber', sealed: T, opening: '2031-01-01', opened: T }))
  await put(db, 'memories', { ...stamp('ph'), kind: 'gallery', date: '2031-05-14', caption: 'Distributed team photo', location: '', tags: [], bytes: 8, hidden: true })
  await put(db, 'memories', { ...stamp('ph2'), kind: 'gallery', date: '2031-05-15', caption: 'Conference hall', location: 'Pune', tags: ['distributed systems'], bytes: 8 })
}

let db: WinterDB
beforeEach(async () => {
  db = new WinterDB()
  await seed(db)
})
afterEach(async () => {
  db.close()
  await db.delete()
})

describe('Unicode text matching', () => {
  it('folds Latin accents but keeps Devanagari combining marks', () => {
    expect(normalize('Café')).toBe('cafe')
    expect(normalize('ＤＤＩＡ')).toBe('ddia')
    // Virama and nukta stay: क्ष is not कष, and a decomposed nukta matches the composed form.
    expect(normalize('क्षितिज')).not.toBe(normalize('कषितिज'))
    expect(normalize('\u095C')).toBe(normalize('\u0921\u093C'))
    expect(tokens('क्षितिज की ओर')).toEqual(['क्षितिज', 'की', 'ओर'])
    expect(matchesSearch('क्षि', ['क्षितिज'])).toBe(true)
    expect(matchesSearch('कषि', ['क्षितिज'])).toBe(false)
    expect(matchesSearch('cafe', ['Café Coffee'])).toBe(true)
  })
  it('parses phrases and highlights on original offsets', () => {
    expect(parseQuery('"data intensive" design')).toEqual({ terms: ['design', 'data', 'intensive'], phrases: ['data intensive'], whole: 'data intensive design' })
    expect(highlights('Café Data', ['cafe'])).toEqual([[0, 4]])
    expect(excerpt('a '.repeat(200) + 'needle here', ['needle'], 40)).toContain('needle')
  })
})

describe('Universal search', () => {
  it('ranks exact titles, then prefix titles and tags, then text, deterministically', async () => {
    const r = await search(db, { query: 'distributed' })
    expect(r.hits.map((h) => h.key)).toEqual([
      // Title begins with the query (100 + 60): dated first, then undated by title.
      'books:dist', 'skills:consensus', 'media:lecture',
      // A title token elsewhere in the title (100): the commonplace passage is its own title.
      'commonplace:cp',
      // Tag prefix (40), newest first, undated last.
      'memories:ph2', 'brainEntries:n1', 'books:ddia', 'creativeProjects:durable',
      // Body text only (15).
      'brainEntries:n2',
    ])
    const again = await search(db, { query: 'distributed' })
    expect(again.hits.map((h) => h.key)).toEqual(r.hits.map((h) => h.key))
    expect(r.hits[0].why).toContain('Title')
  })
  it('requires every term, supports prefixes and phrases, and prefers an exact title', async () => {
    expect((await search(db, { query: 'Designing Data-Intensive Applications' })).hits[0].key).toBe('books:ddia')
    expect((await search(db, { query: 'desig intens' })).hits.map((h) => h.key)).toEqual(['books:ddia'])
    expect((await search(db, { query: '"leader election"' })).hits.map((h) => h.key)).toEqual(['brainEntries:n1'])
    expect((await search(db, { query: '"election leader"' })).total).toBe(0)
  })
  it('finds Hindi and mixed-language titles without merging distinct spellings', async () => {
    expect((await search(db, { query: 'क्षितिज' })).hits.map((h) => h.key)).toEqual(['books:hindi'])
    expect((await search(db, { query: 'हिंदी' })).hits.map((h) => h.key)).toEqual(['books:hindi'])
    expect((await search(db, { query: 'कषाय' })).hits.map((h) => h.key)).toEqual(['brainEntries:n4'])
    expect((await search(db, { query: 'कषाय notes' })).hits.map((h) => h.key)).toEqual(['brainEntries:n4'])
  })
  it('filters by world, type, tag and date, and pages without overlap', async () => {
    expect((await search(db, { query: 'distributed', worlds: ['Library'] })).hits.map((h) => h.key)).toEqual(['books:dist', 'commonplace:cp', 'books:ddia'])
    expect((await search(db, { query: 'distributed', types: ['Concept'] })).hits.map((h) => h.key)).toEqual(['skills:consensus'])
    expect((await search(db, { query: '', tags: ['Distributed Systems'], sort: 'title' })).hits.map((h) => h.key)).toEqual(['memories:ph2', 'books:ddia', 'skills:consensus', 'creativeProjects:durable', 'brainEntries:n1'])
    expect((await search(db, { query: 'distributed', from: '2031-03-01', to: '2031-03-31' })).hits.map((h) => h.key)).toEqual(['books:ddia'])
    const first = await search(db, { query: 'distributed', limit: 3 })
    const second = await search(db, { query: 'distributed', limit: 3, offset: 3 })
    expect(first.total).toBe(9)
    expect([...first.hits, ...second.hits].map((h) => h.key)).toEqual((await search(db, { query: 'distributed' })).hits.slice(0, 6).map((h) => h.key))
    expect((await search(db, { query: 'distributed', sort: 'oldest' })).hits[0].key).toBe('books:dist')
  })
  it('excludes restricted records and keeps personal worlds behind an explicit scope', async () => {
    const general = await search(db, { query: 'distributed' })
    const keys = general.hits.map((h) => h.key)
    for (const k of ['envelopes:sealed', 'memories:ph', 'careerProjects:proj', 'circlePeople:asha', 'circleMoments:moment', 'brainEntries:n3']) expect(keys).not.toContain(k)
    expect(general.worlds.map((w) => w.world)).not.toContain('Career')
    const personal = await search(db, { query: 'distributed', scope: 'personal' })
    expect(personal.hits.map((h) => h.key)).toEqual(expect.arrayContaining(['careerProjects:proj', 'circlePeople:asha']))
    expect(personal.hits.map((h) => h.key)).not.toContain('circleMoments:moment')
    expect(personal.hits.map((h) => h.key)).not.toContain('envelopes:sealed')
    // Personal records never contribute text, so confidential prose cannot match or be excerpted.
    expect((await search(db, { query: 'confidential', scope: 'personal' })).total).toBe(0)
    expect((await search(db, { query: 'opened letter', scope: 'personal' })).hits.map((h) => h.key)).toEqual(['envelopes:opened'])
    expect((await search(db, { query: 'distributed', archived: true })).hits.map((h) => h.key)).toContain('brainEntries:n3')
    expect((await search(db, { query: 'hidden person', scope: 'personal' })).total).toBe(0)
  })
  it('never lists the whole archive for an empty query', async () => {
    expect((await search(db, { query: '   ' })).total).toBe(0)
  })
  it('stays consistent after edits, deletions, privacy changes and imports', async () => {
    expect((await search(db, { query: 'quiet novel' })).total).toBe(1)
    await db.rows('books').update('novel', { title: 'A Loud Novel' })
    expect((await search(db, { query: 'quiet novel' })).total).toBe(0)
    expect((await search(db, { query: 'loud novel' })).total).toBe(1)
    await db.rows('books').delete('novel')
    expect((await search(db, { query: 'loud novel' })).total).toBe(0)
    // Hiding a photograph removes it at once.
    expect((await search(db, { query: 'conference hall' })).total).toBe(1)
    await db.rows('memories').update('ph2', { hidden: true })
    expect((await search(db, { query: 'conference hall' })).total).toBe(0)
    // Putting it in a hidden album also removes it (privacy context depends on another table).
    await db.rows('memories').update('ph2', { hidden: false })
    expect((await search(db, { query: 'conference hall' })).total).toBe(1)
    await put(db, 'photoCollections', { ...stamp('private-album'), kind: 'album', title: 'Private', photos: ['ph2'], hidden: true })
    expect((await search(db, { query: 'conference hall' })).total).toBe(0)
    // A bulk import (as Data Studio and backup restore write) and its undo.
    await db.rows('books').bulkPut([book('imp1', 'Imported Consensus Primer'), book('imp2', 'Imported Paxos Notes')] as never)
    expect((await search(db, { query: 'imported' })).total).toBe(2)
    await db.rows('books').bulkDelete(['imp1', 'imp2'])
    expect((await search(db, { query: 'imported' })).total).toBe(0)
    // A full clear and refill (backup restore) rebuilds from the restored rows.
    const rows = await db.rows('books').toArray()
    await db.rows('books').clear()
    expect((await search(db, { query: 'designing' })).total).toBe(0)
    await db.rows('books').bulkPut(rows)
    expect((await search(db, { query: 'designing' })).hits[0].key).toBe('books:ddia')
  })
  it('isolates the demo workspace from the personal workspace', async () => {
    const demo = new WinterDB(true)
    await demo.rows('books').put(schemas.books.parse(book('demo-only', 'Demo Galaxy Book')))
    expect((await search(demo, { query: 'galaxy' })).total).toBe(1)
    expect((await search(db, { query: 'galaxy' })).total).toBe(0)
    expect((await search(demo, { query: 'designing' })).total).toBe(0)
    demo.close()
    await demo.delete()
  })
  it('reports the derived index size', async () => {
    const stats = await indexStats(db)
    expect(stats.documents).toBeGreaterThan(10)
    expect(stats.bytes).toBeGreaterThan(0)
  })
})

describe('Canonical references and backlinks', () => {
  it('resolves references, follows merges and keeps unavailable ones visible', async () => {
    await saveCircle(db, 'circlePeople', { ...stamp('asha2'), displayName: 'Asha D.' })
    await merge(db, 'asha', 'asha2')
    const [book1, gone, merged, sealed, bad] = await resolveRefs(db, [
      { table: 'books', id: 'ddia' }, { table: 'books', id: 'missing' }, { table: 'circlePeople', id: 'asha2' }, { table: 'envelopes', id: 'sealed' }, { table: 'nonsense' as Key, id: 'x' },
    ])
    expect(book1).toMatchObject({ status: 'available', world: 'Library', type: 'Book', href: '/atlas/library/book/ddia' })
    expect(gone).toMatchObject({ status: 'unavailable', title: 'Unavailable record' })
    expect(merged).toMatchObject({ status: 'merged', canonical: { table: 'circlePeople', id: 'asha' } })
    expect(sealed).toMatchObject({ status: 'restricted', title: 'Letter' })
    expect(sealed.title).not.toContain('Distributed')
    expect(bad.status).toBe('invalid')
    expect(parseRef('books:ddia')).toEqual({ table: 'books', id: 'ddia' })
    expect(parseRef('nope:1')).toBeUndefined()
  })
  it('refuses redirect cycles', async () => {
    await db.rows('circlePeople').update('asha', { aliases: ['loop'] })
    await saveCircle(db, 'circlePeople', { ...stamp('loop-holder'), displayName: 'Loop' })
    await db.rows('circlePeople').update('loop-holder', { aliases: ['asha'] })
    const [r] = await resolveRefs(db, [{ table: 'circlePeople', id: 'loop' }])
    expect(r.canonical.id).toBe('asha')
  })
  it('gathers incoming and outgoing documented relationships and derived history', async () => {
    const c = (await connections(db, { table: 'books', id: 'ddia' }))!
    const labels = Object.fromEntries(c.documented.map((g) => [g.label, g.items.map((i) => refKey(i.canonical))]))
    expect(labels).toEqual({
      'Cited in Second Brain': ['brainEntries:n1'],
      'Concepts learned from it': ['skills:consensus'],
      'Connected from': ['creativeProjects:durable'],
    })
    expect(c.history.find((h) => h.label === 'Reading history')).toMatchObject({ count: 2, first: '2031-02-01', last: '2031-03-01' })
    expect(c.history.find((h) => h.label === 'Commonplace entries')?.count).toBe(1)
    // Contextual discovery is separate and labelled by the shared tag.
    expect(c.contextual.tags.map((t) => t.key)).toEqual(expect.arrayContaining(['brainEntries:n1', 'skills:consensus', 'creativeProjects:durable']))
    // The private career project appears only with personal scope.
    const p = (await connections(db, { table: 'books', id: 'ddia' }, 'personal'))!
    expect(p.documented.find((g) => g.label === 'Career evidence for')?.items.map((i) => i.title)).toEqual(['Distributed processing project'])
  })
  it('never exposes a private record through another record', async () => {
    const c = (await connections(db, { table: 'brainEntries', id: 'n1' }, 'personal'))!
    expect(JSON.stringify(c)).not.toContain('reunion')
    expect(await connections(db, { table: 'envelopes', id: 'sealed' }, 'personal')).toBeUndefined()
    expect(await connections(db, { table: 'circlePeople', id: 'secret' }, 'personal')).toBeUndefined()
    expect(await connections(db, { table: 'careerProjects', id: 'proj' })).toBeUndefined()
  })
  it('creates and removes explicit links through the owning world without touching targets', async () => {
    await addLink(db, { table: 'brainEntries', id: 'n2' }, { table: 'books', id: 'novel' })
    await expect(addLink(db, { table: 'brainEntries', id: 'n2' }, { table: 'books', id: 'novel' })).rejects.toThrow('already linked')
    await expect(addLink(db, { table: 'brainEntries', id: 'n2' }, { table: 'brainEntries', id: 'n2' })).rejects.toThrow()
    await expect(addLink(db, { table: 'books', id: 'novel' }, { table: 'brainEntries', id: 'n2' })).rejects.toThrow('cannot link')
    let c = (await connections(db, { table: 'books', id: 'novel' }))!
    expect(c.documented[0].items.map((i) => i.title)).toEqual(['Shopping list'])
    await removeLink(db, { table: 'brainEntries', id: 'n2' }, { table: 'books', id: 'novel' })
    c = (await connections(db, { table: 'books', id: 'novel' }))!
    expect(c.documented).toEqual([])
    expect(await db.rows('books').get('novel')).toBeDefined()
    // Career links go through Career's save, which keeps edit history.
    await addLink(db, { table: 'careerProjects', id: 'proj' }, { table: 'brainEntries', id: 'n2' })
    expect((await db.rows('careerProjects').get('proj'))!.history.at(-1)!.note).toBe('Connection changed')
  })
  it('bounds the connection map and keeps private nodes out', async () => {
    const map = (await neighbourhood(db, { table: 'books', id: 'ddia' }, { depth: 2, limit: 40 }))!
    const keys = map.nodes.map((n) => n.key)
    expect(keys[0]).toBe('books:ddia')
    expect(keys).toEqual(expect.arrayContaining(['brainEntries:n1', 'skills:consensus', 'media:lecture']))
    expect(keys).not.toContain('circleMoments:moment')
    expect(keys).not.toContain('careerProjects:proj')
    const small = (await neighbourhood(db, { table: 'books', id: 'ddia' }, { depth: 2, limit: 2 }))!
    expect(small.nodes).toHaveLength(2)
    expect(small.truncated).toBe(true)
  })
  it('shares tags only as contextual discovery', async () => {
    const shared = await sharingTags(db, ['Distributed Systems'], 'books:ddia')
    // Most shared tags first, then title order; the book itself is excluded.
    expect(shared.map((s) => s.key)).toEqual(['memories:ph2', 'skills:consensus', 'creativeProjects:durable', 'brainEntries:n1'])
    expect(shared.every((s) => s.shared.length === 1)).toBe(true)
  })
  it('finds collection names, chapter titles and annotation tags without indexing private study fields', async () => {
    await db.rows('books').update('ddia',{collections:['Moonatlas'],recommendedBy:'Privatesource'})
    await put(db,'chapters',{...stamp('ch'),bookId:'ddia',number:1,first:1,last:10,title:'Quorumlab',summary:'Hiddenstudy'})
    await db.rows('commonplace').update('cp',{tags:['Replicaquiz'],chapterId:'ch',commentary:'Hiddencommentary'})
    for(const [query,key] of [['Moonatlas','books:ddia'],['Quorumlab','chapters:ch'],['Replicaquiz','commonplace:cp']]){
      expect((await search(db,{query})).hits.map(h=>h.key)).toContain(key)
    }
    for(const query of ['Privatesource','Hiddenstudy','Hiddencommentary'])expect((await search(db,{query})).hits).toHaveLength(0)
  })

  it('keeps world route tables consistent with the canonical registry', async () => {
    const check = (targets: Record<string, { path: string }>, skip: string[] = []) => {
      for (const [table, t] of Object.entries(targets)) {
        if (skip.includes(table)) continue
        const spec = specs[table as Key]
        expect(spec, table).toBeDefined()
        const expected = spec!.path({ id: 'X', bookId: 'X', mediaId: 'X', conceptId: 'X', skillId: 'X', problemId: 'X' })
        const focus = table === 'chapters' ? '?chapter=X' : table === 'commonplace' ? '?entry=X' : ''
        expect((t.path.endsWith('/') ? t.path + 'X' : t.path) + focus, table).toBe(expected)
      }
    }
    check(circleTargets)
    check(adminTargets)
    check(brainTargets)
    // Career predates the letter and calendar event routes; Discovery uses the record routes.
    check(careerTargets, ['calendarEvents', 'envelopes', 'skillEvidence'])
  })
})

describe('Retrieval contract', () => {
  it('returns bounded, scoped, explained results', async () => {
    const r = await searchRecords(db, { query: 'distributed', limit: 2 })
    // The contract includes archived records (flagged), so the archived idea is the tenth.
    expect(r).toMatchObject({ contract: 1, scope: 'general', method: 'lexical', total: 10 })
    expect(r.results).toHaveLength(2)
    expect(r.results[0].why.length).toBeGreaterThan(0)
    await expect(searchRecords(db, { query: 'x', from: 'yesterday' })).rejects.toThrow(RangeError)
    const got = await getRecords(db, ['books:ddia', 'careerProjects:proj', 'envelopes:sealed', 'books:missing', 'junk'])
    expect(got.records.map((x) => x.status)).toEqual(['available', 'withheld', 'withheld', 'unavailable', 'invalid'])
    await expect(getRecords(db, Array.from({ length: 51 }, () => 'books:ddia'))).rejects.toThrow(RangeError)
    const rel = await relationshipsOf(db, { table: 'books', id: 'ddia' })
    expect('relationships' in rel && rel.relationships!.map((x) => x.explanation)).toEqual(expect.arrayContaining(['Cited in Second Brain', 'Concepts learned from it']))
    expect(JSON.stringify(rel)).not.toContain('CONFIDENTIAL')
    const near = await relatedWithin(db, { table: 'books', id: 'ddia' }, { depth: 5, limit: 500 })
    expect('records' in near && near.records!.length).toBeLessThanOrEqual(40)
    expect((await relationshipsOf(db, { table: 'envelopes', id: 'sealed' })).status).toBe('withheld')
  })
})

describe('Historical corrections', () => {
  it('places a shared experience on the source record’s current date', async () => {
    await put(db, 'memories', { ...stamp('trip'), kind: 'gallery', date: '2031-05-10', caption: 'Trip', location: '', tags: [], bytes: 8 })
    await share(db, ['asha'], 'memories', 'trip')
    await db.rows('memories').update('trip', { date: '2031-05-20' })
    const zone = 'Asia/Kolkata'
    const old = await project({ db, zone, range: { from: '2031-05-10', to: '2031-05-10' }, worlds: ['Inner Circle'] })
    const moved = await project({ db, zone, range: { from: '2031-05-20', to: '2031-05-20' }, worlds: ['Inner Circle'] })
    expect(old.filter((e) => e.category === 'Shared experience')).toEqual([])
    expect(moved.filter((e) => e.category === 'Shared experience').map((e) => [e.key, e.title, e.href, e.privacy])).toEqual([
      ['circleShared:memories:trip:Shared experience:2031-05-20', 'Shared experience', '/atlas/memories/photo/trip', 'personal'],
    ])
    // The stored sort date lags until reconciled; reconciliation corrects only that date.
    expect((await db.rows('circleShared').toArray()).find((s) => s.target === 'trip')!.date).toBe('2031-05-10')
    expect(await reconcileShared(db)).toBe(1)
    expect((await db.rows('circleShared').toArray()).find((s) => s.target === 'trip')!.date).toBe('2031-05-20')
    expect(await reconcileShared(db)).toBe(0)
    const ours = await story(db, 'asha')
    expect(ours.items.find((i) => i.ref?.id === 'trip')?.date).toBe('2031-05-20')
  })
  it('projects life chapter boundaries with their own precision', async () => {
    await put(db, 'lifeEntries', { ...stamp('ch'), kind: 'Chapter', title: 'Pune years', body: '', start: '2031-05', end: '2032-06-30', ongoing: false, favorite: false, first: false, order: 0, featured: false, chapters: [], tags: [], refs: [] })
    const zone = 'Asia/Kolkata'
    const may = await project({ db, zone, range: { from: '2031-05-01', to: '2031-05-31' }, worlds: ['Life in Chapters'] })
    expect(may.filter((e) => e.source.id === 'ch').map((e) => [e.category, e.date, e.precision])).toEqual([['Chapter began', '2031-05', 'month']])
    const end = await project({ db, zone, range: { from: '2032-06-30', to: '2032-06-30' }, worlds: ['Life in Chapters'] })
    expect(end.filter((e) => e.source.id === 'ch').map((e) => [e.category, e.date, e.precision])).toEqual([['Chapter ended', '2032-06-30', 'day']])
  })
})
