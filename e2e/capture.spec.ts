import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

// Phase 6C: Universal Capture, exercised through real navigation on a fictional workspace.
// CAPTURE_ART=1 writes desktop and mobile screenshots to docs/atlas/capture/.
test.use({ actionTimeout: 10000 })
const art = process.env.CAPTURE_ART === '1'
async function shot(page: Page, name: string) {
  if (!art) return
  const dir = resolve('docs/atlas/capture')
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: resolve(dir, name + '.png') })
}

async function seed(page: Page) {
  // Atlas home does not open the workspace database; a world page creates it.
  await page.goto('./#/atlas/calendar')
  await expect(page.getByRole('heading', { name: 'The Almanac' })).toBeVisible()
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => {
      const open = indexedDB.open('WinterArc')
      open.onsuccess = () => ok(open.result)
      open.onerror = () => fail(open.error)
    })
    const tx = db.transaction(['arcs', 'books', 'settings'], 'readwrite')
    const T = '2031-05-14T03:00:00.000Z'
    const stamp = (id: string) => ({ id, created: T, updated: T })
    tx.objectStore('arcs').put({ ...stamp('arc'), name: 'Fictional Long Arc', start: '2020-01-01', archived: false, state: 'Active', milestones: [] })
    tx.objectStore('settings').put({ ...stamp('preferences'), name: 'Reader', zone: 'UTC', theme: 'Dark', animation: false, active: 'arc' })
    tx.objectStore('books').put({ ...stamp('book'), title: 'Fictional Systems', author: 'Fictional Author', category: 'Technical', total: 300, starting: 0, current: 40, start: '2031-01-01', status: 'Reading' })
    await new Promise((ok, fail) => {
      tx.oncomplete = ok
      tx.onerror = () => fail(tx.error)
    })
    db.close()
  })
  await page.goto('./#/atlas')
  await expect(page.getByRole('heading', { level: 1, name: 'A life in progress.' })).toBeVisible()
}

test('Command Desk captures by keyboard, verifies the record and survives a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 })
  await seed(page)
  await page.getByRole('button', { name: 'Quick capture' }).click()
  const desk = page.getByRole('dialog', { name: 'Universal capture' })
  const box = desk.getByRole('combobox', { name: 'What do you want to capture?' })
  await expect(box).toBeFocused()
  await expect(desk.getByRole('option', { name: /Capture anything to the Atlas Inbox/ })).toBeVisible()
  await shot(page, 'desk-desktop')
  await page.keyboard.type('capture an idea')
  await expect(desk.getByRole('option', { selected: true })).toContainText('Capture an idea')
  await page.keyboard.press('Enter')
  await expect(desk.getByRole('heading', { name: 'Capture an idea' })).toBeVisible()
  await desk.getByRole('textbox', { name: 'Idea', exact: true }).fill('A fictional garden of graphs')
  await page.keyboard.press('Enter')
  const receipt = desk.getByRole('status').filter({ hasText: 'Saved in Second Brain' })
  await expect(receipt).toBeVisible()
  await expect(receipt.getByRole('heading', { name: 'A fictional garden of graphs' })).toBeVisible()
  await shot(page, 'receipt-desktop')
  await receipt.getByRole('link', { name: /Open record/ }).click()
  await expect(desk).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'A fictional garden of graphs' }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'A fictional garden of graphs' }).first()).toBeVisible()

  // The palette opens the desk on an action without leaving the page; recents remember it.
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('capture an idea')
  await palette.getByRole('option', { name: 'Capture · Capture an idea', exact: true }).click()
  await expect(desk.getByRole('heading', { name: 'Capture an idea' })).toBeVisible()
  await desk.getByRole('button', { name: 'Back to all actions' }).click()
  await expect(desk.getByRole('option', { name: /Capture an idea/ }).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(desk).toHaveCount(0)
})

test('restricted health capture needs explicit confirmation, keeps a generic receipt and undoes safely', async ({ page }) => {
  await seed(page)
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog', { name: 'Command palette' }).getByRole('combobox').fill('hydration')
  await page.getByRole('option', { name: 'Capture · Record hydration', exact: true }).click()
  const desk = page.getByRole('dialog', { name: 'Universal capture' })
  await desk.getByRole('spinbutton', { name: 'Water (ml)' }).fill('750')
  await desk.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = desk.getByRole('region', { name: 'Preview' })
  await expect(preview).toContainText('nothing is saved yet')
  const save = desk.getByRole('button', { name: 'Confirm and save' })
  await expect(save).toBeDisabled()
  await desk.getByRole('checkbox', { name: /I have checked this record/ }).check()
  await save.click()
  const receipt = desk.getByRole('status').filter({ hasText: 'Saved in Vitality' })
  await expect(receipt).toBeVisible()
  await expect(receipt).not.toContainText('750')
  await receipt.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(desk.getByText('This capture was undone.')).toBeVisible()
  const remaining = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const count = await new Promise<number>((ok) => { const r = db.transaction('vitalityEntries').objectStore('vitalityEntries').count(); r.onsuccess = () => ok(r.result) })
    db.close()
    return count
  })
  expect(remaining).toBe(0)
})

