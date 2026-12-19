import { expect, test, type Page } from '@playwright/test'
import { changeFirstOfMay, draft, editionRow, monthly, ready, saved, seedEditorial, stage } from './editorial-seed'

test.describe.configure({ timeout: 90_000 })
/** The External AI Editorial Bridge. The "assistant" here is this test: Atlas itself calls no one. */
type Bridge = { request: string; fingerprint: string; evidence: { ref: string; label: string; value?: number | null; text?: string }[]; proposals: { state: string }[] }
const bridgeOf = async (page: Page) => (await editionRow(page, 'ask')).bridge as Bridge
const answer = (bridge: Bridge, articles: object[], extra = {}) => JSON.stringify({ contract: 'atlas-editorial-response', version: 1, edition: bridge.request, evidence: bridge.fingerprint, articles, ...extra })
const assistant = (page: Page) => page.getByRole('region', { name: 'External assistant' })
const proposal = (page: Page, name: string) => page.getByRole('article', { name: 'External draft: ' + name })
async function read(page: Page, text: string) {
  await page.getByLabel('Answer from the assistant').fill(text)
  await page.getByRole('button', { name: 'Check this answer' }).click()
}
async function askFor(page: Page) {
  await stage(page, 'Writing')
  await page.getByRole('button', { name: 'Work with an outside writing assistant' }).click()
  const a = assistant(page)
  for (const kind of ['Pull quote', 'Back page feature']) await a.getByLabel(kind).check()
  await a.locator('summary').filter({ hasText: 'Add your own words' }).click()
  await a.getByRole('listitem').filter({ hasText: 'A queue is a promise about order.' }).getByRole('checkbox').check()
  await a.getByRole('button', { name: 'Prepare the prompt' }).click()
  await a.getByLabel('I have read this text and want to share it').check()
  await a.getByRole('button', { name: 'I copied it myself' }).click()
  await saved(page)
  return bridgeOf(page)
}
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test('the prompt leaves only as the exact text that was read and confirmed, without private material', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1|blob:|data:)/.test(r.url())) outside.push(r.url()) })
  await seedEditorial(page)
  // Every department that holds private material is in this edition. None of it may be in the prompt.
  await draft(page, 'ask', { ...monthly, headline: 'SECRET headline about Asha', back: 'SECRET back page', photoOrder: ['p1', 'p9'], captions: { 'photo:p1': 'SECRET caption' }, sections: ['numbers', 'editorial', 'literary', 'cinema', 'people', 'practical', 'money', 'career', 'letters', 'photographs', 'back'], articles: [{ id: 'mine', kind: 'article', title: 'My own article', body: 'SECRET sentences of mine.', sensitive: true, department: 'editorial' }] })
  await ready(page, 'ask')
  await stage(page, 'Writing')
  await page.getByRole('button', { name: 'Work with an outside writing assistant' }).click()
  const a = assistant(page)
  // Departments whose titles the Studio marks private are offered, never ticked in advance.
  await expect(a.getByRole('checkbox', { name: 'The Literary Review' })).toBeChecked()
  await expect(a.getByRole('checkbox', { name: 'A Month in Photographs' })).not.toBeChecked()
  await expect(a.getByText('Choosing a title for the newspaper does not.')).toBeVisible()
  await a.locator('summary').filter({ hasText: 'Add your own words' }).click()
  // Both notes are ticked. The second names a person of the Inner Circle, so it is withheld all the same.
  for (const note of ['A queue is a promise about order.', 'over tea']) await a.getByRole('listitem').filter({ hasText: note }).getByRole('checkbox').check()
  const photographs = a.locator('details').filter({ hasText: 'Mention photographs' })
  await photographs.locator('summary').click()
  for (const box of await photographs.getByRole('checkbox').all()) await box.check()
  await a.getByRole('button', { name: 'Prepare the prompt' }).click()
  const shown = a.getByRole('region', { name: 'Complete prompt' })
  await expect(shown).toBeVisible()
  const first = (await shown.textContent())!
  expect(first).not.toMatch(/SECRET|Asha|Ravi|shore path|Reunion|khichdi|passport|71\.5/)
  expect(first).not.toContain('over tea')
  expect(first).toContain('A queue is a promise about order.')
  await expect(a.getByText('One record was withheld because the text looked private.')).toBeVisible()
  // Two photographs were ticked. The hidden one is left out, and the other is a number and a shape.
  expect(first).toContain('Photographs I have chosen: P1 (landscape).')
  expect(first).not.toMatch(/\bp1\b|\bp9\b|memory\/|base64/)

  // Nothing can be copied before it is confirmed. A change withdraws the confirmation, and changing back does not restore it.
  const copy = a.getByRole('button', { name: 'Copy the prompt' }), confirm = a.getByLabel('I have read this text and want to share it')
  await expect(copy).toBeDisabled()
  await confirm.check()
  await expect(copy).toBeEnabled()
  const kind = a.getByRole('checkbox', { name: 'Article', exact: true })
  await kind.uncheck()
  await expect(shown).toHaveCount(0)
  await kind.check()
  await expect(shown).toHaveCount(0)
  await a.getByRole('button', { name: 'Prepare the prompt' }).click()
  await expect(confirm).not.toBeChecked()
  await expect(copy).toBeDisabled()
  expect(await bridgeOf(page)).toBeUndefined()
  // Leaving out one record makes a new text, which needs its own confirmation.
  await confirm.check()
  await a.locator('summary').filter({ hasText: 'Leave out single records' }).click()
  await a.getByRole('button', { name: /^Leave out / }).first().click()
  await expect(a.getByRole('button', { name: 'Put back 1 left out' })).toBeVisible()
  await expect(confirm).not.toBeChecked()
  await confirm.check()
  const last = (await shown.textContent())!
  await copy.click()
  await expect(a.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(last)
  await saved(page)
  expect(last).toContain((await bridgeOf(page)).fingerprint)
  expect(outside).toEqual([])
})

