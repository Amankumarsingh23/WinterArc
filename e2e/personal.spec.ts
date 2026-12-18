import { offlineReady } from './offline-ready'
import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const day = '2026-12-06'
const fixed = new Date(day + 'T08:00:00Z')
const route = (page: Page, path: string) => page.goto('./#/' + path)
const dialog = (page: Page) => page.getByRole('dialog')
async function start(page: Page) {
  await page.clock.setFixedTime(fixed)
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await dialog(page).getByRole('button', { name: 'Start tracking' }).click()
  await expect(
    page.getByRole('heading', { name: 'Your winter, day by day.' }),
  ).toBeVisible()
  await expect(page.locator('.toast')).toContainText('Your arc has started')
}

async function image(page: Page, variant = 0, width = 1980) {
  const content = await page.evaluate(
    ({ variant, width }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round(width * 0.65)
      const c = canvas.getContext('2d')!
      c.scale(width / 600, canvas.height / 390)
      const skies = [
        ['#58698d', '#e2a888', '#f6c899'],
        ['#354860', '#9e7d8d', '#e8b48b'],
        ['#6b8692', '#c8a699', '#f2d4a9'],
      ]
      const colors = skies[variant % skies.length]
      const gradient = c.createLinearGradient(0, 0, 0, 305)
      gradient.addColorStop(0, colors[0])
      gradient.addColorStop(1, colors[1])
      c.fillStyle = gradient
      c.fillRect(0, 0, 600, 390)
      c.fillStyle = colors[2]
      c.beginPath()
      c.arc(395 - 95 * variant, 113 + 20 * variant, 35, 0, Math.PI * 2)
      c.fill()
      for (let layer = 0; layer < 4; layer++) {
        c.fillStyle = ['#758097', '#5a657e', '#46566a', '#2e4254'][layer]
        c.beginPath()
        c.moveTo(0, 390)
        for (let x = 0; x <= 600; x += 5)
          c.lineTo(
            x,
            178 +
              layer * 47 +
              31 * Math.sin(x / 77 + layer * 2 + variant) +
              17 * Math.cos(x / 32 + layer),
          )
        c.lineTo(600, 390)
        c.fill()
      }
      for (let i = 0; i < 37; i++) {
        const x = i * 16.6,
          h = 15 + ((i * 53) % 29),
          y = 367 + 14 * Math.cos(i)
        c.fillStyle = i % 2 ? '#293d4b' : '#223542'
        c.beginPath()
        c.moveTo(x - 12, y)
        c.lineTo(x + 12, y)
        c.lineTo(x, y - h)
        c.fill()
      }
      return canvas.toDataURL('image/png').split(',')[1]
    },
    { variant, width },
  )
  return {
    name: 'winter-scene.png',
    mimeType: 'image/png',
    buffer: Buffer.from(content, 'base64'),
  }
}

