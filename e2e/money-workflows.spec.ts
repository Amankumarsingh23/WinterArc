import { expect, test, type Page } from '@playwright/test'

// MoneyOS acceptance workflows: real interactions, persisted records, reloads.
// Every account, figure, employer, insurer and note in this file is fictional.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/money'
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.mo-main h1').first()).toBeVisible()
}
const combo = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })

async function addAccount(page: Page, name: string, kind: string, opening: string, asOf: string) {
  await open(page, 'accounts/new')
  await page.getByLabel('Account name').fill(name)
  await combo(page, 'Kind').selectOption(kind)
  if (opening) {
    await page.getByLabel(/^(Balance|Amount owed)$/).fill(opening)
    await page.getByLabel('As of').fill(asOf)
  }
  await page.getByRole('button', { name: 'Add account' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}
async function expense(page: Page, date: string, payee: string, amount: string, account: string, category: string) {
  await open(page, 'ledger/new')
  await combo(page, 'Type').selectOption('Expense')
  await page.getByLabel('Effective date').fill(date)
  await page.getByLabel('Merchant or payee').fill(payee)
  await combo(page, 'Paid from').selectOption({ label: account + ' · INR' })
  await combo(page, 'Category 1').selectOption({ label: category })
  await page.getByLabel('Amount 1').fill(amount)
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()
}
/** Evidence screenshots for workflows corrected in the acceptance audit, written only when MONEY_ART=1. */
async function evidence(page: Page, name: string) {
  if (process.env.MONEY_ART === '1') await page.screenshot({ path: 'docs/atlas/money/audit-' + name + '.png', fullPage: true })
}
const stat = (page: Page, label: string) => page.locator('.mo-stat').filter({ hasText: label }).first()

test('budgets: create, edit, monthly and annual reporting, delete, with persistence', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '50,000', '2026-11-01')
  await expense(page, '2026-12-03', 'Fictional Grocer', '1,200', 'Fictional Savings', 'Groceries')
  await expense(page, '2026-11-12', 'Fictional Grocer', '800', 'Fictional Savings', 'Groceries')

  await open(page, 'plans')
  await page.getByLabel('Period').fill('2026-12')
  await page.getByRole('button', { name: 'Create a monthly budget' }).click()
  const editor = page.locator('form.mo-form')
  await editor.getByLabel('Planned').nth(1).fill('5,000')
  await page.getByRole('button', { name: 'Save budget' }).click()
  const row = page.locator('.mo-table tr').filter({ hasText: 'Groceries' }).first()
  await expect(row).toContainText('5,000')
  await expect(row).toContainText('1,200')
  await expect(row).toContainText('3,800')

  // Edit, then reload: the change is stored, not only shown.
  await page.getByRole('button', { name: 'Edit budget' }).click()
  await editor.getByLabel('Planned').nth(1).fill('6,000')
  await page.getByRole('button', { name: 'Save budget' }).click()
  // The save is asynchronous: wait for the stored row before reloading, or the reload can abandon the write.
  await expect(row).toContainText('4,800')
  await page.reload()
  await page.getByLabel('Period').fill('2026-12')
  await expect(page.locator('.mo-table tr').filter({ hasText: 'Groceries' }).first()).toContainText('4,800')

  // Annual view reports the whole calendar year of recorded spending against a yearly plan.
  await page.getByRole('button', { name: 'Annual view' }).click()
  await expect(page.getByLabel('Period')).toHaveValue('2026')
  await page.getByRole('button', { name: 'Create a yearly budget' }).click()
  await editor.getByLabel('Planned').nth(1).fill('60,000')
  await page.getByRole('button', { name: 'Save budget' }).click()
  const year = page.locator('.mo-table tr').filter({ hasText: 'Groceries' }).first()
  await expect(year).toContainText('2,000')
  await expect(year).toContainText('58,000')

  // Delete the monthly budget; the yearly one is untouched.
  await page.getByRole('button', { name: 'Monthly view' }).click()
  await page.getByLabel('Period').fill('2026-12')
  await page.getByRole('button', { name: 'Edit budget' }).click()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Delete budget' }).click()
  await expect(page.getByText('No budget for 2026-12.')).toBeVisible()
  await evidence(page, 'budget-deleted')
  await page.reload()
  await page.getByLabel('Period').fill('2026-12')
  await expect(page.getByText('No budget for 2026-12.')).toBeVisible()
  await page.getByLabel('Period').fill('2026')
  await expect(page.locator('.mo-table tr').filter({ hasText: 'Groceries' }).first()).toContainText('58,000')
})

