import { expect, test, type Page } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'

// Older builds must refuse a newer backup before reading any record.
// ATLAS_OLDER_DISTS is a comma-separated list of built baselines (same Pages base as this build).
const dists = (process.env.ATLAS_OLDER_DISTS ?? '').split(',').filter(Boolean)
const base = '/WinterArc/'

async function onboard(page: Page, url: string, arc: string) {
  await page.goto(url + '#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill(arc)
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}
function serve(root: string) {
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file = path.slice(base.length) || 'index.html'
    if (!path.startsWith(base) || !/^[\w./-]+$/.test(file) || file.includes('..')) return void res.writeHead(404).end()
    try { res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(await readFile(resolve(root, file))) } catch { res.writeHead(404).end() }
  })
  return new Promise<{ url: string; close: () => void }>((ok) => server.listen(0, '127.0.0.1', () => {
    const a = server.address() as { port: number }
    ok({ url: 'http://127.0.0.1:' + a.port + base, close: () => server.close() })
  }))
}

test('older builds refuse a current backup without changing their workspace', async ({ page, browser }, info) => {
  test.skip(!dists.length, 'Set ATLAS_OLDER_DISTS to built baselines')
  test.setTimeout(240000)
  await onboard(page, './', 'Fictional candidate arc')
  await page.goto('./#/atlas/admin/documents/new')
  await page.getByLabel('Document name').fill('Fictional deed')
  await page.getByRole('button', { name: 'Save document' }).first().click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const zip = info.outputPath('fictional-current.zip')
  await (await downloading).saveAs(zip)
  expect(JSON.parse(strFromU8(unzipSync(await readFile(zip))['manifest.json'])).version).toBe(21)
  for (const dist of dists) {
    const server = await serve(dist)
    const context = await browser.newContext()
    try {
      const old = await context.newPage()
      await onboard(old, server.url, 'Fictional older arc')
      await old.goto(server.url + '#/settings')
      await old.getByLabel('Import backup').setInputFiles(zip)
      await expect(old.getByText('This ZIP backup version is unsupported.').first(), dist).toBeVisible()
      await expect(old.getByRole('button', { name: 'Confirm replace' })).toHaveCount(0)
      await old.goto(server.url + '#/')
      await expect(old.getByText('Fictional older arc').first()).toBeVisible()
    } finally {
      await context.close()
      server.close()
    }
  }
})
