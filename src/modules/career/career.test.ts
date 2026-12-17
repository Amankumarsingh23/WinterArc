import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { keys, WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { weigh, careerKeys } from '../../core/career-schema'
import { project } from '../calendar/projection'
import { resolveSource } from '../brain/repository'
import * as money from '../money/compose'
import { blankTransaction, bookOf, saveRecord, saveTransaction, verifyRollups } from '../money/ledger'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { achievementPage, chronicle, compensation, Conflict, machine, remove, save, wrapped } from './repository'
import { composeBrag, composeResume, composeReview, toMarkdown, toText } from './compose'

// All organizations, people and outcomes below are fictional.
let db = new WinterDB(), demo = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await demo.delete()
  db = new WinterDB(); demo = new WinterDB(true)
})
const role = (id: string, title: string, start: string, change = 'Started', end = '') => ({ id, title, team: 'Fictional Optics Team', change, start, end, responsibilities: '' })

async function career() {
  const study = await save(db, 'careerExperiences', { id: 'uni', type: 'Education', organization: 'Fictional University', start: '2020', end: '2024', approximate: true, roles: [role('b', 'B.Tech, Fictional Engineering', '2020')], shareable: 'Graduated with a fictional thesis.', reflection: 'PRIVATE-UNI' })
  const intern = await save(db, 'careerExperiences', { id: 'intern', type: 'Internship', organization: 'Fictional Labs', start: '2023-05', end: '2023-07', roles: [role('i1', 'Research intern', '2023-05')] })
  const job = await save(db, 'careerExperiences', { id: 'job', type: 'Employment', organization: 'Fictional Optics', start: '2024-07-15', current: true, roles: [role('r1', 'Software Engineer', '2024-07-15')], shareable: 'Builds fictional lens software.', reflection: 'PRIVATE-JOB' })
  return { study, intern, job }
}

describe('professional history', () => {
  it('keeps approximate dates, overlapping roles and historical titles through a promotion', async () => {
    const { job } = await career()
    // Overlap: a freelance engagement alongside employment.
    await save(db, 'careerExperiences', { id: 'side', type: 'Freelance', organization: 'Fictional Studio', start: '2025-01', end: '2025-06', roles: [role('f', 'Consultant', '2025-01')] })
    const promoted = await save(db, 'careerExperiences', { roles: [{ ...job.roles[0], end: '2025-12-31' }, role('r2', 'Senior Software Engineer', '2026-01-01', 'Promotion')] }, job, 'Promotion')
    expect(promoted.roles.map((r) => r.title)).toEqual(['Software Engineer', 'Senior Software Engineer'])
    expect(promoted.history).toHaveLength(1)
    expect(JSON.parse(promoted.history[0].data).roles).toHaveLength(1)
    expect((await db.rows('careerExperiences').get('uni'))!.start).toBe('2020')

    const before = await machine(db, '2025-03-10')
    expect(before.roles.map((r) => r.role.title).sort()).toEqual(['Consultant', 'Software Engineer'])
    const after = await machine(db, '2026-02-01')
    expect(after.roles.map((r) => r.role.title)).toEqual(['Senior Software Engineer'])
    expect((await machine(db, '2019-01-01')).roles).toEqual([])

    const moments = await chronicle(db)
    expect(moments.find((m) => m.category === 'Promotion')?.title).toBe('Senior Software Engineer · Fictional Optics')
    expect(moments.find((m) => m.category === 'Education')).toMatchObject({ date: '2020', approximate: true })
    await expect(save(db, 'careerExperiences', { type: 'Employment', organization: 'X', start: '2025', end: '2024' })).rejects.toThrow()
  })

  it('refuses a stale save and never cascades deletions outside Career Chronicle', async () => {
    const { job } = await career()
    await saveRecord(db, 'moneyCompensation', { id: 'pkg', created: job.created, updated: job.created, employer: 'Fictional Optics', role: 'Software Engineer', status: 'Current', effective: '2024-07-15', currency: 'INR', ctc: 1_200_000_00, components: [], notes: '' })
    const linked = await save(db, 'careerExperiences', { refs: [{ table: 'moneyCompensation', id: 'pkg' }] }, job)
    await expect(save(db, 'careerExperiences', { location: 'Elsewhere' }, job)).rejects.toBeInstanceOf(Conflict)
    const project = await save(db, 'careerProjects', { title: 'Fictional lens tool', experienceId: 'job' })
    const win = await save(db, 'careerAchievements', { title: 'Shipped lens tool', experienceId: 'job', projectId: project.id })
    const story = await save(db, 'careerStories', { title: 'Ownership story', achievementId: win.id })
    await save(db, 'careerResumes', { title: 'Master', achievementIds: [win.id], experienceIds: ['job'] })
    await remove(db, 'careerExperiences', linked.id)
    expect(await db.rows('moneyCompensation').get('pkg')).toBeDefined()
    expect((await db.rows('careerAchievements').get(win.id))!.experienceId).toBeUndefined()
    await remove(db, 'careerAchievements', win.id)
    expect((await db.rows('careerStories').get(story.id))!.achievementId).toBeUndefined()
    expect((await db.rows('careerResumes').toArray())[0].achievementIds).toEqual([])
    expect(await db.rows('careerProjects').get(project.id)).toBeDefined()
  })
})

