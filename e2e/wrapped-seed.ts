import { expect, type Page } from '@playwright/test'
import { put } from './editorial-seed'

/**
 * A fictional year, 2031, seen from 3 January 2032. Every person, place, title and picture is invented, and the
 * photographs are painted here with noise.
 *
 * Full: a photograph in ten months (not March or September), twelve landmarks, and the counts in `made` below.
 * Sparse: two photographs (April and November), two landmarks, two books, one title and one project.
 */
export const wrapped = './#/atlas/wrapped'
const T = '2032-01-02T06:00:00.000Z'
type Row = [string, Record<string, unknown>]
const stamp = (id: string) => ({ id, created: T, updated: T })
const life = (id: string, title: string, start: string, extra = {}): Row => ['lifeEntries', { ...stamp(id), kind: 'Milestone', title, start, beginDay: start.padEnd(10, '-01'), body: '', chapters: [], refs: [], tags: [], favorite: false, featured: false, first: false, order: 0, ongoing: false, ...extra }]
const dream = (id: string, title: string, completed: string): Row => ['dreams', { ...stamp(id), title, why: '', description: '', status: 'Fulfilled', completed, actual: '', reflection: '', category: '', tags: '', currency: 'INR', steps: '', links: '', selected: false, small: false, loved: false, first: false, wish: false, refs: [], history: [] }]
const day = (n: number) => new Date(Date.UTC(2031, 0, 1 + n)).toISOString().slice(0, 10)