test('recurring: create, confirm an occurrence, and refuse recording it twice', async ({ page }) => {
  test.setTimeout(120000)
  // Run on the first due date so the next occurrence is independent of the runner clock.
  await page.clock.setFixedTime(new Date('2026-12-20T08:00:00Z'))
  await addAccount(page, 'Fictional Savings', 'Savings account', '50,000', '2026-11-01')
  await open(page, 'plans')
  await page.getByRole('button', { name: '＋ Add schedule' }).click()
  await page.getByLabel('Title').fill('Fictional Streaming')
  await page.getByLabel('Expected amount').fill('499')
  await combo(page, 'Paid from').selectOption({ label: 'Fictional Savings · INR' })
  await page.getByLabel('First due').fill('2026-12-20')
  await page.getByRole('button', { name: 'Save schedule' }).click()
  const item = page.locator('.mo-list li').filter({ hasText: 'Fictional Streaming' })
  await expect(item).toContainText('next 2026-12-20')

  // Confirming records exactly what the schedule expected, on the expected date.
  await item.getByRole('link', { name: 'Record' }).click()
  const url = page.url()
  await expect(page.getByLabel('Effective date')).toHaveValue('2026-12-20')
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()
  await open(page, 'plans')
  await expect(page.locator('.mo-list li').filter({ hasText: 'Fictional Streaming' })).toContainText('next 2027-01-20')
  await open(page)
  await expect(stat(page, 'Expenses')).toContainText('499')

  // Revisiting the same confirmation link cannot record that occurrence a second time.
  await page.goto(url)
  await expect(page.getByLabel('Effective date')).toHaveValue('2026-12-20')
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByRole('alert')).toContainText('already recorded')
  await open(page)
  await expect(stat(page, 'Expenses')).toContainText('499.00')
  await page.reload()
  await expect(stat(page, 'Expenses')).not.toContainText('998')
})

test('goals: allocate, refuse double counting, warn after spending, release', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '1,00,000', '2026-11-01')
  async function goal(title: string, target: string) {
    await open(page, 'goals/new')
    await page.getByLabel('Goal', { exact: true }).fill(title)
    await page.getByLabel('Target amount').fill(target)
    await page.getByRole('button', { name: 'Save goal' }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  }
  async function allocate(amount: string, release = false) {
    await combo(page, 'From account').selectOption({ label: 'Fictional Savings · INR' })
    await page.locator('form').filter({ hasText: 'From account' }).getByLabel('Amount', { exact: true }).fill(amount)
    if (release) await page.getByLabel('Release instead of allocate').check()
    await page.getByRole('button', { name: release ? 'Release' : 'Allocate', exact: true }).click()
  }
  await goal('Fictional Emergency Fund', '80,000')
  await allocate('70,000')
  await expect(stat(page, 'Allocated')).toContainText('70,000')
  const first = page.url()

  await goal('Fictional Travel', '50,000')
  await allocate('40,000')
  // Only ₹30,000 of the balance is unallocated, so ₹40,000 would count rupees twice.
  await expect(page.getByRole('alert')).toContainText('Each rupee can fund only one goal')
  await allocate('30,000')
  await expect(stat(page, 'Allocated')).toContainText('30,000')
  await page.reload()
  await expect(stat(page, 'Allocated')).toContainText('30,000')

  // Spending later leaves the goals holding more than the account has: say so plainly.
  await expense(page, '2026-12-05', 'Fictional Repair', '20,000', 'Fictional Savings', 'Groceries')
  await open(page, 'goals')
  await expect(page.getByRole('alert')).toContainText('Release some of it so no rupee is counted twice')
  await evidence(page, 'goal-over-allocation')

  // Allocations never change net worth; releasing clears the warning.
  await page.goto(first)
  await allocate('20,000', true)
  await expect(stat(page, 'Allocated')).toContainText('50,000')
  await open(page, 'goals')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await open(page)
  await expect(stat(page, 'Net worth')).toContainText('80,000')
})