describe('Brag Book and goals', () => {
  it('captures drafts quickly, enriches later and pages by indexed search', async () => {
    for (let i = 0; i < 60; i++) await save(db, 'careerAchievements', { title: (i % 3 ? 'Reliability fix ' : 'Mentored intern ') + i, date: '2025-' + String((i % 12) + 1).padStart(2, '0') + '-10', category: i % 3 ? 'Reliability' : 'Mentoring', draft: i % 10 === 0, tags: i % 3 ? ['oncall'] : ['people'] })
    const first = await achievementPage(db, { size: 24 })
    expect(first.rows).toHaveLength(24)
    expect(first.more).toBe(true)
    expect(first.rows[0].date >= first.rows[23].date).toBe(true)
    const mentoring = await achievementPage(db, { q: 'mentored', size: 100 })
    expect(mentoring.rows).toHaveLength(20)
    expect((await achievementPage(db, { q: 'oncall fix', size: 100 })).rows).toHaveLength(40)
    expect((await achievementPage(db, { drafts: true, size: 100 })).rows).toHaveLength(6)
    expect((await achievementPage(db, { category: 'Mentoring', size: 100 })).rows).toHaveLength(20)
    const draft = (await achievementPage(db, { drafts: true, size: 1 })).rows[0]
    const enriched = await save(db, 'careerAchievements', { draft: false, structure: 'CAR', situation: 'Fictional outage', action: 'Added retries', result: 'Fewer pages', metrics: [{ id: 'm', label: 'Pages per week', value: '3', unit: 'fewer', context: 'Fictional team rota', measured: '2025-09' }] }, draft)
    expect(draft.terms).toContain('__draft')
    expect(enriched.terms).toContain(draft.category.toLowerCase())
    expect(enriched.terms).not.toContain('__draft')
    expect((await achievementPage(db, { drafts: true, size: 100 })).rows).toHaveLength(5)
    const brag = composeBrag([enriched])
    expect(toText(brag)).toContain('Challenge: Fictional outage')
    expect(toText(brag)).toContain('Pages per week: 3 fewer (Fictional team rota)')
  })

  it('records the goal lifecycle without treating a change of course as failure', async () => {
    const goal = await save(db, 'careerGoals', { title: 'Become a fictional staff engineer', status: 'Active', milestones: [{ id: 'm', title: 'Lead a design', done: false, date: '' }] })
    const done = await save(db, 'careerGoals', { milestones: [{ id: 'm', title: 'Lead a design', done: true, date: '2025-06' }] }, goal)
    const changed = await save(db, 'careerGoals', { status: 'Changed course', reflection: 'Chose management instead.' }, done, 'Changed course')
    expect(changed.history.map((h) => h.note)).toEqual(['Edited', 'Changed course'])
    expect(changed.status).toBe('Changed course')
  })
})