async function addPhoto(page: Page, caption: string, date = day, variant = 0) {
  await page
    .getByRole('button', { name: 'Add photograph', exact: true })
    .click()
  await dialog(page).getByLabel('Date', { exact: true }).fill(date)
  await dialog(page)
    .getByLabel('Choose photo')
    .setInputFiles(await image(page, variant))
  await dialog(page).getByLabel('Caption').fill(caption)
  await dialog(page)
    .getByLabel('Tags separated by commas')
    .fill('winter, outdoors')
  await dialog(page).getByRole('button', { name: 'Save photograph' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByText(caption, { exact: true })).toBeVisible()
}

test('daily photo processing, offline persistence, calendar, collage, ZIP restore and deletion', async ({
  page,
  context,
}, info) => {
  await start(page)
  await page.getByRole('button', { name: 'Quick log', exact: true }).click()
  await dialog(page)
    .getByRole('button', { name: 'Add a daily photograph' })
    .click()
  await dialog(page)
    .getByLabel('Choose photo')
    .setInputFiles({
      name: 'broken.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('corrupt'),
    })
  await dialog(page).getByRole('button', { name: 'Save photograph' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText(
    'could not be decoded',
  )
  await dialog(page)
    .getByLabel('Choose photo')
    .setInputFiles(await image(page))
  await dialog(page).getByLabel('Caption').fill('Winter morning')
  await dialog(page).getByRole('button', { name: 'Save photograph' }).click()
  await expect(page.getByText('Winter morning', { exact: true })).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('.polaroid img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(360)
  await page
    .getByRole('button', { name: 'Add photograph', exact: true })
    .click()
  page.once('dialog', (request) => request.accept())
  await dialog(page)
    .getByLabel('Choose photo')
    .setInputFiles(await image(page, 1))
  await dialog(page).getByLabel('Caption').fill('Winter evening')
  await dialog(page).getByRole('button', { name: 'Save photograph' }).click()
  await expect(page.locator('.polaroid')).toHaveCount(1)
  await expect(page.getByText('Winter evening', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Calendar', exact: true }).click()
  await page.getByRole('button', { name: 'View photograph for ' + day }).click()
  await expect
    .poll(() =>
      dialog(page)
        .locator('img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1920)
  await dialog(page).getByLabel('Close dialog').click()
  await page.getByRole('button', { name: 'Export collage' }).click()
  const collage = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Download collage' }).click()
  expect((await collage).suggestedFilename()).toBe('winter-memories-1.png')
  await route(page, 'timeline')
  await expect(page.getByText('Winter evening', { exact: true })).toBeVisible()
  await route(page, '')
  await expect(
    page.getByRole('heading', { name: 'Today’s photograph' }),
  ).toBeVisible()
  await route(page, 'settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const backup = info.outputPath('winter-arc.zip')
  await (await downloading).saveAs(backup)
  await route(page, 'personal/memories?edit=' + day)
  page.once('dialog', (request) => request.accept())
  await dialog(page).getByRole('button', { name: 'Delete photograph' }).click()
  await expect(page.locator('.polaroid')).toHaveCount(0)
  await route(page, 'settings')
  await page.getByLabel('Import backup').setInputFiles(backup)
  await expect(dialog(page)).toContainText('1 photographs')
  await dialog(page).getByRole('button', { name: 'Confirm merge' }).click()
  await expect(page.getByRole('status')).toContainText('Backup restored')
  await route(page, 'personal/memories')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Winter evening', { exact: true })).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('.polaroid img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(360)
})

test('skill graph and explicit learning history connect to a reading session and finished chapter', async ({
  page,
}) => {
  await start(page)
  await route(page, 'library')
  await page.getByRole('button', { name: 'Add book', exact: true }).click()
  await dialog(page)
    .getByLabel('Title', { exact: true })
    .fill('Systems field notes')
  await dialog(page).getByLabel('Total pages').fill('150')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('button', { name: 'Add chapter' }).click()
  await dialog(page).getByLabel('Chapter title').fill('Consensus')
  await dialog(page).getByLabel('First page').fill('1')
  await dialog(page).getByLabel('Last page').fill('20')
  await dialog(page).getByRole('button', { name: 'Save changes' }).click()
  await route(page, 'personal/skills')
  await page.getByRole('button', { name: 'Add starter template' }).click()
  const node = page.getByRole('button', {
    name: 'Consensus, Not started',
    exact: true,
  })
  await node.focus()
  await node.press('Enter')
  await page.getByRole('button', { name: 'Edit skill' }).click()
  await dialog(page).getByText('Prerequisites and reading links').click()
  await dialog(page)
    .getByRole('listbox', { name: 'Chapters', exact: true })
    .selectOption({ label: 'Consensus' })
  await dialog(page).getByLabel('Learning status').selectOption('Learning')
  await dialog(page).getByRole('button', { name: 'Save skill' }).click()
  await expect(
    page.getByRole('button', { name: 'Consensus, Learning' }),
  ).toBeVisible()
  await route(page, 'library')
  await page.getByRole('link', { name: /Systems field notes/ }).click()
  await page.getByRole('button', { name: 'Log reading' }).click()
  await dialog(page).getByLabel('Last page finished in session').fill('20')
  await dialog(page).getByLabel('1. Consensus').check()
  await dialog(page).getByRole('button', { name: 'Save entry' }).click()
  await dialog(page)
    .getByRole('button', { name: 'Review skills for Consensus' })
    .click()
  await page.getByRole('button', { name: 'Consensus, Learning' }).click()
  await page.getByRole('button', { name: 'Edit skill' }).click()
  await dialog(page)
    .getByRole('listbox', { name: 'Reading sessions', exact: true })
    .selectOption({ label: day + ' · Systems field notes' })
  await dialog(page).getByLabel('Learning status').selectOption('Understood')
  await dialog(page).getByRole('button', { name: 'Save skill' }).click()
  await expect(page.getByText('Reading sessions · ' + day)).toBeVisible()
  await expect(page.locator('.learning-events').first()).toContainText(
    'Learning',
  )
  await expect(page.locator('.learning-events').first()).toContainText(
    'Understood',
  )
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByRole('button', { name: 'Reset zoom' })).toHaveText(
    '120%',
  )
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(page.locator('.concept-list')).toContainText('Consensus')
})

test('sealing, opening on the chosen date, reflections, village unlock history and arc switching', async ({
  page,
}) => {
  await start(page)
  await route(page, 'personal/letters')
  await page.getByRole('button', { name: 'Write a letter' }).click()
  await dialog(page).getByLabel('Title').fill('A year of small things')
  await dialog(page)
    .getByLabel('Letter', { exact: true })
    .fill('Keep making time for walks.')
  await dialog(page).getByLabel('Opens on').fill('2026-12-07')
  await dialog(page).getByRole('button', { name: 'Save draft' }).click()
  await page.getByRole('button', { name: /A year of small things/ }).click()
  await dialog(page).getByRole('button', { name: 'Seal letter' }).click()
  await page.getByRole('button', { name: /A year of small things/ }).click()
  await expect(dialog(page).getByText('Opens in 1 day.')).toBeVisible()
  await expect(
    dialog(page).getByText('Keep making time for walks.'),
  ).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-07T08:00:00Z'))
  await route(page, '')
  await page.reload()
  await page.getByRole('link', { name: 'A letter is ready to open' }).click()
  await page.getByRole('button', { name: /A year of small things/ }).click()
  await dialog(page).getByRole('button', { name: 'Open envelope' }).click()
  await expect(
    dialog(page).getByText('Keep making time for walks.'),
  ).toBeVisible()
  await dialog(page).getByLabel('Your reflection').fill('I still do.')
  await dialog(page).getByRole('button', { name: 'Save reflection' }).click()
  await expect(page.getByRole('status')).toContainText('Reflection saved')
  await page.reload()
  await page.getByRole('button', { name: /Opened · 1/ }).click()
  await page.getByRole('button', { name: /A year of small things/ }).click()
  await expect(dialog(page).getByLabel('Your reflection')).toHaveValue(
    'I still do.',
  )
  page.once('dialog', (request) => request.accept())
  await dialog(page).getByRole('button', { name: 'Delete letter' }).click()
  await route(page, 'personal/village')
  await expect(
    page.getByRole('button', { name: 'Post Office, level 1' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Post Office, level 1' }).click()
  await expect(
    page.getByRole('heading', { name: 'Time Capsule', level: 1 }),
  ).toBeVisible()
  await route(page, 'personal/village')
  const postcard = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Postcard' }).click()
  expect((await postcard).suggestedFilename()).toBe(
    'winter-village-postcard.png',
  )
  await route(page, 'insights')
  const wrapped = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PNG' }).click()
  expect((await wrapped).suggestedFilename()).toBe('winter-arc-wrapped.png')
  await route(page, 'settings')
  await page.getByRole('button', { name: 'Start new arc' }).click()
  await dialog(page).getByLabel('Arc name').fill('Second winter')
  await dialog(page).getByRole('button', { name: 'Start arc' }).click()
  await route(page, 'personal/village')
  await expect(
    page.getByRole('button', { name: 'Post Office, locked' }),
  ).toBeVisible()
  await route(page, 'settings')
  await page.getByRole('button', { name: 'View', exact: true }).click()
  await route(page, 'personal/village')
  await expect(
    page.getByRole('button', { name: 'Post Office, level 1' }),
  ).toBeVisible()
})

test('desktop and mobile personal-space screenshots and reduced-motion navigation', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await start(page)
  await route(page, 'settings')
  await page.getByRole('button', { name: 'Enter demo mode' }).click()
  await expect(page.getByText('Demo workspace · sample data')).toBeVisible()
  await route(page, 'personal/memories')
  await addPhoto(page, 'The hills before dusk', day, 0)
  await addPhoto(page, 'Last light on the trail', '2026-12-04', 1)
  await addPhoto(page, 'A quieter morning', '2026-12-03', 2)
  await route(page, 'personal/skills')
  await page.getByRole('button', { name: 'Add starter template' }).click()
  for (const [name, status] of [
    ['Replication', 'Understood'],
    ['Partitioning', 'Learning'],
    ['Indexing', 'Applied'],
  ]) {
    await page
      .getByRole('button', { name: name + ', Not started', exact: true })
      .click()
    await page.getByRole('button', { name: 'Edit skill' }).click()
    await dialog(page).getByLabel('Learning status').selectOption(status)
    await dialog(page).getByRole('button', { name: 'Save skill' }).click()
    await expect(
      page.getByRole('button', { name: name + ', ' + status, exact: true }),
    ).toBeVisible()
  }
  await route(page, 'personal/letters')
  for (const [title, occasion, envelope] of [
    ['After the first snowfall', 'End of winter', 'Amber'],
    ['A note for graduation day', 'Graduation', 'Mint'],
    ['How did the first year go?', 'One year from today', 'Glacier'],
  ]) {
    await page.getByRole('button', { name: 'Write a letter' }).click()
    await dialog(page).getByLabel('Title').fill(title)
    await dialog(page).getByLabel('Occasion').fill(occasion)
    await dialog(page)
      .getByRole('combobox', { name: 'Envelope', exact: true })
      .selectOption(envelope)
    await dialog(page)
      .getByLabel('Letter', { exact: true })
      .fill('Dear future me, I hope you remember the sunset walks.')
    await dialog(page).getByRole('button', { name: 'Seal letter' }).click()
    await expect(
      page.locator('.envelope').getByText(title, { exact: true }),
    ).toBeVisible()
  }
  const screens = [
    ['village', 'Winter Village'],
    ['memories', 'Memory Wall'],
    ['skills', 'Knowledge Universe'],
    ['letters', 'Time Capsule'],
  ]
  const directory = process.env.UPDATE_PERSONAL_SCREENSHOTS
    ? 'docs/v2'
    : info.outputPath('screenshots')
  await mkdir(directory, { recursive: true })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [device, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const [path, name] of screens) {
      if (device === 'mobile' && path === 'village') {
        await page.getByRole('button', { name: 'More', exact: true }).click()
        await dialog(page).getByRole('link', { name: 'Personal space' }).click()
      } else await route(page, 'personal/' + path)
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
      if (path === 'village')
        await expect(page.locator('.village-snow')).toHaveCSS(
          'animation-name',
          'none',
        )
      if (path === 'skills' && device === 'mobile')
        await page.getByRole('button', { name: 'List view' }).click()
      if (path === 'letters') {
        await page.getByRole('button', { name: /Sealed · 3/ }).click()
        await expect(page.locator('.envelope')).toHaveCount(3)
      }
      if (path === 'memories')
        await expect(page.locator('.polaroid img')).toHaveCount(3)
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > window.innerWidth
          ? [...document.querySelectorAll('main *')]
              .filter(
                (el) =>
                  el.getBoundingClientRect().right > window.innerWidth + 1,
              )
              .slice(0, 10)
              .map((el) => [
                el.className,
                Math.round(el.getBoundingClientRect().right),
              ])
          : [],
      )
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: directory + '/' + path + '-' + device + '.png',
        fullPage: true,
        animations: 'disabled',
        style:
          '.toast { visibility: hidden } @media (max-width: 760px) { .app { position: relative } .mobile-nav { position: absolute; bottom: 0 } }',
      })
      expect(overflow, name + ' at ' + width + 'px').toEqual([])
    }
  }
  await offlineReady(page)
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Time Capsule', level: 1 }),
  ).toBeVisible()
})
