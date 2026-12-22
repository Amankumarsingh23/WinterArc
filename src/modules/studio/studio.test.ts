import 'fake-indexeddb/auto'
import { it, expect, afterEach } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { stampRow } from '../../core/identity'
import { kinds, prompt, type Kind, type Input } from './contracts'
import { parse, encode, mapRows } from './formats'
import { preview } from './engine'
import { commit, history, undo } from './journal'

let db = new WinterDB(),
  demo = new WinterDB(true)
afterEach(async () => {
  await db.delete()
  await demo.delete()
  db = new WinterDB()
  demo = new WinterDB(true)
})
const start = '2025-01-01'
const book = { title: '山', category: 'Literature', start, notes: 'private' }
const samples: Record<Kind, Input> = {
  hobbies:{title:'Kites',category:'Craft'}, creativeProjects:{title:'Cloud',category:'Writing'},
  moneyAccounts: { id: 'acct-1', name: 'Fictional Savings', kind: 'Savings account', mask: '0042' },
  moneyTransactions: { date: start, type: 'Opening balance', payee: 'Opening', postings: [{ id: 'p1', accountId: 'acct-1', amount: 100000, currency: 'INR' }, { id: 'p2', categoryId: 'cat-opening', amount: -100000, currency: 'INR' }] },
  moneyGoals: { title: 'Fictional trip', template: 'Travel', target: 500000 },
  moneyValuations: { date: start, accountId: 'acct-1', value: 100000, source: 'Fictional statement' },
  places:{title:'Fictional bay',category:'Park',country:'India'},
  circlePeople: { id: 'person-1', displayName: 'Fictional Asha Rao', preferredName: 'Ashu', birthMonth: 3, birthDay: 14, interests: ['tea', 'हिंदी कविता'], metWhen: '2019' },
  circleOccasions: { title: 'Fictional parents anniversary', kind: 'Anniversary', people: ['person-1'], month: 11, day: 2, year: 1994 },
  circleHeritage: { kind: 'Recipe', title: 'नानी की खिचड़ी', body: 'दाल और चावल, धीमी आँच पर।', language: 'Hindi', people: ['person-1'], reliability: 'Remembered story', ingredients: ['moong dal', 'rice'] },
  circleGifts: { title: 'A fictional handwritten letter', people: ['person-1'], form: 'Letter', budget: 0 },
  circleGratitude: { title: 'Fictional help moving flats', people: ['person-1'], date: '2024-06', what: 'Carried boxes all afternoon.' },
  careerExperiences: { id: 'exp-1', type: 'Employment', organization: 'Fictional Optics', start: '2024-07', approximate: true, roles: [{ id: 'r1', title: 'Engineer', start: '2024-07' }, { id: 'r2', title: 'Senior engineer', change: 'Promotion', start: '2026-01' }] },
  careerProjects: { id: 'proj-1', title: 'Fictional lens tool', experienceId: 'exp-1', metrics: [{ id: 'm1', label: 'Build time', value: '40', unit: '% faster', context: 'Fictional benchmark' }] },
  careerAchievements: { title: 'Fictional release', date: '2025-03-04', experienceId: 'exp-1', projectId: 'proj-1', category: 'Ownership', result: 'Shipped', tags: ['launch'] },
  careerCredentials: { name: 'Fictional cloud cert', issuer: 'Fictional Institute', issued: '2025-02', expires: '2028-02-01' },
  careerOpportunities: { organization: 'Fictional Lab', role: 'Researcher', applied: '2025-05-01', status: 'Not selected', historical: true, stages: [{ id: 's1', name: 'Screen', date: '2025-05-10', outcome: 'Done' }] },
  adminDocuments: { name: 'Fictional passport', category: 'Identity', issuer: 'Fictional office', issued: '2019-04', expires: '2029-04-30', location: 'Blue folder', mask: '42' },
  adminPossessions: { id: 'thing-1', name: 'Fictional rice cooker', category: 'Kitchen', acquired: '2023-11', acquisition: 'Gifted', brand: 'मिट्टी' },
  adminMemberships: { organization: 'Fictional library', kind: 'Membership', renewal: '2026-03-31', cadence: 'Yearly' },
  adminWarranties: { title: 'Fictional rice cooker warranty', possessionId: 'thing-1', start: '2023-11', end: '2025-11-30' },
  adminCases: { title: 'Fictional address change', category: 'Address update', opened: '2025-02', status: 'Waiting', expected: '2025-04-01' },
  adminTemplates: { title: 'Fictional move', kind: 'Transition kit', sections: [{ id: 's1', title: 'Before', items: [{ id: 'i1', text: 'Pack books' }, { id: 'i2', text: 'Label boxes', dependsOn: ['i1'] }] }] },
  books: { ...book, id: 'book-1', arcId: 'arc-1', isbn:'9780306406157', collections:['Study','A | B'], recommendedBy:'Sample reader', priority:true },
  media: {
    id: 'movie-1',
    title: 'Evening',
    type: 'Movie',
    status: 'Completed',
  },
  readingGoals: {
    title: 'Winter',
    start,
    end: start,
    target: 5,
    kind: 'pages',
  },
  reading: {
    bookId: 'book-1',
    date: start,
    from: 4,
    to: 2,
    position: 'reread',
    pages: 2,
  },
  watch: { mediaId: 'movie-1', date: start, rewatch: true },
  problems: {
    id: 'task-1',
    platform: 'Codeforces',
    title: 'Puzzle',
    externalId: '12A',
  },
  attempts: {
    problemId: 'task-1',
    date: start,
    outcome: 'Solved',
    submission: 'cf:15',
  },
}
it('maps multilingual quoted records and rejects malformed inputs', () => {
  const rows = parse('name,note\r\n"हवा, 水","a""b\nnext"', 'books')
  expect(mapRows(rows, { name: 'title', note: 'notes' })).toEqual([
    { title: 'हवा, 水', notes: 'a"b\nnext' },
  ])
  expect(parse('title\tyear\nA\t2000', 'media')[0].year).toBe('2000')
  for (const value of [
    '"missing',
    'a,a\n1,2',
    'a,b\n1',
    '{"version":2,"dataset":"books","records":[{}]}',
    '[null]',
    '{"version":1,"dataset":"media","records":[{}]}',
  ])
    expect(() => parse(value, 'books')).toThrow()
  for (const title of ['=1+2', '+SUM(A1)', "'@name", '  -1', "'hello"]) {
    const encoded = encode('books', [{ ...book, title }], true)
    expect(encoded).not.toContain('private')
    expect(parse(encoded, 'books')[0].title).toBe(title)
  }
})
it('round trips supported records, keeps history separate and clears the private journal on restore', async () => {
  await db
    .rows('arcs')
    .add({ ...stampRow('arc-1'), start, name: 'Past', archived: true })
  for (const k of [
    'books',
    'media',
    'problems',
    'hobbies','creativeProjects','places',
    'moneyAccounts','moneyTransactions','moneyGoals','moneyValuations',
    'careerExperiences','careerProjects','careerAchievements','careerCredentials','careerOpportunities',
    'circlePeople','circleOccasions','circleHeritage','circleGifts','circleGratitude',
    'adminDocuments','adminPossessions','adminMemberships','adminWarranties','adminCases','adminTemplates',
    'readingGoals',
    'watch',
    'reading',
    'attempts',
  ] as Kind[]) {
    expect(prompt(k)).toContain('YYYY-MM-DD')
    const plan = await preview(db, k, [samples[k]])
    expect(plan[0].message).toBe('New')
    await commit(db, k, plan)
    if (k === 'books') expect(await db.rows('reading').count()).toBe(0)
    if (k === 'media') expect(await db.rows('watch').count()).toBe(0)
    for (const csv of [true, false]) {
      const encoded = encode(k, await db.rows(k).toArray(), csv, true)
      const [duplicate] = await preview(db, k, parse(encoded, k))
      expect(duplicate.action).toBe('Skip')
      expect(duplicate.update).toBeDefined()
      if(k==='books')expect(duplicate.update).toMatchObject({isbn:'9780306406157',collections:['Study','A | B'],priority:true,recommendedBy:'Sample reader'})
    }
  }
  expect(await history(db)).toHaveLength(Math.min(kinds.length, 10)) // the journal keeps the ten most recent batches
  expect(await history(demo)).toEqual([])
  expect(await demo.rows('books').count()).toBe(0)
  const archive = await readBackup(
    await makeBackup(db, new Date().toISOString()),
  )
  await restore(db, archive, 'replace')
  expect(await history(db)).toEqual([])
  expect(await db.rows('books').get('book-1')).toMatchObject({ arcId: 'arc-1' })
  expect(await db.rows('reading').toArray()).toMatchObject([samples.reading])
})
it('blocks invalid references and conflicting source identities', async () => {
  expect((await preview(db, 'watch', [samples.watch]))[0].message).toContain(
    'Unresolved',
  )
  const video = {
    title: 'Song',
    type: 'YouTube Video',
    reference: 'https://youtu.be/abcdefghijk',
  }
  const plan = await preview(db, 'media', [
    video,
    { ...video, reference: 'https://youtube.com/watch?v=abcdefghijk' },
  ])
  expect(plan[1].add).toBeUndefined()
  await commit(db, 'media', plan)
  expect((await preview(db, 'media', [video]))[0].add).toBeUndefined()
  const problems = await preview(db, 'problems', [
    samples.problems,
    { ...samples.problems, id: 'other', externalId: '12a' },
  ])
  expect(problems[1].action).toBe('Skip')
  await commit(db, 'problems', problems)
  await commit(
    db,
    'attempts',
    await preview(db, 'attempts', [samples.attempts]),
  )
  expect(
    (await preview(db, 'attempts', [samples.attempts]))[0].add,
  ).toBeUndefined()
})
it('preserves blanks, reverses changes and refuses edited or linked records', async () => {
  const original = await commit(
    db,
    'books',
    await preview(db, 'books', [book, book]),
  )
  const [saved] = await db.rows('books').toArray()
  const updates = await preview(db, 'books', [
    { id: saved.id, notes: ' ', title: 'Changed', collections:['On my desk'], recommendedBy:'A friend' },
  ])
  updates[0].action = 'Update'
  const batch = await commit(db, 'books', updates)
  expect(await db.rows('books').get(saved.id)).toMatchObject({
    title: 'Changed', collections:['On my desk'], recommendedBy:'A friend',
    notes: 'private',
  })
  await undo(db, batch.id)
  expect(await db.rows('books').get(saved.id)).toEqual(saved)
  const child = await commit(
    db,
    'reading',
    await preview(db, 'reading', [{ ...samples.reading, bookId: saved.id }]),
  )
  await expect(undo(db, original.id)).rejects.toThrow('reference')
  await undo(db, child.id)
  await db.rows('books').update(saved.id, { notes: 'later' })
  await expect(undo(db, original.id)).rejects.toThrow('edited')
})
it('rolls back earlier writes if another tab changes a later match', async () => {
  const plan = await preview(db, 'media', [
    samples.media,
    { title: 'Other', type: 'Movie' },
  ])
  await commit(db, 'media', [plan[1]])
  await expect(commit(db, 'media', plan)).rejects.toThrow('changed')
  expect(await db.rows('media').count()).toBe(1)
})
it('benchmarks fictional catalogue batches', async () => {
  for (const count of [100, 1000, 5000]) {
    const text = JSON.stringify(
      Array.from({ length: count }, (_, i) => ({
        ...book,
        title: 'Book ' + i,
        tags: ['essay'],
      })),
    )
    const a = performance.now()
    const plan = await preview(db, 'books', parse(text, 'books'))
    const b = performance.now()
    const result = await commit(db, 'books', plan)
    console.log(
      count,
      'preview/commit ms',
      Math.round(b - a),
      Math.round(performance.now() - b),
    )
    expect(result.added).toBe(count)
    await db.delete()
    db = new WinterDB()
  }
}, 60000)
it('refuses removal when another world links to an imported title', async () => {
  const batch = await commit(
    db,
    'media',
    await preview(db, 'media', [samples.media]),
  )
  await db.rows('brainEntries').add({
    ...stampRow(),
    kind: 'Note',
    title: 'Cinema note',
    body: '',
    tags: [],
    collections: [],
    refs: [{ table: 'media', id: 'movie-1' }],
    inbox: false,
    archived: false,
    favorite: false,
    excluded: false,
  })
  await expect(undo(db, batch.id)).rejects.toThrow('brainEntries')
  expect(await db.rows('media').count()).toBe(1)
  expect(await history(db)).toHaveLength(1)
})
it('expires old reversal data without removing imported records', async () => {
  for (let i = 0; i < 11; i++) {
    const plan = await preview(db, 'books', [{ ...book, title: 'Title ' + i }])
    await commit(db, 'books', plan)
  }
  expect(await history(db)).toHaveLength(10)
  expect(await db.rows('books').count()).toBe(11)
})

