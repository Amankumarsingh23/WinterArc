import type { Page } from '@playwright/test'

/** The 100,000-record fictional workspace shared by the Discovery (6B) and Capture (6C) benchmarks. */
export async function seed(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const start = Date.parse('2021-01-01T00:00:00Z')
    const dateOf = (i: number, salt: number) => new Date(start + ((i * 7919 + salt * 104729) % 3797) * 86400000).toISOString().slice(0, 10)
    const stamp = (id: string) => ({ id, created: '2031-01-01T00:00:00.000Z', updated: '2031-01-01T00:00:00.000Z' })
    const words = ['replication', 'consensus', 'partition', 'latency', 'graphs', 'pune', 'garden', 'मौसम']
    let records = 0
    let links = 0
    async function fill(store: string, count: number, row: (i: number) => Record<string, unknown>) {
      for (let from = 0; from < count; from += 5000) {
        const tx = db.transaction([store], 'readwrite')
        const os = tx.objectStore(store)
        for (let i = from; i < Math.min(count, from + 5000); i++) os.put(row(i))
        await new Promise((ok, fail) => {
          tx.oncomplete = ok
          tx.onerror = () => fail(tx.error)
        })
        records += Math.min(count, from + 5000) - from
      }
    }
    await fill('books', 300, (i) => ({ ...stamp('b' + i), title: 'Fictional book ' + i + ' on ' + words[i % 8], author: 'Author', category: 'Technical', total: 300, starting: 0, current: 10, start: '2021-01-01', status: 'Reading', description: 'A fictional study of ' + words[(i * 3) % 8] + '.' }))
    await fill('reading', 15000, (i) => ({ ...stamp('r' + i), date: dateOf(i, 1), bookId: 'b' + (i % 300), from: 1, to: 20, pages: 20, chapters: [], minutes: 30 }))
    await fill('media', 1000, (i) => ({ ...stamp('m' + i), title: 'Fictional title ' + i, type: i % 3 ? 'Movie' : 'YouTube Video', status: 'Completed' }))
    await fill('watch', 8000, (i) => ({ ...stamp('w' + i), date: dateOf(i, 2), mediaId: 'm' + (i % 1000), minutes: 40 }))
    await fill('problems', 2000, (i) => ({ ...stamp('p' + i), title: 'Fictional problem ' + i, platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [words[i % 8]], favourite: false, identity: 'f:' + i }))
    await fill('attempts', 6000, (i) => ({ ...stamp('a' + i), problemId: 'p' + (i % 2000), date: dateOf(i, 3), outcome: 'Solved', source: 'Manual', submission: 's' + i }))
    await fill('skills', 500, (i) => ({ ...stamp('k' + i), arcId: 'arc', domainId: 'dom', name: 'Fictional concept ' + i, status: 'Learning', description: 'About ' + words[i % 8], notes: '', evidence: '', prerequisites: i ? ['k' + (i - 1)] : [], books: ['b' + (i % 300)], chapters: [], sessions: [], resource: '' }))
    links += 500 + 499
    await fill('learning', 6000, (i) => ({ ...stamp('l' + i), arcId: 'arc', skillId: 'k' + (i % 500), date: dateOf(i, 5), kind: 'session', status: 'Learning', conceptIds: ['k' + (i % 500)], minutes: 25 }))
    await fill('memories', 5000, (i) => ({ ...stamp('ph' + i), galleryArcId: 'arc', kind: 'gallery', date: dateOf(i, 6), caption: 'Fictional photo ' + i + ' in ' + words[(i * 5) % 8], location: '', tags: [], bytes: 1000 }))
    await fill('journal', 2000, (i) => ({ ...stamp('j' + i), arcId: 'arc', date: dateOf(i, 9), mood: 'Calm' }))
    await fill('brainEntries', 10000, (i) => {
      const refs = [{ table: 'books', id: 'b' + (i % 300) }, ...(i % 4 ? [] : [{ table: 'skills', id: 'k' + (i % 500) }]), ...(i % 10 ? [] : [{ table: 'brainEntries', id: 'n' + ((i + 1) % 10000) }])]
      links += refs.length
      return { ...stamp('n' + i), created: dateOf(i, 11) + 'T06:00:00.000Z', kind: 'Note', title: 'Fictional note ' + i + (i % 997 ? '' : ' zephyr'), body: 'Notes about ' + words[i % 8] + ' and ' + words[(i * 3) % 8] + '. '.repeat(1) + 'Filler sentence for realistic length. '.repeat(6), tags: [words[(i * 7) % 8]], collections: [], refs, inbox: false, archived: false, favorite: false, excluded: false }
    })
    await fill('moneyTransactions', 50000, (i) => {
      const date = dateOf(i, 12)
      return { ...stamp('t' + i), date, type: 'Expense', status: 'Posted', tags: [], receipts: [], refs: i % 50 ? [] : [{ table: 'books', id: 'b' + (i % 300) }], notes: 'Fictional bookshop ' + i, revision: 0, history: [], postings: [{ id: 'a', accountId: 'bank', amount: -1000, currency: 'INR' }, { id: 'b', categoryId: 'cat-misc', amount: 1000, currency: 'INR' }], accounts: ['bank'], categories: ['cat-misc'], holdings: [], accountDays: ['bank|' + date + '|t' + i], terms: [] }
    })
    db.close()
    return { records, links }
  })
}
