import { expect, test, type Page } from '@playwright/test'

// Release 7 runtime checks for MoneyOS workflows that earlier phases verified only in unit tests:
// a loan and its repayment, a second currency, and month and financial-year report totals.
// Every account, payee and figure is fictional. Expected values are worked out by hand.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/money'
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.mo-main h1').first()).toBeVisible()
}
const combo = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })
async function addAccount(page: Page, name: string, kind: string, opening = '', asOf = '', currency = 'INR') {
  await open(page, 'accounts/new')
  await page.getByLabel('Account name').fill(name)
  await combo(page, 'Kind').selectOption(kind)
  await page.getByLabel('Currency', { exact: true }).fill(currency)
  if (opening) {
    await page.getByLabel(/^(Balance|Amount owed)$/).fill(opening)
    await page.getByLabel('As of').fill(asOf)
  }
  await page.getByRole('button', { name: 'Add account' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}
async function transaction(page: Page, type: string, date: string, fill: () => Promise<void>) {
  await open(page, 'ledger/new')
  await combo(page, 'Type').selectOption(type)
  await page.getByLabel('Effective date').fill(date)
  await fill()
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByText('Postings', { exact: false }).first()).toBeVisible()
}
const stat = (page: Page, label: string) => page.locator('.mo-stat').filter({ hasText: label }).first()

test('loans, a second currency and report totals through the real forms, after reload', async ({ page }) => {
  test.setTimeout(180000)
  await addAccount(page, 'Fictional Savings', 'Savings account', '50,000', '2026-04-01')
  await addAccount(page, 'Fictional Home Loan', 'Loan')
  await addAccount(page, 'Fictional Dollar Account', 'Savings account', '1,000', '2026-06-01', 'USD')

  await transaction(page, 'Loan received', '2026-06-05', async () => {
    await combo(page, 'Loan account').selectOption({ label: 'Fictional Home Loan · INR' })
    await combo(page, 'To').selectOption({ label: 'Fictional Savings · INR' })
    await page.getByLabel('Amount', { exact: true }).fill('40,000')
  })
  await transaction(page, 'Loan repayment', '2026-06-30', async () => {
    await combo(page, 'From').selectOption({ label: 'Fictional Savings · INR' })
    await combo(page, 'Loan account').selectOption({ label: 'Fictional Home Loan · INR' })
    await page.getByLabel('Principal repaid').fill('4,000')
    await page.getByLabel('Interest', { exact: true }).fill('400')
  })
  await transaction(page, 'Expense', '2026-06-12', async () => {
    await page.getByLabel('Merchant or payee').fill('Fictional grocer')
    await combo(page, 'Paid from').selectOption({ label: 'Fictional Savings · INR' })
    await combo(page, 'Category 1').selectOption({ label: 'Groceries' })
    await page.getByLabel('Amount 1').fill('1,500')
  })
  await transaction(page, 'Expense', '2026-06-14', async () => {
    await page.getByLabel('Merchant or payee').fill('Fictional travel desk')
    await combo(page, 'Paid from').selectOption({ label: 'Fictional Dollar Account · USD' })
    await combo(page, 'Category 1').selectOption({ label: 'Travel' })
    await page.getByLabel('Amount 1').fill('120')
  })
  await page.reload()

  // Balance sheet on 30 June. INR: savings 50,000 + 40,000 − 4,400 − 1,500 = 84,100; the loan owes
  // 40,000 − 4,000 = 36,000; net 48,100 (= 50,000 − 400 interest − 1,500 groceries). USD: 1,000 − 120 = 880,
  // kept in its own section and never added to rupees.
  await open(page, 'machine')
  await page.getByLabel('Visit').fill('2026-06-30')
  const sheet = page.locator('.mo-sheet').first()
  await expect(sheet.getByRole('heading', { name: 'INR' })).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'USD' })).toBeVisible()
  const nets = sheet.locator('.mo-net')
  await expect(nets).toHaveCount(2)
  await expect(nets.filter({ hasText: '48,100' })).toHaveCount(1)
  await expect(nets.filter({ hasText: '880' })).toHaveCount(1)
  await expect(sheet.locator('tr').filter({ hasText: 'Fictional Home Loan' })).toContainText('36,000')
  await expect(sheet.locator('tr').filter({ hasText: 'Fictional Savings' })).toContainText('84,100')

  // Reports are in INR: borrowing is not income, principal is not spending, the USD expense is excluded.
  await open(page, 'reports')
  await combo(page, 'Period').selectOption('Month')
  await page.getByLabel('Month (YYYY-MM)').fill('2026-06')
  await expect(stat(page, 'Income')).not.toContainText(/[1-9]/)
  await expect(stat(page, 'Spending')).toContainText('1,900')
  await expect(stat(page, 'Savings rate')).toContainText('No income recorded')
  await combo(page, 'Period').selectOption('Financial year')
  await page.getByLabel('Financial year (FY2027-28)').fill('FY2026-27')
  await expect(stat(page, 'Spending')).toContainText('1,900')
  await expect(page.locator('.mo-table tr').filter({ hasText: '2026-06' })).toContainText('1,900')
  // The previous financial year holds none of it.
  await page.getByLabel('Financial year (FY2027-28)').fill('FY2025-26')
  await expect(page.getByText('Nothing recorded in FY2025-26.')).toBeVisible()
})