/** What each chapter must draw one of. Counted here by hand, not read from the page. */
export const made = { full: { books: 26, stars: 19, joined: 12, films: 17, works: 5, visits: 7, pins: 6 }, sparse: { books: 2, stars: 0, joined: 0, films: 1, works: 1, visits: 0, pins: 0 } }
const shelf: [title: string, author: string, pages: number, done: string][] = [
  ['The Salt Cartographer', 'Ines Vardy', 412, '2031-01-09'], ['Small Engines', 'Tomas Reuel', 208, '2031-01-27'], ['दूर की खिड़की', 'मीरा साहनी', 176, '2031-02-11'], ['A Grammar of Rain', 'Odile Marsh', 331, '2031-02-25'],
  ['Letters to a Lighthouse', 'P. K. Anand', 148, '2031-03-12'], ['The Second Harbour', 'Ines Vardy', 520, '2031-03-30'], ['On Keeping Bees Badly', 'Harriet Low', 0, '2031-04-08'], ['Nine Quiet Proofs', 'L. Okafor', 264, '2031-04-19'],
  ['The Long Field', 'Sefa Moon', 388, '2031-05-04'], ['Iron and Marigold', 'R. Dhillon', 455, '2031-05-22'], ['What the Tide Returned and Other Short Histories of a Coast Nobody Finished Mapping', 'Ellis Rowan', 690, '2031-06-07'], ['Tea With Strangers', 'Noor Elias', 192, '2031-06-18'],
  ['Paper Weather', 'J. Finch', 233, '2031-07-02'], ['The Clockmaker of Ooty', 'Vasu Iyer', 301, '2031-07-15'], ['Borrowed Rooms', 'Mina Holt', 274, '2031-07-29'], ['A Short Guide to Getting Lost', 'Ellis Rowan', 120, '2031-08-05'],
  ['Northern Lights, Southern Roads', 'Kaveh Dane', 366, '2031-08-20'], ['The Carpenter’s Arithmetic', 'L. Okafor', 0, '2031-09-03'], ['आख़िरी बस', 'मीरा साहनी', 152, '2031-09-16'], ['Glass Orchard', 'Sefa Moon', 298, '2031-10-01'],
  ['Every Other Sunday', 'Harriet Low', 245, '2031-10-14'], ['The Weight of Small Things', 'Noor Elias', 418, '2031-10-30'], ['Winter Ferry', 'Tomas Reuel', 187, '2031-11-12'], ['Maps for the Blind River', 'Ines Vardy', 561, '2031-11-25'],
  ['Slow Fires', 'R. Dhillon', 340, '2031-12-09'], ['The Last Page First', 'J. Finch', 99, '2031-12-27'],
]
/** Name, domain, sessions, and the concepts it builds on. */
const ideas: [string, string, number, string[]][] = [
  ['Consensus', 'Computing', 31, ['Clocks', 'Replication']], ['Clocks', 'Computing', 9, []], ['Replication', 'Computing', 14, ['Clocks']], ['Hashing', 'Computing', 6, []], ['Load balancing', 'Computing', 4, ['Hashing']], ['Caching', 'Computing', 11, ['Hashing']],
  ['Eigenvectors', 'Mathematics', 12, ['Vector spaces']], ['Vector spaces', 'Mathematics', 7, []], ['Markov chains', 'Mathematics', 5, ['Eigenvectors']], ['Bayes', 'Mathematics', 16, []], ['Entropy', 'Mathematics', 3, ['Bayes']],
  ['Raag Yaman', 'Music', 22, ['Alaap']], ['Alaap', 'Music', 8, []], ['Teentaal', 'Music', 13, []], ['Tihai', 'Music', 2, ['Teentaal']],
  ['उर्दू लिपि', 'Languages', 10, []], ['Nastaliq', 'Languages', 4, ['उर्दू लिपि']], ['Contour lines', 'Drawing', 6, []], ['Perspective', 'Drawing', 9, ['Contour lines']],
]
const screenings: [title: string, type: string, date: string, times: number, loved: boolean][] = [
  ['The Last Signal', 'Movie', '2031-01-04', 2, true], ['Northbound', 'Movie', '2031-01-18', 1, false], ['Salt and Smoke', 'Movie', '2031-02-02', 1, false], ['चाय और बारिश', 'Movie', '2031-02-21', 1, true], ['The Understudy', 'TV series', '2031-03-06', 9, false],
  ['A Field of Antennas', 'Documentary', '2031-03-28', 1, false], ['Paper Moons Over Marine Drive', 'Movie', '2031-04-12', 1, false], ['Kites', 'Short film', '2031-05-01', 1, false], ['The Cartographer’s Daughter', 'Movie', '2031-05-25', 1, true], ['Low Tide Express', 'Movie', '2031-06-20', 1, false],
  ['Nine Rooms', 'TV series', '2031-07-04', 12, false], ['Monsoon Mathematics', 'Documentary', '2031-07-26', 1, false], ['Ghost Platform', 'Movie', '2031-08-17', 1, false], ['Orbit', 'Anime', '2031-09-05', 6, false], ['The Quiet Auction', 'Movie', '2031-10-10', 1, false], ['Second Snow', 'Movie', '2031-11-21', 1, false], ['Harbour Lights', 'Movie', '2031-12-26', 1, false],
]
const projects: [string, string, string][] = [['A folding desk from old doors', 'Woodwork', '2031-02-16'], ['Twelve linocuts of one tree', 'Printmaking', '2031-05-11'], ['Night radio, a small synthesiser', 'Electronics', '2031-07-20'], ['दादी की रसोई, एक किताब', 'Bookmaking', '2031-10-05'], ['The neem tree chair', 'Woodwork', '2031-12-14']]
const stops: [title: string, region: string, date: string, at: [number, number] | undefined][] = [
  ['Tirthan', 'Himachal', '2031-05-17', [31.64, 77.35]], ['Chopta', 'Uttarakhand', '2031-05-19', [30.49, 79.2]], ['Puri', 'Odisha', '2031-06-15', [19.81, 85.83]], ['Varkala', 'Kerala', '2031-08-24', [8.73, 76.72]],
  ['Fort Kochi', 'Kerala', '2031-08-26', [9.97, 76.24]], ['A village without a signboard', 'Kerala', '2031-08-27', undefined], ['बनारस', 'Uttar Pradesh', '2031-11-23', [25.32, 83.01]],
]
const finished = ([title, author, pages, completed]: (typeof shelf)[number], i: number): Row => ['books', { ...stamp('done' + i), title, author, category: 'Literature', ...(pages && { total: pages }), starting: 0, current: pages, start: completed.slice(0, 8) + '01', status: 'Completed', completed, rating: 4 }]
const project = ([title, category, end]: (typeof projects)[number], i: number): Row => ['creativeProjects', { ...stamp('p' + i), title, category, tags: [], entries: [], end, days: [end], status: 'Completed', selected: false }]
export const landmarks = { full: 12, sparse: 2 }
export const windows = { full: 10, sparse: 2 }
function rows(kind: 'full' | 'sparse'): Row[] {
  const out: Row[] = [['settings', { ...stamp('preferences'), name: 'Reader', zone: 'Asia/Kolkata', theme: 'Dark', animation: true }]]
  out.push(['books', { ...stamp('b1'), title: 'A Field Guide to Imagined Maps', author: 'Ellis Rowan', category: 'Literature', total: 4000, starting: 0, current: 0, start: '2030-12-01', status: 'Reading' }])
  const read = (d: string) => out.push(['reading', { ...stamp('r' + d), date: d, bookId: 'b1', from: 0, to: 20, pages: 20, minutes: 30, chapters: [] }])
  if (kind === 'sparse') {
    for (const n of [4, 5, 37, 38, 102, 103, 104, 160, 214, 251, 252, 300, 318, 340]) read(day(n))
    out.push(life('m1', 'Moved to the room with the neem tree', '2031-04-12'), life('m2', 'First frost on the terrace', '2031-12-06', { first: true }), finished(shelf[4], 4), finished(shelf[20], 20), project(projects[4], 4))
    out.push(['media', { ...stamp('f0'), title: 'Second Snow', type: 'Movie', status: 'Completed' }], ['watch', { ...stamp('w0'), mediaId: 'f0', date: '2031-11-21', outcome: 'completed', minutes: 100 }])
    for (const [i, d] of ['2031-02-08', '2031-06-01', '2031-06-29', '2031-10-19'].entries()) out.push(['vitalityEntries', { ...stamp('v' + i), kind: 'sport', date: d, title: i % 2 ? 'Swimming' : 'A hill walk', minutes: 70 }])
    return out
  }
  const wave = (n: number, a: number, b: number) => Math.sin(n / a + b) + Math.sin((n * 7919) % 97) * 0.9
  out.push(['arcs', { ...stamp('arc'), name: 'The Harbour Arc', start: '2031-01-10', end: '2031-04-20', state: 'Completed', archived: false, milestones: [{ id: 'm', date: '2031-02-27', title: 'Halfway across' }] }])
  out.push(...shelf.map(finished), ...projects.map(project))
  screenings.forEach(([title, type, date, times, loved], i) => {
    out.push(['media', { ...stamp('f' + i), title, type, status: 'Completed', ...(loved && { favorite: true }) }])
    for (let k = 0; k < times; k++) out.push(['watch', { ...stamp('w' + i + '-' + k), mediaId: 'f' + i, date: new Date(Date.parse(date) + k * 6 * 864e5).toISOString().slice(0, 10), outcome: k === times - 1 ? 'completed' : 'partial', minutes: 48 }])
  })
  const domains = [...new Set(ideas.map((x) => x[1]))], idea = (name: string) => 'k' + ideas.findIndex((x) => x[0] === name)
  domains.forEach((name, i) => out.push(['domains', { ...stamp('d' + i), name }]))
  ideas.forEach(([name, domain, times, needs], i) => {
    out.push(['skills', { ...stamp('k' + i), domainId: 'd' + domains.indexOf(domain), name, status: 'Understood', description: '', notes: '', evidence: '', prerequisites: needs.map(idea), books: [], chapters: [], sessions: [], resource: '' }])
    for (let k = 0; k < times; k++) out.push(['learning', { ...stamp('l' + i + '-' + k), skillId: 'k' + i, date: day((i * 37 + k * 11) % 365), status: 'Learning', kind: 'session', conceptIds: ['k' + i], minutes: 45 }])
  })
  out.push(['hobbies', { ...stamp('h1'), title: 'Woodwork', category: 'Making', tags: [], entries: [], status: 'Active' }])
  stops.forEach(([title, region, date, at], i) => out.push(['places', { ...stamp('pl' + i), title, category: 'Town', region, country: 'India', ...(at && { latitude: at[0], longitude: at[1] }), archived: false, status: 'Visited', tags: [], favorite: false, local: false, home: false }],
    ['journeys', { ...stamp('j' + i), title: 'A journey to ' + title, archived: false, status: 'Completed', start: date, end: date, stops: [{ id: 's', placeId: 'pl' + i, date }], days: [date], tags: [], favorite: false }]))
  for (let n = 0; n < 365; n++) {
    const d = day(n)
    if (wave(n, 21, 0) > -0.5) read(d)
    if (wave(n, 33, 2) > 0.4) out.push(['hobbySessions', { ...stamp('hs' + n), title: 'At the bench', hobbyId: 'h1', date: d, minutes: 60 }])
    if (wave(n, 45, 3) > 1) out.push(['attempts', { ...stamp('at' + n), problemId: 'pb1', date: d, outcome: 'Solved', minutes: 30 }])
    if (wave(n, 27, 5) > 0.9) out.push(['vitalityEntries', { ...stamp('v' + n), kind: 'sport', date: d, title: ['Badminton', 'Swimming', 'A hill walk'][n % 3], minutes: 50 }])
    if (wave(n, 50, 1) > 1.1) out.push(['activities', { ...stamp('a' + n), arcId: 'arc', date: d, title: 'A long walk', category: 'Other' }])
  }
  out.push(
    life('ch0', 'The hostel years', '2027-07', { kind: 'Chapter', end: '2031-05-30', endDay: '2031-05-30' }), life('ch1', 'A city by the water', '2031-06-14', { kind: 'Chapter', ongoing: true }),
    life('m1', 'First talk in a room full of strangers', '2031-03-19', { first: true }), life('m2', 'पहली कविता छपी', '2031-07-21'), life('m3', 'Cooked for eleven people', '2031-08-30'),
    life('m4', 'First swim past the second buoy', '2031-10-11', { first: true }), life('m5', 'Finished the blue notebook', '2031-11'),
    dream('dr1', 'See the snow line from a tent', '2031-05-18'), dream('dr2', 'Play one whole raag for my family', '2031-12-20'),
  )
  return out
}
/** Month, caption, kind of picture, whether a favourite, and upright or wide. */
const pictures: [string, string, string, boolean, boolean][] = [
  ['2031-01-12', 'Fog on the lower road', 'fog', false, false], ['2031-02-08', 'The tea stall, six in the morning', 'lamp', true, true], ['2031-04-12', 'Nets drying', 'sea', true, false], ['2031-05-18', 'Above the snow line', 'snow', true, true],
  ['2031-06-14', 'New window, old light', 'dusk', false, true], ['2031-07-06', 'First heavy rain', 'rain', true, true], ['2031-08-15', 'The hill behind the school', 'green', false, false], ['2031-10-11', 'Before the swim', 'sea', true, true],
  ['2031-11-23', 'Lamps on the ghat', 'lamp', true, false], ['2031-12-20', '', 'snow', false, true],
]
export async function seedYear(page: Page, kind: 'full' | 'sparse', at = '2032-01-03T06:00:00.000Z') {
  await page.clock.setFixedTime(new Date(at))
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible({ timeout: 30_000 })
  await put(page, rows(kind))
  await paint(page, pictures.filter(([d]) => kind === 'full' || d === '2031-04-12' || d === '2031-11-23'))
  await page.reload()
}
/** Paints landscapes with layered noise, haze, grain and a vignette, so that they behave like photographs. */
const paint = (page: Page, list: typeof pictures) => page.evaluate(async ({ list, T }) => {
  const hash = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v) }
  const noise = (x: number, y: number, s: number) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), mix = (m: number, n: number, t: number) => m + (n - m) * t; return mix(mix(hash(a, b, s), hash(a + 1, b, s), p), mix(hash(a, b + 1, s), hash(a + 1, b + 1, s), p), q) }
  const fbm = (x: number, y: number, s: number) => { let v = 0, g = 0.5; for (let i = 0; i < 5; i++) { v += g * noise(x, y, s + i); x *= 2.03; y *= 2.03; g *= 0.5 } return v }
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)))
  const looks: Record<string, { sky: [number[], number[]]; land: [number[], number[]]; sun?: number[] }> = {
    fog: { sky: [[190, 198, 200], [226, 222, 212]], land: [[176, 184, 184], [58, 70, 68]], sun: [250, 240, 214] }, snow: { sky: [[62, 106, 158], [204, 220, 230]], land: [[196, 212, 226], [70, 84, 104]] },
    sea: { sky: [[98, 142, 168], [246, 206, 156]], land: [[88, 124, 138], [24, 54, 66]], sun: [255, 236, 190] }, dusk: { sky: [[70, 66, 112], [240, 148, 98]], land: [[124, 84, 96], [30, 26, 40]], sun: [255, 200, 130] },
    rain: { sky: [[90, 102, 108], [160, 168, 166]], land: [[106, 124, 118], [26, 44, 42]] }, green: { sky: [[126, 172, 196], [232, 232, 208]], land: [[132, 162, 120], [34, 66, 38]], sun: [255, 246, 214] },
    lamp: { sky: [[14, 18, 34], [66, 44, 54]], land: [[60, 40, 44], [12, 12, 20]] },
  }
  const made = await Promise.all(list.map(async ([date, caption, kind, favorite, upright], n) => {
    const w = upright ? 720 : 960, h = upright ? 960 : 680, look = looks[kind], canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const c = canvas.getContext('2d')!, img = c.createImageData(w, h), horizon = h * (kind === 'sea' ? 0.5 : 0.42), sun = { x: w * (0.3 + hash(n, 1, 1) * 0.4), y: horizon * 0.7 }
    const layers = kind === 'sea' ? 1 : 5, crest = Array.from({ length: layers }, (_, k) => Array.from({ length: w }, (_, x) => horizon + (h * 0.13 * k) - (fbm((x / w) * (2.2 + k * 1.2) + k * 9, k, n + 3) - 0.45) * h * (kind === 'snow' ? 0.62 - k * 0.1 : 0.3)))
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let p = mix(look.sky[0], look.sky[1], (y / horizon) ** 1.4)
      p = mix(p, [255, 250, 242], Math.max(0, fbm((x / w) * 3, (y / h) * 8, n + 20) - 0.5) * 1.3)
      if (look.sun) p = mix(p, look.sun, Math.exp(-Math.hypot(x - sun.x, y - sun.y) / (w * 0.09)))
      if (kind === 'sea' && y > horizon) { const depth = (y - horizon) / (h - horizon); p = mix(look.land[0], look.land[1], depth * 1.2); const glint = fbm((x / w) * 26, (y / h) * (170 - depth * 100), n); p = mix(p, look.sky[1], Math.max(0, glint - 0.42) * 2.2 * (0.25 + Math.exp(-(((x - sun.x) / (w * (0.05 + depth * 0.14))) ** 2)))) }
      else for (let k = 0; k < layers; k++) if (kind !== 'sea' && y > crest[k][x]) { const t = layers === 1 ? 1 : k / (layers - 1), rough = fbm((x / w) * 24, (y / h) * 24, n + k); p = mix(mix(look.land[0], look.land[1], t), kind === 'snow' && k < 3 ? [244, 248, 252] : look.land[0], Math.max(0, rough - (kind === 'snow' ? 0.4 : 0.55)) * (kind === 'snow' ? 3 : 0.9)) }
      const edge = 1 - 0.34 * (((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2) * 2), grain = (hash(x, y, n) - 0.5) * 13
      for (let i = 0; i < 3; i++) img.data[(y * w + x) * 4 + i] = p[i] * edge + grain
      img.data[(y * w + x) * 4 + 3] = 255
    }
    c.putImageData(img, 0, 0)
    if (kind === 'lamp') for (let i = 0; i < 46; i++) { const x = hash(i, 2, n) * w, y = h * (0.4 + hash(i, 3, n) * 0.5), q = 5 + hash(i, 4, n) * 24 * (y / h), g = c.createRadialGradient(x, y, 0, x, y, q * 2); g.addColorStop(0, 'rgba(255,226,150,.95)'); g.addColorStop(0.35, 'rgba(244,156,66,.6)'); g.addColorStop(1, 'rgba(200,90,30,0)'); c.fillStyle = g; c.fillRect(x - q * 2, y - q * 2, q * 4, q * 4) }
    if (kind === 'rain') { c.strokeStyle = 'rgba(225,235,235,.32)'; for (let i = 0; i < 420; i++) { const x = hash(i, 5, n) * w, y = hash(i, 6, n) * h; c.lineWidth = 0.6 + hash(i, 7, n); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 18 + hash(i, 8, n) * 26); c.stroke() } }
    const blob = (from: HTMLCanvasElement) => new Promise<Blob>((ok) => from.toBlob((b) => ok(b!), 'image/jpeg', 0.88)), small = document.createElement('canvas'), f = 320 / Math.max(w, h)
    small.width = Math.round(w * f); small.height = Math.round(h * f)
    small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height)
    return { id: 'ph' + n, date, caption, favorite, image: await blob(canvas), thumbnail: await blob(small) }
  }))
  const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) }), tx = db.transaction(['memories', 'pictures'], 'readwrite')
  for (const { id, date, caption, favorite, image, thumbnail } of made) {
    tx.objectStore('memories').put({ id, created: T, updated: T, kind: 'gallery', date, caption, location: '', tags: [], bytes: image.size + thumbnail.size, ...(favorite && { favorite }) })
    tx.objectStore('pictures').put({ id: 'memory/' + id, image, thumbnail })
  }
  await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
  db.close()
}, { list, T })
