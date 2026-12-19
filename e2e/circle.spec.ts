import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

// Every person, family, place, story and photograph in this file is fictional.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/circle'
const art = (name: string, info: { outputPath: (n: string) => string }) => (process.env.CIRCLE_ART ? 'docs/atlas/inner-circle/' + name + '.png' : info.outputPath(name + '.png'))
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.ic-main h1, .ic-doc h1, .ic-main [role=status]').first()).toBeVisible()
  await expect(page.locator('.ic-main h1, .ic-doc h1').first()).toBeVisible()
}
const saveButton = (page: Page, what: string) => page.getByRole('button', { name: 'Save ' + what }).first()
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional family arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}
async function addPerson(page: Page, name: string, fill: (page: Page) => Promise<void> = async () => {}) {
  await open(page, 'people/new')
  await page.getByLabel('Name', { exact: true }).fill(name)
  await fill(page)
  await saveButton(page, 'person').click()
  await saved(page)
  await expect(page).toHaveURL(/people\/[^/]+\/edit/)
  return page.url().split('/people/')[1].split('/')[0]
}
/** Writes fictional photographs into Memory Lane with real JPEG bytes. */
async function photos(page: Page, items: { id: string; date: string; caption: string; hue: number }[]) {
  await page.evaluate(async (items) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => { req.onsuccess = () => ok(req.result); req.onerror = () => fail(req.error) })
    for (const it of items) {
      const c = document.createElement('canvas'); c.width = 480; c.height = 320
      const g = c.getContext('2d')!
      g.fillStyle = 'hsl(' + it.hue + ' 45% 62%)'; g.fillRect(0, 0, 480, 320)
      g.fillStyle = 'hsl(' + it.hue + ' 40% 30%)'; g.beginPath(); g.arc(240, 190, 90, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#fff8ec'; g.font = '28px serif'; g.fillText(it.caption, 24, 48)
      const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', 0.8))
      const tx = db.transaction(['memories', 'pictures'], 'readwrite')
      const at = it.date + 'T10:00:00.000Z'
      tx.objectStore('memories').put({ id: it.id, created: at, updated: at, date: it.date, caption: it.caption, location: '', tags: [], kind: 'gallery', bytes: blob.size })
      tx.objectStore('pictures').put({ id: 'memory/' + it.id, image: blob, thumbnail: blob })
      await new Promise((ok, fail) => { tx.oncomplete = ok; tx.onerror = () => fail(tx.error) })
    }
    db.close()
  }, items)
}

