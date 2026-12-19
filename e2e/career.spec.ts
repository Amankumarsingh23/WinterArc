import { offlineReady } from './offline-ready'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

// Every organization, person, project and outcome in this file is fictional.
test.use({ actionTimeout: 15000 })
const route = './#/atlas/career'
async function open(page: Page, path = '') {
  await page.goto(route + (path ? '/' + path : ''))
  await expect(page.locator('.cc-main h1').first()).toBeVisible()
}
const saveButton = (page: Page, what: string) => page.getByRole('button', { name: 'Save ' + what }).first()
async function onboard(page: Page) {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Start your arc' }).click()
  await page.getByRole('dialog').getByLabel('Arc name').fill('Fictional career arc')
  await page.getByRole('dialog').getByLabel('Display name').fill('Reader')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
}

test('capture, enrich, archive and delete achievements, also offline', async ({ page }) => {
  test.setTimeout(120000)
  await open(page)
  await expect(page.getByRole('heading', { name: 'The Career Study' })).toBeVisible()
  await expect(page.getByText('No current role recorded')).toBeVisible()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await offlineReady(page)
  await page.context().setOffline(true)
  await page.reload()
  const capture = page.getByRole('form', { name: 'Quick achievement capture' })
  await capture.getByLabel('What did you accomplish?').fill('Fixed the fictional flaky deploy')
  await capture.getByRole('button', { name: 'Save to Brag Book' }).click()
  await expect(capture.getByRole('status')).toContainText('Saved for')
  await capture.getByRole('button', { name: 'Add detail' }).click()
  await expect(page.getByRole('heading', { name: 'Fixed the fictional flaky deploy' })).toBeVisible()
  await expect(page.getByLabel('Draft — enrich later')).toBeChecked()
  await page.getByLabel('Draft — enrich later').uncheck()
  await page.getByLabel('Result or outcome').fill('Deploys stopped failing for the fictional team')
  await page.getByRole('button', { name: '＋ Add a metric' }).click()
  await page.getByLabel('What was measured').fill('Failed deploys per week')
  await page.getByLabel('Value', { exact: true }).fill('0')
  await page.getByLabel('Unit').fill('failures')
  await page.getByLabel('Private reflection').fill('PRIVATE-NOTE-1')
  await saveButton(page, 'achievement').click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Result or outcome')).toHaveValue('Deploys stopped failing for the fictional team')
  await expect(page.getByLabel('Value', { exact: true })).toHaveValue('0')
  await expect(page.getByText('Earlier versions (1)')).toBeVisible()

  await open(page, 'achievements')
  await page.getByLabel('Search Brag Book').fill('flaky')
  await expect(page.locator('.cc-list li')).toHaveCount(1)
  await page.getByLabel('Search Brag Book').fill('nothing-like-this')
  await expect(page.getByText('Nothing matches these filters.')).toBeVisible()
  await page.getByLabel('Search Brag Book').fill('')
  await page.getByRole('link', { name: /Fixed the fictional flaky deploy/ }).click()
  await page.getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Restore from archive' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete…' }).click()
  await page.getByRole('button', { name: 'Confirm permanent deletion' }).click()
  await expect(page.getByRole('heading', { name: 'Brag Book' })).toBeVisible()
  await expect(page.getByText('Nothing recorded here yet.')).toBeVisible()
  await page.context().setOffline(false)
})

