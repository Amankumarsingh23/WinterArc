import Dexie from 'dexie'
import type { Row, WinterDB } from '../../core/database'
import {
  adminKeys, adminSchemas, advance, cadenceMonths, departed, deriveAdmin, firstDay, lastDay, nextFor, reminderKey, secretProblem, words,
  type AdminKey, type AdminRefTable,
} from '../../core/admin-schema'
import { newId, stampRow } from '../../core/identity'
import { builtIns } from './templates'

export const root = '/atlas/admin'
export type Admin<K extends AdminKey = AdminKey> = Row<K>
export type Doc = Row<'adminDocuments'>
export type Possession = Row<'adminPossessions'>
export type Run = Row<'adminRuns'>
export type Template = Row<'adminTemplates'>

/** URL slug ↔ store. Routes are stable: /atlas/admin/<slug>/<id>. */
export const collections = {
  inbox: { key: 'adminInbox', label: 'Administrative inbox', one: 'item' },
  documents: { key: 'adminDocuments', label: 'The Document Archive', one: 'document' },
  cases: { key: 'adminCases', label: 'Administrative cases', one: 'case' },
  appointments: { key: 'adminAppointments', label: 'Appointments and deadlines', one: 'appointment' },
  household: { key: 'adminPossessions', label: 'The Household Registry', one: 'possession' },
  warranties: { key: 'adminWarranties', label: 'Warranties and service plans', one: 'warranty' },
  service: { key: 'adminService', label: 'Maintenance and repairs', one: 'service record' },
  housing: { key: 'adminResidences', label: 'Housing', one: 'residence' },
  memberships: { key: 'adminMemberships', label: 'Memberships and subscriptions', one: 'membership' },
  checklists: { key: 'adminTemplates', label: 'Checklist library', one: 'template' },
  runs: { key: 'adminRuns', label: 'Checklists and transitions', one: 'checklist' },
  handbook: { key: 'adminHandbook', label: 'The Personal Handbook', one: 'entry' },
  emergency: { key: 'adminEmergency', label: 'Emergency preparedness', one: 'reference' },
  audits: { key: 'adminAudits', label: 'The Annual Life Audit', one: 'review' },
} as const satisfies Record<string, { key: Exclude<AdminKey, 'adminReminders'>; label: string; one: string }>
export type Slug = keyof typeof collections
export const slugOf = (key: AdminKey) => (Object.entries(collections).find(([, c]) => c.key === key)?.[0] ?? '') as Slug

export function label(key: AdminKey, row: Admin): string {
  const r = row as unknown as Record<string, unknown>
  return String(r.name ?? r.purpose ?? r.organization ?? r.title ?? row.id)
}
export function dateOf(key: AdminKey, row: Admin): string {
  const r = row as unknown as Record<string, string>
  switch (key) {
    case 'adminInbox': return r.due
    case 'adminDocuments': return r.expires || r.issued
    case 'adminCases': return r.opened
    case 'adminPossessions': return r.acquired
    case 'adminWarranties': return r.end
    case 'adminResidences': return r.start
    case 'adminMemberships': return r.renewal
    case 'adminRuns': return r.target || r.start
    case 'adminHandbook': return r.verified ? 'verified ' + r.verified : ''
    case 'adminAudits': return String((row as Row<'adminAudits'>).year)
    default: return r.date ?? ''
  }
}

