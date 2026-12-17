import { z } from 'zod'
import { historicalBounds, historicalDate } from './life-schema'
import { words } from './career-schema'

/**
 * Life Admin (Phase 5D). A metadata catalogue and reference system for the practical side of life:
 * documents by location (never scans or full numbers), renewals, cases, appointments, possessions,
 * warranties, maintenance, housing, memberships, checklists, transition kits, a personal handbook,
 * emergency references and annual reviews. Every store is typed. Records in other worlds (MoneyOS
 * money, Career credentials, Inner Circle people, Calendar events, residences, photographs) are
 * referenced by canonical ID and never copied.
 */
const id = z.string().min(1).max(255)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
const short = z.string().trim().max(240).default('')
const title = z.string().trim().min(1).max(240)
const prose = z.string().max(20000).default('')
/** Approximate dates are kept as written: YYYY, YYYY-MM or YYYY-MM-DD. Empty means unknown. */
const when = z.union([historicalDate, z.literal('')]).default('')
const day = z.union([z.iso.date(), z.literal('')]).default('')
const list = z.array(z.string().trim().min(1).max(400)).max(100).default([])
const ids = z.array(id).max(500).default([])
const history = z.array(z.object({ at: z.iso.datetime(), note: z.string().max(240), data: z.string().max(200000) })).max(30).default([])
const base = { ...stamp, history, archived: z.boolean().default(false) }
const terms = z.array(z.string()).max(80).default([])
/** At most the last four letters or digits of a number. Never a full identifier. */
export const mask = z.string().trim().regex(/^[A-Za-z0-9]{0,4}$/, 'Keep at most the last four letters or digits of a reference.').default('')
const tick = z.object({ id, text: z.string().trim().min(1).max(400), done: z.boolean().default(false) })
const ticks = z.array(tick).max(100).default([])
/** Where an item converted from the administrative inbox came from. */
const origin = z.object({ inbox: id, at: z.iso.datetime(), text: z.string().max(22000) }).optional()

/** Records an administrative record may point at. Only `{table, id}` is stored. */
export const adminRefTables = [
  'moneyTransactions', 'moneyPolicies', 'moneyRecurring', 'moneyGoals', 'careerCredentials', 'careerExperiences', 'circlePeople',
  'calendarEvents', 'lifeEntries', 'places', 'journeys', 'memories', 'photoCollections', 'brainEntries', 'dreams', 'creativeProjects',
  'hobbies', 'arcs', 'envelopes',
  'adminDocuments', 'adminCases', 'adminPossessions', 'adminResidences', 'adminRuns', 'adminHandbook', 'adminTemplates',
  'adminMemberships', 'adminWarranties', 'adminAppointments', 'adminService',
] as const
export type AdminRefTable = (typeof adminRefTables)[number]
export const adminRef = z.object({ table: z.enum(adminRefTables), id })
const refs = z.array(adminRef).max(80).default([])

