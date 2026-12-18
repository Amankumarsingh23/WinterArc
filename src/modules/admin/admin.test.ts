import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { WinterDB } from '../../core/database'
import { backupSchema, makeBackup, readBackup, restore } from '../../core/backup'
import { adminKeys, adminSchemas, advance, secretProblem, soundDependencies } from '../../core/admin-schema'
import { pictureKey } from '../../core/attachment-record'
import { project } from '../calendar/projection'
import { occurrences } from '../money/analysis'
import { preview } from '../studio/engine'
import { commit, undo } from '../studio/journal'
import { encode } from '../studio/formats'
import { save as saveCareer } from '../career/repository'
import { save as saveCircle } from '../circle/repository'
import { builtIns } from './templates'
import { composeEmergency, composeHandbook, composeInventory, composeRun, emergencyDefaults, toMarkdown } from './compose'
import {
  calendarEvents, Conflict, convert, extendWarranty, installTemplate, instantiate, machine, nextPayment, office, progress, refTargets, remove, renewDocument,
  renewMembership, renewals, save, saveService, search, setItem, setReminder, startAudit, unknownExpiry, usageDue, when, wrapped,
} from './repository'

// Every document, possession, organization and person in this file is fictional.
let db = new WinterDB(), demo = new WinterDB(true)
afterEach(async () => {
  await db.delete(); await demo.delete()
  db = new WinterDB(); demo = new WinterDB(true)
})
const T = '2026-01-01T00:00:00.000Z'
const jpeg = new Blob([Uint8Array.of(255, 216, 255, 217)], { type: 'image/jpeg' })
const raw = (id: string) => ({ id, created: T, updated: T })
async function photo(id: string) {
  await db.rows('memories').add({ id, created: T, updated: T, date: '2024-05-01', caption: 'Fictional photo ' + id, location: '', tags: [], kind: 'gallery', bytes: 8 } as never)
  await db.pictures.put({ id: pictureKey('memory', id), image: jpeg, thumbnail: jpeg })
}
const subscription = (id: string, start: string, cadence = 'Monthly', extra: Record<string, unknown> = {}) => ({
  ...raw(id), title: 'Fictional streaming ' + id, kind: 'Subscription', direction: 'Outgoing', amount: 19900, currency: 'INR', accountId: 'acct', categoryId: 'cat',
  cadence, start, active: true, skipped: [], notes: '', ...extra,
})

describe('administrative inbox', () => {
  it('converts an item exactly once, keeps its original words and records what it became', async () => {
    const item = await save(db, 'adminInbox', { title: 'Fictional address update at the bank', description: 'Bring the new rent agreement.\nBranch near the market.', status: 'Waiting', followUp: '2026-02-01' })
    const ref = await convert(db, item.id, 'case')
    const c = (await db.rows('adminCases').get(ref.id))!
    expect(c).toMatchObject({ title: item.title, status: 'Waiting', followUp: '2026-02-01', origin: { inbox: item.id, text: 'Fictional address update at the bank\n\nBring the new rent agreement.\nBranch near the market.' } })
    expect(await db.rows('adminInbox').get(item.id)).toMatchObject({ status: 'Converted', convertedTo: { table: 'adminCases', id: c.id } })
    await expect(convert(db, item.id, 'document')).rejects.toThrow('already converted')
    expect(await db.rows('adminCases').count()).toBe(1)
    expect(await db.rows('adminDocuments').count()).toBe(0)
    // An appointment needs a real date; nothing is invented.
    const undated = await save(db, 'adminInbox', { title: 'Fictional visit' })
    await expect(convert(db, undated.id, 'appointment')).rejects.toThrow('Give the item a date')
    expect((await db.rows('adminInbox').get(undated.id))!.status).toBe('Open')
    // Into a checklist: one new item in a "From the inbox" section of the chosen run.
    const t = await installTemplate(db, 'move-city')
    const run = await instantiate(db, t.id)
    const into = await save(db, 'adminInbox', { title: 'Fictional parcel redirect', due: '2026-03-10' })
    await convert(db, into.id, 'run', { runId: run.id })
    const after = (await db.rows('adminRuns').get(run.id))!
    expect(after.sections.at(-1)).toMatchObject({ title: 'From the inbox', items: [{ text: 'Fictional parcel redirect', due: '2026-03-10', state: 'Open', origin: { inbox: into.id } }] })
  })
})

