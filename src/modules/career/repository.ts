import type { WinterDB, Row } from '../../core/database'
import { careerSchemas, careerKeys, words, sortKey, achievementTerms, DRAFT, type CareerKey } from '../../core/career-schema'
import { historicalBounds } from '../../core/life-schema'
import { stampRow } from '../../core/identity'

export const root = '/atlas/career'
export type Career<K extends CareerKey = CareerKey> = Row<K>
export type Achievement = Row<'careerAchievements'>
export type Experience = Row<'careerExperiences'>
export type Project = Row<'careerProjects'>

/** URL slug ↔ store. Routes are stable: /atlas/career/<slug>/<id>. */
export const collections = {
  experiences: { key: 'careerExperiences', label: 'Experiences', one: 'experience' },
  achievements: { key: 'careerAchievements', label: 'Brag Book', one: 'achievement' },
  projects: { key: 'careerProjects', label: 'Portfolio Gallery', one: 'project' },
  credentials: { key: 'careerCredentials', label: 'Credentials', one: 'credential' },
  goals: { key: 'careerGoals', label: 'Career goals', one: 'goal' },
  opportunities: { key: 'careerOpportunities', label: 'Opportunities', one: 'opportunity' },
  decisions: { key: 'careerDecisions', label: 'Decision Observatory', one: 'decision' },
  reviews: { key: 'careerReviews', label: 'Reviews & promotion', one: 'review' },
  resumes: { key: 'careerResumes', label: 'Résumé Studio', one: 'résumé' },
  stories: { key: 'careerStories', label: 'Interview Story Bank', one: 'story' },
  journal: { key: 'careerJournal', label: 'Journal & people', one: 'entry' },
} as const satisfies Record<string, { key: CareerKey; label: string; one: string }>
export type Slug = keyof typeof collections
export const slugOf = (key: CareerKey) => (Object.keys(collections) as Slug[]).find((s) => collections[s].key === key)!

export function label(key: CareerKey, row: Career): string {
  const r = row as unknown as Record<string, unknown>
  if (key === 'careerExperiences') {
    const e = row as Experience
    const role = e.roles[e.roles.length - 1]?.title
    return (role ? role + ' · ' : '') + e.organization
  }
  if (key === 'careerOpportunities') return String(r.role) + ' · ' + String(r.organization)
  return String(r.title ?? r.name ?? row.id)
}
/** The date a record sits at in lists and the chronicle. Approximate dates stay as recorded. */
export function dateOf(key: CareerKey, row: Career): string {
  const r = row as unknown as Record<string, string | undefined>
  return (key === 'careerCredentials' ? r.issued : key === 'careerOpportunities' ? r.applied : key === 'careerDecisions' ? r.decided : r.date ?? r.start ?? r.target) || ''
}

export class Conflict extends Error {}

/** Validates, keeps a bounded revision trail and refuses to overwrite a record changed elsewhere. */
export async function save<K extends CareerKey>(db: WinterDB, key: K, input: Record<string, unknown>, previous?: Career<K>, note = 'Edited') {
  const stamp = stampRow(previous?.id ?? (input.id as string | undefined), previous?.created)
  const draft: Record<string, unknown> = { ...previous, ...input, ...stamp }
  if (previous) {
    const { history, ...rest } = previous as Career & { history: { at: string; note: string; data: string }[] }
    draft.history = [...history, { at: previous.updated, note, data: JSON.stringify(rest) }].slice(-30)
    // Monotonic timestamps keep the concurrency check exact even on coarse clocks.
    draft.updated = new Date(Math.max(Date.now(), Date.parse(previous.updated) + 1)).toISOString()
  }
  if (key === 'careerAchievements') {
    const a = draft as Achievement
    draft.terms = achievementTerms(a)
  }
  if (key === 'careerDecisions' && draft.decided && !draft.original) {
    const d = draft as Row<'careerDecisions'>
    draft.original = JSON.stringify({ frozen: d.decided, alternatives: d.alternatives, criteria: d.criteria, scores: d.scores, uncertainties: d.uncertainties, risks: d.risks })
  }
  const row = careerSchemas[key].parse(draft) as Career<K>
  await db.transaction('rw', db.rows(key), async () => {
    const stored = await db.rows(key).get(row.id)
    if ((stored?.updated ?? undefined) !== (previous?.updated ?? undefined)) throw new Conflict('This record changed in another tab. Reopen it before saving.')
    await db.rows(key).put(row as never)
  })
  return row
}

