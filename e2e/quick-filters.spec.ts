import { expect, test, type Page } from '@playwright/test'

// Filters live in the address, and the router redraws a little after the address changes. Two changes made before
// that redraw must both survive. Every person in this file is fictional.
test.use({ actionTimeout: 15000 })

type Change = { label: string; value?: string }
/** Makes every change in one tick, before the page can redraw. Without a value the control is clicked. */
async function together(page: Page, changes: Change[]) {
  await page.evaluate((changes) => {
    const controls = changes.map(({ label }) => {
      const named = [...document.querySelectorAll<HTMLElement>('main [aria-label], main button')].find((e) => (e.getAttribute('aria-label') ?? e.textContent?.trim()) === label)
      const wrapped = [...document.querySelectorAll('main label')].find((l) => l.firstChild?.textContent?.trim() === label || l.textContent?.trim() === label)
      const control = named ?? wrapped?.querySelector<HTMLElement>('input, select')
      if (!control) throw Error('No control labelled ' + label)
      return control
    })
    changes.forEach(({ value }, i) => {
      const control = controls[i] as HTMLInputElement | HTMLSelectElement
      if (value === undefined) return control.click()
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')!.set!.call(control, value)
      control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
    })
  }, changes)
}
const query = (page: Page) => Object.fromEntries(new URLSearchParams(page.url().split('?')[1] ?? ''))
const becomes = (page: Page, expected: Record<string, string>) => expect.poll(() => query(page)).toEqual(expected)

test('Life Admin collections keep a search, a filter and Archived changed together', async ({ page }) => {
  await page.goto('./#/atlas/admin/documents?page=2')
  await expect(page.getByLabel('Search The Document Archive')).toBeVisible()
  await together(page, [{ label: 'Search The Document Archive', value: 'fictional' }, { label: 'Archived' }])
  await becomes(page, { q: 'fictional', archived: '1' })
  await expect(page.getByLabel('Search The Document Archive')).toHaveValue('fictional')
  await expect(page.getByLabel('Archived')).toBeChecked()
})

test('the Professional Chronicle and Career Wrapped keep both ends of a range', async ({ page }) => {
  await page.goto('./#/atlas/career/chronicle')
  await expect(page.getByLabel('Through')).toBeVisible()
  await together(page, [{ label: 'From', value: '2031-03-01' }, { label: 'Through', value: '2031-03-31' }])
  await becomes(page, { from: '2031-03-01', to: '2031-03-31' })
  await page.goto('./#/atlas/career/wrapped')
  await expect(page.getByLabel('Custom from')).toBeVisible()
  await together(page, [{ label: 'Custom from', value: '2031-04-01' }, { label: 'to', value: '2031-04-30' }])
  await becomes(page, { from: '2031-04-01', to: '2031-04-30' })
})

test('the Financial Ledger does not bring back a type that was just cleared', async ({ page }) => {
  await page.goto('./#/atlas/money/ledger?type=Expense')
  await expect(page.getByLabel('Show voided')).toBeVisible()
  await together(page, [{ label: 'Type', value: '' }, { label: 'From', value: '2031-03-01' }, { label: 'Show voided' }])
  await becomes(page, { from: '2031-03-01', void: '1' })
})

test('the Concept Atlas keeps a search and a stage changed together', async ({ page }) => {
  await page.goto('./#/atlas/skills/concepts')
  await expect(page.getByLabel('Filter by mastery')).toBeVisible()
  await together(page, [{ label: 'Search concepts', value: 'light' }, { label: 'Filter by mastery', value: 'Learning' }])
  await becomes(page, { q: 'light', status: 'Learning' })
})

test('the Day Machine keeps a new day when the arrangement changes with it', async ({ page }) => {
  await page.goto('./#/atlas/calendar/day?date=2031-05-14')
  await expect(page.getByRole('button', { name: 'Compact', exact: true })).toBeVisible()
  await together(page, [{ label: 'Next day' }, { label: 'Timeline' }, { label: 'Compact' }])
  await becomes(page, { date: '2031-05-15', view: 'timeline', layout: 'compact' })
})

test('the Reunion Time Machine keeps two people chosen together', async ({ page }) => {
  const ids: string[] = []
  for (const name of ['Fictional Asha', 'Fictional Ravi']) {
    await page.goto('./#/atlas/circle/people/new')
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByRole('button', { name: 'Save person' }).first().click()
    await expect(page).toHaveURL(/people\/[^/]+\/edit/)
    ids.push(page.url().split('/people/')[1].split('/')[0])
  }
  await page.goto('./#/atlas/circle/reunion')
  await page.getByLabel('Find with').fill('fictional')
  await expect(page.locator('.ic-option')).toHaveCount(2)
  await together(page, [{ label: '＋ Fictional Asha' }, { label: '＋ Fictional Ravi' }, { label: 'From', value: '2031-03-01' }])
  await becomes(page, { people: ids.join(','), from: '2031-03-01' })
  await together(page, [{ label: 'Remove Fictional Asha' }, { label: 'Remove Fictional Ravi' }])
  await becomes(page, { from: '2031-03-01' })
})

test('a filter changed after Back or Forward starts from the address shown, and keeps parameters it does not own', async ({ page }) => {
  await page.goto('./#/atlas/money/ledger?type=Expense&kept=%E0%A4%95%20%26%20b')
  await expect(page.getByLabel('Show voided')).toBeVisible()
  await page.goto('./#/atlas/money/ledger?type=Income&kept=second')
  await expect(page.getByRole('combobox', { name: 'Type' })).toHaveValue('Income')
  await page.goBack()
  await together(page, [{ label: 'From', value: '2031-03-01' }, { label: 'Show voided' }])
  // The unrelated value holds an encoded space and ampersand, so reading the address must decode it once only.
  await becomes(page, { type: 'Expense', kept: 'क & b', from: '2031-03-01', void: '1' })
  await page.goto('./#/atlas/money/ledger?type=Income&kept=third')
  await expect(page.getByRole('combobox', { name: 'Type' })).toHaveValue('Income')
  await page.goBack()
  await page.goForward()
  await together(page, [{ label: 'Through', value: '2031-03-31' }])
  await becomes(page, { type: 'Income', kept: 'third', to: '2031-03-31' })
})