describe('opportunities, decisions and calendar privacy', () => {
  it('weights decisions transparently and freezes the original assumptions', async () => {
    const alternatives = [{ id: 'a', name: 'Fictional Lab', notes: '' }, { id: 'b', name: 'Fictional Optics', notes: '' }]
    const criteria = [{ id: 'grow', name: 'Growth', weight: 6, mustHave: false }, { id: 'remote', name: 'Remote', weight: 4, mustHave: true }]
    const scores = [{ alternative: 'a', criterion: 'grow', score: 9 }, { alternative: 'a', criterion: 'remote', score: 0 }, { alternative: 'b', criterion: 'grow', score: 6 }, { alternative: 'b', criterion: 'remote', score: 8 }]
    // a = (6×9 + 4×0) / 10 = 5.4; b = (6×6 + 4×8) / 10 = 6.8
    expect(weigh({ alternatives, criteria, scores })).toEqual([
      { id: 'a', name: 'Fictional Lab', score: 5.4, missing: 0, failing: ['Remote'] },
      { id: 'b', name: 'Fictional Optics', score: 6.8, missing: 0, failing: [] },
    ])
    const d = await save(db, 'careerDecisions', { title: 'Which offer', alternatives, criteria, scores, decided: '2025-06-01', chosen: 'b' })
    const frozen = JSON.parse(d.original)
    const later = await save(db, 'careerDecisions', { criteria: criteria.map((c) => ({ ...c, weight: 10 })), later: 'Good call.' }, d)
    expect(later.original).toBe(d.original)
    expect(weigh(frozen)[1].score).toBe(6.8)
  })

  it('projects only generic, dated professional events into Life Calendar and the Day Machine', async () => {
    await save(db, 'careerOpportunities', { organization: 'Secret Fictional Corp', role: 'Engineer', status: 'Interviewing', followUp: '2026-03-02', stages: [{ id: 's', name: 'Onsite', date: '2026-03-05', outcome: 'Upcoming', notes: '' }] })
    await save(db, 'careerOpportunities', { organization: 'Old Fictional Corp', role: 'Engineer', status: 'Not selected', historical: true, followUp: '2026-03-03' })
    await save(db, 'careerCredentials', { name: 'Fictional cert', status: 'Earned', issued: '2023', expires: '2026-03-20', calendar: true })
    await save(db, 'careerCredentials', { name: 'Hidden cert', status: 'Earned', issued: '2023', expires: '2026-03-21' })
    await save(db, 'careerAchievements', { title: 'Confidential-ish win', date: '2026-03-10' })
    await save(db, 'careerAchievements', { title: 'Approximate win', date: '2026-03' })
    const events = await project({ db, range: { from: '2026-03-01', to: '2026-03-31' }, zone: 'Asia/Kolkata' })
    const career = events.filter((e) => e.world === 'Career')
    expect(career.map((e) => [e.date, e.title]).sort()).toEqual([['2026-03-02', 'Career follow-up'], ['2026-03-05', 'Interview stage'], ['2026-03-10', 'Professional achievement'], ['2026-03-20', 'Credential renewal']])
    expect(JSON.stringify(career)).not.toMatch(/Secret|Confidential|Fictional cert/)
    const day = await project({ db, range: { from: '2026-03-05', to: '2026-03-05' }, zone: 'Asia/Kolkata' })
    expect(day.filter((e) => e.world === 'Career')).toHaveLength(1)
    expect(await project({ db, range: { from: '2026-03-01', to: '2026-03-31' }, zone: 'Asia/Kolkata', resurfacing: true }).then((x) => x.filter((e) => e.world === 'Career'))).toEqual([])
  })
})