export class Conflict extends Error {}
export const shiftDays = (day: string, days: number) => new Date(Date.parse(day + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10)
export { advance, nextFor }
/** Usage-based maintenance from manually recorded readings only. */
export function usageDue(p: Pick<Possession, 'schedules' | 'vehicle'>) {
  const readings = [...(p.vehicle?.readings ?? [])].sort((a, b) => a.date.localeCompare(b.date))
  const latest = readings.at(-1)
  return p.schedules.filter((s) => s.active && s.everyUsage).map((s) => {
    if (!latest || s.lastUsage === undefined) return { schedule: s, known: false as const }
    const at = s.lastUsage + s.everyUsage!
    return { schedule: s, known: true as const, at, remaining: at - latest.value, unit: s.unit || latest.unit, reading: latest }
  })
}

const derive = deriveAdmin

/** Validates, refuses secrets, keeps a bounded revision trail and refuses to overwrite a record changed elsewhere. */
export async function save<K extends AdminKey>(db: WinterDB, key: K, input: Record<string, unknown>, previous?: Admin<K>, note = 'Edited') {
  const stamp = stampRow(previous?.id ?? (input.id as string | undefined), previous?.created)
  const draft: Record<string, unknown> = { ...previous, ...input, ...stamp }
  if (previous && 'history' in previous) {
    const { history, ...rest } = previous as Admin & { history: { at: string; note: string; data: string }[] }
    draft.history = [...history, { at: previous.updated, note, data: JSON.stringify(rest) }].slice(-30)
    draft.updated = new Date(Math.max(Date.now(), Date.parse(previous.updated) + 1)).toISOString()
  }
  for (const k of Object.keys(draft)) if (draft[k] === null || draft[k] === undefined) delete draft[k]
  if (key === 'adminTemplates' && previous) {
    const p = previous as Template
    if (JSON.stringify([p.title, p.sections]) !== JSON.stringify([draft.title, draft.sections])) draft.revision = p.revision + 1
  }
  derive(key, draft)
  const secret = secretProblem(draft)
  if (secret) throw Error(secret)
  const row = adminSchemas[key].parse(draft) as Admin<K>
  await db.transaction('rw', db.rows(key), async () => {
    const stored = await db.rows(key).get(row.id)
    if ((stored?.updated ?? undefined) !== (previous?.updated ?? undefined)) throw new Conflict('This record changed in another tab. Reopen it before saving.')
    if (key === 'adminAudits') {
      const a = row as Row<'adminAudits'>
      if (!a.archived && (await db.rows('adminAudits').where('year').equals(a.year).filter((x) => x.id !== a.id && !x.archived).count())) throw Error('There is already a review for ' + a.year + '. Open it instead.')
    }
    await db.rows(key).put(row as never)
  })
  return row
}

/** Life Admin fields that hold another Life Admin record's ID. Deletion clears them; it never cascades. */
const links: Partial<Record<AdminKey, [string, AdminKey][]>> = {
  adminDocuments: [['caseIds', 'adminCases']],
  adminCases: [['documentIds', 'adminDocuments'], ['warrantyId', 'adminWarranties']],
  adminAppointments: [['caseId', 'adminCases'], ['documentId', 'adminDocuments']],
  adminPossessions: [['residenceId', 'adminResidences']],
  adminWarranties: [['possessionId', 'adminPossessions']],
  adminService: [['possessionId', 'adminPossessions'], ['residenceId', 'adminResidences'], ['warrantyId', 'adminWarranties'], ['caseId', 'adminCases']],
  adminResidences: [['agreementDoc', 'adminDocuments'], ['runs', 'adminRuns'], ['caseIds', 'adminCases']],
  adminRuns: [['documentIds', 'adminDocuments'], ['caseIds', 'adminCases']],
  adminHandbook: [['templateIds', 'adminTemplates']],
  adminEmergency: [['documentIds', 'adminDocuments']],
}
function detach(store: AdminKey, row: Record<string, unknown>, key: AdminKey, id: string) {
  let changed = false
  const r: Record<string, unknown> = { ...row }
  const drop = (o: Record<string, unknown>, f: string) => {
    const v = o[f]
    if (Array.isArray(v) && v.includes(id)) { o[f] = v.filter((x) => x !== id); changed = true }
    else if (v === id) { delete o[f]; changed = true }
  }
  for (const [f, t] of links[store] ?? []) if (t === key) drop(r, f)
  const refs = r.refs as { table: string; id: string }[] | undefined
  if (refs?.some((x) => x.table === key && x.id === id)) { r.refs = refs.filter((x) => !(x.table === key && x.id === id)); changed = true }
  if (store === 'adminPossessions' && key === 'adminDocuments' && r.vehicle) {
    const v = { ...(r.vehicle as Record<string, unknown>) }
    for (const f of ['registrationDoc', 'pucDoc', 'licenceDoc']) drop(v, f)
    r.vehicle = v
  }
  if (store === 'adminRuns' && (key === 'adminDocuments' || key === 'adminCases'))
    r.sections = (r.sections as Run['sections']).map((s) => ({ ...s, items: s.items.map((i) => { const x = { ...i } as Record<string, unknown>; drop(x, key === 'adminDocuments' ? 'documentIds' : 'caseIds'); return x as typeof i }) }))
  if (store === 'adminWarranties' && key === 'adminCases') r.claims = (r.claims as Record<string, unknown>[]).map((c) => { const x = { ...c }; drop(x, 'caseId'); return x })
  if (store === 'adminDocuments' && key === 'adminCases') r.versions = (r.versions as Record<string, unknown>[]).map((c) => { const x = { ...c }; drop(x, 'caseId'); return x })
  return changed ? r : null
}

/**
 * Deletes one Life Admin record. References to it inside Life Admin are cleared, never followed:
 * deleting a possession keeps its service history and warranties. Nothing outside Life Admin is
 * touched, so a MoneyOS transaction, a photograph or a Career credential can never be removed here.
 */
export async function remove(db: WinterDB, key: AdminKey, id: string) {
  await db.transaction('rw', adminKeys.map((k) => db.rows(k)), async () => {
    await db.rows(key).delete(id)
    await db.rows('adminReminders').where('key').equals(reminderKey(key, id)).delete()
    for (const store of adminKeys) {
      if (store === 'adminReminders') continue
      const changed: Record<string, unknown>[] = []
      await db.rows(store).each((row) => { const next = detach(store, row as never, key, id); if (next) changed.push(next) })
      if (changed.length) await db.rows(store).bulkPut(changed as never)
    }
  })
}

/** Where an inbox item can go. Each conversion creates exactly one record, or one checklist item. */
export const conversions = {
  document: { key: 'adminDocuments', label: 'A document to renew or obtain' },
  case: { key: 'adminCases', label: 'An administrative case' },
  service: { key: 'adminService', label: 'A maintenance task' },
  appointment: { key: 'adminAppointments', label: 'An appointment or deadline' },
  run: { key: 'adminRuns', label: 'An item in a checklist or transition kit' },
} as const
export type Conversion = keyof typeof conversions

/** Turns an inbox item into a structured record. The original words travel with it and the item records what it became. */
export async function convert(db: WinterDB, inboxId: string, to: Conversion, opts: { runId?: string; sectionId?: string; possessionId?: string } = {}) {
  return db.transaction('rw', adminKeys.map((k) => db.rows(k)), async () => {
    const item = await db.rows('adminInbox').get(inboxId)
    if (!item) throw Error('That inbox item is unavailable.')
    if (item.status === 'Converted') throw Error('This item was already converted. Open what it became instead.')
    const origin = { inbox: item.id, at: item.created, text: [item.title, item.description].filter(Boolean).join('\n\n') }
    let ref: { table: AdminRefTable; id: string }
    if (to === 'run') {
      const run = opts.runId ? await db.rows('adminRuns').get(opts.runId) : undefined
      if (!run) throw Error('Choose a checklist or transition kit for this item.')
      const sections = structuredClone(run.sections)
      let section = sections.find((s) => s.id === opts.sectionId) ?? sections.find((s) => s.title === 'From the inbox')
      if (!section) { section = { id: newId(), title: 'From the inbox', items: [] }; sections.push(section) }
      section.items.push({ id: newId(), text: item.title, explanation: item.description.slice(0, 4000), materials: [], dependsOn: [], category: item.category, state: 'Open', done: '', due: item.due, note: '', documentIds: [], caseIds: [], origin })
      await save(db, 'adminRuns', { sections }, run, 'Added from the inbox')
      ref = { table: 'adminRuns', id: run.id }
    } else {
      const common = { refs: item.refs, origin }
      const created = to === 'document'
        ? await save(db, 'adminDocuments', { ...common, name: item.title, status: 'Renewal required', expires: item.due, renewal: item.description }, undefined, 'Created from the inbox')
        : to === 'case'
          ? await save(db, 'adminCases', { ...common, title: item.title, status: item.status === 'Waiting' ? 'Waiting' : 'Planned', opened: item.created.slice(0, 10), expected: item.due, followUp: item.followUp, actions: item.checklist, outcome: '' }, undefined, 'Created from the inbox')
          : to === 'service'
            ? await save(db, 'adminService', { ...common, title: item.title, status: 'Planned', date: item.due, possessionId: opts.possessionId, notes: item.description }, undefined, 'Created from the inbox')
            : await save(db, 'adminAppointments', (() => {
              if (!item.due) throw Error('Give the item a date before making it an appointment or deadline.')
              return { ...common, purpose: item.title, kind: item.deadline === 'Hard deadline' ? 'Deadline' : 'Appointment', date: item.due, preparation: item.checklist, followUp: item.followUp }
            })(), undefined, 'Created from the inbox')
      ref = { table: conversions[to].key, id: created.id }
    }
    await save(db, 'adminInbox', { status: 'Converted', convertedTo: ref }, item, 'Converted')
    return ref
  })
}

/**
 * Records a renewed document. The previous issue and expiry dates become a version and are never
 * overwritten. Called only from an explicit confirmation: Atlas never assumes a renewal happened.
 */
export async function renewDocument(db: WinterDB, doc: Doc, next: { issued: string; expires: string; noExpiry?: boolean; mask?: string; note?: string; caseId?: string }) {
  const version = { id: newId(), issued: doc.issued, expires: doc.expires, status: 'Replaced' as const, mask: doc.mask, note: next.note ?? '', recorded: new Date().toISOString(), caseId: next.caseId }
  return save(db, 'adminDocuments', { versions: [...doc.versions, version], issued: next.issued, expires: next.noExpiry ? '' : next.expires, noExpiry: Boolean(next.noExpiry), mask: next.mask ?? '', status: 'Active' }, doc, 'Renewed')
}
/** Records a membership renewal the owner has confirmed. The renewal date moves by one cadence, keeping its day. */
export async function renewMembership(db: WinterDB, m: Row<'adminMemberships'>, today: string, note = '') {
  const months = cadenceMonths[m.cadence]
  if (!months || !m.renewal) throw Error('Set a renewal date and how often it renews first.')
  const anchor = Number((m.renewals[0]?.from || m.renewal).slice(8, 10))
  const to = advance(m.renewal, months, anchor)
  return save(db, 'adminMemberships', { renewal: to, status: 'Active', renewals: [...m.renewals, { id: newId(), recorded: today, from: m.renewal, to, note }] }, m, 'Renewal recorded')
}
export async function extendWarranty(db: WinterDB, w: Row<'adminWarranties'>, to: string, today: string, note = '', transactionId?: string) {
  if (w.end && to <= w.end) throw Error('An extension ends after the current end date.')
  return save(db, 'adminWarranties', { end: to, status: 'Active', extensions: [...w.extensions, { id: newId(), recorded: today, from: w.end, to, note, transactionId }] }, w, 'Extended')
}

/** Saves a service record and refreshes the schedule it fulfils, in one transaction. */
export async function saveService(db: WinterDB, input: Record<string, unknown>, previous?: Row<'adminService'>) {
  return db.transaction('rw', [db.rows('adminService'), db.rows('adminPossessions')], async () => {
    const row = await save(db, 'adminService', input, previous, previous ? 'Edited' : 'Recorded')
    const touched = new Set([[row.possessionId, row.scheduleId], [previous?.possessionId, previous?.scheduleId]].filter(([p, s]) => p && s).map((x) => x.join('|')))
    for (const t of touched) { const [p, s] = t.split('|'); await refreshSchedule(db, p, s) }
    return row
  })
}
async function refreshSchedule(db: WinterDB, possessionId: string, scheduleId: string) {
  const p = await db.rows('adminPossessions').get(possessionId)
  const s = p?.schedules.find((x) => x.id === scheduleId)
  if (!p || !s) return
  const done = await db.rows('adminService').where('[possessionId+date]').between([possessionId, Dexie.minKey], [possessionId, Dexie.maxKey]).filter((r) => r.scheduleId === scheduleId && r.status === 'Done' && !r.archived && Boolean(r.date)).toArray()
  // An approximate service date counts from its first possible day, so the next reminder is never late.
  const latest = done.sort((a, b) => firstDay(a.date).localeCompare(firstDay(b.date))).at(-1)
  const last = latest ? firstDay(latest.date) : s.last
  const lastUsage = latest?.usage ?? s.lastUsage
  if (last === s.last && lastUsage === s.lastUsage) return
  await save(db, 'adminPossessions', { schedules: p.schedules.map((x) => (x.id === scheduleId ? { ...x, last, lastUsage } : x)) }, p, 'Maintenance recorded')
}

/** Adds a starter template to the library once. */
export async function installTemplate(db: WinterDB, key: string) {
  const existing = await db.rows('adminTemplates').where('builtIn').equals(key).first()
  if (existing) return existing
  const kit = builtIns().find((k) => k.builtIn === key)
  if (!kit) throw Error('Unknown starter template.')
  return save(db, 'adminTemplates', kit, undefined, 'Added from starters')
}
/**
 * Starts an independent checklist from a template. The sections are copied: editing the template
 * later never changes this instance, and completing it never changes the template.
 */
export async function instantiate(db: WinterDB, templateId: string, o: { title?: string; start?: string; target?: string; lifeEntryId?: string } = {}) {
  const t = await db.rows('adminTemplates').get(templateId)
  if (!t) throw Error('That template is unavailable.')
  const sections = t.sections.map((s) => ({ ...s, items: s.items.map((i) => ({ ...structuredClone(i), state: 'Open' as const, done: '', due: '', note: '', documentIds: [], caseIds: [] })) }))
  return save(db, 'adminRuns', { title: o.title || t.title, kind: t.kind, templateId: t.id, templateRevision: t.revision, purpose: t.purpose, start: o.start ?? '', target: o.target ?? '', lifeEntryId: o.lifeEntryId, sections }, undefined, 'Started from ' + t.title)
}
type ItemPatch = Partial<Pick<Run['sections'][number]['items'][number], 'state' | 'note' | 'due' | 'documentIds' | 'caseIds'>>
/** Updates one checklist item. An item cannot be marked done before the items it depends on. */
export async function setItem(db: WinterDB, run: Run, itemId: string, patch: ItemPatch, today: string) {
  const items = run.sections.flatMap((s) => s.items)
  const item = items.find((i) => i.id === itemId)
  if (!item) throw Error('That item is unavailable.')
  if (patch.state === 'Done') {
    const waiting = item.dependsOn.map((d) => items.find((i) => i.id === d)).filter((d) => d && d.state === 'Open')
    if (waiting.length) throw Error('First complete or mark not applicable: ' + waiting.map((d) => d!.text).join('; '))
  }
  const sections = run.sections.map((s) => ({ ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, ...patch, done: patch.state === 'Done' ? i.done || today : patch.state ? '' : i.done } : i)) }))
  return save(db, 'adminRuns', { sections }, run, patch.state ? 'Item ' + patch.state.toLowerCase() : 'Item edited')
}
export const progress = (r: Pick<Run, 'sections'>) => {
  const items = r.sections.flatMap((s) => s.items)
  const applicable = items.filter((i) => i.state !== 'Not applicable')
  return { done: applicable.filter((i) => i.state === 'Done').length, of: applicable.length, skipped: items.length - applicable.length }
}