describe('documents', () => {
  it('keeps approximate and unknown dates honest and never overwrites a previous issue', async () => {
    const passport = await save(db, 'adminDocuments', { name: 'Fictional passport', category: 'Identity', issued: '2019-04', expires: '2029-04', location: 'Blue folder at home', mask: 'K42' })
    expect(passport.expiry).toBe('2029-04-01') // an approximate expiry is reviewed from its earliest possible day
    const unknown = await save(db, 'adminDocuments', { name: 'Fictional degree certificate', category: 'Academic' })
    const never = await save(db, 'adminDocuments', { name: 'Fictional birth certificate', category: 'Identity', noExpiry: true })
    expect((await unknownExpiry(db)).rows.map((d) => d.id)).toEqual([unknown.id])
    expect(never.expiry).toBe('')
    await expect(save(db, 'adminDocuments', { name: 'Fictional', expires: '2020', issued: '2021' })).rejects.toThrow('expires before it was issued')
    await expect(save(db, 'adminDocuments', { name: 'Fictional', noExpiry: true, expires: '2030' })).rejects.toThrow()
    await expect(save(db, 'adminDocuments', { name: 'Fictional', mask: 'ABCDE12345' })).rejects.toThrow('last four')
    const renewed = await renewDocument(db, passport, { issued: '2029-03-02', expires: '2039-03-01', mask: 'Q7', note: 'Fictional renewal' })
    expect(renewed).toMatchObject({ issued: '2029-03-02', expires: '2039-03-01', mask: 'Q7', status: 'Active' })
    expect(renewed.versions).toEqual([expect.objectContaining({ issued: '2019-04', expires: '2029-04', mask: 'K42', status: 'Replaced' })])
    expect(renewed.history.at(-1)!.note).toBe('Renewed')
    // A stale copy cannot overwrite the renewal.
    await expect(save(db, 'adminDocuments', { notes: 'stale' }, passport)).rejects.toBeInstanceOf(Conflict)
  })

  it('refuses secrets and full identifiers anywhere in a record', async () => {
    for (const bad of ['password: hunter2', 'OTP = 482913', 'ABCDE1234F', '1234 5678 9012', '4111 1111 1111 1111', '-----BEGIN PRIVATE KEY-----'])
      await expect(save(db, 'adminDocuments', { name: 'Fictional', notes: bad }), bad).rejects.toThrow()
    expect(secretProblem({ notes: 'Renew 3 months ahead; fee paid at the counter' })).toBe('')
    expect(secretProblem({ refs: [{ table: 'memories', id: '0f8fad5b-d9cb-469f-a165-70867728950e' }] })).toBe('')
    await expect(save(db, 'adminCases', { title: 'Fictional', updates: [{ id: 'u1', date: '2026-01-02', note: 'recovery code: 1111-2222' }] })).rejects.toThrow()
    expect(await db.rows('adminDocuments').count()).toBe(0)
  })

  it('searches titles in any script but never locations, masks or notes', async () => {
    await save(db, 'adminDocuments', { name: 'ड्राइविंग लाइसेंस', category: 'Vehicle', location: 'Steel cupboard', mask: '99', notes: 'kept with the bike papers' })
    await save(db, 'adminPossessions', { name: 'Fictional pressure cooker', category: 'Kitchen', location: 'Steel cupboard' })
    expect((await search(db, 'लाइसेंस')).map((r) => r.key)).toEqual(['adminDocuments'])
    expect(await search(db, 'steel')).toEqual([])
    expect(await search(db, 'bike')).toEqual([])
    expect((await search(db, 'cook')).map((r) => r.key)).toEqual(['adminPossessions'])
  })
})