test('people, groups, family relationships and Our Story through the real forms, also offline', async ({ page }, info) => {
  test.setTimeout(180000)
  await open(page)
  await expect(page.getByRole('heading', { name: 'The people in my life' })).toBeVisible()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'The people in my life' })).toBeVisible()

  await open(page, 'groups/new')
  await page.getByLabel('Group name').fill('Family')
  await saveButton(page, 'group').click()
  await saved(page)
  await open(page, 'groups/new')
  await page.getByLabel('Group name').fill('University friends')
  await saveButton(page, 'group').click()
  await saved(page)

  const asha = await addPerson(page, 'Fictional Asha Rao', async (p) => {
    await p.getByLabel('Nickname or what you call them').fill('Ashu')
    await p.getByLabel('Family', { exact: true }).check()
    await p.getByLabel('University friends').check()
    await p.getByLabel('Day', { exact: true }).fill('14')
    await p.getByLabel('Month', { exact: true }).selectOption('March')
    await p.getByLabel('Feature in the Living Room').check()
    await p.getByLabel('How we met').fill('Fictional first day of university.')
    await p.getByLabel('Private notes').fill('PRIVATE-NOTE-ASHA')
  })
  await page.reload()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Fictional Asha Rao')
  await expect(page.getByLabel('Day', { exact: true })).toHaveValue('14')
  await expect(page.getByLabel('Year (optional)')).toHaveValue('')
  await expect(page.getByLabel('University friends')).toBeChecked()
  // Archive and restore keep the person.
  await page.getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Restore from archive' })).toBeVisible()
  await open(page, 'people')
  await expect(page.getByRole('link', { name: /Fictional Asha Rao/ })).toHaveCount(0)
  await page.getByLabel('Show').selectOption('archived')
  await page.getByRole('link', { name: /Fictional Asha Rao/ }).click()
  await page.getByRole('link', { name: 'Edit details' }).click()
  await page.getByRole('button', { name: 'Restore from archive' }).click()
  await expect(page.getByRole('button', { name: 'Archive', exact: true })).toBeVisible()
  await expect(page.getByText('Earlier versions (2)')).toBeVisible()

  // Quick capture creates a second person; then a family relationship through the profile.
  await open(page)
  const capture = page.getByRole('form', { name: 'Quick capture' })
  await capture.getByLabel('What to keep').selectOption('people')
  await capture.getByLabel('Name').fill('Fictional Meera Rao')
  await capture.getByRole('button', { name: 'Keep' }).click()
  await expect(capture.getByRole('status')).toContainText('Kept')
  await expect(page.locator('.ic-mantel')).toContainText('Ashu')
  await open(page, 'people/' + asha)
  await expect(page.getByText('Birthday 14 March')).toBeVisible()
  await expect(page.getByText('PRIVATE-NOTE-ASHA')).toBeHidden()
  await page.getByText('Add a family relationship').click()
  await page.getByLabel('Relationship', { exact: true }).selectOption('Parent')
  await page.getByLabel('Direction').selectOption('by')
  await page.getByLabel('Find related person').fill('meera')
  await page.getByRole('button', { name: '＋ Fictional Meera Rao' }).click()
  await page.getByRole('button', { name: 'Add relationship' }).click()
  await expect(page.getByText('Relationship added.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Fictional Meera Rao is parent of Ashu' })).toBeVisible()
  // The inverse would make Asha her own ancestor's parent: refused with a clear message.
  await page.getByRole('link', { name: 'Fictional Meera Rao is parent of Ashu' }).click()
  await page.getByText('Add a family relationship').click()
  await page.getByLabel('Relationship', { exact: true }).selectOption('Parent')
  await page.getByLabel('Direction').selectOption('by')
  await page.getByLabel('Find related person').fill('asha')
  await page.getByRole('button', { name: '＋ Fictional Asha Rao (Ashu)' }).click()
  await page.getByRole('button', { name: 'Add relationship' }).click()
  await expect(page.getByRole('alert')).toContainText('other way round')
  await page.context().setOffline(false)

  // Our Story: link a Memory Lane photograph, make a book with it, and keep the source untouched.
  await photos(page, [{ id: 'fictional-beach', date: '2024-05-01', caption: 'Fictional beach day', hue: 200 }])
  await open(page, 'people/' + asha)
  await page.getByLabel('From world').selectOption({ label: 'Photograph' })
  await page.getByLabel('Find a shared experience').fill('beach')
  await page.getByRole('button', { name: '＋ Fictional beach day' }).click()
  await expect(page.getByText('Added to the shared story.')).toBeVisible()
  await page.reload()
  await expect(page.locator('.ic-timeline')).toContainText('Fictional beach day')
  await page.getByLabel('Select Fictional beach day').check()
  await page.getByRole('link', { name: 'Make a book of 1 selected' }).click()
  const book = page.getByRole('article', { name: 'Our Story' })
  await expect(book).toContainText('Fictional beach day')
  await expect(book.locator('img')).toBeVisible()
  expect(await book.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(480)
  await expect(book).not.toContainText('PRIVATE-NOTE-ASHA')
  await page.getByLabel(/Include private people/).check()
  await expect(book).toContainText('PRIVATE-NOTE-ASHA')
  await page.screenshot({ path: art('print-our-story', info), fullPage: true })
  await page.pdf({ path: info.outputPath('our-story.pdf'), format: 'A4' })

  // Deleting the person removes their links, never the photograph.
  await open(page, 'people/' + asha + '/edit')
  await page.getByRole('button', { name: 'Delete…' }).click()
  await page.getByRole('button', { name: /Confirm: delete this person/ }).click()
  await expect(page).toHaveURL(/circle\/people$/)
  expect(await page.evaluate(async () => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok) => { req.onsuccess = () => ok(req.result) })
    const get = (s: string, k: string) => new Promise((ok) => { const r = db.transaction(s).objectStore(s).get(k); r.onsuccess = () => ok(Boolean(r.result)) })
    const count = (s: string) => new Promise((ok) => { const r = db.transaction(s).objectStore(s).count(); r.onsuccess = () => ok(r.result) })
    return [await get('memories', 'fictional-beach'), await get('pictures', 'memory/fictional-beach'), await count('circleShared'), await count('circleBonds')]
  })).toEqual([true, true, 0, 0])
})