// ---- The Renewal Observatory -------------------------------------------------------------------
export const defaultLead: Partial<Record<AdminRefTable, number>> = {
  adminDocuments: 90, adminWarranties: 30, adminMemberships: 14, adminResidences: 60, adminPossessions: 14, moneyPolicies: 30, moneyRecurring: 3, careerCredentials: 60,
}
export type Renewal = {
  key: string; table: AdminRefTable; id: string; kind: string; title: string; date: string; remind: string; lead: number;
  world: 'Life Admin' | 'MoneyOS' | 'Career Chronicle'; href: string; approximate?: boolean; muted: boolean; chosen: boolean
}
/** Next subscription date, mirroring MoneyOS recurrence: monthly dates keep their day or fall on the month's last day. */
export function nextPayment(r: Pick<Row<'moneyRecurring'>, 'start' | 'end' | 'cadence' | 'skipped'>, from: string, to: string) {
  const step = { Monthly: 1, Quarterly: 3, 'Half-yearly': 6, Yearly: 12 } as const
  const end = r.end && r.end < to ? r.end : to
  for (let i = 0; i < 2000; i++) {
    const date = r.cadence === 'Weekly' ? new Date(Date.parse(r.start) + i * 7 * 86400000).toISOString().slice(0, 10) : advance(r.start, i * step[r.cadence])
    if (date > end) return ''
    if (date >= from && !r.skipped.includes(date)) return date
  }
  return ''
}
/**
 * Renewal dates from every world in [from, to]: Life Admin documents, warranties, memberships,
 * leases and maintenance; MoneyOS insurance and subscriptions; Career credentials. Each date is
 * read from its canonical record; reminder preferences only add a reminder date beside it.
 */