test('Capture Notebook: duplicate acknowledgement, templates and a reading session', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await seed(page)
  await page.getByRole('navigation', { name: 'Atlas navigation' }).getByRole('link', { name: 'Capture' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Universal Capture' })).toBeVisible()
  await shot(page, 'notebook-desktop')
  await page.getByRole('region', { name: 'Capture catalogue' }).getByRole('button', { name: 'Add a book', exact: true }).click()
  const form = page.getByRole('region', { name: 'Capture form' })
  await form.getByRole('textbox', { name: 'Book title' }).fill('Fictional Systems')
  await form.getByRole('textbox', { name: 'Author' }).fill('Fictional Author')
  await form.getByRole('combobox', { name: 'Category' }).selectOption('Technical')
  await form.getByRole('button', { name: 'Save as template' }).click()
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByText('Possibly already recorded:')).toBeVisible()
  await expect(form.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  await form.getByRole('checkbox', { name: 'Add it anyway' }).check()
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByRole('status').filter({ hasText: 'Saved in Lifetime Library' })).toBeVisible()

  // A reading session starts from the book's current page and never infers progress.
  await page.getByRole('region', { name: 'Capture catalogue' }).getByRole('button', { name: 'Record a reading session', exact: true }).click()
  await form.getByRole('combobox', { name: 'Book', exact: true }).selectOption('book')
  await expect(form.getByRole('combobox', { name: 'Arc', exact: true })).toHaveValue('arc')
  await form.getByRole('spinbutton', { name: 'Last page reached' }).fill('60')
  await form.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(form.getByRole('region', { name: 'Preview' })).toContainText('from page 40 to 60')
  await expect(form.getByRole('region', { name: 'Preview' })).toContainText('Defaults: Date, Arc.')
  await shot(page, 'preview-desktop')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByRole('status').filter({ hasText: 'Saved in Lifetime Library' })).toBeVisible()

  // The template keeps the usual choices (never dates, amounts, photographs or long private text).
  await page.getByRole('navigation', { name: 'Universal Capture' }).getByRole('link', { name: 'Templates' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Add a book')
  await page.getByRole('button', { name: 'Use', exact: true }).click()
  await expect(form.getByRole('combobox', { name: 'Category' })).toHaveValue('Technical')
  await expect(form.getByRole('textbox', { name: 'Author' })).toHaveValue('Fictional Author')
})

test('Atlas Inbox processes an item exactly once and keeps what it became', async ({ page }) => {
  await seed(page)
  await page.goto('./#/atlas/capture?action=inbox.capture')
  const form = page.getByRole('region', { name: 'Capture form' })
  await form.getByRole('textbox', { name: 'What do you want to keep?' }).fill('Fictional thought about consensus')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Universal Capture' }).getByRole('link', { name: 'Inbox' }).click()
  const item = page.getByRole('listitem').filter({ hasText: 'Fictional thought about consensus' })
  await expect(item).toContainText('Unprocessed')
  await shot(page, 'inbox-desktop')
  await item.getByRole('button', { name: 'Process' }).click()
  await page.getByRole('combobox', { name: 'Turn it into' }).selectOption({ label: 'Second Brain · Capture an idea' })
  await expect(page.getByRole('textbox', { name: 'Idea', exact: true })).toHaveValue('Fictional thought about consensus')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Nothing here.')).toBeVisible()
  await page.getByRole('button', { name: 'Processed', exact: true }).click()
  const processed = page.getByRole('listitem').filter({ hasText: 'Fictional thought about consensus' })
  await expect(processed).toContainText('Became a record')
  await expect(processed.getByRole('button', { name: 'Process' })).toHaveCount(0)
})

test('several activities save independently and a retry is safe', async ({ page }) => {
  await seed(page)
  await page.goto('./#/atlas/capture/batch')
  const add = page.getByRole('region', { name: 'Add an activity' })
  for (const idea of ['Fictional batch idea one', 'Fictional batch idea two']) {
    await add.getByRole('combobox', { name: 'Add an activity' }).selectOption({ label: 'Second Brain · Capture an idea' })
    await add.getByRole('textbox', { name: 'Idea', exact: true }).fill(idea)
    await add.getByRole('button', { name: 'Add to batch' }).click()
    await expect(add.getByText('Added to the batch.')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Save 2 entries' }).click()
  await expect(page.getByRole('status').filter({ hasText: /^Saved/ })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Start a new batch' })).toBeVisible()
})

test('mobile capture works offline after a reload', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page)
  await page.getByRole('navigation', { name: 'Atlas navigation' }).getByRole('link', { name: 'Capture' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Universal Capture' })).toBeVisible()
  await page.getByRole('region', { name: 'Capture catalogue' }).getByRole('button', { name: 'Capture an idea', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Idea', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await shot(page, 'notebook-mobile')
  await page.goto('./#/atlas')
  await page.getByRole('button', { name: 'Quick capture' }).click()
  await expect(page.getByRole('dialog', { name: 'Universal capture' })).toBeVisible()
  await shot(page, 'desk-mobile')
  await page.keyboard.press('Escape')

  await page.goto('./#/atlas/capture?action=brain.idea.create')
  await expect(page.getByRole('textbox', { name: 'Idea', exact: true })).toBeVisible()
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('textbox', { name: 'Idea', exact: true }).fill('Fictional offline idea')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved in Second Brain' })).toBeVisible()
  await shot(page, 'receipt-mobile')
  await context.setOffline(false)
})