test('occasions, gratitude, heritage in Hindi, gifts and printable books', async ({ page }, info) => {
  test.setTimeout(180000)
  const nani = await addPerson(page, 'Fictional Nani', async (p) => {
    await p.getByLabel('Day', { exact: true }).fill('9')
    await p.getByLabel('Month', { exact: true }).selectOption('June')
  })
  await addPerson(page, 'Fictional Private Friend', async (p) => {
    await p.getByLabel('Day', { exact: true }).fill('10')
    await p.getByLabel('Month', { exact: true }).selectOption('June')
    await p.getByLabel('In Life Calendar').selectOption('Named')
    await p.getByLabel('Visibility').selectOption('Private')
  })
  await addPerson(page, 'Fictional Named Friend', async (p) => {
    await p.getByLabel('Day', { exact: true }).fill('11')
    await p.getByLabel('Month', { exact: true }).selectOption('June')
    await p.getByLabel('In Life Calendar').selectOption('Named')
  })

  // Heritage in Hindi, kept exactly and printed.
  const hindi = 'नानी गाँव में सुबह चार बजे उठती थीं और कुएँ से पानी लाती थीं।'
  await open(page, 'heritage/new?person=' + nani)
  await page.getByLabel('Kind').selectOption('Childhood memory')
  await page.getByLabel('Language').fill('Hindi')
  await page.getByLabel('Title', { exact: true }).fill('गाँव की सुबह')
  await page.getByLabel('The story').fill(hindi)
  await page.getByLabel('Era, in words').fill('Before the fictional dam was built')
  await page.getByLabel('Find told by').fill('nani')
  await page.getByRole('button', { name: '＋ Fictional Nani' }).click()
  await saveButton(page, 'heritage record').click()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('The story')).toHaveValue(hindi)
  await open(page, 'heritage/new')
  await page.getByLabel('Kind').selectOption('Recipe')
  await page.getByLabel('Title', { exact: true }).fill('Fictional secret recipe')
  await page.getByLabel(/Private \(left out/).check()
  await saveButton(page, 'heritage record').click()
  await saved(page)
  await open(page, 'heritage')
  await page.getByLabel('Search The Heritage Archive').fill('गाँव')
  await expect(page.locator('.ic-list li')).toHaveCount(1)
  await page.getByRole('link', { name: 'Make a Family Heritage Book' }).click()
  const heritage = page.getByRole('article', { name: 'Family Heritage Book' })
  await expect(heritage).toContainText(hindi)
  await expect(heritage).toContainText('Told by Fictional Nani')
  await expect(heritage).not.toContainText('Fictional secret recipe')
  await page.screenshot({ path: art('print-heritage-book', info), fullPage: true })
  await page.pdf({ path: info.outputPath('heritage-book.pdf'), format: 'A4' })

  // Gratitude, persisted after reload, printed as a book.
  await open(page, 'gratitude/new?person=' + nani)
  await page.getByLabel('What I am grateful for').fill('Fictional tuition fees she quietly paid')
  await page.getByLabel('When (optional)').fill('2019')
  await page.getByLabel('Why it mattered').fill('I understood it years later.')
  await page.getByLabel('Reflection').fill('PRIVATE-GRATITUDE')
  await saveButton(page, 'gratitude entry').click()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('When (optional)')).toHaveValue('2019')
  await page.goto(route + '/print/gratitude')
  const gratitude = page.getByRole('article', { name: 'Gratitude Book' })
  await expect(gratitude).toContainText('Fictional tuition fees she quietly paid')
  await expect(gratitude).not.toContainText('PRIVATE-GRATITUDE')

  // An occasion with a planned and a celebrated year; a gift idea that is not spending.
  await open(page, 'occasions/new?person=' + nani)
  await page.getByLabel('Occasion', { exact: true }).fill('Fictional family reunion day')
  await page.getByLabel('Kind').selectOption('Family celebration')
  await page.getByLabel('Day', { exact: true }).fill('12')
  await page.getByLabel('Month', { exact: true }).selectOption('June')
  await page.getByRole('button', { name: '＋ Plan or record a celebration' }).click()
  await saveButton(page, 'occasion').click()
  await saved(page)
  await open(page, 'gifts/new?person=' + nani)
  await page.getByRole('textbox', { name: 'Gift idea' }).fill('Fictional handwritten recipe book')
  await page.getByLabel('Kind of gift').selectOption('Handmade')
  await page.getByLabel('Estimated budget (optional)').fill('500')
  await saveButton(page, 'gift idea').click()
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('Estimated budget (optional)')).toHaveValue('500')
  await open(page, 'intentions/new?person=' + nani)
  await page.getByLabel('What I hope to do').fill('Record her stories in her own words')
  await expect(page.getByLabel(/explicitly agreed/)).not.toBeChecked()
  await saveButton(page, 'intention').click()
  await saved(page)

  // Life Calendar and the Day Machine show generic labels; names only where chosen and not private.
  for (const [date, label, hidden] of [['2026-06-09', 'Birthday', 'Fictional Nani'], ['2026-06-10', 'Birthday', 'Fictional Private Friend'], ['2026-06-12', 'Family celebration', 'Fictional family reunion day']]) {
    await page.goto('./#/atlas/calendar/day?date=' + date)
    await expect(page.locator('main, body').first()).toContainText(label)
    await expect(page.locator('body')).not.toContainText(hidden)
  }
  await page.goto('./#/atlas/calendar/day?date=2026-06-11')
  await expect(page.locator('body')).toContainText('Birthday · Fictional Named Friend')
  await open(page, 'occasions')
  await expect(page.locator('.ic-almanac')).toContainText('Fictional family reunion day')
  await open(page, 'people/' + nani)
  await expect(page.locator('.ic-timeline')).toContainText('गाँव की सुबह')
  await expect(page.locator('.ic-timeline')).toContainText('Fictional tuition fees she quietly paid')
})

