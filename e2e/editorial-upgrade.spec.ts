import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { draft, editionRow, layouts, monthly, rowsOf, saved, seedEditorial, stage, studio } from './editorial-seed'
import { seedEvidence } from './evidence-seed'
import { publishLocally, refreshReports, studioStage } from './press-studio'
import { dump, exportBackup, manifest, onboard, open, restoreBackup, site } from './two-builds'

/**
 * Newspapers across the upgrade from Release 8 to Phase 7A, each as its real production build on one origin.
 * ATLAS_RELEASE8_DIST is a build of tag atlas-release-8 with the Pages base.
 */
const release8 = process.env.ATLAS_RELEASE8_DIST
const candidate = resolve(process.env.ATLAS_CANDIDATE_DIST ?? 'dist')
test.skip(!release8, 'Build atlas-release-8 and set ATLAS_RELEASE8_DIST')
test.use({ actionTimeout: 15000 })

async function old(page: Page, title: string, from: string, format: string, theme: string) {
  await page.goto('./#/atlas/press/new?type=Special')
  await page.getByLabel('From', { exact: true }).fill(from)
  await page.getByLabel('Through', { exact: true }).fill('2031-05-31')
  await page.getByLabel('Working headline').fill(title)
  await page.getByLabel('Edition format').selectOption(format)
  await page.getByRole('button', { name: 'Create draft' }).click()
  await refreshReports(page)
  // The Release 8 studio loses what is typed while it is still counting.
  await expect(page.locator('summary').filter({ hasText: /^Edit article/ }).first()).toBeVisible()
  await page.getByLabel('Theme').selectOption(theme)
  await page.getByLabel('Cover story').fill('A cover story written in Release 8.\n\nWith a second paragraph.')
}
type Box = { x: number; y: number; right: number; bottom: number }
const photographs = (page: Page) => page.locator('.press-newspaper').evaluate((paper) => {
  const at = paper.getBoundingClientRect()
  return [...paper.querySelectorAll('img')].map((i) => i.getBoundingClientRect()).map((r) => ({ x: Math.floor(r.x - at.x) - 1, y: Math.floor(r.y - at.y) - 1, right: Math.ceil(r.right - at.x) + 1, bottom: Math.ceil(r.bottom - at.y) + 1 }))
})
/**
 * Chromium does not always scale a photograph to the same pixels: Release 8 differs from itself by up to 5 of 255 levels.
 * So everything outside the photographs must be equal, and inside them only that rounding is allowed.
 */
const compare = (page: Page, before: Buffer, after: Buffer, photos: Box[]) => page.evaluate(async ({ shots, photos }) => {
  const [a, b] = await Promise.all(shots.map(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()), canvas = new OffscreenCanvas(image.width, image.height), c = canvas.getContext('2d')!
    c.drawImage(image, 0, 0)
    return c.getImageData(0, 0, image.width, image.height)
  }))
  let outside = 0, inside = 0
  for (let i = 0; i < a.data.length; i++) {
    const d = Math.abs(a.data[i] - b.data[i]), x = (i >> 2) % a.width, y = Math.floor((i >> 2) / a.width)
    if (!d) continue
    if (photos.some((p) => x >= p.x && x < p.right && y >= p.y && y < p.bottom)) inside = Math.max(inside, d)
    else outside++
  }
  return { size: [b.width - a.width, b.height - a.height], outside, rounding: inside <= 6 }
}, { shots: [before.toString('base64'), after.toString('base64')], photos })
/** The page as it looks: its text and a picture of it, on screen and as it would be printed. */
async function look(page: Page, id: string) {
  await page.goto('./#/atlas/press/issue/' + id)
  const paper = page.locator('.press-newspaper')
  await expect(paper).toContainText('A cover story written in Release 8.')
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (i) => i.decode()))
  })
  const text = await paper.innerText()
  // The toolbar above the paper has changed height, which moves the paper by part of a pixel. Only the paper is compared.
  await paper.evaluate((node) => {
    for (let at: Element = node; at.parentElement && at !== document.body; at = at.parentElement) for (const other of at.parentElement.children) if (other !== at && !/^(HEAD|STYLE|LINK|SCRIPT)$/.test(other.tagName)) (other as HTMLElement).style.display = 'none'
  })
  const screen = await paper.screenshot({ animations: 'disabled' }), screenPhotos = await photographs(page)
  await page.reload()
  await expect(paper).toBeVisible()
  await page.goto('./#/atlas/press/issue/' + id + '/print')
  await expect(page.getByRole('button', { name: 'Print or Save as PDF' })).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (i) => i.decode()))
  })
  await page.emulateMedia({ media: 'print' })
  const printed = await paper.screenshot({ animations: 'disabled' }), printedPhotos = await photographs(page)
  await page.emulateMedia({ media: null })
  return { text, screen, printed, screenPhotos, printedPhotos }
}

