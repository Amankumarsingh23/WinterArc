import type { Page } from '@playwright/test'

/**
 * Waits until the page can genuinely survive going offline: an activated service worker controls
 * it, and the app shell plus every same-origin script and stylesheet this page has loaded so far
 * (including lazily imported chunks) is present in CacheStorage. This replaces fixed delays and a
 * bare `serviceWorker.ready`, which resolves before the worker controls the page and before a
 * first-visit precache has finished on a slow network.
 */
export async function offlineReady(page: Page, timeout = 90000) {
  await page.waitForFunction(
    async () => {
      if (!('serviceWorker' in navigator) || !('caches' in window)) return false
      const registration = await navigator.serviceWorker.getRegistration()
      if (
        !registration?.active ||
        registration.active.state !== 'activated' ||
        !navigator.serviceWorker.controller
      )
        return false
      const shell = new URL('./', location.href)
      shell.hash = ''
      shell.search = ''
      const assets = performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name))
        .filter(
          (url) =>
            url.origin === location.origin && /\.(js|css)$/.test(url.pathname),
        )
        .map((url) => url.href)
      for (const url of [shell.href + 'index.html', ...new Set(assets)])
        if (!(await caches.match(url, { ignoreSearch: true }))) return false
      return true
    },
    undefined,
    { timeout, polling: 250 },
  )
}