async function salaryPackage(page: Page, employer: string, from: string, ctc: string) {
  await open(page, 'salary')
  await page.getByRole('link', { name: '＋ Add package or offer' }).click()
  await page.getByRole('textbox', { name: 'Employer' }).fill(employer)
  await page.getByLabel('Effective from').fill(from)
  await page.getByLabel('Stated annual CTC').fill(ctc)
  await page.getByRole('button', { name: 'Save package' }).click()
  await expect(page.getByRole('heading', { name: employer }).first()).toBeVisible()
}

test('salary: packages over time, edits, and a linked receipt counted once as income', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '10,000', '2026-10-01')
  await salaryPackage(page, 'Fictional Labs', '2026-10-01', '12,00,000')
  // Correcting a package keeps one record; a raise is a new package from a later date.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Role (optional)').fill('Fictional Analyst')
  await page.getByRole('button', { name: 'Save package' }).click()
  await expect(page.locator('.mo-main')).toContainText('Fictional Analyst')
  await salaryPackage(page, 'Fictional Labs', '2026-12-01', '15,00,000')
  await open(page, 'salary')
  await expect(page.locator('.mo-main')).toContainText('2026-10-01')
  await expect(page.locator('.mo-main')).toContainText('15,00,000')

  // The actual salary receipt is ordinary income, linked to the package rather than duplicated by it.
  await open(page, 'ledger/new')
  await combo(page, 'Type').selectOption('Income')
  await page.getByLabel('Effective date').fill('2026-12-01')
  await page.getByLabel('Source').fill('Fictional Labs')
  await combo(page, 'Received into').selectOption({ label: 'Fictional Savings · INR' })
  await combo(page, 'Category 1').selectOption({ label: 'Salary' })
  await page.getByLabel('Amount 1').fill('1,00,000')
  await combo(page, 'Compensation package').selectOption({ label: 'Fictional Labs · from 2026-12-01' })
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()

  await open(page, 'salary')
  await expect(page.getByRole('link', { name: '2026-10 · Fictional Labs (offer)' })).toBeVisible()
  await page.getByRole('link', { name: '2026-12 · Fictional Labs (offer)' }).click()
  await expect(stat(page, 'Gross recorded')).toContainText('1,00,000')
  await expect(stat(page, 'Salary entries')).toContainText('1')
  await page.reload()
  await expect(stat(page, 'Gross recorded')).toContainText('1,00,000')
  // Treasury income for December is the receipt alone: the package's CTC is not income.
  await open(page)
  await expect(stat(page, 'Income')).toContainText('1,00,000')
  await expect(stat(page, 'Net worth')).toContainText('1,10,000')
})

test('valuations: documented values apply from their date in the Time Machine', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '1,00,000', '2026-10-01')
  await addAccount(page, 'Fictional Index Fund', 'Mutual funds', '', '')
  const fund = page.url()
  await page.getByLabel('Holding name').fill('Fictional Nifty Index')
  await page.getByRole('button', { name: 'Add holding' }).click()
  await expect(page.locator('.mo-main')).toContainText('Fictional Nifty Index')

  await open(page, 'ledger/new')
  await combo(page, 'Type').selectOption('Investment purchase')
  await page.getByLabel('Effective date').fill('2026-11-15')
  await combo(page, 'From').selectOption({ label: 'Fictional Savings · INR' })
  await combo(page, 'Investment account').selectOption({ label: 'Fictional Index Fund · INR' })
  await combo(page, 'Holding (optional)').selectOption({ label: 'Fictional Nifty Index' })
  await page.getByLabel('Units').fill('100')
  await page.getByLabel('Amount', { exact: true }).fill('50,000')
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()

  await page.goto(fund)
  await page.getByLabel('Valuation date').fill('2026-12-01')
  await page.getByLabel('Total value').fill('60,000')
  await page.getByLabel('Source').fill('Fictional statement')
  await page.getByRole('button', { name: 'Record valuation' }).click()
  await expect(page.locator('.mo-list li').filter({ hasText: '2026-12-01' })).toContainText('60,000')
  await page.reload()
  await expect(page.locator('.mo-list li').filter({ hasText: '2026-12-01' })).toContainText('60,000')

  // A purchase is a transfer of value, not spending; a later valuation is not applied retrospectively.
  await open(page, 'machine')
  const sheet = page.locator('.mo-sheet').first()
  await page.getByLabel('Visit').fill('2026-11-30')
  await expect(sheet.locator('.mo-net')).toContainText('1,00,000')
  await page.getByLabel('Visit').fill('2026-12-10')
  await expect(sheet.locator('.mo-net')).toContainText('1,10,000')
  await page.getByLabel('Compare with').fill('2026-11-30')
  await expect(page.locator('.mo-sheet')).toHaveCount(2)
  await open(page)
  await expect(stat(page, 'Net worth')).toContainText('1,10,000')
  await expect(stat(page, 'Available liquid funds')).toContainText('50,000')
})