test('experiences keep promotions, overlap and approximate dates; Calendar stays generic', async ({ page }) => {
  test.setTimeout(150000)
  await open(page, 'experiences/new')
  await page.getByLabel('Organization', { exact: true }).fill('Fictional Optics')
  await page.getByLabel('Started').fill('2024-07-15')
  await page.getByLabel('Role 1').fill('Software Engineer')
  await page.getByLabel('From').first().fill('2024-07-15')
  await page.getByLabel('This is current').check()
  await page.getByLabel('Private reflection').fill('PRIVATE-EXPERIENCE')
  await saveButton(page, 'experience').click()
  await expect(page.getByRole('heading', { name: 'Software Engineer · Fictional Optics' })).toBeVisible()
  await page.getByRole('button', { name: /Add a role period/ }).click()
  await page.getByLabel('Role 2').fill('Senior Software Engineer')
  await page.getByLabel('From').nth(1).fill('2026-01-01')
  await saveButton(page, 'experience').click()
  await expect(page.getByRole('heading', { name: 'Senior Software Engineer · Fictional Optics' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Role 1')).toHaveValue('Software Engineer')
  await expect(page.getByLabel('Change').nth(1)).toHaveValue('Promotion')

  await open(page, 'experiences/new')
  await page.getByLabel('Organization', { exact: true }).fill('Fictional Studio')
  await page.getByLabel('Experience type').selectOption('Freelance')
  await page.getByLabel('Started').fill('2025-01')
  await page.getByLabel('Ended').fill('2025-06')
  await page.getByLabel('Dates are approximate').check()
  await page.getByLabel('Role 1').fill('Consultant')
  await saveButton(page, 'experience').click()
  await expect(page.getByRole('heading', { name: 'Consultant · Fictional Studio' })).toBeVisible()
  // An end date before the start is refused in the form.
  await page.getByLabel('Ended').fill('2024-01')
  await saveButton(page, 'experience').click()
  await expect(page.getByRole('alert')).toContainText('ends before it starts')

  await open(page, 'chronicle')
  await page.getByLabel('Milestone category').selectOption('Promotion')
  await expect(page.locator('.cc-moment')).toHaveCount(1)
  await expect(page.locator('.cc-moment')).toContainText('Senior Software Engineer · Fictional Optics')
  await page.getByLabel('Milestone category').selectOption('')
  await page.getByLabel('Organization').selectOption('Fictional Studio')
  await expect(page.locator('.cc-moment')).toContainText('2025-01')

  await open(page, 'machine?date=2025-03-10')
  await expect(page.getByRole('link', { name: 'Software Engineer' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Consultant' })).toBeVisible()
  await open(page, 'machine?date=2026-02-01')
  await expect(page.getByRole('link', { name: 'Senior Software Engineer' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Consultant' })).toHaveCount(0)

  await open(page, 'opportunities/new')
  await page.getByLabel('Organization', { exact: true }).fill('Secret Fictional Corp')
  await page.getByLabel('Role', { exact: true }).fill('Staff Engineer')
  await page.getByLabel('Status', { exact: true }).selectOption('Interviewing')
  await page.getByLabel('Follow up on').fill('2026-12-21')
  await page.getByRole('button', { name: '＋ Add stage' }).click()
  await page.getByLabel('Stage', { exact: true }).fill('Recruiter screen')
  await saveButton(page, 'opportunity').click()
  await expect(page.getByRole('heading', { name: 'Staff Engineer · Secret Fictional Corp' })).toBeVisible()
  await page.goto('./#/atlas/calendar/day?date=2026-12-21')
  await expect(page.getByRole('link', { name: 'Career follow-up' }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Secret Fictional Corp')
})

test('résumé, story bank, decision observatory and promotion portfolio by reference', async ({ page }, info) => {
  test.setTimeout(180000)
  await open(page, 'experiences/new')
  await page.getByLabel('Organization', { exact: true }).fill('Fictional Optics')
  await page.getByLabel('Started').fill('2024-07')
  await page.getByLabel('Role 1').fill('Software Engineer')
  await page.getByLabel('Shareable summary').fill('Builds fictional lens software.')
  await saveButton(page, 'experience').click()
  await expect(page.getByRole('heading', { name: 'Software Engineer · Fictional Optics' })).toBeVisible()

  await open(page, 'achievements/new')
  await page.getByLabel('Achievement', { exact: true }).fill('Cut fictional build time')
  await page.getByLabel('Find role or organization').fill('optics')
  await page.getByRole('button', { name: '＋ Software Engineer · Fictional Optics' }).click()
  await page.getByLabel('Situation').fill('Builds took twenty minutes')
  await page.getByLabel('Action I took').fill('Cached the fictional toolchain')
  await page.getByLabel('Result or outcome').fill('Builds take eight minutes')
  await page.getByLabel('Feedback and recognition').fill('PRIVATE-FEEDBACK')
  await page.getByLabel('Private reflection').fill('PRIVATE-REFLECTION')
  await saveButton(page, 'achievement').click()
  await expect(page.getByRole('heading', { name: 'Cut fictional build time' })).toBeVisible()

  await page.getByRole('link', { name: 'Turn into an interview story' }).click()
  await expect(page.getByRole('heading', { name: 'From the Brag Book' })).toBeVisible()
  await expect(page.locator('.cc-star')).toContainText('Cached the fictional toolchain')
  await page.getByLabel('Ownership').check()
  await page.getByLabel('Concise version (about a minute)').fill('I cached the toolchain.')
  await saveButton(page, 'story').click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

  await open(page, 'resumes/new')
  await page.getByLabel('Résumé name').fill('Fictional platform role')
  await page.getByLabel('Name on résumé').fill('Fictional Person')
  await page.getByLabel('Find experiences and education').fill('optics')
  await page.getByRole('button', { name: '＋ Software Engineer · Fictional Optics' }).click()
  await page.getByLabel('Find achievements').fill('build')
  await page.getByRole('button', { name: '＋ Cut fictional build time' }).click()
  await page.getByLabel('Skills to list').fill('TypeScript, Bazel')
  await page.getByRole('textbox', { name: /^Cut fictional build time/ }).fill('Reduced build time from 20 to 8 minutes')
  await saveButton(page, 'résumé').click()
  await page.getByRole('link', { name: 'Preview and print résumé' }).click()
  const doc = page.getByRole('article', { name: 'Résumé' })
  await expect(doc).toContainText('Reduced build time from 20 to 8 minutes')
  await expect(doc).toContainText('Builds fictional lens software.')
  await expect(doc).not.toContainText('PRIVATE')
  await page.getByLabel('Paper').selectOption('Letter')
  await expect(doc).toHaveClass(/cc-Letter/)
  expect(decodeURIComponent((await page.getByRole('link', { name: 'Download Markdown' }).getAttribute('href'))!)).toContain('# Fictional Person')
  await page.screenshot({ path: process.env.CAREER_ART ? 'docs/atlas/career/print-resume.png' : info.outputPath('print-resume.png'), fullPage: true })
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('navigation', { name: 'Print options' })).toBeHidden()
  await page.pdf({ path: info.outputPath('resume.pdf'), format: 'Letter' })
  await page.emulateMedia({ media: 'screen' })
  // The canonical achievement keeps its own wording.
  await open(page, 'achievements')
  await page.getByRole('link', { name: /Cut fictional build time/ }).click()
  await expect(page.getByLabel('Result or outcome')).toHaveValue('Builds take eight minutes')

  await open(page, 'decisions/new')
  await page.getByLabel('Decision', { exact: true }).fill('Which fictional offer')
  await page.getByLabel('Template').selectOption('Job offers')
  await page.getByLabel('Score Option A on Learning and growth').fill('8')
  await page.getByLabel('Score Option B on Learning and growth').fill('6')
  // Five criteria × weight 5 = 25. Option A = 5×8/25 = 1.60, Option B = 5×6/25 = 1.20.
  await expect(page.getByTestId('weighted-Option A')).toContainText('1.60')
  await expect(page.getByTestId('weighted-Option B')).toContainText('1.20')
  await page.getByLabel('Weight for Learning and growth').fill('10')
  // 10×8 / 30 = 2.67
  await expect(page.getByTestId('weighted-Option A')).toContainText('2.67')
  await page.getByLabel('Decided on').fill('2026-06-01')
  await page.getByLabel('Chosen alternative').selectOption({ label: 'Option A' })
  await saveButton(page, 'decision').click()
  await expect(page.getByText(/Original assumptions, frozen on 2026-06-01/)).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('weighted-Option A')).toContainText('2.67')

  await open(page, 'reviews/new')
  await page.getByLabel('Kind').selectOption('Promotion portfolio')
  await page.getByLabel('Title', { exact: true }).fill('Fictional senior promotion')
  await page.getByLabel('Self-assessment').fill('Ready for broader scope.')
  await page.getByRole('button', { name: '＋ Add evidence section' }).click()
  await page.getByLabel('Find achievements for technical impact').fill('build')
  await page.getByRole('button', { name: '＋ Cut fictional build time' }).click()
  await saveButton(page, 'review').click()
  await page.getByRole('link', { name: 'Open printable promotion portfolio' }).click()
  const portfolio = page.getByRole('article', { name: 'Review preparation' })
  await expect(portfolio).toContainText('Action: Cached the fictional toolchain')
  await expect(portfolio).not.toContainText('PRIVATE')
  await page.screenshot({ path: process.env.CAREER_ART ? 'docs/atlas/career/print-promotion.png' : info.outputPath('print-promotion.png'), fullPage: true })

  await open(page, 'chronicle')
  await page.getByRole('link', { name: 'Print autobiography' }).click()
  const auto = page.getByRole('article', { name: 'Professional Autobiography' })
  await expect(auto).toContainText('Fictional Optics')
  await expect(auto).not.toContainText('PRIVATE')
  await page.screenshot({ path: process.env.CAREER_ART ? 'docs/atlas/career/print-autobiography.png' : info.outputPath('print-autobiography.png'), fullPage: true })
  await page.goto(route + '/print/brag')
  await expect(page.getByRole('article', { name: 'Brag Book' })).not.toContainText('PRIVATE')
  await page.getByLabel(/Include private reflections/).check()
  await expect(page.getByRole('article', { name: 'Brag Book' })).toContainText('PRIVATE-REFLECTION')
})

test('demo workspace isolation, Home privacy and backup restore', async ({ page, browser }, info) => {
  test.setTimeout(150000)
  await onboard(page)
  await open(page)
  const capture = page.getByRole('form', { name: 'Quick achievement capture' })
  await capture.getByLabel('What did you accomplish?').fill('Fictional confidential-sounding win')
  await capture.getByRole('button', { name: 'Save to Brag Book' }).click()
  await expect(capture.getByRole('status')).toContainText('Saved for')
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Welcome back, Reader.' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Fictional confidential-sounding win')
  await page.goto('./#/atlas/modules')
  await expect(page.getByRole('link', { name: /Career Chronicle/ }).first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Fictional confidential-sounding win')

  await page.evaluate(() => localStorage.setItem('winter-arc-demo', '1'))
  await page.reload()
  await open(page)
  await expect(page.locator('.cc-demo')).toHaveText('Demo workspace')
  await expect(page.getByText('Fictional confidential-sounding win')).toHaveCount(0)
  await page.evaluate(() => localStorage.removeItem('winter-arc-demo'))
  await page.reload()
  await open(page)
  await expect(page.getByText('Fictional confidential-sounding win')).toBeVisible()

  await page.goto('./#/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = info.outputPath('fictional-career.zip')
  await (await downloading).saveAs(path)
  const manifest = JSON.parse(strFromU8(unzipSync(await readFile(path))['manifest.json']))
  expect(manifest.version).toBe(23)
  expect(manifest.data.careerAchievements.map((a: { title: string }) => a.title)).toEqual(['Fictional confidential-sounding win'])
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
    await open(other, 'achievements')
    await expect(other.getByRole('link', { name: /Fictional confidential-sounding win/ })).toBeVisible()
  } finally {
    await fresh.close()
  }
})

/** Writes a fictional professional archive straight to IndexedDB with complete, schema-valid rows. */
async function seed(page: Page, scale: { achievements: number; projects: number; opportunities: number; journal: number; experiences: number; credentials: number }) {
  await open(page)
  return page.evaluate(async (scale) => {
    const req = indexedDB.open('WinterArc')
    const db = await new Promise<IDBDatabase>((ok, fail) => { req.onsuccess = () => ok(req.result); req.onerror = () => fail(req.error) })
    const at = '2025-01-01T09:00:00.000Z'
    const base = (id: string, i: number) => ({ id, created: at, updated: new Date(Date.parse(at) + i * 60000).toISOString(), refs: [], history: [], archived: false })
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = (i: number) => String(2010 + (i % 16)) + '-' + pad((i % 12) + 1) + '-' + pad((i % 27) + 1)
    const orgs = ['Fictional Optics', 'Fictional Labs', 'Fictional Studio', 'Fictional Health', 'Fictional Robotics', 'Fictional University']
    const words = (...p: string[]) => [...new Set(p.join(' ').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2))]
    const cats = ['Technical contribution', 'Business impact', 'Ownership', 'Leadership', 'Collaboration', 'Mentoring', 'Innovation', 'Reliability', 'Learning', 'Communication', 'Customer impact', 'Recognition']
    const experiences = Array.from({ length: scale.experiences }, (_, i) => ({
      ...base('e' + i, i), type: i === 0 ? 'Education' : i % 7 === 0 ? 'Internship' : i % 11 === 0 ? 'Freelance' : 'Employment', customType: '', organization: orgs[i % orgs.length] + (i > 5 ? ' ' + i : ''), location: 'Fictional City', workMode: i % 2 ? 'Hybrid' : 'On-site',
      start: day(i * 3).slice(0, 7), end: i === scale.experiences - 1 ? '' : day(i * 3 + 2).slice(0, 7), approximate: i % 5 === 0, current: i === scale.experiences - 1,
      roles: [{ id: 'r0', title: ['Engineer', 'Analyst', 'Researcher', 'Designer'][i % 4], team: 'Fictional team', change: 'Started', start: day(i * 3).slice(0, 7), end: '', responsibilities: '' }, ...(i % 3 === 0 ? [{ id: 'r1', title: 'Senior ' + ['Engineer', 'Analyst', 'Researcher', 'Designer'][i % 4], team: 'Fictional team', change: 'Promotion', start: day(i * 3 + 1).slice(0, 7), end: '', responsibilities: '' }] : [])],
      responsibilities: 'Fictional responsibilities.', skills: ['TypeScript', 'Optics'], shareable: 'Built fictional systems for fictional customers.', reflection: 'Private fictional reflection.',
    }))
    const projects = Array.from({ length: scale.projects }, (_, i) => ({
      ...base('p' + i, i), title: 'Fictional project ' + i, experienceId: 'e' + (i % scale.experiences), collaboration: i % 2 ? 'Collaborative' : 'Individual', status: ['Active', 'Completed', 'Paused', 'Completed'][i % 4], start: day(i).slice(0, 7), end: i % 4 === 1 ? day(i + 1).slice(0, 7) : '',
      description: 'A fictional project.', responsibilities: '', contribution: 'Built the fictional core.', teamOutcome: '', skills: ['TypeScript'], tools: ['Vite'], challenges: '', outcomes: 'Shipped.', lessons: '', metrics: [], links: [], reflection: '',
    }))
    const achievements = Array.from({ length: scale.achievements }, (_, i) => {
      const title = (['Shipped', 'Mentored', 'Fixed', 'Designed', 'Presented'][i % 5]) + ' fictional item ' + i
      const category = cats[i % cats.length]
      return { ...base('a' + i, i), title, date: day(i), experienceId: 'e' + (i % scale.experiences), ...(i % 3 ? { projectId: 'p' + (i % Math.max(1, scale.projects)) } : {}), category, structure: 'STAR', draft: i % 50 === 0, hall: i % 40 === 0 ? 'Award' : i % 97 === 0 ? 'First' : '',
        situation: 'Fictional situation.', task: 'Fictional task.', action: 'Fictional action.', result: 'Fictional result ' + i + '.', qualitative: '', metrics: i % 4 ? [] : [{ id: 'm', label: 'Latency', value: String(i % 90), unit: 'ms', context: 'Fictional benchmark', measured: '', evidence: '' }], skills: ['TypeScript', 'Leadership'].slice(0, (i % 2) + 1), tags: ['tag' + (i % 20)], evidence: '', feedback: '', reflection: 'Private ' + i, terms: [...words(title, 'tag' + (i % 20), category), ...(i % 50 === 0 ? ['__draft'] : [])] }
    })
    const opportunities = Array.from({ length: scale.opportunities }, (_, i) => ({
      ...base('o' + i, i), organization: 'Fictional Employer ' + (i % 300), role: 'Fictional role ' + i, source: 'Referral', applied: day(i), location: '', status: ['Applied', 'Interviewing', 'Not selected', 'Withdrawn', 'Declined', 'Accepted'][i % 6], historical: i % 6 > 1, stages: [{ id: 's', name: 'Screen', date: day(i), outcome: 'Done', notes: '' }], followUp: '', preparation: '', offerEstimate: '', decision: '', rationale: '', storyIds: [], projectIds: [], reflection: '',
    }))
    const journal = Array.from({ length: scale.journal }, (_, i) => ({ ...base('j' + i, i), kind: ['Lesson', 'Reflection', 'Leadership observation', 'Person', 'Professional event'][i % 5], title: 'Fictional note ' + i, date: day(i), body: 'Fictional writing.', relationship: i % 5 === 3 ? 'Mentor' : '', includeInExports: i % 2 === 0 }))
    const credentials = Array.from({ length: scale.credentials }, (_, i) => ({ ...base('c' + i, i), name: 'Fictional certificate ' + i, issuer: 'Fictional Institute', type: 'Certification', status: ['Earned', 'Expired', 'Planned', 'In progress'][i % 4], issued: day(i).slice(0, 7), expires: i % 4 === 0 ? '2028-0' + ((i % 9) + 1) + '-01' : '', verification: '', skills: [], renewal: '', calendar: i % 8 === 0, reflection: '' }))
    const goals = [{ ...base('g1', 1), title: 'Lead a fictional platform team', motivation: 'Growth', target: '2027', status: 'Active', milestones: [{ id: 'm1', title: 'Run a design review', done: true, date: '2025-04' }, { id: 'm2', title: 'Mentor two engineers', done: false, date: '' }], skills: ['Leadership'], projectIds: [], evidenceIds: [], reflection: '' }]
    const put = (store: string, rows: object[]) => new Promise<void>((ok, fail) => { const t = db.transaction(store, 'readwrite'); const s = t.objectStore(store); for (const r of rows) s.put(r); t.oncomplete = () => ok(); t.onerror = () => fail(t.error) })
    const t0 = performance.now()
    await put('careerExperiences', experiences); await put('careerProjects', projects); await put('careerAchievements', achievements)
    await put('careerOpportunities', opportunities); await put('careerJournal', journal); await put('careerCredentials', credentials); await put('careerGoals', goals)
    db.close()
    // Raw IndexedDB writes bypass Dexie's change notifications, so the app is reloaded below.
    return { seededMs: Math.round(performance.now() - t0), total: experiences.length + projects.length + achievements.length + opportunities.length + journal.length + credentials.length + 1 }
  }, scale).then(async (r) => { await page.reload(); await expect(page.locator('.cc-main h1').first()).toBeVisible(); return r })
}

test('Study, Archive and Compact directions on desktop and mobile', async ({ page }, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message))
  await seed(page, { achievements: 80, projects: 18, opportunities: 12, journal: 15, experiences: 7, credentials: 8 })
  const shot = async (name: string, width: number) => {
    await page.evaluate(() => document.fonts.ready)
    const wide = await page.evaluate((w) => [...document.querySelectorAll('.cc *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.cc-nav, .cc-strip, .cc-matrix')).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + (e.textContent ?? '').slice(0, 40)), width)
    expect(wide, name + ' overflows at ' + width).toEqual([])
    await page.screenshot({ fullPage: true, path: process.env.CAREER_ART ? 'docs/atlas/career/' + name + '-' + width + '.png' : info.outputPath(name + '-' + width + '.png') })
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const layout of ['Study', 'Archive', 'Compact']) {
      await open(page)
      await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption(layout)
      await expect(page.locator('.cc.cc-' + layout)).toBeVisible()
      await open(page)
      await shot(layout.toLowerCase() + '-home', width)
      await open(page, 'achievements')
      await shot(layout.toLowerCase() + '-brag', width)
    }
    await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption('Study')
    for (const room of ['chronicle', 'projects', 'hall', 'experiences', 'experiences/e6', 'achievements/a0', 'credentials', 'goals/g1', 'opportunities', 'decisions/new', 'reviews/new', 'resumes/new', 'stories', 'journal', 'wrapped?year=2024', 'machine?date=2024-06-01']) {
      await open(page, room).catch((e) => { throw Error(room + ': ' + errors.join(' | ') + ' ' + String(e).slice(0, 200)) })
      await expect(page.locator('[role=alert]')).toHaveCount(0)
      await shot(room.replace(/[/?=]/g, '-'), width)
    }
  }
  expect(errors).toEqual([])
})

test('10,000-achievement fictional archive stays responsive', async ({ page }) => {
  test.setTimeout(600000)
  const out: Record<string, number> = {}
  const seeded = await seed(page, { achievements: 10000, projects: 3000, opportunities: 3000, journal: 3000, experiences: 300, credentials: 600 })
  Object.assign(out, seeded)
  const time = async (label: string, run: () => Promise<unknown>) => { const t = Date.now(); await run(); out[label] = Date.now() - t }
  await time('studyMs', async () => { await page.reload(); await expect(page.getByRole('heading', { name: 'Recent achievements' })).toBeVisible(); await expect(page.locator('.cc-card').first().locator('li').first()).toBeVisible() })
  await time('bragMs', async () => { await open(page, 'achievements'); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('olderPageMs', async () => { await page.getByRole('button', { name: 'Older' }).click(); await expect(page).toHaveURL(/page=1/); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('searchMs', async () => { await page.getByLabel('Search Brag Book').fill('item 9999'); await expect(page.getByRole('link', { name: /Presented fictional item 9999$/ })).toBeVisible() })
  await time('broadSearchMs', async () => { await page.getByLabel('Search Brag Book').fill('mentored'); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('categoryMs', async () => { await page.getByLabel('Search Brag Book').fill(''); await page.getByLabel('Filter').selectOption('Leadership'); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('chronicleMs', async () => { await open(page, 'chronicle'); await expect(page.locator('.cc-moment')).toHaveCount(60) })
  await time('hallMs', async () => { await open(page, 'hall'); await expect(page.locator('.cc-exhibits li').first()).toBeVisible() })
  await time('projectsMs', async () => { await open(page, 'projects'); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('opportunitiesMs', async () => { await open(page, 'opportunities'); await expect(page.locator('.cc-list li')).toHaveCount(24) })
  await time('wrappedMs', async () => { await open(page, 'wrapped?year=2024'); await expect(page.getByRole('heading', { name: /documented achievements/ })).toBeVisible() })
  await time('machineMs', async () => { await open(page, 'machine?date=2020-06-15'); await expect(page.getByRole('heading', { name: 'Roles held' })).toBeVisible() })
  await time('bragPrintMonthMs', async () => { await page.goto(route + '/print/brag?from=2024-03-01&to=2024-03-31'); await expect(page.getByRole('article', { name: 'Brag Book' }).locator('h3').first()).toBeVisible() })
  await time('autobiographyMs', async () => { await page.goto(route + '/print/autobiography'); await expect(page.getByRole('article', { name: 'Professional Autobiography' }).locator('h3').first()).toBeVisible() })
  await time('captureMs', async () => {
    await open(page)
    const capture = page.getByRole('form', { name: 'Quick achievement capture' })
    await capture.getByLabel('What did you accomplish?').fill('Benchmark capture')
    await capture.getByRole('button', { name: 'Save to Brag Book' }).click()
    await expect(capture.getByRole('status')).toContainText('Saved for')
  })
  await time('homeMs', async () => { await page.goto('./#/atlas'); await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible() })
  console.log('CAREER_BENCHMARK ' + JSON.stringify(out))
})