test('Data Studio people import persists, reviews duplicates and undoes', async ({ page }) => {
  test.setTimeout(120000)
  await addPerson(page, 'Fictional Rohan Mehta')
  await page.goto('./#/settings/studio?dataset=circlePeople')
  await page.getByLabel('Paste CSV').fill('displayName,preferredName,birthMonth,birthDay,interests\nFictional Rohan Mehta,,,,\nFictional Zoya Khan,Zo,6,9,poetry|cricket\nFictional Kabir Das,,11,2,')
  await page.getByRole('button', { name: 'Map columns' }).click()
  await page.getByRole('button', { name: 'Preview records' }).click()
  await expect(page.locator('text=Possible duplicate >> visible=true').first()).toBeVisible()
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: /Confirm import \(2\)/ }).click()
  await expect(page.getByText('Imported 2 records.', { exact: false })).toBeVisible()
  await open(page, 'people')
  await page.reload()
  await expect(page.getByRole('link', { name: /Fictional Zoya Khan/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Fictional Rohan Mehta/ })).toHaveCount(1)
  await page.getByRole('link', { name: /Fictional Zoya Khan/ }).click()
  await expect(page.getByText('Birthday 9 June')).toBeVisible()
  await expect(page.getByText('poetry · cricket')).toBeVisible()
  await page.goto('./#/settings/studio?dataset=circlePeople')
  await page.getByRole('button', { name: 'Undo' }).first().click()
  await expect(page.getByText('Batch undone.')).toBeVisible()
  await open(page, 'people')
  await page.reload()
  await expect(page.getByRole('link', { name: /Fictional Zoya Khan/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Fictional Rohan Mehta/ })).toBeVisible()
})