export const inboxStatuses = ['Open', 'Waiting', 'Done', 'Cancelled', 'Converted'] as const
export const deadlines = ['None', 'Soft target', 'Hard deadline'] as const
export const priorities = ['Low', 'Normal', 'High'] as const
export const documentCategories = ['Identity', 'Academic', 'Employment', 'Housing', 'Vehicle', 'Insurance reference', 'Financial reference', 'Certificate', 'Travel', 'Household', 'Other'] as const
export const documentStatuses = ['Planned acquisition', 'Application submitted', 'Awaiting issuance', 'Active', 'Renewal required', 'Expired', 'Replaced', 'Lost'] as const
export const caseCategories = ['Document application', 'Address update', 'Refund request', 'Warranty claim', 'Service request', 'Complaint', 'Housing paperwork', 'University paperwork', 'Employment onboarding', 'Other'] as const
export const caseStatuses = ['Planned', 'Submitted', 'Waiting', 'Blocked', 'Resolved', 'Cancelled'] as const
export const appointmentKinds = ['Appointment', 'Deadline'] as const
export const appointmentStatuses = ['Planned', 'Completed', 'Rescheduled', 'Missed', 'Cancelled'] as const
export const possessionCategories = ['Electronics', 'Appliance', 'Furniture', 'Tools', 'Bicycle', 'Motorcycle', 'Vehicle', 'Musical instrument', 'Kitchen', 'Sports and outdoor', 'Books and media', 'Clothing and accessories', 'Other'] as const
export const acquisitions = ['Purchased', 'Gifted', 'Inherited', 'Borrowed', 'Second-hand', 'Made', 'Other'] as const
export const conditions = ['', 'New', 'Good', 'Fair', 'Worn', 'Needs repair', 'Not working'] as const
export const ownership = ['Acquired', 'In use', 'Stored', 'Lent', 'Under repair', 'Replaced', 'Sold', 'Donated', 'Lost', 'Retired'] as const
/** Statuses after which a possession is no longer held. */
export const departed = new Set<string>(['Replaced', 'Sold', 'Donated', 'Lost', 'Retired'])
export const lifecycleKinds = [...ownership, 'Condition change', 'Note'] as const
export const vehicleTypes = ['Motorcycle', 'Scooter', 'Car', 'Bicycle', 'Other'] as const
export const warrantyKinds = ['Manufacturer warranty', 'Extended warranty', 'Service agreement'] as const
export const warrantyStatuses = ['Active', 'Claimed', 'Ended', 'Cancelled'] as const
export const serviceKinds = ['Maintenance', 'Repair', 'Inspection', 'Cleaning', 'Upgrade', 'Other'] as const
export const serviceStatuses = ['Planned', 'Done', 'Cancelled'] as const
export const residenceKinds = ['Rented', 'Owned', 'Family home', 'Hostel', 'Paying guest', 'Company housing', 'Other'] as const
export const utilityKinds = ['Electricity', 'Water', 'Gas', 'Internet', 'Mobile', 'Building maintenance', 'Domestic help', 'Waste', 'Other'] as const
export const membershipKinds = ['Membership', 'Subscription', 'Service plan', 'Library', 'Gym and sport', 'Professional body', 'Transport pass', 'Other'] as const
export const membershipStatuses = ['Planned', 'Active', 'Paused', 'Lapsed', 'Cancelled'] as const
export const renewalCadences = ['None', 'Monthly', 'Quarterly', 'Half-yearly', 'Yearly'] as const
export const cadenceMonths: Record<(typeof renewalCadences)[number], number> = { None: 0, Monthly: 1, Quarterly: 3, 'Half-yearly': 6, Yearly: 12 }
export const templateKinds = ['Transition kit', 'Checklist', 'Emergency'] as const
export const runStatuses = ['Active', 'Paused', 'Completed', 'Cancelled'] as const
export const itemStates = ['Open', 'Done', 'Not applicable'] as const
export const handbookKinds = ['Procedure', 'Household instructions', 'Maintenance guide', 'Relocation lesson', 'Document practice', 'Reference link', 'Frequently needed'] as const
export const bases = ['Personal experience', 'Official source', 'Mixed'] as const
export const emergencyKinds = ['Contact reference', 'Document location', 'Essential service', 'Device recovery', 'Instruction for trusted people', 'Household preparedness', 'Backup readiness'] as const
export const auditOutcomes = ['Unreviewed', 'Fine', 'Needs action', 'Not applicable', 'Unknown'] as const

const templateItem = z.object({
  id, text: z.string().trim().min(1).max(400), explanation: z.string().max(4000).default(''), materials: list,
  dependsOn: z.array(id).max(20).default([]), category: short,
})
const runItem = templateItem.extend({
  state: z.enum(itemStates).default('Open'), done: day, due: day, note: z.string().max(4000).default(''), documentIds: ids, caseIds: ids,
  // Items moved in from the inbox keep their original words.
  origin,
})
const sectionsOf = <T extends z.ZodType>(item: T) => z.array(z.object({ id, title: short, items: z.array(item).max(100).default([]) })).max(40).default([])

/** True when the items' dependencies refer only to items in the same list and form no cycle. */
export function soundDependencies(sections: { items: { id: string; dependsOn: string[] }[] }[]) {
  const items = sections.flatMap((s) => s.items)
  const known = new Map(items.map((i) => [i.id, i.dependsOn]))
  if (known.size !== items.length) return false
  for (const i of items) if (i.dependsOn.some((d) => d === i.id || !known.has(d))) return false
  const state = new Map<string, 1 | 2>()
  const visit = (n: string): boolean => {
    if (state.get(n) === 2) return true
    if (state.get(n) === 1) return false
    state.set(n, 1)
    for (const d of known.get(n) ?? []) if (!visit(d)) return false
    state.set(n, 2)
    return true
  }
  return items.every((i) => visit(i.id))
}
const dependencyMessage = 'A checklist item depends on a missing item or on itself through a cycle.'