/**
 * Deletes one Career record. Linked Career records are detached, never deleted, and the
 * transaction is scoped to Career stores only, so no MoneyOS, Skill Universe or other world
 * record can be removed through Career Chronicle.
 */
export async function remove(db: WinterDB, key: CareerKey, id: string) {
  const tables = careerKeys.map((k) => db.rows(k))
  await db.transaction('rw', tables, async () => {
    await db.rows(key).delete(id)
    const drop = (list: string[]) => list.filter((x) => x !== id)
    const touch = async <K extends CareerKey>(k: K, change: (r: Career<K>) => Career<K> | undefined) => {
      const all = await db.rows(k).toArray()
      const changed = all.flatMap((r) => { const next = change(r); return next ? [next] : [] })
      if (changed.length) await db.rows(k).bulkPut(changed as never)
    }
    if (key === 'careerExperiences')
      for (const k of ['careerProjects', 'careerAchievements', 'careerStories', 'careerJournal'] as const)
        await touch(k, (r) => ('experienceId' in r && r.experienceId === id ? { ...r, experienceId: undefined } : undefined))
    if (key === 'careerProjects') await touch('careerAchievements', (r) => (r.projectId === id ? { ...r, projectId: undefined } : undefined))
    if (key === 'careerAchievements') await touch('careerStories', (r) => (r.achievementId === id ? { ...r, achievementId: undefined } : undefined))
    await touch('careerGoals', (r) => (r.projectIds.includes(id) || r.evidenceIds.includes(id) ? { ...r, projectIds: drop(r.projectIds), evidenceIds: drop(r.evidenceIds) } : undefined))
    await touch('careerReviews', (r) => (r.sections.some((s) => s.achievementIds.includes(id) || s.projectIds.includes(id)) ? { ...r, sections: r.sections.map((s) => ({ ...s, achievementIds: drop(s.achievementIds), projectIds: drop(s.projectIds) })) } : undefined))
    await touch('careerResumes', (r) => ([r.experienceIds, r.achievementIds, r.projectIds, r.credentialIds].some((l) => l.includes(id)) ? { ...r, experienceIds: drop(r.experienceIds), achievementIds: drop(r.achievementIds), projectIds: drop(r.projectIds), credentialIds: drop(r.credentialIds) } : undefined))
    await touch('careerOpportunities', (r) => (r.storyIds.includes(id) || r.projectIds.includes(id) ? { ...r, storyIds: drop(r.storyIds), projectIds: drop(r.projectIds) } : undefined))
  })
}

/** Bounded, indexed Brag Book page: newest first, keyword terms via the multi-entry index. */
export async function achievementPage(db: WinterDB, { q = '', category = '', drafts = false, offset = 0, size = 24 }) {
  const t = db.rows('careerAchievements')
  // The rarest word drives the term index (counting index keys is cheap); the others filter.
  const term = words(q)
  if (term.length > 1) {
    const counts = await Promise.all(term.map((w) => t.where('terms').startsWith(w).count()))
    const count = new Map(term.map((w, i) => [w, counts[i]]))
    term.sort((x, y) => count.get(x)! - count.get(y)!)
  }
  let c = term.length ? t.where('terms').startsWith(term[0]).distinct() : drafts ? t.where('terms').equals(DRAFT) : t.orderBy('date').reverse()
  if (term.length > 1 || category || drafts)
    c = c.filter((r) => term.every((w) => r.terms.some((x) => x.startsWith(w))) && (!category || r.category === category) && (!drafts || r.draft))
  const rows = await c.offset(offset).limit(size + 1).toArray()
  if (term.length) rows.sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)))
  return { rows: rows.slice(0, size), more: rows.length > size }
}