it('supports every production category and goal measure through templates and the plan', async () => {
  const { schemas } = await import('../../core/database')
  const { importPlan } = await import('../library/reading-plan')
  const categories = schemas.books.shape.category.options
  expect(categories).toHaveLength(33)
  for (const category of categories) expect(prompt('books')).toContain(category)
  for (const kind of ['book', 'books', 'pages', 'minutes', 'days'])
    expect(prompt('readingGoals')).toContain(kind)
  const rows = categories.map(category => ({ ...book, title: category, category }))
  const cover = 'data:image/jpeg;base64,/9j/2Q=='
  await importPlan(db, async () => cover)
  for (const csv of [true, false]) {
    const template = encode('books', [], csv, false, true)
    expect(template).toContain('category')
    expect(encode('readingGoals', [], csv, false, true)).toContain('kind')
    const plan = await preview(db, 'books', parse(encode('books', rows, csv), 'books'))
    expect(plan.map(row => row.add?.category)).toEqual(categories)
    for (const key of ['books', 'readingGoals'] as const) {
      const original = await db.rows(key).toArray()
      const matches = await preview(db, key, parse(encode(key, original, csv), key))
      expect(matches).toHaveLength(key === 'books' ? 30 : 32)
      expect(matches.every(row => row.action === 'Skip' && row.update)).toBe(true)
      if (key === 'books') expect(matches.every(row => row.update?.image === cover)).toBe(true)
    }
  }
  const previous = await db.snapshot()
  const archive = await readBackup(await makeBackup(db, new Date().toISOString()))
  await restore(demo, archive, 'replace')
  expect(await demo.snapshot()).toEqual(previous)
})
