import { expect, type Page } from '@playwright/test'

/** The browser believes it is 20 June 2031, 11:30 in India, so "last month" is May 2031. */
export const now = new Date('2031-06-20T06:00:00.000Z')

/**
 * A fictional workspace for the Research Desk. Counted by hand:
 *
 * May 2031: 16 reading sessions (every odd day), 20 pages each = 320 pages; 30 minutes each except
 * 31 May, which has none = 450 minutes from 15 of 16. One book completed. Four screenings of three
 * titles. Eight problems solved. Four learning sessions of 45 minutes = 180. Five workouts of 40 minutes.
 * April 2031: 10 reading sessions, 16 pages each = 160 pages, 240 minutes.
 * Everything marked SECRET, and the names Asha and Ravi, must never reach an outgoing report.
 */
export async function seedEvidence(page: Page) {
  await page.clock.setFixedTime(now)
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible({ timeout: 30_000 })
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const c = canvas.getContext('2d')!
    const sky = c.createLinearGradient(0, 0, 0, 480)
    sky.addColorStop(0, '#8fb3c9')
    sky.addColorStop(1, '#e9c98f')
    c.fillStyle = sky
    c.fillRect(0, 0, 640, 480)
    c.fillStyle = '#3f5a4a'
    c.beginPath()
    c.moveTo(0, 480); c.lineTo(0, 330); c.lineTo(190, 210); c.lineTo(350, 340); c.lineTo(480, 250); c.lineTo(640, 360); c.lineTo(640, 480)
    c.fill()
    const picture = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg', 0.8))
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const rows: [string, Record<string, unknown>][] = []
    const put = (store: string, row: Record<string, unknown>) => rows.push([store, row])
    const T = '2031-05-14T03:00:00.000Z'
    const stamp = (id: string, at = T) => ({ id, created: at, updated: at })
    const day = (n: number, month = '05') => '2031-' + month + '-' + String(n).padStart(2, '0')
    put('settings', { ...stamp('preferences'), name: 'Reader', zone: 'Asia/Kolkata', theme: 'Dark', animation: false, active: 'arc' })
    put('arcs', { ...stamp('arc'), name: 'Fictional Summer Arc', start: '2031-04-01', archived: false, state: 'Active', milestones: [{ id: 'm1', date: day(10), title: 'Halfway marker', editorial: true }] })
    put('books', { ...stamp('b1'), title: 'Fictional Systems', author: 'A. Author', category: 'Technical', total: 480, starting: 0, current: 480, start: day(1, '04'), status: 'Completed', completed: day(31) })
    for (let n = 1; n <= 31; n += 2) put('reading', { ...stamp('may-' + n), date: day(n), bookId: 'b1', from: 0, to: 20, pages: 20, chapters: [], ...(n === 31 ? {} : { minutes: 30 }) })
    for (let n = 1; n <= 30; n += 3) put('reading', { ...stamp('apr-' + n), date: day(n, '04'), bookId: 'b1', from: 0, to: 16, pages: 16, minutes: 24, chapters: [] })
    put('commonplace', { ...stamp('cp'), bookId: 'b1', kind: 'Passage', date: day(9), text: 'A queue is a promise about order.' })
    put('commonplace', { ...stamp('cp-name'), bookId: 'b1', kind: 'Reflection', date: day(11), text: 'Talked about this with Asha over tea.' })
    for (const [id, title, type] of [['f1', 'The Last Signal', 'Movie'], ['f2', 'Northbound', 'Movie'], ['f3', 'Cloud Almanac', 'Documentary']]) put('media', { ...stamp(id), title, type, status: 'Completed' })
    for (const [id, mediaId, n, rewatch] of [['w1', 'f1', 4, false], ['w2', 'f2', 11, false], ['w3', 'f1', 18, true], ['w4', 'f3', 25, false]] as const) put('watch', { ...stamp(id), mediaId, date: day(n), outcome: 'completed', minutes: 100, ...(rewatch ? { rewatch } : {}) })
    for (let n = 1; n <= 8; n++) {
      put('problems', { ...stamp('p' + n), title: 'Fictional problem ' + n, platform: 'LeetCode', status: 'Solved', patternIds: [], conceptIds: [], tags: [], favourite: false })
      put('attempts', { ...stamp('a' + n), problemId: 'p' + n, date: day(n * 2), outcome: 'Solved', source: 'Manual', minutes: 25 })
    }
    put('domains', { ...stamp('d1'), name: 'Computing' })
    put('skills', { ...stamp('k1'), domainId: 'd1', name: 'Consensus', status: 'Understood', description: '', notes: '', evidence: '', prerequisites: [], books: [], chapters: [], sessions: [], resource: '' })
    for (const n of [5, 12, 19, 26]) put('learning', { ...stamp('l' + n), skillId: 'k1', date: day(n), status: 'Learning', kind: 'session', conceptIds: ['k1'], minutes: 45 })
    put('learning', { ...stamp('l-m'), skillId: 'k1', date: day(27), status: 'Understood', kind: 'mastery', from: 'Learning', to: 'Understood' })
    for (const n of [3, 10, 17, 24, 31]) put('vitalityEntries', { ...stamp('v' + n), date: day(n), kind: 'workout', title: 'Morning strength', minutes: 40, draft: false, exercises: [] })
    put('weight', { ...stamp('kg'), date: day(15), kg: 71.5 })
    const life = (id: string, title: string, start: string, extra = {}) => put('lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, beginDay: start.padEnd(10, '-01'), body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra })
    life('lm1', 'First public talk', day(10))
    life('ch1', 'A new city', '2031-04-01', { kind: 'Chapter', ongoing: true })
    life('ch0', 'Campus years', '2027-07-01', { kind: 'Chapter', end: '2031-03-31' })
    put('dreams', { ...stamp('dr'), title: 'See a mountain sunrise', category: 'Adventure', status: 'Fulfilled', why: '', description: '', actual: '', reflection: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [], completed: day(14) })
    for (const [id, hidden] of [['ph1', false], ['ph2', true]] as const) {
      put('memories', { ...stamp(id), kind: 'gallery', date: day(14), caption: hidden ? 'SECRET photograph' : 'Above the valley', location: '', tags: [], bytes: picture.size * 2, ...(hidden ? { hidden } : {}) })
      put('pictures', { id: 'memory/' + id, image: picture, thumbnail: picture })
    }
    put('journal', { ...stamp('j1'), arcId: 'arc', date: day(6), mood: 'Calm', notes: 'SECRET journal page' })
    const note = { kind: 'Note', tags: [], collections: [], refs: [], inbox: false, archived: false, favorite: false, excluded: false }
    put('brainEntries', { ...stamp('bn'), ...note, title: 'On steady habits', body: 'Small sessions survived the busy weeks.' })
    put('brainEntries', { ...stamp('bd'), ...note, kind: 'Decision', title: 'SECRET decision', body: 'SECRET reasons' })
    put('letters', { ...stamp('sealed'), title: 'SECRET letter', body: 'SECRET letter body', opening: '2040-01-01', sealed: T, color: 'Mint', occasion: 'Custom', attachment: false })
    put('envelopes', { ...stamp('sealed'), title: 'SECRET letter', color: 'Mint', sealed: T, opening: '2040-01-01', type: 'Custom', state: 'Sealed', eligibility: '2040-01-01' })
    // Inner Circle: Asha is ordinary, Ravi private.
    const base = { history: [], archived: false }
    const person = { ...base, preferredName: '', groups: [], self: false, birthMD: '', location: '', metWhen: '', metHow: '', context: '', lessons: '', interests: [], preferences: '', notes: '', featured: false, deceased: false, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], refs: [], terms: [] }
    put('circlePeople', { ...stamp('asha'), ...person, displayName: 'Asha Rao', visibility: 'Normal' })
    put('circlePeople', { ...stamp('ravi'), ...person, displayName: 'Ravi Iyer', visibility: 'Private' })
    const moment = (id: string, title: string, people: string[], n: number, extra = {}) => put('circleMoments', { ...stamp(id), ...base, kind: 'Reunion', title, people, start: day(n), end: '', body: 'SECRET story', context: '', lesson: '', quotes: [], private: false, refs: [], terms: [], ...extra })
    moment('mo1', 'Reunion at the old library', ['asha'], 12)
    moment('mo2', 'SECRET with Ravi', ['ravi'], 13)
    moment('mo3', 'SECRET private moment', ['asha'], 13, { private: true })
    put('circleOccasions', { ...stamp('oc'), ...base, title: 'Family lunch', kind: 'Family celebration', people: ['asha'], recurrence: 'Annual', month: 5, day: 17, md: '05-17', calendar: 'Generic', reminders: true, hidden: false, celebrations: [{ id: 'x', year: 2031, status: 'Celebrated', note: 'SECRET note' }], notes: '', refs: [] })
    put('circleGratitude', { ...stamp('gr'), ...base, title: 'A patient listener', people: ['asha'], date: day(20), what: 'SECRET what', why: '', reflection: '', refs: [] })
    put('circleHeritage', { ...stamp('he'), ...base, kind: 'Recipe', title: 'Monsoon khichdi', body: 'SECRET method', language: '', when: '1960', era: '', place: '', people: [], storytellerName: '', recorded: day(24), source: '', reliability: 'Remembered story', ingredients: [], method: '', private: false, refs: [], terms: [] })
    // Life Admin: one completed move, one resolved case, one repair done, one only planned.
    put('adminRuns', { ...stamp('ru'), ...base, title: 'Move to a new home', kind: 'Transition kit', purpose: '', start: day(1), status: 'Completed', sections: [], documentIds: [], caseIds: [], goalIds: [], completion: '', reflection: '', completed: day(11), refs: [] })
    put('adminCases', { ...stamp('ca'), ...base, title: 'SECRET passport case', category: 'Document application', organization: 'SECRET office', opened: day(1), status: 'Resolved', mask: '', documentIds: [], people: [], contact: '', expected: '', followUp: '', updates: [], actions: [], outcome: '', closed: day(15), lessons: '', refs: [], terms: [] })
    const service = (id: string, status: string, n: number) => put('adminService', { ...stamp(id), ...base, title: 'SECRET model repair', kind: 'Repair', status, date: day(n), provider: 'SECRET provider', outcome: '', nextRecommended: '', transactions: [], notes: '', refs: [] })
    service('se1', 'Done', 18)
    service('se2', 'Planned', 28)
    const tx = db.transaction([...new Set(rows.map(([s]) => s))], 'readwrite')
    for (const [store, row] of rows) tx.objectStore(store).put(row)
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onerror = () => fail(tx.error)
    })
    db.close()
  })
  // A fresh document, so nothing read before the records existed is still on screen.
  await page.reload()
}
/** Every record of the workspace as text, to prove that reports write nothing. */
export const everything = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const out: string[] = []
    for (const name of [...db.objectStoreNames].sort()) {
      const rows = await new Promise<unknown[]>((ok) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result) })
      out.push(name + JSON.stringify(rows))
    }
    db.close()
    return out.join('\n')
  })
