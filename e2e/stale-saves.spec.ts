import { expect, test, type Page } from '@playwright/test'

// Saved records, not filters: a screen that was opened earlier must not write back what it read then.
// Everything here is fictional.
test.use({ actionTimeout: 10000 })

const rows = (page: Page, store: string) =>
  page.evaluate(async (store) => {
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result) })
    const all = await new Promise<Record<string, unknown>[]>((ok) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result) })
    db.close()
    return all
  }, store)
async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}

test('saving an arc form cannot erase a milestone captured while it was open', async ({ page }) => {
  await onboard(page)
  const [arc] = await rows(page, 'arcs')
  await page.goto('./#/atlas/arcs/arc/' + arc.id + '?edit=1')
  await page.getByLabel('Arc name').fill('Renamed arc')
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('arc milestone')
  await palette.getByRole('option', { name: /Mark an arc milestone/ }).first().click()
  const desk = page.getByRole('dialog', { name: 'Universal capture' })
  await desk.getByRole('textbox', { name: 'Milestone' }).fill('First fictional talk')
  const submit = desk.locator('button[type=submit]')
  await submit.click()
  await expect(desk.getByRole('region', { name: 'Preview' })).toContainText('First fictional talk')
  await submit.click()
  await expect(desk.getByRole('status').filter({ hasText: 'Saved in Arc Hall' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(desk).toHaveCount(0)
  // The form is still open, with what was typed.
  await expect(page.getByLabel('Arc name')).toHaveValue('Renamed arc')
  await page.getByRole('button', { name: 'Save arc' }).click()
  await expect(page.getByRole('alert')).toContainText('changed after you opened it')
  expect((await rows(page, 'arcs'))[0]).toMatchObject({ name: 'Fictional arc', milestones: [{ title: 'First fictional talk' }] })
  // Reopened, the same edit keeps the milestone.
  await page.reload()
  await page.getByLabel('Arc name').fill('Renamed arc')
  await page.getByRole('button', { name: 'Save arc' }).click()
  await expect(page.getByRole('heading', { name: 'Renamed arc' })).toBeVisible()
  expect((await rows(page, 'arcs'))[0]).toMatchObject({ name: 'Renamed arc', milestones: [{ title: 'First fictional talk' }] })
})

test('two resurfacing choices made together are both kept', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/atlas/calendar/on-this-day')
  await page.getByText('Resurfacing categories').click()
  await expect(page.getByRole('checkbox', { name: 'Cinema' })).toBeVisible()
  await page.evaluate(() => {
    for (const name of ['Cinema', 'Vitality']) [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === name)!.querySelector('input')!.click()
  })
  await expect(page.getByRole('checkbox', { name: 'Vitality' })).not.toBeChecked()
  await expect.poll(async () => (await rows(page, 'settings'))[0].calendarHidden).toEqual(['Cinema', 'Vitality'])
  await expect(page.getByRole('checkbox', { name: 'Cinema' })).not.toBeChecked()
})