describe('renewal observatory', () => {
  it('clamps month ends, survives leap years and restores the anchor day', async () => {
    expect(advance('2024-01-31', 1)).toBe('2024-02-29')
    expect(advance('2023-01-31', 1)).toBe('2023-02-28')
    expect(advance('2024-02-29', 12)).toBe('2025-02-28')
    expect(advance('2025-02-28', 12, 29)).toBe('2026-02-28')
    expect(advance('2027-02-28', 12, 29)).toBe('2028-02-29')
    const m = await save(db, 'adminMemberships', { organization: 'Fictional gym', cadence: 'Monthly', renewal: '2024-01-31' })
    const feb = await renewMembership(db, m, '2024-01-30')
    expect(feb.renewal).toBe('2024-02-29')
    const mar = await renewMembership(db, feb, '2024-02-28')
    expect(mar.renewal).toBe('2024-03-31')
    expect(mar.renewals.map((r) => [r.from, r.to])).toEqual([['2024-01-31', '2024-02-29'], ['2024-02-29', '2024-03-31']])
    const none = await save(db, 'adminMemberships', { organization: 'Fictional lifetime club', cadence: 'None', renewal: '' })
    await expect(renewMembership(db, none, '2024-01-01')).rejects.toThrow('renewal date')
  })

  it('reads subscription dates exactly as MoneyOS does', () => {
    for (const [start, cadence] of [['2024-01-31', 'Monthly'], ['2023-11-30', 'Quarterly'], ['2024-02-29', 'Yearly'], ['2024-08-31', 'Half-yearly'], ['2024-01-03', 'Weekly']] as const) {
      const r = subscription('s', start, cadence, { skipped: [] }) as never
      for (const from of ['2024-02-01', '2025-02-27', '2026-09-01']) expect(nextPayment(r, from, '2030-01-01'), start + cadence + from).toBe(occurrences(r, from, '2030-01-01')[0] ?? '')
    }
    expect(nextPayment(subscription('s', '2024-01-31', 'Monthly', { skipped: ['2024-02-29'] }) as never, '2024-02-01', '2025-01-01')).toBe('2024-03-31')
    expect(nextPayment(subscription('s', '2024-01-31', 'Monthly', { end: '2024-02-15' }) as never, '2024-02-01', '2025-01-01')).toBe('')
  })

  it('gathers every world once, distinguishing actual dates from reminder dates', async () => {
    const doc = await save(db, 'adminDocuments', { name: 'Fictional passport', expires: '2026-06-30' })
    const thing = await save(db, 'adminPossessions', { name: 'Fictional fridge', category: 'Appliance' })
    await save(db, 'adminWarranties', { title: 'Fictional fridge warranty', possessionId: thing.id, start: '2024-06', end: '2026-06-15' })
    const linkedMembership = await save(db, 'adminMemberships', { organization: 'Fictional streaming A', kind: 'Subscription', renewal: '2026-06-10', recurringId: 'sub-a' })
    await save(db, 'adminResidences', { title: 'Fictional flat', leaseStart: '2025-07-01', leaseEnd: '2026-06-30' })
    await db.rows('moneyRecurring').bulkAdd([subscription('sub-a', '2025-01-10'), subscription('sub-b', '2025-01-05')] as never)
    await db.rows('moneyPolicies').add({ ...raw('pol'), kind: 'Health', insurer: 'Fictional insurer', label: 'Fictional family floater', currency: 'INR', frequency: 'Yearly', renewal: '2026-06-20', nominee: 'Recorded', active: true } as never)
    const cred = await saveCareer(db, 'careerCredentials', { name: 'Fictional first-aid certificate', expires: '2026-06-25' })
    const rows = await renewals(db, '2026-06-01', '2026-06-30')
    expect(rows.map((r) => [r.date, r.kind, r.world])).toEqual([
      ['2026-06-05', 'Subscription payment', 'MoneyOS'],
      ['2026-06-10', 'Membership renewal', 'Life Admin'],
      ['2026-06-15', 'Warranty ends', 'Life Admin'],
      ['2026-06-20', 'Insurance renewal', 'MoneyOS'],
      ['2026-06-25', 'Credential expiry', 'Career Chronicle'],
      ['2026-06-30', 'Lease ends', 'Life Admin'],
      ['2026-06-30', 'Document expiry', 'Life Admin'],
    ])
    expect(rows.find((r) => r.id === linkedMembership.id)).toBeDefined()
    expect(rows.find((r) => r.id === 'sub-a')).toBeUndefined() // described once, as the membership
    expect(rows.find((r) => r.id === cred.id)!.href).toBe('/atlas/career/credentials/' + cred.id)
    const passport = rows.find((r) => r.id === doc.id)!
    expect(passport.remind).toBe('2026-04-01') // 90 days ahead by default
    await setReminder(db, 'adminDocuments', doc.id, { leadDays: 30 })
    await setReminder(db, 'adminDocuments', doc.id, { remindOn: '2026-05-15' })
    const chosen = (await renewals(db, '2026-06-01', '2026-06-30')).find((r) => r.id === doc.id)!
    expect(chosen).toMatchObject({ date: '2026-06-30', remind: '2026-05-15', lead: 30, chosen: true })
    expect((await db.rows('adminDocuments').get(doc.id))!.expires).toBe('2026-06-30') // the canonical date never moves
    // Office attention follows reminders; muting removes it from attention but keeps the date.
    expect((await office(db, '2026-05-20')).attention.some((a) => a.title === 'Fictional passport')).toBe(true)
    await setReminder(db, 'adminDocuments', doc.id, { muted: true })
    expect((await office(db, '2026-05-20')).attention.some((a) => a.title === 'Fictional passport')).toBe(false)
    expect(await db.rows('adminReminders').count()).toBe(1)
    expect(when('2026-06-30', '2026-06-29')).toBe('Tomorrow')
    expect(when('', '2026-06-29')).toBe('No date recorded')
    expect(when('2026-06-01', '2026-06-29')).toBe('Date passed · 2026-06-01')
  })
})