describe('documents', () => {
  it('composes a résumé from selected records without private notes, compensation or source edits', async () => {
    const { job, study } = await career()
    const win = await save(db, 'careerAchievements', { title: 'Cut build time', experienceId: 'job', result: 'Builds 40% faster', reflection: 'PRIVATE-WIN', feedback: 'PRIVATE-FEEDBACK', metrics: [{ id: 'm', label: 'Build time', value: '40', unit: '% lower', context: 'Fictional CI', measured: '2025-02' }] })
    const proj = await save(db, 'careerProjects', { title: 'Fictional lens tool', collaboration: 'Collaborative', contribution: 'Wrote the solver', teamOutcome: 'Team shipped v1', reflection: 'PRIVATE-PROJECT', tools: ['TypeScript'] })
    const cred = await save(db, 'careerCredentials', { name: 'Fictional cloud cert', issuer: 'Fictional Institute', status: 'Earned', issued: '2025-02' })
    const planned = await save(db, 'careerCredentials', { name: 'Planned cert', status: 'Planned' })
    const resume = await save(db, 'careerResumes', { title: 'Targeted', name: 'Fictional Person', headline: 'Software engineer', experienceIds: [job.id, study.id], achievementIds: [win.id], projectIds: [proj.id], credentialIds: [cred.id, planned.id], skills: ['TypeScript'], wording: { [proj.id]: 'Designed the optical solver' }, order: ['Experience', 'Projects', 'Education', 'Credentials', 'Skills'] })
    const lib = { experiences: await db.rows('careerExperiences').toArray(), achievements: await db.rows('careerAchievements').toArray(), projects: await db.rows('careerProjects').toArray(), credentials: await db.rows('careerCredentials').toArray() }
    const doc = composeResume(resume, lib)
    const md = toMarkdown(doc)
    expect(doc.sections.map((s) => s.heading)).toEqual(['Experience', 'Projects', 'Education', 'Credentials', 'Skills'])
    expect(md).toContain('Cut build time: Builds 40% faster — Build time: 40 % lower (Fictional CI)')
    expect(md).toContain('Designed the optical solver')
    expect(md).not.toMatch(/PRIVATE|Planned cert|ctc|₹/)
    expect((await db.rows('careerProjects').get(proj.id))!.contribution).toBe('Wrote the solver')
    expect(toText(doc).split('\n')[0]).toBe('FICTIONAL PERSON')
  })

  it('builds review and promotion portfolios by reference', async () => {
    const a = await save(db, 'careerAchievements', { title: 'Mentored two interns', category: 'Mentoring', situation: 'New interns', action: 'Weekly pairing', result: 'Both shipped' })
    const p = await save(db, 'careerProjects', { title: 'Fictional pipeline', contribution: 'Owned rollout' })
    const r = await save(db, 'careerReviews', { kind: 'Promotion portfolio', title: 'Senior case 2026', start: '2025-01', end: '2025-12', selfAssessment: 'Ready for more scope', sections: [{ id: 's', heading: 'Leadership', theme: 'Leadership', achievementIds: [a.id], projectIds: [p.id], note: '' }] })
    await save(db, 'careerAchievements', { result: 'Both shipped and stayed' }, a)
    const doc = composeReview(r, await db.rows('careerAchievements').toArray(), await db.rows('careerProjects').toArray())
    expect(toText(doc)).toContain('Result: Both shipped and stayed')
    expect(toText(doc)).toContain('Owned rollout')
    expect(doc.note).toMatch(/Not an employer document/)
  })
})