test('demo isolation, Home and search privacy, and backup restore', async ({ page, browser }, info) => {
  test.setTimeout(150000)
  await onboard(page)
  await addPerson(page, 'Fictional Confidential Cousin', async (p) => { await p.getByLabel('Feature in the Living Room').check() })
  await page.goto('./#/atlas')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Fictional Confidential Cousin')
  await page.goto('./#/atlas/modules')
  await expect(page.getByRole('link', { name: /Inner Circle/ }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Fictional Confidential Cousin')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog')
  if (await search.isVisible()) {
    await search.getByRole('combobox').or(search.getByRole('textbox')).first().fill('Confidential')
    await expect(search).not.toContainText('Fictional Confidential Cousin')
    await page.keyboard.press('Escape')
  }

  await page.evaluate(() => localStorage.setItem('winter-arc-demo', '1'))
  await page.reload()
  await open(page)
  await expect(page.locator('.ic-demo')).toHaveText('Demo workspace')
  await expect(page.getByText('Fictional Confidential Cousin')).toHaveCount(0)
  await page.evaluate(() => localStorage.removeItem('winter-arc-demo'))
  await page.reload()
  await open(page)
  await expect(page.locator('.ic-mantel')).toContainText('Fictional Confidential Cousin')

  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = info.outputPath('fictional-circle.zip')
  await (await downloading).saveAs(path)
  const manifest = JSON.parse(strFromU8(unzipSync(await readFile(path))['manifest.json']))
  expect(manifest.version).toBe(23)
  expect(manifest.data.circlePeople.map((p: { displayName: string }) => p.displayName)).toEqual(['Fictional Confidential Cousin'])
  const fresh = await browser.newContext({ baseURL: page.url().split('#')[0] })
  try {
    const other = await fresh.newPage()
    await onboard(other)
    await other.goto('./#/settings')
    await other.getByLabel('Import backup').setInputFiles(path)
    const review = other.getByRole('dialog')
    await review.getByText('Replace all records', { exact: false }).click()
    await review.getByRole('button', { name: 'Confirm replace' }).click()
    await expect(other.locator('.toast')).toContainText('Backup restored')
    await open(other, 'people')
    await expect(other.getByRole('link', { name: /Fictional Confidential Cousin/ })).toBeVisible()
  } finally {
    await fresh.close()
  }
})

/** A complete, schema-valid fictional Inner Circle archive written straight to IndexedDB. */
async function seed(page: Page, scale: { people: number; shared: number; occasions: number; gratitude: number; heritage: number; moments: number; pictures: number }) {
  await open(page)
  if (scale.pictures) await photos(page, Array.from({ length: scale.pictures }, (_, i) => ({ id: 'm' + i, date: '2024-0' + ((i % 9) + 1) + '-1' + (i % 9), caption: 'Fictional memory ' + i, hue: (i * 47) % 360 })))
  return page.evaluate(async (scale) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => { req.onsuccess = () => ok(req.result); req.onerror = () => fail(req.error) })
    const at = '2025-01-01T09:00:00.000Z'
    const base = (id: string, i: number) => ({ id, created: at, updated: new Date(Date.parse(at) + i * 60000).toISOString(), history: [], archived: false })
    const pad = (n: number) => String(n).padStart(2, '0')
    const words = (...p: string[]) => [...new Set(p.join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 2))]
    const first = ['Asha', 'Kabir', 'Meera', 'Dev', 'Ira', 'Rohan', 'Zoya', 'Tara', 'Arjun', 'Nila', 'Vikram', 'Anaya']
    const last = ['Rao', 'Shah', 'Iyer', 'Khan', 'Das', 'Mehta', 'Nair', 'Bose']
    const groupNames = ['Family', 'University friends', 'School friends', 'Mentors', 'Colleagues', 'Neighbours', 'Music circle', 'Chosen family']
    const groups = groupNames.map((name, i) => ({ ...base('g' + i, i), name, description: '', order: i }))
    const people = Array.from({ length: scale.people }, (_, i) => {
      const displayName = 'Fictional ' + first[i % first.length] + ' ' + last[(i * 7) % last.length] + (i >= 96 ? ' ' + i : '')
      const featured = i < 6
      const m = (i % 12) + 1, d = (i % 28) + 1
      return { ...base('p' + i, i), displayName, preferredName: i % 5 === 0 ? first[i % first.length] : '', groups: ['g' + (i % 8), ...(i % 3 === 0 ? ['g' + ((i + 3) % 8)] : [])], self: i === 0, birthMonth: m, birthDay: d, birthMD: pad(m) + '-' + pad(d), ...(i % 4 === 0 ? { birthYear: 1950 + (i % 50) } : {}), location: 'Fictional City', metWhen: String(2000 + (i % 24)), metHow: 'Fictional meeting.', context: '', lessons: '', interests: ['music'], preferences: '', notes: 'Private fictional note.', visibility: i % 50 === 7 ? 'Private' : 'Normal', featured, deceased: i % 97 === 3, died: '', remember: false, birthdayCalendar: 'Generic', reminders: true, aliases: [], distinct: [], terms: [...words(displayName, 'Fictional City', 'music'), ...(featured ? ['__featured'] : [])] }
    })
    const bonds = people.slice(1, Math.min(scale.people, 1200)).map((p, i) => {
      const parent = 'p' + Math.floor(i / 3)
      return { ...base('b' + i, i), from: parent, to: p.id, kind: 'Parent', nature: i % 9 === 0 ? 'Adoptive' : '', label: '', certainty: i % 13 === 0 ? 'Uncertain' : 'Documented', start: '', end: '', notes: '', pair: 'Parent|' + parent + '|' + p.id }
    })
    const memories = Array.from({ length: Math.max(scale.shared / 5, 1) }, (_, i) => ({ id: 'mm' + i, created: at, updated: at, date: String(2000 + (i % 25)) + '-' + pad((i % 12) + 1) + '-' + pad((i % 27) + 1), caption: 'Fictional shared memory ' + i, location: '', tags: [], kind: 'gallery', bytes: 1000 }))
    const shared = Array.from({ length: scale.shared }, (_, i) => {
      // One person shares a long history, to exercise paging.
      const person = i % 5 === 0 && i < 2500 ? 'p0' : 'p' + (i % scale.people), target = 'mm' + Math.floor(i / 5)
      return { id: 's' + i, created: at, updated: new Date(Date.parse(at) + i * 1000).toISOString(), person, table: 'memories', target, date: memories[Math.floor(i / 5)].date, note: '', shared: '', key: person + '|memories|' + target }
    })
    // The first few people share the seeded photographs with real JPEG bytes.
    for (let i = 0; i < scale.pictures; i++) for (const p of ['p0', 'p1', 'p2']) shared.push({ id: 'sp' + i + p, created: at, updated: new Date(Date.parse(at) + (scale.shared + i) * 1000).toISOString(), person: p, table: 'memories', target: 'm' + i, date: '2024-0' + ((i % 9) + 1) + '-1' + (i % 9), note: '', shared: '', key: p + '|memories|m' + i })
    const kinds = ['Anniversary', 'Family celebration', 'Personal milestone', 'Remembrance', 'Reunion', 'Other']
    const occasions = Array.from({ length: scale.occasions }, (_, i) => ({ ...base('o' + i, i), title: 'Fictional occasion ' + i, kind: kinds[i % kinds.length], people: ['p' + (i % scale.people)], recurrence: 'Annual', month: (i % 12) + 1, day: (i % 28) + 1, md: pad((i % 12) + 1) + '-' + pad((i % 28) + 1), calendar: 'Generic', reminders: true, hidden: false, celebrations: [], notes: '', refs: [] }))
    const gratitude = Array.from({ length: scale.gratitude }, (_, i) => ({ ...base('t' + i, i), title: 'Fictional kindness ' + i, people: ['p' + (i % scale.people)], date: String(2005 + (i % 20)) + '-' + pad((i % 12) + 1), what: 'Fictional help.', why: 'It mattered.', reflection: '', refs: [] }))
    const hk = ['Family story', 'Oral history', 'Childhood memory', 'Tradition', 'Festival', 'Recipe', 'Ancestral place', 'Family object']
    const heritage = Array.from({ length: scale.heritage }, (_, i) => {
      const title = i % 4 === 0 ? 'गाँव की कहानी ' + i : 'Fictional family story ' + i
      return { ...base('h' + i, i), kind: hk[i % hk.length], title, body: i % 4 === 0 ? 'नानी की कहानी, काल्पनिक।' : 'A fictional story told at dinner.', language: i % 4 === 0 ? 'Hindi' : 'English', when: String(1940 + (i % 60)), era: '', place: 'Fictional village', people: ['p' + (i % scale.people)], storytellerName: '', recorded: '', source: '', reliability: i % 3 === 0 ? 'Uncertain account' : 'Remembered story', ingredients: [], method: '', private: i % 10 === 0, refs: [], terms: words(title, hk[i % hk.length], i % 4 === 0 ? 'Hindi' : 'English', 'Fictional village') }
    })
    const mk = ['First meeting', 'Shared chapter', 'Friendship milestone', 'Family occasion', 'Reunion', 'Meaningful conversation']
    const moments = Array.from({ length: scale.moments }, (_, i) => ({ ...base('mo' + i, i), kind: mk[i % mk.length], title: 'Fictional chapter ' + i, people: ['p' + (i % scale.people), 'p' + ((i + 1) % scale.people)], start: String(2000 + (i % 25)) + '-' + pad((i % 12) + 1), end: '', body: 'Fictional memory.', context: '', lesson: '', quotes: [], private: i % 11 === 0, refs: [], terms: words('Fictional chapter ' + i, mk[i % mk.length]) }))
    const put = (store: string, rows: object[]) => new Promise<void>((ok, fail) => {
      const tx = db.transaction(store, 'readwrite')
      for (const r of rows) tx.objectStore(store).put(r)
      tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error)
    })
    const t0 = performance.now()
    await put('circleGroups', groups); await put('circlePeople', people); await put('circleBonds', bonds); await put('memories', memories); await put('circleShared', shared)
    await put('circleOccasions', occasions); await put('circleGratitude', gratitude); await put('circleHeritage', heritage); await put('circleMoments', moments)
    db.close()
    return { seededMs: Math.round(performance.now() - t0), total: groups.length + people.length + bonds.length + shared.length + occasions.length + gratitude.length + heritage.length + moments.length }
  }, scale).then(async (r) => { await page.reload(); await expect(page.locator('.ic-main h1').first()).toBeVisible(); return r })
}