test('papers from Release 8 keep their exact page, and a Release 8 draft changes its look only when asked', async ({ browser }, info) => {
  test.setTimeout(150_000)
  const web = await site(release8!)
  try {
    const { context, page } = await open(browser, web.url, { viewport: { width: 1280, height: 900 } })
    await seedEvidence(page)
    const ids: string[] = []
    for (const [title, format, theme] of [['A classic paper', 'Classic', 'Broadsheet'], ['An illustrated paper', 'Collector', 'Illustrated']] as const) {
      await old(page, title, '2031-05-01', format, theme)
      const photo = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: /^Source selection .*Photographs/ }) })
      await photo.locator('summary').click()
      await photo.getByRole('checkbox').first().check()
      await publishLocally(page, title)
      ids.push(page.url().split('/').pop()!)
    }
    await old(page, 'A draft in progress', '2031-04-01', 'Classic', 'Broadsheet')
    const drafted = page.url().split('/studio/')[1].split('?')[0]
    await page.getByRole('button', { name: /Save/ }).first().click()
    await expect.poll(async () => (await editionRow(page, drafted)).coverStory).toContain('second paragraph')
    const before = [await look(page, ids[0]), await look(page, ids[1])], stored = await dump(page)

    web.serve(candidate)
    await page.goto('./#/atlas')
    await page.reload()
    for (const [i, id] of ids.entries()) {
      const after = await look(page, id)
      expect(after.text).toBe(before[i].text)
      // Kept beside the report, so that a difference can be looked at.
      for (const [name, shot] of Object.entries({ before: before[i], after })) for (const media of ['screen', 'printed'] as const) await writeFile(info.outputPath(i + '-' + media + '-' + name + '.png'), shot[media])
      expect([after.screenPhotos, after.printedPhotos]).toEqual([before[i].screenPhotos, before[i].printedPhotos])
      for (const media of ['screen', 'printed'] as const) expect(await compare(page, before[i][media], after[media], after[`${media}Photos`]), media + ': ' + id).toEqual({ size: [0, 0], outside: 0, rounding: true })
    }
    expect(await dump(page)).toEqual({ ...stored, keepsakes: [], yearbooks: [], yearbookStyles: [] })

    // The archive shows both, and the draft opens with its original layout and all its words.
    await page.goto('./#/atlas/press/archive')
    await expect(page.getByRole('link', { name: 'A classic paper' })).toBeVisible()
    await page.goto(studio + drafted + '?stage=writing')
    await expect(page.getByLabel('Cover story')).toHaveValue(/written in Release 8/)
    await studioStage(page, 'Layout')
    await expect(page.getByText(/keeps it unless you choose another/)).toBeVisible()
    const kept = await editionRow(page, drafted)
    expect([kept.layoutVersion, kept.layout]).toEqual([1, undefined])
    await page.getByRole('radio', { name: /^Literary Review/ }).check()
    await saved(page)
    const chosen = await editionRow(page, drafted)
    expect([chosen.layoutVersion, (chosen.layout as { style: string }).style]).toEqual([2, 'literary'])
    expect([chosen.headline, chosen.coverStory, chosen.sections, chosen.reports]).toEqual([kept.headline, kept.coverStory, kept.sections, kept.reports])
    await stage(page, 'Review and publish')
    await page.getByRole('button', { name: 'Publish locally' }).click()
    await expect(page.locator('.press-newspaper.tat-literary')).toContainText('A cover story written in Release 8.')
    await context.close()
  } finally { web.close() }
})

test('a Release 8 backup restores here, and Release 8 refuses a Phase 7A backup before it deletes anything', async ({ browser }, info) => {
  test.setTimeout(150_000)
  const web = await site(release8!)
  try {
    // The shared fixture writes rows loosely. One export and Replace gives them the form the app stores.
    const loose = await open(browser, web.url)
    await seedEvidence(loose.page)
    const first = await exportBackup(loose.page, info.outputPath('loose.zip'))
    await loose.context.close()
    const from = await open(browser, web.url)
    await from.page.clock.setFixedTime(new Date('2031-06-20T06:00:00.000Z'))
    await onboard(from.page, 'To be replaced')
    await restoreBackup(from.page, first)
    await old(from.page, 'A paper from Release 8', '2031-05-01', 'Classic', 'Broadsheet')
    await publishLocally(from.page, 'A paper from Release 8')
    const zip = await exportBackup(from.page, info.outputPath('release-8.zip')), written = await dump(from.page)
    expect((await manifest(zip)).version).toBe(21)
    await from.context.close()

    web.serve(candidate)
    const here = await open(browser, web.url)
    await here.page.clock.setFixedTime(new Date('2031-06-21T06:00:00.000Z'))
    await onboard(here.page, 'To be replaced')
    await restoreBackup(here.page, zip)
    // The export time is noted after the file is made, so it is the one thing the file cannot hold.
    const { lastBackup, ...settings } = written.settings[0] as Record<string, unknown>
    expect(lastBackup).toBeTruthy()
    expect(await dump(here.page)).toEqual({ ...written, settings: [settings], keepsakes: [], yearbooks: [], yearbookStyles: [] })
    await here.context.close()

    const modern = await open(browser, web.url)
    await seedEditorial(modern.page)
    await draft(modern.page, 'new', { ...monthly, layout: layouts.journal })
    const newer = await exportBackup(modern.page, info.outputPath('phase-7a.zip'))
    expect((await manifest(newer)).version).toBe(28)
    await modern.context.close()

    web.serve(release8!)
    const back = await open(browser, web.url)
    await onboard(back.page, 'Kept as it is')
    const safe = await dump(back.page)
    await back.page.goto('./#/settings')
    await back.page.getByLabel('Import backup').setInputFiles(newer)
    await expect(back.page.getByText('This ZIP backup version is unsupported.').first()).toBeVisible()
    await expect(back.page.getByRole('button', { name: 'Confirm replace' })).toHaveCount(0)
    expect(await dump(back.page)).toEqual(safe)
    expect((await rowsOf(back.page, 'arcs')).length).toBe(1)
    await back.context.close()
  } finally { web.close() }
})