export type Moment = { key: string; date: string; category: string; title: string; detail: string; href: string; organization?: string; type?: string; approximate?: boolean }
export const momentCategories = ['Education', 'Internship', 'Employment', 'Promotion', 'Role transition', 'Achievement', 'Certification', 'Career decision', 'Professional first', 'Career break', 'Project', 'Other experience'] as const

/** The Professional Chronicle. Only recorded dates are used, in the precision they were recorded. */
export async function chronicle(db: WinterDB) {
  const [exp, ach, cred, proj, dec, jour] = await Promise.all([
    db.rows('careerExperiences').toArray(), db.rows('careerAchievements').where('hall').notEqual('').toArray(),
    db.rows('careerCredentials').toArray(), db.rows('careerProjects').toArray(), db.rows('careerDecisions').where('decided').notEqual('').toArray(),
    db.rows('careerJournal').where('kind').anyOf('Direction change', 'Professional event').toArray(),
  ])
  const out: Moment[] = []
  const typeCategory = (t: string) => (t === 'Education' ? 'Education' : t === 'Internship' ? 'Internship' : t === 'Employment' ? 'Employment' : t === 'Career break' ? 'Career break' : 'Other experience')
  for (const e of exp) {
    if (e.archived) continue
    const href = root + '/experiences/' + e.id
    e.roles.forEach((r, i) => {
      if (!r.start && i) return
      const category = i === 0 ? typeCategory(e.type) : r.change === 'Promotion' ? 'Promotion' : 'Role transition'
      out.push({ key: e.id + r.id, date: r.start || e.start, category, title: r.title + ' · ' + e.organization, detail: i ? r.change : e.type, href, organization: e.organization, type: e.type, approximate: e.approximate })
    })
    if (!e.roles.length) out.push({ key: e.id, date: e.start, category: typeCategory(e.type), title: e.organization, detail: e.type, href, organization: e.organization, type: e.type, approximate: e.approximate })
  }
  for (const a of ach) out.push({ key: a.id, date: a.date, category: a.hall === 'First' ? 'Professional first' : a.hall === 'Promotion' ? 'Promotion' : a.hall === 'Certification' ? 'Certification' : 'Achievement', title: a.title, detail: a.hall, href: root + '/achievements/' + a.id })
  for (const c of cred) if (c.status === 'Earned' || c.status === 'Expired' || c.status === 'Retired') out.push({ key: c.id, date: c.issued, category: 'Certification', title: c.name, detail: c.issuer, href: root + '/credentials/' + c.id })
  for (const p of proj) if (!p.archived && p.status !== 'Idea') out.push({ key: p.id, date: p.start, category: 'Project', title: p.title, detail: p.status, href: root + '/projects/' + p.id })
  for (const d of dec) out.push({ key: d.id, date: d.decided, category: 'Career decision', title: d.title, detail: d.template, href: root + '/decisions/' + d.id })
  for (const j of jour) out.push({ key: j.id, date: j.date, category: j.kind === 'Direction change' ? 'Career decision' : 'Other experience', title: j.title, detail: j.kind, href: root + '/journal/' + j.id })
  return out.sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)) || a.key.localeCompare(b.key))
}

const overlaps = (start: string, end: string, from: string, to: string) =>
  (!start || historicalBounds(start).from <= to) && (!end || historicalBounds(end).to >= from)