test('reconciliation: compare without changing records, then post an explicit adjustment', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '50,000', '2026-11-01')
  const account = page.url()
  await page.getByLabel('Statement date').fill('2026-12-10')
  await page.getByLabel('Statement balance').fill('49,500')
  await page.getByRole('button', { name: 'Compare' }).click()
  await expect(page.getByRole('status')).toContainText('50,000')
  await expect(page.getByRole('status')).toContainText('500')
  await open(page)
  await expect(stat(page, 'Net worth')).toContainText('50,000')

  await page.goto(account)
  await page.getByLabel('Statement date').fill('2026-12-10')
  await page.getByLabel('Statement balance').fill('49,500')
  await page.getByLabel('Post an explicit balance adjustment for any difference').check()
  await page.getByRole('button', { name: 'Compare' }).click()
  await expect(page.getByRole('status')).toContainText('500')
  await page.reload()
  await expect(page.getByText(/Reconciliation history \(2\)/)).toBeVisible()
  await open(page)
  await expect(stat(page, 'Net worth')).toContainText('49,500')
  // The adjustment is a visible, categorised ledger entry, not a silent overwrite.
  await open(page, 'ledger')
  await expect(page.locator('.mo-main')).toContainText('Balance adjustment')
})

test('insurance policies and the Indian financial-year organizer persist', async ({ page }) => {
  test.setTimeout(120000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '10,000', '2026-03-01')
  // Salary either side of 1 April belongs to different financial years.
  for (const [date, amount] of [['2026-03-31', '40,000'], ['2026-04-01', '60,000']]) {
    await open(page, 'ledger/new')
    await combo(page, 'Type').selectOption('Income')
    await page.getByLabel('Effective date').fill(date)
    await combo(page, 'Received into').selectOption({ label: 'Fictional Savings · INR' })
    await combo(page, 'Category 1').selectOption({ label: 'Salary' })
    await page.getByLabel('Amount 1').fill(amount)
    await page.getByRole('button', { name: 'Save transaction' }).click()
    await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()
  }

  await open(page, 'tax')
  const fy = page.getByLabel('Financial year')
  await fy.fill('FY2025-26')
  await expect(page.getByText('2025-04-01 to 2026-03-31')).toBeVisible()
  await expect(stat(page, 'Salary recorded (gross)')).toContainText('40,000')
  await fy.fill('FY2026-27')
  await expect(stat(page, 'Salary recorded (gross)')).toContainText('60,000')
  await fy.fill('2026')
  await expect(page.getByRole('alert')).toContainText('FY2027-28')
  await fy.fill('FY2026-27')

  const notes = page.getByLabel('Regime or notes for this year (your own words)')
  await notes.fill('Fictional note: compared both regimes with my adviser.')
  await notes.blur()
  await page.getByLabel('Collect interest certificates').click()
  await expect(page.getByLabel('Collect interest certificates')).toBeChecked()
  await page.getByLabel('Section or description').fill('Fictional 80C')
  await page.locator('form').filter({ hasText: 'Section or description' }).getByLabel('Amount', { exact: true }).fill('1,50,000')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('.mo-list li').filter({ hasText: 'Fictional 80C' })).toContainText('1,50,000')
  await expect(page.getByLabel('Section or description')).toHaveValue('')

  await page.getByRole('button', { name: '＋ Add policy' }).click()
  await page.getByLabel('Insurer').fill('Fictional Assurance')
  await page.getByLabel('Policy name').fill('Fictional Family Health')
  await page.getByLabel('Renewal (optional)').fill('2027-01-15')
  await page.getByRole('button', { name: 'Save policy' }).click()
  const policy = page.locator('.mo-list li').filter({ hasText: 'Fictional Family Health' })
  await expect(policy).toContainText('renews 2027-01-15')
  await policy.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Renewal (optional)').fill('2027-02-15')
  await page.getByRole('button', { name: 'Save policy' }).click()
  await expect(policy).toContainText('renews 2027-02-15')

  await page.reload()
  await page.getByLabel('Financial year').fill('FY2026-27')
  await expect(page.getByLabel('Regime or notes for this year (your own words)')).toHaveValue('Fictional note: compared both regimes with my adviser.')
  await expect(page.getByLabel('Collect interest certificates')).toBeChecked()
  await expect(page.locator('.mo-list li').filter({ hasText: 'Fictional 80C' })).toBeVisible()
  await expect(page.locator('.mo-list li').filter({ hasText: 'Fictional Family Health' })).toContainText('renews 2027-02-15')

  // The renewal appears on the Life Calendar under a generic title, without insurer, policy or premium.
  await page.goto('./#/atlas/calendar/day?date=2027-02-15')
  await expect(page.getByRole('link', { name: 'Policy renewal' }).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Fictional Family Health')
  await expect(page.locator('main')).not.toContainText('Fictional Assurance')
  await expect(page.locator('main')).not.toContainText('₹')
})