export async function renewals(db: WinterDB, from: string, to: string): Promise<Renewal[]> {
  const prefs = new Map((await db.rows('adminReminders').toArray()).map((p) => [p.key, p]))
  const out: Renewal[] = []
  const add = (table: AdminRefTable, id: string, kind: string, title: string, date: string, world: Renewal['world'], href: string, approximate = false) => {
    const pref = prefs.get(reminderKey(table, id))
    const lead = pref?.leadDays ?? defaultLead[table] ?? 30
    out.push({ key: table + ':' + id + ':' + date, table, id, kind, title, date, remind: pref?.remindOn || shiftDays(date, -lead), lead, world, href, approximate, muted: Boolean(pref?.muted), chosen: Boolean(pref?.remindOn) })
  }
  const range = <K extends AdminKey | 'moneyPolicies' | 'careerCredentials'>(key: K, index: string) => db.rows(key).where(index).between(from, to, true, true).toArray()
  const [docs, warranties, memberships, homes, things, policies, credentials, subscriptions] = await Promise.all([
    range('adminDocuments', 'expiry'), range('adminWarranties', 'end'), range('adminMemberships', 'renewal'), range('adminResidences', 'leaseEnd'), range('adminPossessions', 'due'),
    range('moneyPolicies', 'renewal'), range('careerCredentials', 'expires'), db.rows('moneyRecurring').filter((r) => r.active && r.kind === 'Subscription').toArray(),
  ])
  for (const d of docs) if (!d.archived && !['Replaced', 'Lost'].includes(d.status)) add('adminDocuments', d.id, 'Document expiry', d.name, d.expiry, 'Life Admin', root + '/documents/' + d.id, d.expires.length < 10)
  for (const w of warranties) if (!w.archived && w.status !== 'Cancelled') add('adminWarranties', w.id, w.kind === 'Service agreement' ? 'Service plan ends' : 'Warranty ends', w.title, w.end, 'Life Admin', root + '/warranties/' + w.id)
  const linked = new Set<string>()
  for (const m of await db.rows('adminMemberships').where('recurringId').above('').toArray()) if (!m.archived) linked.add(m.recurringId!)
  for (const m of memberships) if (!m.archived && ['Active', 'Paused', 'Planned'].includes(m.status)) add('adminMemberships', m.id, 'Membership renewal', m.organization, m.renewal, 'Life Admin', root + '/memberships/' + m.id)
  for (const r of homes) if (!r.archived) add('adminResidences', r.id, 'Lease ends', r.title, r.leaseEnd, 'Life Admin', root + '/housing/' + r.id)
  for (const p of things) if (!p.archived) add('adminPossessions', p.id, 'Maintenance due', p.name, p.due, 'Life Admin', root + '/household/' + p.id)
  for (const p of policies) if (p.active && p.renewal) add('moneyPolicies', p.id, 'Insurance renewal', p.label || p.kind + ' policy', p.renewal, 'MoneyOS', '/atlas/money/tax')
  for (const c of credentials) if (!c.archived && c.status !== 'Retired' && c.expires) add('careerCredentials', c.id, 'Credential expiry', c.name, c.expires, 'Career Chronicle', '/atlas/career/credentials/' + c.id)
  // A subscription already described by a membership appears once, as the membership.
  for (const s of subscriptions) {
    if (linked.has(s.id)) continue
    const next = nextPayment(s, from, to)
    if (next) add('moneyRecurring', s.id, 'Subscription payment', s.title || 'Subscription', next, 'MoneyOS', '/atlas/money/plans')
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}
/** Documents whose expiry is simply not recorded. Shown as unknown; nothing is assumed. */
export async function unknownExpiry(db: WinterDB, limit = 50) {
  const rows = await db.rows('adminDocuments').where('expiry').equals('').filter((d) => !d.archived && !d.noExpiry && ['Active', 'Renewal required'].includes(d.status)).limit(limit + 1).toArray()
  return { rows: rows.slice(0, limit), more: rows.length > limit }
}
export async function setReminder(db: WinterDB, table: AdminRefTable, target: string, patch: { leadDays?: number | null; remindOn?: string; muted?: boolean }) {
  const key = reminderKey(table, target)
  return db.transaction('rw', db.rows('adminReminders'), async () => {
    const existing = await db.rows('adminReminders').where('key').equals(key).first()
    const row = { ...existing, ...stampRow(existing?.id, existing?.created), table, target, key, remindOn: existing?.remindOn ?? '', muted: existing?.muted ?? false, ...patch }
    if (row.leadDays === null) delete row.leadDays
    const parsed = adminSchemas.adminReminders.parse(row)
    await db.rows('adminReminders').put(parsed)
    return parsed
  })
}
/** Calm wording for a date relative to today. */
export function when(date: string, today: string) {
  if (!date) return 'No date recorded'
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days > 1 && days <= 60) return 'In ' + days + ' days'
  if (days > 60) return 'On ' + date
  if (days >= -1) return 'Yesterday'
  return 'Date passed · ' + date
}