test('answers are checked, refused with a reason, and used one at a time by the owner', async ({ page }) => {
  test.setTimeout(90_000)
  await seedEditorial(page)
  await draft(page, 'ask', { ...monthly, back: 'My back page.', articles: [{ id: 'mine', kind: 'article', title: 'My own article', body: 'Sentences of mine.', sensitive: true, department: 'editorial' }] })
  await ready(page, 'ask')
  const bridge = await askFor(page), a = assistant(page)
  const pages = bridge.evidence.find((e) => /^Pages read/.test(e.label))!, words = bridge.evidence.find((e) => e.text)!
  expect(pages.value).toBe(320)
  const lead = { id: 'a1', kind: 'lead', department: 'editorial', headline: 'Three hundred and twenty pages', subheading: 'May, one evening at a time', body: 'The month holds 320 recorded pages.', references: [], claims: [{ metric: pages.ref, value: 320 }], uncertainty: 'Why these evenings.' }

  // Damaged, foreign and over-reaching answers change nothing.
  const whole = answer(bridge, [lead]), untouched = JSON.stringify(await editionRow(page, 'ask'))
  for (const [text, why] of [
    [whole.slice(0, -30), /incomplete or damaged|no complete JSON/],
    [whole.replace(bridge.request, 'another'), /another edition/],
    [whole.replace(bridge.fingerprint, '0'.repeat(bridge.fingerprint.length)), /does not match the evidence/],
    [answer(bridge, [lead], { publish: true }), /does not allow: publish/],
  ] as const) {
    await read(page, text)
    await expect(a.getByRole('alert')).toContainText(why)
  }
  expect(JSON.stringify(await editionRow(page, 'ask'))).toBe(untouched)

  const mixed = 'Here is your edition:\n```json\n' + answer(bridge, [
    lead,
    { id: 'a2', kind: 'article', department: 'literary', headline: 'A wrong count', body: 'I read 400 pages in May.', claims: [{ metric: pages.ref, value: 400 }] },
    { id: 'a3', kind: 'quote', department: 'literary', headline: '', body: words.text!, quotes: [{ reference: words.ref, text: words.text! }] },
    { id: 'a4', kind: 'article', department: 'literary', headline: 'Unknown sources', body: 'Something.', references: ['E999'], photographs: ['P7'] },
    { id: 'a5', kind: 'article', department: 'people', headline: 'Friends', body: 'Something.' },
  ]) + '\n```'
  await read(page, mixed)
  await expect(a.getByText(/^3 drafts are ready for your review/)).toBeVisible()
  await expect(a.getByRole('listitem').filter({ hasText: 'Unknown sources' }).first()).toContainText(/E999.*P7/)
  await expect(a.getByRole('listitem').filter({ hasText: 'Friends' }).first()).toContainText('not part of the prompt')
  await saved(page)
  const waiting = await editionRow(page, 'ask')
  expect((waiting.bridge as Bridge).proposals.map((p) => p.state)).toEqual(['Waiting', 'Waiting', 'Waiting'])
  expect([waiting.headline, waiting.coverStory, waiting.back, waiting.state, (waiting.articles as object[]).length]).toEqual(['A month by the harbour', '', 'My back page.', 'Draft', 1])
  await read(page, mixed)
  await expect(a.getByRole('alert')).toContainText('already read this response')

  // The wrong figure is named beside the record. One draft is set aside, one edited and used, one used as it is.
  const wrong = proposal(page, 'A wrong count')
  await expect(wrong).toContainText('It says 400. Atlas has “Pages read: 320”.')
  await wrong.getByRole('button', { name: 'Set aside' }).click()
  const front = proposal(page, 'Three hundred and twenty pages')
  await expect(front).toContainText('The assistant is unsure: Why these evenings.')
  await front.getByLabel('Draft headline').fill('Sixteen evenings')
  await front.getByRole('button', { name: 'Use this draft' }).click()
  await proposal(page, 'Pull quote').getByRole('button', { name: 'Use this draft' }).click()
  await saved(page)
  const done = await editionRow(page, 'ask')
  expect([done.headline, done.subtitle, done.coverStory, done.back, done.state]).toEqual(['Sixteen evenings', 'May, one evening at a time', 'The month holds 320 recorded pages.', 'My back page.', 'Draft'])
  expect((done.articles as { body: string }[]).map((p) => p.body)).toEqual(['Sentences of mine.', words.text])
  expect((done.bridge as Bridge).proposals.map((p) => p.state)).toEqual(['Accepted', 'Rejected', 'Accepted'])

  // Replacing compares first, and notices when the text has changed since.
  const second = { id: 'b1', kind: 'article', department: 'editorial', headline: 'An outside article', body: 'It was counted: 320 pages.', claims: [{ metric: pages.ref, value: 320 }] }
  await read(page, answer(bridge, [second]))
  const piece = proposal(page, 'An outside article')
  await piece.getByRole('combobox').selectOption({ label: 'Replace “My own article”' })
  await expect(piece).toContainText('Sentences of mine.')
  const mine = page.locator('.st-piece').filter({ has: page.locator('summary').filter({ hasText: 'My own article' }) })
  await mine.locator(':scope > summary').click()
  await mine.getByLabel('Article body').fill('A better sentence of mine.')
  await expect(piece.getByRole('alert')).toContainText('has changed since you chose it')
  await expect(piece.getByRole('button', { name: 'Replace with this draft' })).toBeDisabled()
  await piece.getByRole('button', { name: 'I have compared it again' }).click()
  await expect(piece).toContainText('A better sentence of mine.')
  await piece.getByRole('button', { name: 'Replace with this draft' }).click()
  await saved(page)
  expect(((await editionRow(page, 'ask')).articles as { id: string; body: string }[]).find((p) => p.id === 'mine')!.body).toBe('It was counted: 320 pages.')

  // The headline of a back page feature can be read and edited before it is used, and is kept with its text.
  await read(page, answer(bridge, [{ id: 'k1', kind: 'back', department: 'editorial', headline: 'What a Record Keeps', subheading: 'A closing note', body: 'It kept 320 pages.', claims: [{ metric: pages.ref, value: 320 }] }]))
  const closing = proposal(page, 'What a Record Keeps')
  await closing.getByLabel('Draft headline').fill('What a Record Can Keep')
  await expect(closing.getByLabel('Draft standfirst')).toHaveValue('A closing note')
  await closing.getByRole('combobox').selectOption({ label: 'Replace the back page' })
  await expect(closing).toContainText('My back page.')
  await closing.getByRole('button', { name: 'Replace with this draft' }).click()
  await saved(page)
  const kept = await editionRow(page, 'ask')
  expect([kept.backTitle, kept.backDeck, kept.back, kept.headline]).toEqual(['What a Record Can Keep', 'A closing note', 'It kept 320 pages.', 'Sixteen evenings'])
  await expect(page.getByLabel('Back page headline (optional)')).toHaveValue('What a Record Can Keep')

  // When a record changes afterwards, an answer to the old prompt is refused.
  await changeFirstOfMay(page, 70)
  const old = JSON.stringify(await editionRow(page, 'ask'))
  await read(page, answer(bridge, [{ ...second, id: 'c1', headline: 'Too late' }]))
  await expect(a.getByRole('alert')).toContainText('records of this period have changed')
  expect(JSON.stringify(await editionRow(page, 'ask'))).toBe(old)
  // The published page says where the words came from.
  await stage(page, 'Review and publish')
  await page.getByRole('button', { name: 'Publish locally' }).click()
  await expect(page.locator('.press-newspaper')).toContainText('4 pieces were drafted with an outside writing assistant and reviewed by the editor.')
  await expect(page.locator('.tat-desk-back').getByRole('heading', { name: 'What a Record Can Keep' })).toBeVisible()
})