export const adminSchemas = {
  adminInbox: z.object({
    ...base, title, description: prose, category: short, due: day, deadline: z.enum(deadlines).default('None'),
    priority: z.enum(priorities).default('Normal'), status: z.enum(inboxStatuses).default('Open'), followUp: day, checklist: ticks,
    completion: prose, completed: day, convertedTo: adminRef.optional(), refs, terms,
  }).refine((r) => r.status !== 'Converted' || r.convertedTo, 'A converted item records what it became.'),
  adminDocuments: z.object({
    ...base, name: title, category: z.enum(documentCategories).default('Other'), customCategory: short, issuer: short,
    status: z.enum(documentStatuses).default('Active'), issued: when, expires: when,
    // Confirmed to have no expiry. An empty `expires` without this flag means "not known".
    noExpiry: z.boolean().default(false), expiry: day, location: short, mask, renewal: prose, caseIds: ids, people: ids,
    versions: z.array(z.object({ id, issued: when, expires: when, status: z.enum(documentStatuses), mask, note: z.string().max(2000).default(''), recorded: z.iso.datetime(), caseId: id.optional() })).max(100).default([]),
    notes: prose, origin, refs, terms,
  }).refine((d) => !d.issued || !d.expires || historicalBounds(d.issued).from <= historicalBounds(d.expires).to, 'The document expires before it was issued.')
    .refine((d) => !(d.noExpiry && d.expires), 'A document cannot both expire and have no expiry.'),
  adminCases: z.object({
    ...base, title, category: z.enum(caseCategories).default('Other'), organization: short, opened: when, status: z.enum(caseStatuses).default('Planned'),
    mask, documentIds: ids, people: ids, contact: short, expected: day, followUp: day,
    updates: z.array(z.object({ id, date: z.iso.date(), note: z.string().trim().min(1).max(4000), status: z.enum(caseStatuses).optional() })).max(500).default([]),
    actions: ticks, outcome: prose, closed: day, lessons: prose, warrantyId: id.optional(), origin, refs, terms,
  }).refine((c) => !c.closed || !c.opened || historicalBounds(c.opened).from <= c.closed, 'The case closes before it opened.'),
  adminAppointments: z.object({
    ...base, purpose: title, kind: z.enum(appointmentKinds).default('Appointment'), date: z.iso.date(), time: z.iso.time({ precision: -1 }).optional(),
    location: short, caseId: id.optional(), documentId: id.optional(),
    // A Life Calendar event already holding this appointment. When linked it is the one calendar entry.
    eventId: id.optional(), preparation: ticks, materials: list, status: z.enum(appointmentStatuses).default('Planned'),
    outcome: prose, followUp: day, origin, refs,
  }),
  adminPossessions: z.object({
    ...base, name: title, category: z.enum(possessionCategories).default('Other'), customCategory: short, brand: short, model: short,
    acquired: when, acquisition: z.enum(acquisitions).default('Purchased'), photoId: id.optional(), location: short,
    condition: z.enum(conditions).default(''), status: z.enum(ownership).default('In use'), mask, people: ids, residenceId: id.optional(),
    events: z.array(z.object({ id, date: when, kind: z.enum(lifecycleKinds), condition: z.enum(conditions).optional(), note: z.string().max(4000).default(''), transactionId: id.optional(), people: ids })).max(500).default([]),
    schedules: z.array(z.object({
      id, title: z.string().trim().min(1).max(240), everyMonths: z.number().int().min(1).max(240).optional(), everyUsage: z.number().int().positive().max(10_000_000).optional(),
      unit: short, last: day, lastUsage: z.number().nonnegative().max(100_000_000).optional(), next: day, active: z.boolean().default(true),
    }).refine((s) => s.everyMonths !== undefined || s.everyUsage !== undefined, 'A schedule repeats every few months, every so much use, or both.')).max(20).default([]),
    // Derived: the earliest date-based maintenance due. Usage-based schedules never invent a date.
    due: day, transactions: ids,
    vehicle: z.object({
      type: z.enum(vehicleTypes).default('Motorcycle'), description: short, registrationDoc: id.optional(), insurancePolicy: id.optional(),
      pucDoc: id.optional(), licenceDoc: id.optional(),
      readings: z.array(z.object({ id, date: z.iso.date(), value: z.number().nonnegative().max(100_000_000), unit: z.string().trim().min(1).max(20).default('km') })).max(1000).default([]),
      journeys: ids,
    }).optional(),
    notes: prose, refs, terms,
  }),
  adminWarranties: z.object({
    ...base, title, possessionId: id.optional(), kind: z.enum(warrantyKinds).default('Manufacturer warranty'), provider: short,
    start: when, end: day, coverage: prose, location: short, contact: short, status: z.enum(warrantyStatuses).default('Active'),
    claims: z.array(z.object({ id, date: z.iso.date(), description: z.string().trim().min(1).max(4000), outcome: z.string().max(4000).default(''), caseId: id.optional() })).max(100).default([]),
    extensions: z.array(z.object({ id, recorded: z.iso.date(), from: day, to: z.iso.date(), note: z.string().max(2000).default(''), transactionId: id.optional() })).max(50).default([]),
    transactions: ids, notes: prose, refs,
  }).refine((w) => !w.start || !w.end || historicalBounds(w.start).from <= w.end, 'The warranty ends before it starts.'),
  adminService: z.object({
    ...base, title, possessionId: id.optional(), residenceId: id.optional(), scheduleId: id.optional(),
    kind: z.enum(serviceKinds).default('Maintenance'), status: z.enum(serviceStatuses).default('Done'), date: when, provider: short,
    outcome: prose, usage: z.number().nonnegative().max(100_000_000).optional(), nextRecommended: when, transactions: ids,
    warrantyId: id.optional(), caseId: id.optional(), notes: prose, origin, refs,
  }),
  adminResidences: z.object({
    ...base, title, kind: z.enum(residenceKinds).default('Rented'), area: short, start: when, end: when, lifeEntryId: id.optional(), placeId: id.optional(),
    leaseStart: day, leaseEnd: day, agreementDoc: id.optional(), deposits: ids, depositNote: short,
    services: z.array(z.object({ id, name: z.string().trim().min(1).max(240), kind: z.enum(utilityKinds).default('Other'), provider: short, mask, started: day, ended: day, status: z.enum(['Planned', 'Active', 'Ended']).default('Active'), note: z.string().max(2000).default('') })).max(50).default([]),
    responsibilities: z.array(z.object({ id, text: z.string().trim().min(1).max(400), owner: short, cadence: short })).max(50).default([]),
    runs: ids, caseIds: ids, notes: prose, refs,
  }).refine((r) => !r.start || !r.end || historicalBounds(r.start).from <= historicalBounds(r.end).to, 'The residence ends before it starts.')
    .refine((r) => !r.leaseStart || !r.leaseEnd || r.leaseStart <= r.leaseEnd, 'The lease ends before it starts.'),
  adminMemberships: z.object({
    ...base, organization: title, kind: z.enum(membershipKinds).default('Membership'), type: short, start: when, renewal: day,
    cadence: z.enum(renewalCadences).default('Yearly'), status: z.enum(membershipStatuses).default('Active'), ended: day,
    cancellation: prose, location: short, recurringId: id.optional(), mask,
    renewals: z.array(z.object({ id, recorded: z.iso.date(), from: day, to: z.iso.date(), note: z.string().max(2000).default('') })).max(200).default([]),
    notes: prose, refs,
  }),
  adminTemplates: z.object({
    ...base, title, kind: z.enum(templateKinds).default('Checklist'), purpose: prose, sections: sectionsOf(templateItem),
    revision: z.number().int().min(1).default(1), builtIn: short, notes: prose, refs,
  }).refine((t) => soundDependencies(t.sections), dependencyMessage),
  adminRuns: z.object({
    ...base, title, kind: z.enum(templateKinds).default('Checklist'), templateId: id.optional(), templateRevision: z.number().int().min(1).optional(),
    purpose: prose, lifeEntryId: id.optional(), start: when, target: day, status: z.enum(runStatuses).default('Active'), sections: sectionsOf(runItem),
    documentIds: ids, caseIds: ids, goalIds: ids, completion: prose, reflection: prose, completed: day, refs,
  }).refine((r) => soundDependencies(r.sections), dependencyMessage),
  adminHandbook: z.object({
    ...base, title, kind: z.enum(handbookKinds).default('Procedure'), body: z.string().max(60000).default(''),
    steps: z.array(z.string().trim().min(1).max(2000)).max(100).default([]), basis: z.enum(bases).default('Personal experience'),
    source: short, verified: day, links: z.array(z.object({ id, label: short, url: z.url({ protocol: /^https?$/ }).max(2000) })).max(40).default([]),
    templateIds: ids, language: short, private: z.boolean().default(false), refs, terms,
  }).refine((h) => h.basis === 'Personal experience' || h.source, 'Name the official source, or mark this as personal experience.'),
  adminEmergency: z.object({
    ...base, title, kind: z.enum(emergencyKinds), body: prose, people: ids, documentIds: ids,
    // Sensitive cards are never printed unless each field is selected for that print.
    sensitive: z.boolean().default(true), order: z.number().int().min(0).max(10000).default(0), refs,
  }),
  adminAudits: z.object({
    ...base, year: z.number().int().min(1900).max(9999), title, status: z.enum(['In progress', 'Completed']).default('In progress'), started: day, completed: day,
    sections: z.array(z.object({
      id, key: short, title: z.string().trim().min(1).max(240),
      // Confirmed that this section genuinely has nothing to review, as opposed to nothing recorded.
      confirmedNone: z.boolean().default(false),
      items: z.array(z.object({ id, label: z.string().trim().min(1).max(400), ref: adminRef.optional(), date: day, outcome: z.enum(auditOutcomes).default('Unreviewed'), note: z.string().max(4000).default('') })).max(500).default([]),
    })).max(20).default([]),
    goals: ticks, reflection: prose,
  }),
  // Reminder preferences for any renewal subject, Life Admin's own or another world's. Never a copy of the date itself.
  adminReminders: z.object({
    ...stamp, key: z.string().max(600), table: z.enum(adminRefTables), target: id,
    leadDays: z.number().int().min(0).max(730).optional(), remindOn: day, muted: z.boolean().default(false),
  }),
}
export type AdminKey = keyof typeof adminSchemas
export const adminKeys = Object.keys(adminSchemas) as AdminKey[]
export const adminStores = {
  adminInbox: 'id,status,due,followUp,updated,*terms',
  adminDocuments: 'id,category,status,expiry,updated,*terms,*people,*caseIds',
  adminCases: 'id,status,opened,followUp,expected,closed,updated,*terms,*documentIds,*people',
  adminAppointments: 'id,date,status,followUp,eventId,caseId,updated',
  adminPossessions: 'id,category,status,acquired,due,residenceId,updated,*terms,*transactions',
  adminWarranties: 'id,possessionId,end,status,updated',
  adminService: 'id,date,status,possessionId,residenceId,updated,[possessionId+date]',
  adminResidences: 'id,start,end,leaseEnd,updated',
  adminMemberships: 'id,renewal,status,recurringId,updated',
  adminTemplates: 'id,kind,title,builtIn,updated',
  adminRuns: 'id,kind,status,templateId,target,completed,updated',
  adminHandbook: 'id,kind,verified,updated,*terms',
  adminEmergency: 'id,kind,order,updated',
  adminAudits: 'id,year,status,updated',
  adminReminders: 'id,&key,remindOn',
} as const
export const reminderKey = (table: string, target: string) => table + '|' + target