describe('integrations, Data Studio and durability', () => {
  it('reads MoneyOS compensation live and distinguishes offered from received pay', async () => {
    const t = '2025-01-01T00:00:00.000Z'
    await saveRecord(db, 'moneyAccounts', { id: 'bank', created: t, updated: t, name: 'Fictional bank', kind: 'Savings account', currency: 'INR', archived: false, reconciliations: [] })
    await saveRecord(db, 'moneyCompensation', { id: 'offer', created: t, updated: t, employer: 'Fictional Lab', role: 'Researcher', status: 'Offer', effective: '2025-08-01', currency: 'INR', ctc: 900_000_00, components: [], notes: '' })
    await saveRecord(db, 'moneyCompensation', { id: 'current', created: t, updated: t, employer: 'Fictional Optics', status: 'Current', effective: '2024-07-15', currency: 'INR', ctc: 1_200_000_00, components: [], notes: '' })
    await saveTransaction(db, { ...blankTransaction('2024-07-31'), ...money.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: 80_000_00 }]), compensationId: 'current' })
    const before = await db.rows('moneyTransactions').count()
    const o = await save(db, 'careerOpportunities', { organization: 'Fictional Lab', role: 'Researcher', status: 'Offer', compensationId: 'offer', offerEstimate: 'Estimate only' })
    const linked = await compensation(db, ['offer', 'current'])
    expect(linked.map((c) => [c.record.status, c.received])).toEqual([['Offer', 0], ['Current', 1]])
    await saveRecord(db, 'moneyCompensation', { ...(await db.rows('moneyCompensation').get('offer'))!, status: 'Accepted' }, (await db.rows('moneyCompensation').get('offer'))!.updated)
    expect((await compensation(db, ['offer']))[0].record.status).toBe('Accepted')
    await remove(db, 'careerOpportunities', o.id)
    expect(await db.rows('moneyTransactions').count()).toBe(before)
    expect(await db.rows('moneyCompensation').count()).toBe(2)
  })

  it('lets Second Brain and Life in Chapters reference Career records canonically', async () => {
    const a = await save(db, 'careerAchievements', { title: 'Fictional keynote' })
    const { job } = await career()
    expect(await resolveSource(db, { table: 'careerAchievements', id: a.id })).toEqual({ label: 'Fictional keynote', path: '/atlas/career/achievements/' + a.id })
    expect((await resolveSource(db, { table: 'careerExperiences', id: job.id }))?.label).toBe('Fictional Optics · Software Engineer')
    expect(await resolveSource(db, { table: 'careerProjects', id: 'missing' })).toBeUndefined()
  })

  it('imports historical achievements with possible duplicates on Skip and undoes them', async () => {
    await career()
    await save(db, 'careerAchievements', { title: 'Shipped v1', date: '2025-01-10', experienceId: 'job' })
    const rows = [{ title: 'Shipped v1', date: '2025-01-10', experienceId: 'job' }, { title: 'Shipped v1', date: '2025-04-02', experienceId: 'job', tags: 'launch|mobile' }, { title: 'Orphan', experienceId: 'nope' }]
    const plan = await preview(db, 'careerAchievements', rows)
    expect(plan.map((p) => [p.action, p.message.split(' ·')[0]])).toEqual([['Skip', 'Possible duplicate'], ['Add', 'New'], ['Skip', 'Blocked']])
    const batch = await commit(db, 'careerAchievements', plan)
    const added = (await db.rows('careerAchievements').where('date').equals('2025-04-02').toArray())[0]
    expect(added.terms).toEqual(expect.arrayContaining(['launch', 'mobile', 'shipped']))
    expect(await db.rows('careerAchievements').count()).toBe(2)
    await undo(db, batch.id)
    expect(await db.rows('careerAchievements').count()).toBe(1)
  })

  it('round-trips every Career store through ZIP backups, restores older archives and keeps Wrapped honest', async () => {
    await career()
    const a = await save(db, 'careerAchievements', { title: 'Fictional award', date: '2025-11-02', hall: 'Award', skills: ['Optics'] })
    await save(db, 'careerJournal', { kind: 'Lesson', title: 'Ask early', date: '2025-05', body: 'Fictional lesson', includeInExports: true })
    await save(db, 'careerJournal', { kind: 'Reflection', title: 'Private', date: '2025-06', body: 'Not exported' })
    await save(db, 'careerStories', { title: 'Award story', achievementId: a.id, categories: ['Ownership'] })
    const w = await wrapped(db, '2025-01-01', '2025-12-31')
    expect(w.achievements.map((x) => x.title)).toEqual(['Fictional award'])
    expect(w.reflections.map((x) => x.title)).toEqual(['Ask early'])
    const backup = await readBackup(await makeBackup(db, new Date().toISOString()))
    expect(backup.version).toBe(19)
    await restore(demo, backup, 'replace')
    for (const k of careerKeys) expect(await demo.rows(k).toArray()).toEqual(await db.rows(k).toArray())
    expect(await db.rows('careerAchievements').count()).toBe(1)
    // An archive written before Career Chronicle has no career collections and still restores.
    const old = structuredClone(backup)
    for (const k of careerKeys) delete (old.data as Record<string, unknown>)[k]
    const { backupSchema } = await import('../../core/backup')
    const parsed = backupSchema.shape.data.parse(old.data)
    expect(parsed.careerAchievements).toEqual([])
  })
})