/** Professional Time Machine: what was recorded as true on a date. Missing history stays missing. */
export async function machine(db: WinterDB, date: string) {
  const [exp, cred, proj, goals] = await Promise.all([db.rows('careerExperiences').toArray(), db.rows('careerCredentials').where('issued').belowOrEqual(date).toArray(), db.rows('careerProjects').toArray(), db.rows('careerGoals').toArray()])
  const year = String(Number(date.slice(0, 4)) - 1) + date.slice(4)
  const achievements = await db.rows('careerAchievements').where('date').between(year, date + '\uffff', true, true).reverse().limit(12).toArray()
  const roles = exp.flatMap((e) =>
    e.roles.filter((r, i) => { const nextStart = e.roles[i + 1]?.start; return overlaps(r.start || e.start, r.end || (nextStart ? '' : e.current ? '' : e.end), date, date) && (!nextStart || historicalBounds(nextStart).from > date) }).map((r) => ({ experience: e, role: r })),
  )
  const unroled = exp.filter((e) => !e.roles.length && (e.start || e.end) && overlaps(e.start, e.current ? '' : e.end, date, date))
  return {
    roles,
    unroled,
    credentials: cred.filter((c) => c.status !== 'Planned' && c.status !== 'In progress' && (!c.expires || c.expires >= date)),
    projects: proj.filter((p) => p.start && p.status !== 'Idea' && overlaps(p.start, p.end, date, date)),
    goals: goals.filter((g) => g.created.slice(0, 10) <= date && (!['Achieved', 'Changed course', 'Set aside'].includes(g.status) || g.updated.slice(0, 10) > date)),
    achievements,
  }
}

/** Career Wrapped for an inclusive period. Counts only recorded items; nothing is scored. */
export async function wrapped(db: WinterDB, from: string, to: string) {
  const inRange = (v: string) => !!v && overlaps(v, v, from, to)
  const [ach, proj, cred, goals, exp, jour, learning] = await Promise.all([
    db.rows('careerAchievements').where('date').between(from.slice(0, 4), to + '\uffff', true, true).toArray(),
    db.rows('careerProjects').toArray(), db.rows('careerCredentials').toArray(), db.rows('careerGoals').toArray(),
    db.rows('careerExperiences').toArray(), db.rows('careerJournal').where('date').between(from.slice(0, 4), to + '\uffff', true, true).toArray(),
    db.rows('learning').where('date').between(from, to, true, true).count(),
  ])
  const achievements = ach.filter((a) => !a.draft && inRange(a.date))
  const byCategory = new Map<string, number>()
  for (const a of achievements) byCategory.set(a.category, (byCategory.get(a.category) ?? 0) + 1)
  const skills = new Map<string, number>()
  for (const a of achievements) for (const s of a.skills) skills.set(s, (skills.get(s) ?? 0) + 1)
  return {
    achievements,
    categories: [...byCategory].sort((a, b) => b[1] - a[1]),
    skills: [...skills].sort((a, b) => b[1] - a[1]).slice(0, 12),
    projects: proj.filter((p) => inRange(p.end) && p.status === 'Completed' || inRange(p.start)),
    credentials: cred.filter((c) => c.status === 'Earned' && inRange(c.issued)),
    transitions: exp.flatMap((e) => e.roles.filter((r, i) => i > 0 && inRange(r.start)).map((r) => ({ organization: e.organization, ...r }))).concat(exp.filter((e) => inRange(e.start)).map((e) => ({ organization: e.organization, ...(e.roles[0] ?? { id: e.id, title: e.type, team: '', change: 'Started' as const, start: e.start, end: '', responsibilities: '' }) }))),
    goals: goals.filter((g) => g.status === 'Achieved' && g.updated.slice(0, 10) >= from && g.updated.slice(0, 10) <= to),
    reflections: jour.filter((j) => j.kind !== 'Person' && j.includeInExports && inRange(j.date)),
    learningSessions: learning,
  }
}