test('Living Room, Constellation and Compact on desktop and mobile, every room and print', async ({ page }, info) => {
  test.setTimeout(400000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message))
  await seed(page, { people: 40, shared: 200, occasions: 30, gratitude: 20, heritage: 16, moments: 30, pictures: 8 })
  await page.evaluate(async () => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok) => { req.onsuccess = () => ok(req.result) })
    const tx = db.transaction('circlePeople', 'readwrite')
    const store = tx.objectStore('circlePeople')
    for (let i = 0; i < 4; i++) { const r = store.get('p' + i); r.onsuccess = () => store.put({ ...r.result, photoId: 'm' + i }) }
    await new Promise((ok) => { tx.oncomplete = ok })
    db.close()
  })
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    // Pictures are read from IndexedDB after the first paint; wait until they settle.
    await page.waitForTimeout(600)
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every((i) => i.complete))
    const wide = await page.evaluate((w) => [...document.querySelectorAll('.ic *, .ic-doc *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.ic-nav')).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + (e.textContent ?? '').slice(0, 40)), width)
    expect(wide, name + ' overflows at ' + width).toEqual([])
    await page.screenshot({ fullPage: true, path: art(name + '-' + width, info) })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const [layout, cls] of [['Living Room', 'living'], ['Constellation', 'constellation'], ['Compact', 'compact']]) {
      await open(page)
      await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption(layout)
      await expect(page.locator('.ic.ic-dir-' + cls)).toBeVisible()
      await open(page)
      await expect(page.locator('[role=status]').filter({ hasText: 'Opening' })).toHaveCount(0)
      await shot(cls + '-home', width)
      await open(page, 'people')
      await shot(cls + '-people', width)
    }
    await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption('Living Room')
    for (const room of ['people/p0', 'people/p0/edit', 'constellation', 'tree?focus=p3', 'occasions', 'moments', 'moments/mo3', 'gratitude', 'gratitude/t2', 'heritage', 'heritage/h4', 'intentions/new', 'gifts/new', 'letters', 'reunion?people=p0,p1', 'wrapped?year=2024', 'groups', 'duplicates', 'occasions/o1']) {
      await open(page, room).catch((e) => { throw Error(room + ': ' + errors.join(' | ') + ' ' + String(e).slice(0, 200)) })
      await expect(page.locator('[role=alert]')).toHaveCount(0)
      await shot(room.replace(/[/?=,]/g, '-'), width)
    }
  }
  await page.setViewportSize({ width: 1280, height: 860 })
  for (const doc of ['tree?focus=p3', 'heritage', 'gratitude', 'album?people=p0,p1', 'wrapped?from=2024-01-01&to=2024-12-31', 'story/p0?items=' + encodeURIComponent('s:sp0p0,s:sp1p0,r:mo0,r:t0')]) {
    await page.goto(route + '/print/' + doc)
    await expect(page.locator('.ic-doc h1')).toBeVisible()
    await shot('print-' + doc.split('?')[0].replace('/', '-'), 1280)
  }
  expect(errors).toEqual([])
})