/**
 * Refuses values that look like secrets or complete government or card numbers. Atlas keeps
 * metadata and storage locations, not the documents or credentials themselves.
 */
const secrets: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\b(?:password|passcode|passwd|pwd|otp|cvv|upi pin|atm pin|mpin|pin|recovery code|seed phrase)\s*[:=-]\s*\S+/i, 'a password, PIN, one-time code or recovery code'],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/, 'a complete PAN'],
  [/(?<![\d-])\d{4}[ -]?\d{4}[ -]?\d{4}(?![\d-])/, 'a complete 12-digit identity number'],
  [/(?<![\d-])\d(?:[ -]?\d){12,18}(?![\d-])/, 'a complete card or account number'],
]
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Keys holding record IDs, dates or derived values: never free text, so never checked. History snapshots were checked when saved. */
const structural = /^(?:id|created|updated|history|terms|key|table|target|people|transactions|deposits|runs|refs|convertedTo|dependsOn|journeys|.*Ids?|.*Doc|.*Policy)$/
export function secretProblem(value: unknown, path = ''): string {
  if (typeof value === 'string') {
    if ((/^https?:\/\//.test(value) && !/\s/.test(value)) || uuid.test(value)) return ''
    for (const [pattern, what] of secrets) if (pattern.test(value)) return (path ? path + ': ' : '') + 'This looks like ' + what + '. Life Admin keeps where a document is and at most its last four characters, never complete numbers, passwords or codes.'
    return ''
  }
  if (Array.isArray(value)) { for (const v of value) { const p = secretProblem(v, path); if (p) return p } return '' }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (structural.test(k)) continue
      const p = secretProblem(v, k)
      if (p) return p
    }
  }
  return ''
}