describe('schema v20 migration', () => {
  it('upgrades a populated v19 MoneyOS workspace in place without touching financial records', async () => {
    // Build MoneyOS data with the real ledger in a scratch workspace, then write it into a genuine v19 database.
    const t = '2026-01-01T00:00:00.000Z', R = (n: number) => n * 100
    const at = (id: string) => ({ id, created: t, updated: t })
    await saveRecord(demo, 'moneyAccounts', { ...at('bank'), name: 'Fictional bank', kind: 'Savings account', currency: 'INR', archived: false, reconciliations: [] })
    await saveRecord(demo, 'moneyAccounts', { ...at('card'), name: 'Fictional card', kind: 'Credit card', currency: 'INR', archived: false, reconciliations: [] })
    await saveRecord(demo, 'moneyCompensation', { ...at('pkg'), employer: 'Fictional Optics', status: 'Current', effective: '2025-07-01', currency: 'INR', ctc: R(1_200_000), components: [], notes: '' })
    await saveTransaction(demo, { ...blankTransaction('2026-02-01'), ...money.income('bank', 'INR', [{ categoryId: 'cat-salary', amount: R(100_000) }]), compensationId: 'pkg' })
    await saveRecord(demo, 'moneyRecurring', { ...at('music'), title: 'Fictional music', kind: 'Subscription', direction: 'Outgoing', amount: R(119), currency: 'INR', accountId: 'card', categoryId: 'cat-subscriptions', cadence: 'Monthly', start: '2026-01-28', active: true, skipped: [] })
    await saveTransaction(demo, { ...blankTransaction('2026-02-28'), ...money.expense('card', 'INR', [{ categoryId: 'cat-subscriptions', amount: R(119) }]), recurringId: 'music', occurrence: '2026-02-28' })
    await saveRecord(demo, 'moneyGoals', { ...at('trip'), title: 'Fictional trip', template: 'Other', target: R(200_000), currency: 'INR', priority: 1, status: 'Active', accountIds: [], allocations: [{ id: 'a', date: '2026-02-02', accountId: 'bank', amount: R(60_000) }] })
    const moneyTables = keys.filter((k) => k.startsWith('money'))
    const before = Object.fromEntries(await Promise.all([...moneyTables, 'moneyRollups' as const].map(async (k) => [k, await demo.table(k).toArray()])))
    const balance = await bookOf(demo, 'bank', 'INR', '2026-12-31')

    await db.delete()
    const v19 = new Dexie('WinterArc')
    const versions = (new WinterDB(true) as unknown as { _versions: { _cfg: { version: number; storesSource: Record<string, string> } }[] })._versions
    for (const v of versions) if (v._cfg.version <= 19) v19.version(v._cfg.version).stores(v._cfg.storesSource)
    await v19.open()
    expect(v19.verno).toBe(19)
    expect(v19.tables.some((x) => x.name.startsWith('career'))).toBe(false)
    for (const [k, rows] of Object.entries(before)) await v19.table(k).bulkPut(rows as object[])
    v19.close()

    db = new WinterDB()
    await db.open()
    expect(db.verno).toBe(21)
    for (const [k, rows] of Object.entries(before)) expect(await db.table(k).toArray(), k).toEqual(rows)
    expect(await verifyRollups(db)).toBe(true)
    expect(await bookOf(db, 'bank', 'INR', '2026-12-31')).toBe(balance)
    expect((await db.rows('moneyTransactions').where('compensationId').equals('pkg').toArray()).length).toBe(1)
    expect((await db.rows('moneyTransactions').where('recurringId').equals('music').toArray()).length).toBe(1)
    expect((await db.rows('moneyGoals').get('trip'))!.allocations[0].amount).toBe(R(60_000))
    for (const k of careerKeys) expect(await db.rows(k).count()).toBe(0)
    const linked = await save(db, 'careerExperiences', { type: 'Employment', organization: 'Fictional Optics', refs: [{ table: 'moneyCompensation', id: 'pkg' }] })
    expect((await compensation(db, ['pkg']))[0].received).toBe(1)
    await remove(db, 'careerExperiences', linked.id)
    expect(await db.rows('moneyCompensation').count()).toBe(1)
  })
})