test('Chronicle: write, edit and print with private writing withheld by default', async ({ page }) => {
  test.setTimeout(120000)
  await open(page, 'journal')
  await page.getByRole('link', { name: '＋ Keepsake or letter' }).click()
  await combo(page, 'Kind').selectOption('Annual letter')
  await page.getByLabel('Title').fill('Fictional letter to myself')
  await page.getByLabel('Date').fill('2026-12-15')
  await page.getByLabel('Writing (private)').fill('A fictional private reflection.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Fictional letter to myself' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Writing (private)').fill('A fictional private reflection, revised.')
  await page.getByRole('button', { name: 'Save' }).click()
  // Wait for the saved view before reloading, or the reload can abandon the asynchronous write.
  await expect(page.locator('.mo-prose')).toContainText('revised')
  await page.reload()
  await expect(page.locator('.mo-prose')).toContainText('revised')

  await page.getByRole('link', { name: 'Print letter' }).click()
  await expect(page.getByText('Private writing withheld', { exact: false }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('fictional private reflection')
  await page.getByLabel('Include private writing').check()
  await expect(page.locator('body')).toContainText('fictional private reflection, revised')
})

test('Road to FI planner: reference outputs, labelled hypothetical, invalid input refused', async ({ page }) => {
  await open(page, 'planner')
  // Defaults: ₹50,000 a month for 10 years at an assumed 10% a year, contributions at month end.
  await expect(stat(page, 'Projected nominal value')).toContainText('₹99,93,193')
  await expect(stat(page, 'Contributions')).toContainText('₹60,00,000')
  await expect(page.locator('.mo-main')).toContainText('₹1,79,085')
  await expect(page.getByRole('heading', { name: 'Wealth projection (hypothetical)' })).toBeVisible()
  await expect(page.locator('.mo-main')).toContainText('not predictions, guarantees or advice')
  await expect(page.locator('.mo-main')).not.toContainText(/guaranteed return/i)

  // Zero return: the value is exactly what was contributed.
  await page.getByLabel('Assumed annual return %').fill('0')
  await expect(stat(page, 'Projected nominal value')).toContainText('₹60,00,000')
  await expect(stat(page, 'Projected growth')).toContainText('₹0')

  for (const [label, value] of [['Monthly investment (₹)', 'abc'], ['Time horizon (years)', '0'], ['Time horizon (years)', '2.5'], ['Withdrawal rate %', '0']]) {
    await page.getByLabel(label).fill(value)
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.locator('.mo-stat').filter({ hasText: 'Projected nominal value' })).toHaveCount(0)
    if (value === 'abc') await evidence(page, 'planner-invalid-input')
    await page.getByLabel(label).fill(label.startsWith('Monthly') ? '50000' : label.startsWith('Time') ? '10' : '4')
  }
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(stat(page, 'Projected nominal value')).toContainText('₹60,00,000')
})

async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional money arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}

test('integrations: commands, Treasury Desk, Day Machine and Home stay value-free; discreet mode is consistent', async ({ page }) => {
  test.setTimeout(180000)
  await onboard(page)
  await addAccount(page, 'Fictional Savings', 'Savings account', '73,421', '2026-11-01')
  await expense(page, '2026-12-04', 'Fictional Bookshop', '1,234', 'Fictional Savings', 'Groceries')
  await open(page, 'plans')
  await page.getByRole('button', { name: '＋ Add schedule' }).click()
  await page.getByLabel('Title').fill('Fictional Gym Membership')
  await page.getByLabel('Expected amount').fill('2,345')
  await combo(page, 'Paid from').selectOption({ label: 'Fictional Savings · INR' })
  await page.getByLabel('First due').fill('2026-12-28')
  await page.getByRole('button', { name: 'Save schedule' }).click()
  await expect(page.locator('.mo-list li').filter({ hasText: 'Fictional Gym Membership' })).toBeVisible()

  // Global commands navigate into MoneyOS; searching a payee never surfaces ledger content.
  await page.goto('./#/')
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('Fictional Bookshop')
  // Only the typed text is echoed, in the Discovery search command; no ledger record is listed.
  const echoed = palette.getByRole('option').filter({ hasText: 'Fictional Bookshop' })
  await expect(echoed).toHaveCount(1)
  await expect(echoed).toContainText('Search Atlas for “Fictional Bookshop”')
  await expect(palette).not.toContainText('1,234')
  await palette.getByRole('combobox').fill('Record a transaction')
  await palette.getByRole('option', { name: 'Record a transaction', exact: true }).click()
  await expect(page).toHaveURL(/atlas\/money\/ledger\/new/)
  for (const [command, url] of [['Financial Time Machine', /money\/machine/], ['Open the Dream Fund', /money\/goals/], ['Reconcile an account', /money\/accounts/], ['Import a bank statement', /money\/import/]] as const) {
    await page.keyboard.press('Control+k')
    await palette.getByRole('combobox').fill(command)
    await palette.getByRole('option', { name: command, exact: true }).click()
    await expect(page).toHaveURL(url)
  }

  // Atlas Home shows no balances or payees.
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
  for (const secret of ['73,421', '72,187', '1,234', 'Fictional Bookshop', '2,345']) await expect(page.locator('body')).not.toContainText(secret)

  // Day Machine: the schedule appears as a generic "Payment due", without title or amount.
  await page.goto('./#/atlas/calendar/day?date=2026-12-28')
  await expect(page.getByRole('link', { name: 'Payment due' }).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Fictional Gym Membership')
  await expect(page.locator('main')).not.toContainText('2,345')
  await expect(page.locator('main')).not.toContainText('₹')

  // The Aman Times: the Treasury Desk is opt-in and reports counts, never amounts or payees.
  await page.goto('./#/atlas/press/new')
  await page.getByLabel('Reporting month').fill('2026-12')
  await page.getByLabel('Working headline').fill('Fictional December edition')
  await page.getByLabel('Edition format').selectOption('Classic')
  await page.getByRole('button', { name: 'Create draft' }).click()
  await expect(page.getByRole('heading', { name: 'Editorial Studio' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Financial records kept')
  await page.getByRole('button', { name: 'Include The Treasury Desk' }).click()
  await page.getByRole('button', { name: 'Refresh generated reports' }).click()
  await expect(page.locator('main')).toContainText('Financial records kept')
  await page.getByRole('button', { name: 'Publish locally' }).click()
  await expect(page.getByRole('heading', { name: 'Fictional December edition', exact: true })).toBeVisible()
  await expect(page.locator('main')).toContainText('The Treasury Desk')
  for (const secret of ['73,421', '72,187', '1,234', 'Fictional Bookshop', 'Fictional Gym', '₹']) await expect(page.locator('main')).not.toContainText(secret)

  // Discreet mode masks displayed figures across MoneyOS rooms (presentation only, not encryption).
  await open(page)
  await page.getByRole('button', { name: 'Discreet mode' }).click()
  for (const room of ['', 'ledger', 'accounts', 'plans', 'reports', 'machine']) {
    await open(page, room)
    await expect(page.locator('.mo-main')).toContainText('••••')
    await expect(page.locator('.mo-main')).not.toContainText('72,187')
    await expect(page.locator('.mo-main')).not.toContainText('1,234')
  }
  await page.getByRole('button', { name: 'Show amounts' }).click()
})

test('archive, reload and a backup restore preserve every MoneyOS record kind', async ({ page, browser }, info) => {
  test.setTimeout(180000)
  await onboard(page)
  await addAccount(page, 'Fictional Savings', 'Savings account', '1,00,000', '2026-11-01')
  await addAccount(page, 'Fictional Old Wallet', 'Digital wallet', '', '')
  // Archiving hides an account from new entries but keeps it and its history.
  await page.getByRole('button', { name: 'Archive' }).click()
  await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible()
  await open(page, 'ledger/new')
  await combo(page, 'Type').selectOption('Expense')
  await expect(combo(page, 'Paid from').locator('option', { hasText: 'Fictional Old Wallet' })).toHaveCount(0)

  await open(page, 'plans')
  await page.getByRole('button', { name: 'Create a monthly budget' }).click()
  await page.locator('form.mo-form').getByLabel('Planned').nth(1).fill('4,000')
  await page.getByRole('button', { name: 'Save budget' }).click()
  await page.getByRole('button', { name: '＋ Add schedule' }).click()
  await page.getByLabel('Title').fill('Fictional Streaming')
  await page.getByLabel('Expected amount').fill('499')
  await combo(page, 'Paid from').selectOption({ label: 'Fictional Savings · INR' })
  await page.getByRole('button', { name: 'Save schedule' }).click()
  await open(page, 'goals/new')
  await page.getByLabel('Goal', { exact: true }).fill('Fictional Laptop')
  await page.getByLabel('Target amount').fill('80,000')
  await page.getByRole('button', { name: 'Save goal' }).click()
  await combo(page, 'From account').selectOption({ label: 'Fictional Savings · INR' })
  await page.locator('form').filter({ hasText: 'From account' }).getByLabel('Amount', { exact: true }).fill('25,000')
  await page.getByRole('button', { name: 'Allocate', exact: true }).click()
  await expect(stat(page, 'Allocated')).toContainText('25,000')
  await salaryPackage(page, 'Fictional Labs', '2026-10-01', '9,00,000')
  await open(page, 'tax')
  await page.getByRole('button', { name: '＋ Add policy' }).click()
  await page.getByLabel('Insurer').fill('Fictional Assurance')
  await page.getByLabel('Policy name').fill('Fictional Term Cover')
  await page.getByRole('button', { name: 'Save policy' }).click()
  await open(page, 'journal/new')
  await page.getByLabel('Title').fill('Fictional keepsake')
  await page.getByLabel('Writing (private)').fill('Fictional words.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Fictional keepsake' })).toBeVisible()

  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = info.outputPath('fictional-money-workflows.zip')
  await (await downloading).saveAs(path)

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
    await open(other)
    await expect(stat(other, 'Net worth')).toContainText('1,00,000')
    await open(other, 'accounts')
    await expect(other.locator('.mo-main')).toContainText('Fictional Old Wallet')
    await open(other, 'plans')
    await expect(other.locator('.mo-table tr').filter({ hasText: 'Groceries' }).first()).toContainText('4,000')
    await expect(other.locator('.mo-list li').filter({ hasText: 'Fictional Streaming' })).toBeVisible()
    await open(other, 'goals')
    await expect(other.locator('.mo-main')).toContainText('Fictional Laptop')
    await expect(other.locator('.mo-main')).toContainText('25,000')
    await open(other, 'salary')
    await expect(other.locator('.mo-main')).toContainText('Fictional Labs')
    await open(other, 'tax')
    await expect(other.locator('.mo-main')).toContainText('Fictional Term Cover')
    await open(other, 'journal')
    await expect(other.locator('.mo-main')).toContainText('Fictional keepsake')
    await open(other, 'settings')
    await other.getByRole('button', { name: 'Verify totals' }).click()
    await expect(other.getByRole('status').filter({ hasText: 'Verified' })).toBeVisible()
  } finally {
    await fresh.close()
  }
})