/** The earliest day an approximate date can mean. Reminders use it, so a partial date never fires late. */
export const firstDay = (v: string) => (v ? historicalBounds(v).from : '')
export const lastDay = (v: string) => (v ? historicalBounds(v).to : '')

/** Search terms. Kept to titles and categories: storage locations, masks and notes are never indexed. */
export function adminTerms(key: AdminKey, r: Record<string, unknown>) {
  const s = (k: string) => String(r[k] ?? '')
  switch (key) {
    case 'adminInbox': return words(s('title'), s('category'))
    case 'adminDocuments': return words(s('name'), s('issuer'), s('category'), s('customCategory'))
    case 'adminCases': return words(s('title'), s('organization'), s('category'))
    case 'adminPossessions': return words(s('name'), s('brand'), s('model'), s('category'), s('customCategory'))
    case 'adminHandbook': return words(s('title'), s('kind'), s('language'), (r.steps as string[] | undefined) ?? [], s('body').slice(0, 4000))
    default: return []
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
/** Moves a date by whole months, keeping the anchor day where the month allows it (31 Jan → 29 Feb → 31 Mar). */
export function advance(day: string, months: number, anchor = Number(day.slice(8, 10))) {
  const total = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + months
  const y = Math.floor(total / 12), m = (total % 12) + 1
  return String(y).padStart(4, '0') + '-' + pad(m) + '-' + pad(Math.min(anchor, daysIn(y, m)))
}
type Schedule = { everyMonths?: number; active?: boolean; last?: string }
/** The next date a schedule is due. Never invented: it needs a recorded last service, or an exact acquisition date. */
export function nextFor(s: Schedule, acquired: string) {
  // Derived before defaults apply, so only an explicit `false` pauses a schedule.
  if (!s.everyMonths || s.active === false) return ''
  const from = s.last || (acquired.length === 10 ? acquired : '')
  return from ? advance(from, s.everyMonths) : ''
}
/** Fields derived on every save and import, so indexes never drift from the record. */
export function deriveAdmin(key: AdminKey, d: Record<string, unknown>) {
  if (['adminInbox', 'adminDocuments', 'adminCases', 'adminPossessions', 'adminHandbook'].includes(key)) d.terms = adminTerms(key, d)
  if (key === 'adminDocuments') d.expiry = d.expires ? firstDay(String(d.expires)) : ''
  if (key === 'adminPossessions') {
    const acquired = String(d.acquired ?? '')
    const schedules = ((d.schedules as Schedule[] | undefined) ?? []).map((s) => ({ ...s, next: nextFor(s, acquired) }))
    d.schedules = schedules
    d.due = departed.has(String(d.status ?? 'In use')) ? '' : schedules.map((s) => s.next).filter(Boolean).sort()[0] ?? ''
  }
  if (key === 'adminReminders') d.key = reminderKey(String(d.table), String(d.target))
  return d
}

/** Whole-archive structure, used by restore. Links to other worlds and between records stay advisory. */
export function validateAdmin(data: { adminReminders: { key: string; table: string; target: string }[]; adminAudits: { year: number; archived: boolean }[] }) {
  const keys = new Set<string>()
  for (const r of data.adminReminders) {
    if (r.key !== reminderKey(r.table, r.target) || keys.has(r.key)) throw Error('A Life Admin reminder is inconsistent or duplicated.')
    keys.add(r.key)
  }
  const years = data.adminAudits.filter((a) => !a.archived).map((a) => a.year)
  if (new Set(years).size !== years.length) throw Error('Two annual reviews cover the same year.')
}
export { words }
