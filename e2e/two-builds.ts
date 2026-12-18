import { expect, type Browser, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'

/** Helpers for tests that run two real production builds on one origin, as a deployment does. */
const base = '/WinterArc/'
/** One origin whose files can be switched from one build to the other, as a deployment does. */
export async function site(first: string) {
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
  const state = { root: resolve(first) }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file = path.slice(base.length) || 'index.html'
    if (!path.startsWith(base) || !/^[\w./-]+$/.test(file) || file.includes('..')) return void res.writeHead(404).end()
    try {
      const body = await readFile(resolve(state.root, file))
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body)
    } catch { res.writeHead(404).end() }
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const url = 'http://127.0.0.1:' + (server.address() as { port: number }).port + base
  return { url, serve: (root: string) => { state.root = resolve(root) }, close: () => { server.closeAllConnections(); server.close() } }
}
export type Dump = Record<string, unknown[]>
/** Every row of every store, pictures as their exact bytes. */
export async function dump(page: Page): Promise<Dump> {
  const raw = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, fail) => { const o = indexedDB.open('WinterArc'); o.onsuccess = () => ok(o.result); o.onerror = () => fail(o.error) })
    const out: Record<string, unknown[]> = {}
    for (const name of [...db.objectStoreNames].sort()) {
      const rows = await new Promise<Record<string, unknown>[]>((ok) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result) })
      out[name] = await Promise.all(rows.map(async (row) => {
        const copy = { ...row }
        for (const [k, v] of Object.entries(row)) if (v instanceof Blob) copy[k] = 'bytes:' + [...new Uint8Array(await v.arrayBuffer())].map((b) => b.toString(16).padStart(2, '0')).join('')
        return copy
      }))
    }
    db.close()
    return out
  })
  return JSON.parse(JSON.stringify(raw, (_, v) => (typeof v === 'string' && v.startsWith('bytes:') ? 'sha256:' + createHash('sha256').update(v).digest('hex') + ':' + (v.length - 6) / 2 : v)))
}
export const counts = (d: Dump) => Object.fromEntries(Object.entries(d).filter(([, rows]) => rows.length).map(([k, rows]) => [k, rows.length]))
export const manifest = async (zip: string) => JSON.parse(strFromU8(unzipSync(await readFile(zip))['manifest.json'])) as { version: number; data: Record<string, Record<string, unknown>[]> }

export async function open(browser: Browser, url: string, options = {}) {
  const context = await browser.newContext({ baseURL: url, serviceWorkers: 'block', ...options })
  return { context, page: await context.newPage() }
}
export async function onboard(page: Page, arc: string) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill(arc)
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}
export async function exportBackup(page: Page, to: string) {
  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  await (await downloading).saveAs(to)
  await expect(page.locator('.toast')).toContainText('Backup downloaded')
  return to
}
export async function restoreBackup(page: Page, zip: string) {
  await page.goto('./#/settings')
  await page.getByLabel('Import backup').setInputFiles(zip)
  const review = page.getByRole('dialog')
  await review.getByText('Replace all records', { exact: false }).click()
  await review.getByRole('button', { name: 'Confirm replace' }).click()
  await expect(page.locator('.toast')).toContainText('Backup restored')
}