// ---- The Steward's Office ----------------------------------------------------------------------
const openCase = ['Planned', 'Submitted', 'Waiting', 'Blocked'] as const
export type Attention = { key: string; kind: string; title: string; date: string; href: string; note?: string }
export async function office(db: WinterDB, today: string) {
  const [window, deadlines, followUps, appointments, waiting, waitingCount, pendingDocs, runs, inboxCount, unknown] = await Promise.all([
    renewals(db, shiftDays(today, -400), shiftDays(today, 400)),
    db.rows('adminInbox').where('due').between('0', shiftDays(today, 14), true, true).filter((i) => (i.status === 'Open' || i.status === 'Waiting') && !i.archived).limit(40).toArray(),
    db.rows('adminCases').where('followUp').between('0', today, true, true).filter((c) => !c.archived && (openCase as readonly string[]).includes(c.status)).limit(40).toArray(),
    db.rows('adminAppointments').where('date').between(shiftDays(today, -60), shiftDays(today, 30), true, true).filter((a) => !a.archived && a.status === 'Planned').toArray(),
    db.rows('adminCases').where('status').anyOf('Waiting', 'Submitted').filter((c) => !c.archived).limit(8).toArray(),
    db.rows('adminCases').where('status').anyOf('Waiting', 'Submitted').filter((c) => !c.archived).count(),
    db.rows('adminDocuments').where('status').anyOf('Application submitted', 'Awaiting issuance').filter((d) => !d.archived).limit(8).toArray(),
    db.rows('adminRuns').where('status').equals('Active').filter((r) => !r.archived).limit(8).toArray(),
    db.rows('adminInbox').where('status').anyOf('Open', 'Waiting').filter((i) => !i.archived).count(),
    unknownExpiry(db, 5),
  ])
  const attention: Attention[] = [
    ...window.filter((r) => !r.muted && r.remind <= today).map((r) => ({ key: r.key, kind: r.kind, title: r.title, date: r.date, href: r.href, note: r.date < today ? 'Review when you can' : 'Review before ' + r.date })),
    ...deadlines.filter((i) => i.deadline === 'Hard deadline' && i.due <= shiftDays(today, 7)).map((i) => ({ key: i.id, kind: 'Deadline', title: i.title, date: i.due, href: root + '/inbox/' + i.id })),
    ...followUps.map((c) => ({ key: c.id, kind: 'Follow up', title: c.title, date: c.followUp, href: root + '/cases/' + c.id, note: c.organization })),
    ...appointments.filter((a) => a.date < today).map((a) => ({ key: a.id, kind: 'Record the outcome', title: a.purpose, date: a.date, href: root + '/appointments/' + a.id })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const upcoming: Attention[] = [
    ...window.filter((r) => r.remind > today && r.date <= shiftDays(today, 120)).map((r) => ({ key: r.key, kind: r.kind, title: r.title, date: r.date, href: r.href })),
    ...appointments.filter((a) => a.date >= today).map((a) => ({ key: a.id, kind: a.kind, title: a.purpose, date: a.date, href: root + '/appointments/' + a.id, note: a.time })),
    ...deadlines.filter((i) => i.deadline !== 'Hard deadline' && i.due >= today).map((i) => ({ key: i.id, kind: i.deadline === 'Soft target' ? 'Target' : 'Inbox', title: i.title, date: i.due, href: root + '/inbox/' + i.id })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const recent = (await Promise.all((['adminInbox', 'adminDocuments', 'adminCases', 'adminService', 'adminRuns', 'adminPossessions'] as const).map(async (k) => (await db.rows(k).orderBy('updated').reverse().limit(4).toArray()).map((r) => ({ key: k, row: r as Admin })))))
    .flat().sort((a, b) => b.row.updated.localeCompare(a.row.updated)).slice(0, 8)
  return { attention, upcoming, waiting, waitingCount, pendingDocs, runs, inboxCount, recent, unknown, maintenance: window.filter((r) => r.table === 'adminPossessions' && r.date <= shiftDays(today, 30)) }
}

// ---- Calendar and the Day Machine ---------------------------------------------------------------
type AdminEvent = { table: 'adminAppointments' | 'adminInbox' | 'adminCases' | 'adminDocuments' | 'adminWarranties' | 'adminMemberships' | 'adminResidences' | 'adminPossessions' | 'adminRuns' | 'adminService'; id: string; date: string; label: string; path: string; part?: string }
/**
 * Life Calendar projection. Always generic: "Appointment", "Document expiry", "Follow-up"… Titles,
 * organizations, document names and locations never appear in Calendar or the Day Machine.
 * Appointments already linked to a Life Calendar event appear only as that event.
 */
export async function calendarEvents(db: WinterDB, from: string, to: string) {
  const out: AdminEvent[] = []
  const r = <K extends AdminKey>(key: K, index: string) => db.rows(key).where(index).between(from, to, true, true).toArray()
  const [appts, inbox, cases, docs, warranties, memberships, homes, things, runs] = await Promise.all([
    r('adminAppointments', 'date'), r('adminInbox', 'due'), r('adminCases', 'followUp'), r('adminDocuments', 'expiry'), r('adminWarranties', 'end'),
    r('adminMemberships', 'renewal'), r('adminResidences', 'leaseEnd'), r('adminPossessions', 'due'), r('adminRuns', 'target'),
  ])
  for (const a of appts) if (!a.archived && !a.eventId && ['Planned', 'Completed'].includes(a.status)) out.push({ table: 'adminAppointments', id: a.id, date: a.date, label: a.kind === 'Deadline' ? 'Administrative deadline' : a.status === 'Completed' ? 'Appointment attended' : 'Appointment', path: 'appointments' })
  for (const i of inbox) if (!i.archived && i.deadline === 'Hard deadline' && (i.status === 'Open' || i.status === 'Waiting')) out.push({ table: 'adminInbox', id: i.id, date: i.due, label: 'Administrative deadline', path: 'inbox' })
  for (const c of cases) if (!c.archived && (openCase as readonly string[]).includes(c.status)) out.push({ table: 'adminCases', id: c.id, date: c.followUp, label: 'Follow-up', path: 'cases' })
  for (const d of docs) if (!d.archived && !['Replaced', 'Lost'].includes(d.status)) out.push({ table: 'adminDocuments', id: d.id, date: d.expiry, label: 'Document expiry', path: 'documents' })
  for (const w of warranties) if (!w.archived && w.status !== 'Cancelled') out.push({ table: 'adminWarranties', id: w.id, date: w.end, label: 'Warranty ends', path: 'warranties' })
  for (const m of memberships) if (!m.archived && ['Active', 'Paused'].includes(m.status)) out.push({ table: 'adminMemberships', id: m.id, date: m.renewal, label: 'Membership renewal', path: 'memberships' })
  for (const h of homes) if (!h.archived) out.push({ table: 'adminResidences', id: h.id, date: h.leaseEnd, label: 'Lease ends', path: 'housing' })
  for (const p of things) if (!p.archived) out.push({ table: 'adminPossessions', id: p.id, date: p.due, label: 'Maintenance due', path: 'household' })
  for (const x of runs) if (!x.archived && x.status === 'Active') out.push({ table: 'adminRuns', id: x.id, date: x.target, label: 'Transition target', path: 'runs' })
  return out
}

/**
 * Work that was finished, and updates written on cases, each on its recorded date (Phase 6D). Generic
 * labels only: never a title, organization, outcome or note.
 */
export async function completedWork(db: WinterDB, from: string, to: string) {
  const out: AdminEvent[] = []
  const inRange = (d: string) => d >= from && d <= to
  const [cases, runs, service, tasks] = await Promise.all([
    db.rows('adminCases').filter((c) => !c.archived && (inRange(c.closed) || c.updates.some((u) => inRange(u.date)))).toArray(),
    db.rows('adminRuns').where('completed').between(from, to, true, true).filter((r) => !r.archived && r.status === 'Completed').toArray(),
    db.rows('adminService').where('date').between(from.slice(0, 4), to, true, true).filter((s) => !s.archived && s.status === 'Done').toArray(),
    db.rows('adminInbox').where('status').equals('Done').filter((i) => !i.archived && inRange(i.completed)).toArray(),
  ])
  for (const c of cases) {
    if (inRange(c.closed) && c.status === 'Resolved') out.push({ table: 'adminCases', id: c.id, date: c.closed, label: 'Case resolved', path: 'cases' })
    for (const u of c.updates) if (inRange(u.date)) out.push({ table: 'adminCases', id: c.id, date: u.date, label: 'Case update', path: 'cases', part: u.id })
  }
  for (const r of runs) out.push({ table: 'adminRuns', id: r.id, date: r.completed, label: r.kind === 'Transition kit' ? 'Transition completed' : 'Checklist completed', path: 'runs' })
  for (const s of service) out.push({ table: 'adminService', id: s.id, date: s.date, label: 'Maintenance completed', path: 'service' })
  for (const t of tasks) out.push({ table: 'adminInbox', id: t.id, date: t.completed, label: 'Practical task completed', path: 'inbox' })
  return out
}

// ---- Administrative Time Machine and Wrapped ----------------------------------------------------
const before = (v: string, at: string) => Boolean(v) && firstDay(v) <= at
const after = (v: string, at: string) => !v || lastDay(v) >= at
/**
 * What the records show on a past date. Only dated evidence counts: a document is listed if a
 * version was issued by then; a possession if it had been acquired and not yet parted with. Current
 * statuses are never applied backwards, and undated records are counted, not guessed.
 */
export async function machine(db: WinterDB, at: string) {
  const [docs, things, homes, cases, memberships, warranties, runs] = await Promise.all([
    db.rows('adminDocuments').toArray(), db.rows('adminPossessions').where('acquired').belowOrEqual(at + '￿').toArray(), db.rows('adminResidences').toArray(),
    db.rows('adminCases').where('opened').belowOrEqual(at + '￿').toArray(), db.rows('adminMemberships').toArray(), db.rows('adminWarranties').toArray(), db.rows('adminRuns').toArray(),
  ])
  const documents = docs.flatMap((d) => {
    const versions = [...d.versions.map((v) => ({ issued: v.issued, expires: v.expires })), { issued: d.issued, expires: d.expires }].filter((v) => before(v.issued, at))
    const v = versions.sort((a, b) => firstDay(a.issued).localeCompare(firstDay(b.issued))).at(-1)
    if (!v) return []
    return [{ doc: d, issued: v.issued, expires: v.expires, state: !v.expires ? (d.noExpiry ? 'Valid · no expiry' : 'Expiry not recorded') : lastDay(v.expires) >= at ? 'Valid then' : 'Expired by then' }]
  })
  const possessions = things.flatMap((p) => {
    if (!before(p.acquired, at)) return []
    const dated = p.events.filter((e) => e.date && e.kind !== 'Note' && lastDay(e.date) < at).sort((a, b) => firstDay(a.date).localeCompare(firstDay(b.date)))
    const gone = dated.find((e) => departed.has(e.kind))
    if (gone) return []
    const last = dated.filter((e) => e.kind !== 'Condition change').at(-1)
    const condition = dated.filter((e) => e.condition).at(-1)?.condition
    return [{ possession: p, status: last?.kind ?? 'Held', condition: condition ?? '' }]
  })
  return {
    at, documents, possessions,
    residences: homes.filter((r) => !r.archived && before(r.start, at) && after(r.end, at)),
    cases: cases.filter((c) => !c.archived && before(c.opened, at) && (c.closed ? c.closed >= at : !['Resolved', 'Cancelled'].includes(c.status))),
    memberships: memberships.filter((m) => !m.archived && m.status !== 'Planned' && before(m.start, at) && (m.ended ? m.ended >= at : true)),
    warranties: warranties.filter((w) => !w.archived && before(w.start, at) && w.end && w.end >= at),
    runs: runs.filter((r) => !r.archived && before(r.start, at) && (r.completed ? r.completed >= at : r.status !== 'Cancelled')),
    undated: { documents: docs.filter((d) => !d.issued && !d.versions.length).length, possessions: (await db.rows('adminPossessions').where('acquired').equals('').count()) },
  }
}

const inYear = (v: string, y: number) => Boolean(v) && v.startsWith(String(y))
/** Life Admin Wrapped: what was completed in a year. Counts describe records, never a person. */
export async function wrapped(db: WinterDB, year: number) {
  const y = String(year), lo = y, hi = y + '￿'
  const [cases, runs, service, appts, acquired, docs, memberships, audits, things] = await Promise.all([
    db.rows('adminCases').where('closed').between(lo, hi, true, true).filter((c) => c.status === 'Resolved' && !c.archived).toArray(),
    db.rows('adminRuns').where('completed').between(lo, hi, true, true).filter((r) => !r.archived).toArray(),
    db.rows('adminService').where('date').between(lo, hi, true, true).filter((s) => s.status === 'Done' && !s.archived).toArray(),
    db.rows('adminAppointments').where('date').between(lo, hi, true, true).filter((a) => a.status === 'Completed' && !a.archived).toArray(),
    db.rows('adminPossessions').where('acquired').between(lo, hi, true, true).filter((p) => !p.archived).toArray(),
    db.rows('adminDocuments').toArray(), db.rows('adminMemberships').toArray(), db.rows('adminAudits').where('year').equals(year).toArray(),
    db.rows('adminPossessions').toArray(),
  ])
  return {
    year, cases, runs, service, appointments: appts, acquired,
    renewed: docs.filter((d) => !d.archived && d.versions.some((v) => inYear(v.recorded, year))),
    issued: docs.filter((d) => !d.archived && inYear(d.issued, year)),
    memberships: memberships.filter((m) => !m.archived && m.renewals.some((r) => inYear(r.recorded, year))),
    retired: things.filter((p) => !p.archived && p.events.some((e) => departed.has(e.kind) && inYear(e.date, year))),
    audits,
  }
}

// ---- The Annual Life Audit ----------------------------------------------------------------------
/**
 * Starts a voluntary review for a year from what is recorded today. There is no score. A section
 * with nothing in it reads "nothing recorded" until the owner confirms there is genuinely nothing.
 */
export async function startAudit(db: WinterDB, year: number, today: string) {
  const ahead = shiftDays(today, 365)
  const [upcoming, unknown, cases, things, memberships, cards, settings] = await Promise.all([
    renewals(db, shiftDays(today, -365), ahead), unknownExpiry(db, 200),
    db.rows('adminCases').where('status').anyOf([...openCase]).filter((c) => !c.archived).limit(200).toArray(),
    db.rows('adminPossessions').where('due').between('0', shiftDays(today, 90), true, true).filter((p) => !p.archived).limit(200).toArray(),
    db.rows('adminMemberships').where('status').anyOf('Active', 'Paused').filter((m) => !m.archived).limit(200).toArray(),
    db.rows('adminEmergency').orderBy('order').filter((e) => !e.archived).limit(200).toArray(), db.rows('settings').get('preferences'),
  ])
  const item = (label: string, table?: AdminRefTable, id?: string, date = '') => ({ id: newId(), label: label.slice(0, 400), ref: table && id ? { table, id } : undefined, date, outcome: 'Unreviewed' as const, note: '' })
  const section = (key: string, title: string, items: ReturnType<typeof item>[]) => ({ id: newId(), key, title, confirmedNone: false, items })
  const own = upcoming.filter((r) => r.world === 'Life Admin')
  const sections = [
    section('documents', 'Documents requiring attention', [
      ...own.filter((r) => r.table === 'adminDocuments').map((r) => item(r.title + ' · ' + r.kind.toLowerCase() + ' ' + r.date, r.table, r.id, r.date)),
      ...unknown.rows.map((d) => item(d.name + ' · expiry not recorded', 'adminDocuments', d.id)),
    ]),
    section('renewals', 'Renewals and leases', own.filter((r) => ['adminWarranties', 'adminMemberships', 'adminResidences'].includes(r.table)).map((r) => item(r.title + ' · ' + r.kind.toLowerCase() + ' ' + r.date, r.table, r.id, r.date))),
    section('insurance', 'Insurance and credential renewals', upcoming.filter((r) => r.world !== 'Life Admin').map((r) => item(r.title + ' · ' + r.kind.toLowerCase() + ' ' + r.date, r.table, r.id, r.date))),
    section('cases', 'Open administrative cases', cases.map((c) => item(c.title + ' · ' + c.status.toLowerCase(), 'adminCases', c.id, c.followUp))),
    section('maintenance', 'Household maintenance', things.map((p) => item(p.name + ' · maintenance due ' + p.due, 'adminPossessions', p.id, p.due))),
    section('memberships', 'Active memberships', memberships.map((m) => item(m.organization + (m.renewal ? ' · renews ' + m.renewal : ''), 'adminMemberships', m.id, m.renewal))),
    section('emergency', 'Emergency preparedness', cards.map((c) => item(c.kind + ': ' + c.title))),
    section('backup', 'Backup readiness', [item(settings?.lastBackup ? 'Last complete backup exported from this device on ' + settings.lastBackup.slice(0, 10) : 'No backup export is recorded on this device')]),
  ]
  return save(db, 'adminAudits', { year, title: 'Annual Life Audit ' + year, started: today, sections }, undefined, 'Started')
}

// ---- Search and references ---------------------------------------------------------------------
/** Indexed search over titles and categories. Locations, masks and notes are not searchable. */
export async function search(db: WinterDB, q: string, limit = 30) {
  const term = words(q)
  if (!term.length) return []
  const stores = ['adminInbox', 'adminDocuments', 'adminCases', 'adminPossessions', 'adminHandbook'] as const
  const found = await Promise.all(stores.map(async (k) => (await db.rows(k).where('terms').startsWith(term[0]).distinct().filter((r) => term.every((w) => (r as { terms: string[] }).terms.some((x) => x.startsWith(w)))).limit(limit).toArray()).map((row) => ({ key: k as AdminKey, row: row as Admin }))))
  return found.flat().slice(0, limit)
}

export const refTargets: Record<AdminRefTable, { label: string; path: string }> = {
  moneyTransactions: { label: 'MoneyOS transaction', path: '/atlas/money/ledger/' },
  moneyPolicies: { label: 'MoneyOS policy', path: '/atlas/money/tax' },
  moneyRecurring: { label: 'MoneyOS recurring payment', path: '/atlas/money/plans' },
  moneyGoals: { label: 'MoneyOS goal', path: '/atlas/money/goals/' },
  careerCredentials: { label: 'Career credential', path: '/atlas/career/credentials/' },
  careerExperiences: { label: 'Career chapter', path: '/atlas/career/experiences/' },
  circlePeople: { label: 'Inner Circle person', path: '/atlas/circle/people/' },
  calendarEvents: { label: 'Life Calendar event', path: '/atlas/calendar/event/' },
  lifeEntries: { label: 'Life in Chapters', path: '/atlas/chapters/entry/' },
  places: { label: 'Explorer place', path: '/atlas/explorer/place/' },
  journeys: { label: 'Explorer journey', path: '/atlas/explorer/journey/' },
  memories: { label: 'Photograph', path: '/atlas/memories/photo/' },
  photoCollections: { label: 'Photo collection', path: '/atlas/memories/collection/' },
  brainEntries: { label: 'Second Brain', path: '/atlas/second-brain/note/' },
  dreams: { label: 'Before 30', path: '/atlas/before-30/edit/' },
  creativeProjects: { label: 'Playground creation', path: '/atlas/playground/creativeProjects/' },
  hobbies: { label: 'Hobby', path: '/atlas/playground/hobbies/' },
  arcs: { label: 'Arc', path: '/atlas/arcs/arc/' },
  envelopes: { label: 'Time Capsule letter', path: '/atlas/time-capsule/letter/' },
  adminDocuments: { label: 'Document', path: root + '/documents/' },
  adminCases: { label: 'Case', path: root + '/cases/' },
  adminPossessions: { label: 'Possession', path: root + '/household/' },
  adminResidences: { label: 'Residence', path: root + '/housing/' },
  adminRuns: { label: 'Checklist', path: root + '/runs/' },
  adminHandbook: { label: 'Handbook entry', path: root + '/handbook/' },
  adminTemplates: { label: 'Template', path: root + '/checklists/' },
  adminMemberships: { label: 'Membership', path: root + '/memberships/' },
  adminWarranties: { label: 'Warranty', path: root + '/warranties/' },
  adminAppointments: { label: 'Appointment', path: root + '/appointments/' },
  adminService: { label: 'Service record', path: root + '/service/' },
}
/** A label for a referenced record. Money shows only a date and kind, sealed letters stay sealed. */
export function refLabel(table: AdminRefTable, row: Record<string, unknown>) {
  if (table === 'moneyTransactions') return 'Transaction ' + String(row.date)
  if (table === 'envelopes') return row.state === 'Opened' ? String(row.title) : 'Sealed letter'
  if (table === 'memories') return String(row.caption || 'Photograph ' + String(row.date))
  if (table === 'moneyPolicies') return String(row.label || row.kind + ' policy')
  if (table === 'careerExperiences') return String(row.organization)
  if (table === 'circlePeople') return String(row.preferredName || row.displayName)
  return String(row.name ?? row.title ?? row.purpose ?? row.organization ?? row.label ?? row.id)
}
const pathed = new Set<AdminRefTable>(['moneyPolicies', 'moneyRecurring'])
export const refHref = (table: AdminRefTable, id: string) => refTargets[table].path + (pathed.has(table) ? '' : encodeURIComponent(id))
export type Resolved = { table: AdminRefTable; id: string; label: string; href: string; photo?: string }
export async function resolve(db: WinterDB, refs: { table: AdminRefTable; id: string }[]): Promise<(Resolved | undefined)[]> {
  return Promise.all(refs.map(async ({ table, id }) => {
    const row = (table === 'circlePeople' ? (await people(db, [id]))[0] : await db.table(table).get(id)) as Record<string, unknown> | undefined
    const target = row ? String(row.id) : id
    return row ? { table, id, label: refLabel(table, row), href: refHref(table, target), photo: table === 'memories' ? id : undefined } : undefined
  }))
}
/**
 * Inner Circle people by the IDs stored here, in the same order. Merging two people in Inner Circle
 * keeps the removed ID as an alias of the person kept, so a link made before the merge still finds them.
 */
export async function people(db: WinterDB, ids: string[]) {
  const found = await db.rows('circlePeople').bulkGet(ids)
  return Promise.all(found.map(async (p, i) => p ?? (await db.rows('circlePeople').where('aliases').equals(ids[i]).first())))
}
/** Spending linked to a record, read live from MoneyOS postings. Nothing financial is stored here. */
export async function linkedTransactions(db: WinterDB, ids: string[]) {
  return (await db.rows('moneyTransactions').bulkGet(ids)).filter((t) => t !== undefined).map((t) => ({ id: t.id, date: t.date, status: t.status, payee: t.payee ?? '' }))
}