describe('cases, appointments and the calendar', () => {
  it('keeps a case timeline, refuses impossible dates and never contacts anyone', async () => {
    const c = await save(db, 'adminCases', { title: 'Fictional refund request', category: 'Refund request', organization: 'Fictional store', opened: '2026-01', status: 'Submitted', mask: '7781' })
    const next = await save(db, 'adminCases', { status: 'Waiting', updates: [{ id: 'u1', date: '2026-01-20', note: 'Fictional acknowledgement received', status: 'Waiting' }] }, c)
    expect(next.history).toHaveLength(1)
    expect(next.updates).toHaveLength(1)
    await expect(save(db, 'adminCases', { status: 'Resolved', closed: '2025-12-01' }, next)).rejects.toThrow('closes before it opened')
  })

  it('projects only generic labels into Life Calendar and the Day Machine', async () => {
    const asha = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha' })
    await save(db, 'adminAppointments', { purpose: 'SECRET visa interview', date: '2026-03-03', location: 'Fictional consulate, 4th floor', people: [asha.id] })
    await save(db, 'adminAppointments', { purpose: 'Linked dentist', date: '2026-03-04', eventId: 'existing-event' })
    await save(db, 'adminDocuments', { name: 'SECRET passport', expires: '2026-03-05', location: 'Safe' })
    await save(db, 'adminCases', { title: 'SECRET dispute', organization: 'Fictional bank', status: 'Waiting', followUp: '2026-03-06' })
    await save(db, 'adminInbox', { title: 'SECRET form', due: '2026-03-07', deadline: 'Hard deadline' })
    await save(db, 'adminInbox', { title: 'SECRET soft', due: '2026-03-08', deadline: 'Soft target' })
    const range = { from: '2026-03-01', to: '2026-03-31' }
    const events = await project({ db, range, zone: 'UTC', worlds: ['Life Admin'] })
    expect(events.map((e) => [e.date, e.title])).toEqual([['2026-03-03', 'Appointment'], ['2026-03-05', 'Document expiry'], ['2026-03-06', 'Follow-up'], ['2026-03-07', 'Administrative deadline']])
    expect(JSON.stringify(events)).not.toMatch(/SECRET|consulate|Safe|Fictional bank|Asha/)
    expect(events[0].href).toMatch(/^\/atlas\/admin\/appointments\//)
    expect(await project({ db, range, zone: 'UTC', resurfacing: true, worlds: ['Life Admin'] })).toEqual([])
    const day = await project({ db, range: { from: '2026-03-05', to: '2026-03-05' }, zone: 'UTC' })
    expect(day.filter((e) => e.world === 'Life Admin').map((e) => e.title)).toEqual(['Document expiry'])
    expect(await calendarEvents(db, '2026-03-04', '2026-03-04')).toEqual([])
  })
})

describe('household registry', () => {
  it('records a possession’s life without inventing values, and deletion never touches money or photographs', async () => {
    await photo('cooker')
    await db.rows('moneyTransactions').add({ ...raw('txn-1'), date: '2023-11-02', type: 'Expense', payee: 'Fictional store', postings: [] } as never)
    const p = await save(db, 'adminPossessions', { name: 'Fictional rice cooker', category: 'Kitchen', acquired: '2023-11', acquisition: 'Gifted', photoId: 'cooker', transactions: ['txn-1'], schedules: [{ id: 's1', title: 'Descale', everyMonths: 6, last: '2025-12-31' }] })
    expect(p).not.toHaveProperty('value')
    expect(p.schedules[0].next).toBe('2026-06-30')
    expect(p.due).toBe('2026-06-30')
    const w = await save(db, 'adminWarranties', { title: 'Fictional cooker warranty', possessionId: p.id, start: '2023-11', end: '2025-11-30' })
    const s = await saveService(db, { title: 'Fictional descale', possessionId: p.id, scheduleId: 's1', date: '2026-02-15', status: 'Done' })
    const after = (await db.rows('adminPossessions').get(p.id))!
    expect(after.schedules[0]).toMatchObject({ last: '2026-02-15', next: '2026-08-15' })
    // Lifecycle: condition change, then sold. A departed possession has nothing due.
    const sold = await save(db, 'adminPossessions', { status: 'Sold', events: [{ id: 'e1', date: '2026-01', kind: 'Condition change', condition: 'Worn' }, { id: 'e2', date: '2026-03-01', kind: 'Sold' }] }, after)
    expect(sold.due).toBe('')
    const extended = await extendWarranty(db, w, '2026-11-30', '2026-01-10', 'Fictional extension')
    expect(extended.extensions).toEqual([expect.objectContaining({ from: '2025-11-30', to: '2026-11-30' })])
    await expect(extendWarranty(db, extended, '2026-01-01', '2026-01-10')).rejects.toThrow('ends after')
    await remove(db, 'adminPossessions', p.id)
    expect(await db.rows('adminService').get(s.id)).toMatchObject({ title: 'Fictional descale' })
    expect((await db.rows('adminService').get(s.id))!.possessionId).toBeUndefined()
    expect((await db.rows('adminWarranties').get(w.id))!.possessionId).toBeUndefined()
    expect(await db.rows('moneyTransactions').get('txn-1')).toBeTruthy()
    expect(await db.rows('memories').get('cooker')).toBeTruthy()
    expect(await db.pictures.get(pictureKey('memory', 'cooker'))).toBeTruthy()
  })

  it('tracks vehicle usage only from recorded readings', async () => {
    const reg = await save(db, 'adminDocuments', { name: 'Fictional registration', category: 'Vehicle' })
    const bike = await save(db, 'adminPossessions', {
      name: 'Fictional scooter', category: 'Motorcycle', schedules: [{ id: 'oil', title: 'Oil change', everyUsage: 3000, unit: 'km', lastUsage: 12000 }],
      vehicle: { type: 'Scooter', registrationDoc: reg.id, readings: [] },
    })
    expect(bike.due).toBe('') // usage schedules never invent a date
    expect(usageDue(bike)).toEqual([expect.objectContaining({ known: false })])
    const read = await save(db, 'adminPossessions', { vehicle: { ...bike.vehicle!, readings: [{ id: 'r1', date: '2026-01-10', value: 14200, unit: 'km' }] } }, bike)
    expect(usageDue(read)[0]).toMatchObject({ known: true, at: 15000, remaining: 800, unit: 'km' })
    await remove(db, 'adminDocuments', reg.id)
    expect((await db.rows('adminPossessions').get(bike.id))!.vehicle!.registrationDoc).toBeUndefined()
  })
})

describe('transition desk', () => {
  it('ships ten sound starter kits written as guidance, not requirements', () => {
    const kits = builtIns()
    expect(kits).toHaveLength(10)
    for (const k of kits) {
      expect(() => adminSchemas.adminTemplates.parse({ ...k, ...raw('t'), history: [], archived: false, refs: [] }), k.title).not.toThrow()
      expect(soundDependencies(k.sections)).toBe(true)
      expect(k.notes).toContain('check official sources')
    }
    expect(soundDependencies([{ items: [{ id: 'a', dependsOn: ['b'] }, { id: 'b', dependsOn: ['a'] }] }])).toBe(false)
  })

  it('starts independent instances, respects dependencies and keeps template revisions apart', async () => {
    const t = await installTemplate(db, 'graduation')
    expect((await installTemplate(db, 'graduation')).id).toBe(t.id)
    const a = await instantiate(db, t.id, { title: 'Fictional graduation 2026', target: '2026-07-01' })
    const b = await instantiate(db, t.id)
    expect(a.templateRevision).toBe(1)
    const items = a.sections.flatMap((s) => s.items)
    const dependent = items.find((i) => i.dependsOn.length)!
    await expect(setItem(db, a, dependent.id, { state: 'Done' }, '2026-05-01')).rejects.toThrow('First complete')
    let run = a
    for (const d of dependent.dependsOn) run = await setItem(db, run, d, { state: 'Not applicable' }, '2026-05-01')
    run = await setItem(db, run, dependent.id, { state: 'Done' }, '2026-05-02')
    expect(run.sections.flatMap((s) => s.items).find((i) => i.id === dependent.id)).toMatchObject({ state: 'Done', done: '2026-05-02' })
    expect(progress(run)).toMatchObject({ done: 1, skipped: dependent.dependsOn.length })
    const edited = await save(db, 'adminTemplates', { sections: [...t.sections, { id: 'extra', title: 'Fictional extra', items: [{ id: 'x1', text: 'Fictional step' }] }] }, t)
    expect(edited.revision).toBe(2)
    expect((await db.rows('adminRuns').get(b.id))!.sections).toEqual(b.sections)
    expect((await db.rows('adminTemplates').get(t.id))!.sections.flatMap((s) => s.items).every((i) => !('state' in i))).toBe(true)
    await remove(db, 'adminTemplates', t.id)
    expect(await db.rows('adminRuns').count()).toBe(2) // instances outlive their template
  })

  it('keeps official guidance sourced and the annual audit honest', async () => {
    await expect(save(db, 'adminHandbook', { title: 'Fictional procedure', basis: 'Official source' })).rejects.toThrow('official source')
    await save(db, 'adminHandbook', { title: 'Fictional procedure', basis: 'Official source', source: 'Fictional municipal website', verified: '2026-01-05' })
    await save(db, 'adminDocuments', { name: 'Fictional licence' })
    const audit = await startAudit(db, 2026, '2026-01-10')
    expect(audit).not.toHaveProperty('score')
    const docs = audit.sections.find((s) => s.key === 'documents')!
    expect(docs.items.map((i) => i.label)).toEqual(['Fictional licence · expiry not recorded'])
    const cases = audit.sections.find((s) => s.key === 'cases')!
    expect(cases).toMatchObject({ items: [], confirmedNone: false }) // nothing recorded is not the same as confirmed nothing
    expect(audit.sections.find((s) => s.key === 'backup')!.items[0].label).toBe('No backup export is recorded on this device')
    await expect(startAudit(db, 2026, '2026-02-01')).rejects.toThrow('already a review for 2026')
    await save(db, 'adminAudits', { archived: true }, audit)
    expect((await startAudit(db, 2026, '2026-02-01')).year).toBe(2026)
  })
})

describe('time machine and wrapped', () => {
  it('shows what was true then without applying later statuses backwards', async () => {
    const doc = await save(db, 'adminDocuments', { name: 'Fictional passport', issued: '2016-05-01', expires: '2026-04-30' })
    await renewDocument(db, doc, { issued: '2026-04-10', expires: '2036-04-09' })
    await save(db, 'adminPossessions', { name: 'Fictional bicycle', category: 'Bicycle', acquired: '2018', status: 'Sold', events: [{ id: 'e', date: '2024-02-01', kind: 'Sold' }] })
    await save(db, 'adminPossessions', { name: 'Fictional undated lamp' })
    const then = await machine(db, '2020-06-01')
    expect(then.documents.map((d) => [d.issued, d.state])).toEqual([['2016-05-01', 'Valid then']])
    expect(then.possessions.map((p) => p.possession.name)).toEqual(['Fictional bicycle'])
    expect(then.undated.possessions).toBe(1)
    const later = await machine(db, '2025-01-01')
    expect(later.possessions).toEqual([])
    expect((await machine(db, '2026-04-20')).documents[0].issued).toBe('2026-04-10')
    const year = new Date().getFullYear()
    expect((await wrapped(db, year)).renewed.map((d) => d.name)).toEqual(['Fictional passport'])
  })
})

describe('printing and privacy', () => {
  it('leaves private details out unless included, and prints nothing sensitive unselected', async () => {
    const hb = [
      await save(db, 'adminHandbook', { title: 'Fictional gas booking', body: 'Call on Monday', steps: ['Keep the consumer book ready'] }),
      await save(db, 'adminHandbook', { title: 'Fictional PRIVATE note', private: true }),
    ]
    expect(toMarkdown(composeHandbook(hb, [], false))).not.toContain('PRIVATE')
    expect(toMarkdown(composeHandbook(hb, [], true))).toContain('PRIVATE')
    const things = [await save(db, 'adminPossessions', { name: 'Fictional camera', category: 'Electronics', location: 'Top shelf', mask: 'X9', notes: 'Spare battery inside' })]
    const inventory = toMarkdown(composeInventory(things, false))
    expect(inventory).toContain('Fictional camera')
    expect(inventory).not.toMatch(/Top shelf|X9|Spare battery/)
    expect(toMarkdown(composeInventory(things, true))).toMatch(/Top shelf/)
    const asha = await saveCircle(db, 'circlePeople', { displayName: 'Fictional Asha' })
    const doc = await save(db, 'adminDocuments', { name: 'Fictional insurance card', location: 'Wallet' })
    const cards = [
      await save(db, 'adminEmergency', { title: 'Fictional family contact', kind: 'Contact reference', body: 'Fictional instructions', people: [asha.id], documentIds: [doc.id] }),
      await save(db, 'adminEmergency', { title: 'Fictional water shut-off', kind: 'Household preparedness', body: 'Valve under the sink', sensitive: false }),
    ]
    expect(cards[0].sensitive).toBe(true)
    const names = new Map([[asha.id, 'Fictional Asha']]), docs = new Map([[doc.id, { name: doc.name, location: doc.location }]])
    const plain = toMarkdown(composeEmergency(cards, new Set(emergencyDefaults(cards)), names, docs))
    expect(plain).toContain('Valve under the sink')
    expect(plain).not.toMatch(/Asha|Wallet|family contact|Fictional instructions/)
    expect(plain).toContain('may be unavailable')
    const chosen = toMarkdown(composeEmergency(cards, new Set(['t:' + cards[0].id, 'p:' + cards[0].id]), names, docs))
    expect(chosen).toContain('Fictional Asha')
    expect(chosen).not.toContain('Wallet')
    const t = await installTemplate(db, 'travel')
    let run = await instantiate(db, t.id)
    run = await setItem(db, run, run.sections[0].items[0].id, { note: 'PRIVATE item note' }, '2026-01-01')
    run = await save(db, 'adminRuns', { reflection: 'PRIVATE reflection', completion: 'Fictional trip done' }, run)
    expect(toMarkdown(composeRun(run, false))).not.toContain('PRIVATE')
    expect(toMarkdown(composeRun(run, true))).toContain('PRIVATE reflection')
  })
})

describe('Data Studio', () => {
  it('imports documents, possessions and warranties with reference checks, duplicate review, secret refusal and undo', async () => {
    const existing = await save(db, 'adminDocuments', { name: 'Fictional PAN card reference', category: 'Identity' })
    const plan = await preview(db, 'adminDocuments', [
      { name: 'Fictional PAN card reference', category: 'Identity' },
      { id: 'doc-1', name: 'Fictional voter card', category: 'Identity', issued: '2019', location: 'Folder', mask: '12' },
      { name: 'Fictional bad', notes: 'password: letmein' },
      { name: 'Fictional bad mask', mask: '123456789012' },
    ])
    expect(plan.map((p) => p.action)).toEqual(['Skip', 'Add', 'Skip', 'Skip'])
    expect(plan[2].message).toMatch(/password/i)
    expect(plan[3].message).toContain('last four')
    const batch = await commit(db, 'adminDocuments', plan)
    expect(await db.rows('adminDocuments').get('doc-1')).toMatchObject({ issued: '2019', terms: expect.arrayContaining(['voter']) })
    // Default exports keep the private location and the document renewal procedure out.
    expect(encode('adminDocuments', await db.rows('adminDocuments').toArray(), true, false)).not.toContain('Folder')
    const things = await preview(db, 'adminPossessions', [{ id: 'thing-1', name: 'Fictional kettle', category: 'Kitchen', acquired: '2022-08' }])
    const thingBatch = await commit(db, 'adminPossessions', things)
    const war = await preview(db, 'adminWarranties', [{ title: 'Fictional kettle warranty', possessionId: 'thing-1', end: '2024-08-31' }, { title: 'Ghost', possessionId: 'nobody', end: '2024-01-01' }])
    expect(war[0].action).toBe('Add')
    expect(war[1].message).toContain('Unresolved possessionId')
    const warBatch = await commit(db, 'adminWarranties', war)
    // Persistence after reopening the database.
    db.close()
    db = new WinterDB()
    await db.open()
    expect(await db.rows('adminWarranties').count()).toBe(1)
    await expect(undo(db, thingBatch.id)).rejects.toThrow('Undo cancelled')
    await undo(db, warBatch.id)
    await undo(db, thingBatch.id)
    await undo(db, batch.id)
    expect(await db.rows('adminDocuments').toArray()).toEqual([existing])
  })
})

describe('backup, migration and isolation', () => {
  it('round-trips every Life Admin store with photographs and restores pre-Life Admin archives', async () => {
    await photo('desk')
    const thing = await save(db, 'adminPossessions', { name: 'Fictional desk', category: 'Furniture', photoId: 'desk' })
    const doc = await save(db, 'adminDocuments', { name: 'दस्तावेज़ · ஆவணம்', expires: '2030-01-31' })
    await save(db, 'adminInbox', { title: 'Fictional item' })
    await save(db, 'adminCases', { title: 'Fictional case', documentIds: [doc.id] })
    await save(db, 'adminAppointments', { purpose: 'Fictional visit', date: '2026-02-02' })
    await save(db, 'adminWarranties', { title: 'Fictional', possessionId: thing.id, end: '2027-01-01' })
    await saveService(db, { title: 'Fictional polish', possessionId: thing.id, date: '2025-05' })
    await save(db, 'adminResidences', { title: 'Fictional flat', area: 'Fictional neighbourhood' })
    await save(db, 'adminMemberships', { organization: 'Fictional library' })
    const t = await installTemplate(db, 'household')
    await instantiate(db, t.id)
    await save(db, 'adminHandbook', { title: 'Fictional procedure' })
    await save(db, 'adminEmergency', { title: 'Fictional card', kind: 'Backup readiness' })
    await startAudit(db, 2025, '2025-12-01')
    await setReminder(db, 'adminDocuments', doc.id, { leadDays: 45 })
    const press = { id: 'ed1', slot: 'x' }
    await db.table('pressEditions').add(press)
    await remove(db, 'adminDocuments', doc.id)
    expect(await db.table('pressEditions').get('ed1')).toEqual(press)
    expect(await db.rows('adminReminders').count()).toBe(0)
    await db.table('pressEditions').delete('ed1')
    const backup = await readBackup(await makeBackup(db, new Date().toISOString()))
    expect(backup.version).toBe(22)
    await restore(demo, backup, 'replace')
    for (const k of adminKeys) expect(await demo.rows(k).toArray(), k).toEqual(await db.rows(k).toArray())
    expect(await demo.pictures.get(pictureKey('memory', 'desk'))).toBeTruthy()
    const old = structuredClone(backup)
    for (const k of adminKeys) delete (old.data as Record<string, unknown>)[k]
    expect(backupSchema.shape.data.parse(old.data).adminDocuments).toEqual([])
    // Two reminders for the same record, or two live audits for one year, are refused on restore.
    const bad = structuredClone(backup)
    bad.data.adminAudits = [...bad.data.adminAudits, { ...bad.data.adminAudits[0], id: 'dupe' }]
    await expect(restore(demo, bad, 'replace')).rejects.toThrow()
  })

  it('upgrades a populated v21 Inner Circle workspace in place', async () => {
    const person = await saveCircle(demo, 'circlePeople', { displayName: 'Fictional Meera' })
    const cred = await saveCareer(demo, 'careerCredentials', { name: 'Fictional credential', expires: '2027-01-01' })
    await db.delete()
    const v21 = new Dexie('WinterArc')
    const versions = (new WinterDB(true) as unknown as { _versions: { _cfg: { version: number; storesSource: Record<string, string> } }[] })._versions
    for (const v of versions) if (v._cfg.version <= 21) v21.version(v._cfg.version).stores(v._cfg.storesSource)
    await v21.open()
    expect(v21.verno).toBe(21)
    expect(v21.tables.some((x) => x.name.startsWith('admin'))).toBe(false)
    await v21.table('circlePeople').put(person)
    await v21.table('careerCredentials').put(cred)
    v21.close()
    db = new WinterDB()
    await db.open()
    expect(db.verno).toBe(22)
    expect(await db.rows('circlePeople').get(person.id)).toEqual(person)
    expect(await db.rows('careerCredentials').get(cred.id)).toEqual(cred)
    for (const k of adminKeys) expect(await db.rows(k).count()).toBe(0)
    expect((await renewals(db, '2026-12-01', '2027-01-31')).map((r) => r.id)).toEqual([cred.id])
  })

  it('keeps the demo workspace separate and every reference target routable', async () => {
    await save(demo, 'adminDocuments', { name: 'Fictional demo document' })
    expect(await db.rows('adminDocuments').count()).toBe(0)
    expect(await demo.rows('adminDocuments').count()).toBe(1)
    for (const [table, t] of Object.entries(refTargets)) expect(t.path, table).toMatch(/^\/atlas\//)
  })
})