/** Calendar-safe days for one record: generic categories only, never titles or organizations. */
export function calendarDates(key: CareerKey, row: Career): [string, string][] {
  const full = (v?: string) => (v && v.length === 10 ? [v] : [])
  switch (key) {
    case 'careerCredentials': { const c = row as Row<'careerCredentials'>; return c.calendar && c.status !== 'Retired' ? full(c.expires).map((d) => [d, 'Credential renewal']) : [] }
    case 'careerOpportunities': { const o = row as Row<'careerOpportunities'>; return o.historical ? [] : [...full(o.followUp).map((d): [string, string] => [d, 'Career follow-up']), ...o.stages.flatMap((s) => full(s.date).map((d): [string, string] => [d, 'Interview stage']))] }
    case 'careerReviews': { const r = row as Row<'careerReviews'>; return full(r.date).map((d) => [d, r.kind === 'Promotion portfolio' ? 'Promotion discussion' : 'Performance review']) }
    case 'careerAchievements': { const a = row as Achievement; return a.draft ? [] : full(a.date).map((d) => [d, a.hall === 'First' ? 'Professional first' : 'Professional achievement']) }
    case 'careerExperiences': { const e = row as Experience; return [...full(e.start).map((d): [string, string] => [d, 'Role began']), ...e.roles.slice(1).flatMap((r) => full(r.start).map((d): [string, string] => [d, r.change === 'Promotion' ? 'Promotion' : 'Role change']))] }
    case 'careerJournal': { const j = row as Row<'careerJournal'>; return j.kind === 'Professional event' ? full(j.date).map((d) => [d, 'Professional event']) : [] }
    default: return []
  }
}

/** MoneyOS compensation linked to a Career record, read live from MoneyOS. Career stores only the ID. */
export async function compensation(db: WinterDB, ids: string[]) {
  const rows = (await db.rows('moneyCompensation').bulkGet(ids)).filter((r) => r !== undefined)
  return Promise.all(rows.map(async (c) => ({ record: c, received: await db.rows('moneyTransactions').where('compensationId').equals(c.id).filter((t) => t.status === 'Posted').count() })))
}

/** Resolves a canonical cross-world reference to a label and path, or undefined when unavailable. */
export const refTargets: Record<string, { label: string; path: string }> = {
  skills: { label: 'Skill', path: '/atlas/skills/concepts/' }, expeditions: { label: 'Learning expedition', path: '/atlas/skills/expeditions/' },
  skillEvidence: { label: 'Mastery evidence', path: '/atlas/skills' }, brainEntries: { label: 'Second Brain', path: '/atlas/second-brain/note/' },
  creativeProjects: { label: 'Playground project', path: '/atlas/playground/creativeProjects/' }, hobbies: { label: 'Hobby', path: '/atlas/playground/hobbies/' },
  dreams: { label: 'Before 30', path: '/atlas/before-30/edit/' }, lifeEntries: { label: 'Life in Chapters', path: '/atlas/chapters/entry/' },
  envelopes: { label: 'Time Capsule letter', path: '/atlas/time-capsule' }, memories: { label: 'Photograph', path: '/atlas/memories/photo/' },
  photoCollections: { label: 'Photo collection', path: '/atlas/memories/collection/' }, arcs: { label: 'Arc', path: '/atlas/arcs/arc/' },
  problems: { label: 'Algorithm Workshop', path: '/atlas/dsa/problem/' }, books: { label: 'Library', path: '/atlas/library/book/' },
  calendarEvents: { label: 'Calendar', path: '/atlas/calendar' }, moneyCompensation: { label: 'MoneyOS compensation', path: '/atlas/money/salary/' },
  moneyJournal: { label: 'MoneyOS milestone', path: '/atlas/money/journal/' }, moneyTransactions: { label: 'MoneyOS transaction', path: '/atlas/money/ledger/' },
}
export function refLabel(table: string, row: Record<string, unknown>) {
  if (table === 'moneyCompensation') return [row.role, row.employer, row.status].filter(Boolean).join(' · ')
  if (table === 'moneyTransactions') return 'Transaction ' + String(row.date)
  if (table === 'envelopes') return 'Letter' + (row.opening ? ' opening ' + String(row.opening) : '')
  if (table === 'memories') return String(row.caption || row.date)
  return String(row.title ?? row.name ?? row.kind ?? row.id)
}
export function refHref(table: string, row: Record<string, unknown>) {
  const t = refTargets[table]
  return t.path.endsWith('/') ? t.path + encodeURIComponent(String(row.id)) : t.path
}