test('2,000-person fictional archive stays responsive', async ({ page }) => {
  test.setTimeout(600000)
  const out: Record<string, number> = {}
  Object.assign(out, await seed(page, { people: 2000, shared: 10000, occasions: 3000, gratitude: 3000, heritage: 3000, moments: 1500, pictures: 0 }))
  const time = async (label: string, run: () => Promise<unknown>) => { const t = Date.now(); await run(); out[label] = Date.now() - t }
  await time('livingRoomMs', async () => { await page.reload(); await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible(); await expect(page.locator('.ic-mantel li')).toHaveCount(6) })
  await time('peopleListMs', async () => { await open(page, 'people'); await expect(page.locator('.ic-people li')).toHaveCount(30) })
  await time('peopleSearchMs', async () => { await page.getByLabel('Search people').fill('zoya 1926'); await expect(page.locator('.ic-people li')).toHaveCount(1) })
  await time('broadSearchMs', async () => { await page.getByLabel('Search people').fill('music'); await expect(page.locator('.ic-people li')).toHaveCount(30) })
  await time('profileMs', async () => { await open(page, 'people/p7'); await expect(page.locator('.ic-timeline li').first()).toBeVisible() })
  await time('heavyProfileMs', async () => { await open(page, 'people/p0'); await expect(page.locator('.ic-timeline li').first()).toBeVisible() })
  await time('storyMoreMs', async () => { const n = await page.locator('.ic-timeline li').count(); await page.getByRole('button', { name: 'Show earlier shared experiences' }).click(); await expect(page.locator('.ic-timeline li')).not.toHaveCount(n) })
  await time('treeMs', async () => { await open(page, 'tree?focus=p40'); await expect(page.locator('.ic-tier').first()).toBeVisible() })
  await time('constellationMs', async () => { await open(page, 'constellation'); await expect(page.locator('.ic-constellation circle').first()).toBeVisible() })
  await time('occasionsMs', async () => { await open(page, 'occasions'); await expect(page.locator('.ic-almanac li').nth(5)).toBeVisible() })
  await time('occasionsMoreMs', async () => { const n = await page.locator('.ic-almanac li').count(); await page.getByRole('button', { name: 'Show later occasions' }).click(); await expect(page.locator('.ic-almanac li')).not.toHaveCount(n) })
  await time('heritageSearchMs', async () => { await open(page, 'heritage'); await page.getByLabel('Search The Heritage Archive').fill('गाँव'); await expect(page.locator('.ic-list li')).toHaveCount(30) })
  await time('wrappedMs', async () => { await open(page, 'wrapped?year=2024'); await expect(page.getByRole('heading', { name: /shared experiences/ })).toBeVisible() })
  await time('reunionMs', async () => { await open(page, 'reunion?people=p0,p1'); await expect(page.getByRole('heading', { name: /shared experiences/ })).toBeVisible() })
  await time('heritageBookMs', async () => { await page.goto(route + '/print/heritage'); await expect(page.locator('.ic-doc h3').first()).toBeVisible() })
  await time('treePrintMs', async () => { await page.goto(route + '/print/tree?focus=p0'); await expect(page.locator('.ic-doc h3').first()).toBeVisible() })
  await time('captureMs', async () => {
    await open(page)
    const capture = page.getByRole('form', { name: 'Quick capture' })
    await capture.getByLabel('In a few words').fill('Benchmark gratitude')
    await capture.getByRole('button', { name: 'Keep' }).click()
    await expect(capture.getByRole('status')).toContainText('Kept')
  })
  await time('importMs', async () => {
    await page.goto('./#/settings/studio?dataset=circlePeople')
    await page.getByLabel('Paste CSV').fill('displayName,birthMonth,birthDay\n' + Array.from({ length: 500 }, (_, i) => 'Fictional Import ' + i + ',' + ((i % 12) + 1) + ',' + ((i % 28) + 1)).join('\n'))
    await page.getByRole('button', { name: 'Map columns' }).click()
    await page.getByRole('button', { name: 'Preview records' }).click()
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: /Confirm import \(500\)/ }).click()
    await expect(page.getByText('Imported 500 records.', { exact: false })).toBeVisible()
  })
  await time('homeMs', async () => { await page.goto('./#/atlas'); await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible() })
  console.log('CIRCLE_BENCHMARK ' + JSON.stringify(out))
})
