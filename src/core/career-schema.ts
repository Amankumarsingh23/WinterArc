import { z } from 'zod'
import { historicalDate, historicalBounds } from './life-schema'

/**
 * Career Chronicle (Phase 5B). Typed, additive stores. Records reference other worlds by
 * canonical ID only: compensation stays in MoneyOS, skills in Skill Universe, decisions and
 * notes in Second Brain, creations in Playground. Nothing here copies attachment bytes.
 */
const id = z.string().min(1).max(255)
const stamp = { id, created: z.iso.datetime(), updated: z.iso.datetime() }
const short = z.string().trim().max(240)
const title = z.string().trim().min(1).max(240)
const prose = z.string().max(20000).default('')
const when = z.union([historicalDate, z.literal('')]).default('')
const day = z.union([z.iso.date(), z.literal('')]).default('')
const list = z.array(z.string().trim().min(1).max(120)).max(60).default([])
const links = z.array(z.url().max(2000)).max(20).default([])
const ids = z.array(id).max(500).default([])

/** Canonical cross-world references. Only the table and ID are stored, never copies. */
export const careerRefTables = [
  'skills', 'expeditions', 'skillEvidence', 'brainEntries', 'creativeProjects', 'hobbies', 'dreams', 'lifeEntries',
  'envelopes', 'memories', 'photoCollections', 'arcs', 'problems', 'books', 'calendarEvents',
  'moneyCompensation', 'moneyJournal', 'moneyTransactions',
] as const
export const careerRef = z.object({ table: z.enum(careerRefTables), id })
const refs = z.array(careerRef).max(60).default([])
const history = z.array(z.object({ at: z.iso.datetime(), note: z.string().max(240), data: z.string().max(200000) })).max(30).default([])
export const metric = z.object({
  id,
  label: short.min(1),
  value: z.string().trim().min(1).max(60),
  unit: z.string().trim().max(60).default(''),
  context: z.string().max(2000).default(''),
  measured: when,
  evidence: z.string().max(2000).default(''),
})
const base = { ...stamp, refs, history, archived: z.boolean().default(false) }
const ordered = (r: { start?: string; end?: string }) =>
  !r.start || !r.end || historicalBounds(r.start).from <= historicalBounds(r.end).to

export const experienceTypes = ['Employment', 'Internship', 'Education', 'Research', 'Freelance', 'Entrepreneurship', 'Volunteering', 'Student leadership', 'Independent work', 'Career break', 'Other'] as const
export const roleChanges = ['Started', 'Promotion', 'Lateral move', 'Responsibility change', 'Return', 'Other'] as const
export const achievementCategories = ['Technical contribution', 'Business impact', 'Ownership', 'Leadership', 'Collaboration', 'Mentoring', 'Innovation', 'Reliability', 'Learning', 'Communication', 'Customer impact', 'Recognition'] as const
export const hallKinds = ['', 'Award', 'Recognition', 'Promotion', 'Certification', 'Milestone', 'First', 'Ambition fulfilled'] as const
export const structures = ['STAR', 'CAR', 'Free form'] as const
export const credentialStatuses = ['Planned', 'In progress', 'Earned', 'Expired', 'Retired'] as const
export const goalStatuses = ['Exploring', 'Active', 'Paused', 'Achieved', 'Changed course', 'Set aside'] as const
export const opportunityStatuses = ['Considering', 'Applied', 'Interviewing', 'Offer', 'Accepted', 'Declined', 'Not selected', 'Withdrawn', 'Closed'] as const
export const storyCategories = ['Leadership', 'Conflict resolution', 'Technical challenge', 'Ownership', 'Failure and learning', 'Teamwork', 'Innovation', 'Communication', 'Customer focus', 'Ambiguity'] as const
export const resumeSections = ['Summary', 'Experience', 'Achievements', 'Projects', 'Skills', 'Education', 'Credentials'] as const
export const journalKinds = ['Reflection', 'Lesson', 'Mistake and improvement', 'Leadership observation', 'Communication insight', 'Career question', 'Values', 'Direction change', 'Professional event', 'Person'] as const

export const careerSchemas = {
  careerExperiences: z.object({
    ...base,
    type: z.enum(experienceTypes),
    customType: z.string().trim().max(80).default(''),
    organization: short.min(1),
    location: short.default(''),
    workMode: z.enum(['', 'On-site', 'Remote', 'Hybrid']).default(''),
    start: when,
    end: when,
    approximate: z.boolean().default(false),
    current: z.boolean().default(false),
    // Role periods are append-only history: a promotion adds a period, it never renames the old one.
    roles: z.array(z.object({ id, title: title, team: short.default(''), change: z.enum(roleChanges).default('Started'), start: when, end: when, responsibilities: prose }).refine(ordered, 'A role period ends before it starts.')).max(60).default([]),
    responsibilities: prose,
    skills: list,
    shareable: prose,
    reflection: prose,
  }).refine(ordered, 'The experience ends before it starts.'),
  careerProjects: z.object({
    ...base,
    title,
    experienceId: id.optional(),
    collaboration: z.enum(['Individual', 'Collaborative']).default('Individual'),
    status: z.enum(['Idea', 'Active', 'Paused', 'Completed', 'Archived']).default('Active'),
    start: when,
    end: when,
    description: prose,
    responsibilities: prose,
    contribution: prose,
    teamOutcome: prose,
    skills: list,
    tools: list,
    challenges: prose,
    outcomes: prose,
    lessons: prose,
    metrics: z.array(metric).max(40).default([]),
    links,
    reflection: prose,
  }).refine(ordered, 'The project ends before it starts.'),
  careerAchievements: z.object({
    ...base,
    title,
    date: when,
    experienceId: id.optional(),
    projectId: id.optional(),
    category: z.enum(achievementCategories).default('Technical contribution'),
    structure: z.enum(structures).default('STAR'),
    draft: z.boolean().default(false),
    hall: z.enum(hallKinds).default(''),
    situation: prose,
    task: prose,
    action: prose,
    result: prose,
    qualitative: prose,
    metrics: z.array(metric).max(40).default([]),
    skills: list,
    tags: list,
    evidence: prose,
    feedback: prose,
    reflection: prose,
    // Derived lower-case search terms (title, tags, skills). Recomputed on every save.
    terms: z.array(z.string()).max(80).default([]),
  }),
  careerCredentials: z.object({
    ...base,
    name: title,
    issuer: short.default(''),
    type: z.enum(['Certification', 'License', 'Degree', 'Course', 'Membership', 'Other']).default('Certification'),
    status: z.enum(credentialStatuses).default('Earned'),
    issued: when,
    expires: day,
    verification: z.union([z.url().max(2000), z.literal('')]).default(''),
    skills: list,
    renewal: prose,
    calendar: z.boolean().default(false),
    reflection: prose,
  }).refine((r) => !r.issued || !r.expires || historicalBounds(r.issued).from <= r.expires, 'The credential expires before it was issued.'),
  careerGoals: z.object({
    ...base,
    title,
    motivation: prose,
    target: when,
    status: z.enum(goalStatuses).default('Active'),
    milestones: z.array(z.object({ id, title, done: z.boolean().default(false), date: when })).max(100).default([]),
    skills: list,
    projectIds: ids,
    evidenceIds: ids,
    reflection: prose,
  }),
  careerOpportunities: z.object({
    ...base,
    organization: short.min(1),
    role: title,
    source: short.default(''),
    applied: when,
    location: short.default(''),
    status: z.enum(opportunityStatuses).default('Considering'),
    historical: z.boolean().default(false),
    stages: z.array(z.object({ id, name: title, date: day, outcome: z.enum(['Upcoming', 'Done', 'Passed', 'Not progressed', 'Cancelled']).default('Upcoming'), notes: prose })).max(40).default([]),
    followUp: day,
    preparation: prose,
    // Offers are never income. A structured offer lives in MoneyOS (status Offer) and is referenced by ID.
    compensationId: id.optional(),
    offerEstimate: z.string().max(2000).default(''),
    decision: short.default(''),
    rationale: prose,
    storyIds: ids,
    projectIds: ids,
    reflection: prose,
  }),
  careerDecisions: z.object({
    ...base,
    title,
    template: z.enum(['Job offers', 'Promotion', 'Career change', 'Professional education', 'Custom']).default('Custom'),
    alternatives: z.array(z.object({ id, name: title, notes: prose, opportunityId: id.optional() })).min(1).max(12),
    criteria: z.array(z.object({ id, name: title, weight: z.number().int().min(0).max(10), mustHave: z.boolean().default(false) })).max(30).default([]),
    scores: z.array(z.object({ alternative: id, criterion: id, score: z.number().int().min(0).max(10) })).max(400).default([]),
    considerations: prose,
    uncertainties: prose,
    risks: prose,
    decided: day,
    chosen: z.string().max(255).default(''),
    reasoning: prose,
    // Frozen copy of criteria, weights and scores at the moment of decision.
    original: z.string().max(200000).default(''),
    later: prose,
    brainId: id.optional(),
  }),
  careerReviews: z.object({
    ...base,
    kind: z.enum(['Performance review', 'Promotion portfolio']),
    title,
    start: when,
    end: when,
    date: day,
    selfAssessment: prose,
    goals: prose,
    development: prose,
    feedback: prose,
    commitments: prose,
    reflection: prose,
    sections: z.array(z.object({ id, heading: title, theme: z.enum(['Competency', 'Responsibility', 'Technical impact', 'Leadership', 'Collaboration', 'Other']).default('Competency'), achievementIds: ids, projectIds: ids, note: prose })).max(30).default([]),
  }).refine(ordered, 'The review period ends before it starts.'),
  careerResumes: z.object({
    ...base,
    title,
    purpose: short.default(''),
    master: z.boolean().default(false),
    name: short.default(''),
    headline: short.default(''),
    contact: z.string().max(500).default(''),
    summary: prose,
    order: z.array(z.enum(resumeSections)).max(7).default([...resumeSections]),
    experienceIds: ids,
    achievementIds: ids,
    projectIds: ids,
    credentialIds: ids,
    skills: list,
    // Presentation wording per source ID. The canonical record is never rewritten by a résumé.
    wording: z.record(id, z.string().max(4000)).default({}),
  }),
  careerStories: z.object({
    ...base,
    title,
    achievementId: id.optional(),
    experienceId: id.optional(),
    structure: z.enum(['STAR', 'CAR']).default('STAR'),
    categories: z.array(z.enum(storyCategories)).max(10).default([]),
    competencies: list,
    questions: prose,
    concise: prose,
    detailed: prose,
    practice: prose,
    reflection: prose,
  }),
  careerJournal: z.object({
    ...base,
    kind: z.enum(journalKinds),
    title,
    date: when,
    body: prose,
    // Person entries: lightweight context only. No contact details, no scoring.
    relationship: z.enum(['', 'Mentor', 'Manager', 'Colleague', 'Collaborator', 'Mentee', 'Other']).default(''),
    experienceId: id.optional(),
    includeInExports: z.boolean().default(false),
  }),
}
export type CareerKey = keyof typeof careerSchemas
export const careerKeys = Object.keys(careerSchemas) as CareerKey[]
export const careerStores = {
  careerExperiences: 'id,type,start,end,updated,organization',
  careerProjects: 'id,experienceId,status,start,updated',
  careerAchievements: 'id,date,updated,category,hall,experienceId,projectId,*tags,*terms',
  careerCredentials: 'id,status,issued,expires,updated',
  careerGoals: 'id,status,target,updated',
  careerOpportunities: 'id,status,applied,followUp,updated,compensationId',
  careerDecisions: 'id,decided,updated',
  careerReviews: 'id,kind,date,updated',
  careerResumes: 'id,updated',
  careerStories: 'id,achievementId,updated,*categories',
  careerJournal: 'id,kind,date,updated,experienceId',
} as const

/** Reserved term marking drafts: IndexedDB cannot index booleans, the multi-entry term index can. */
export const DRAFT = '__draft'
export const achievementTerms = (a: { title: string; tags?: string[]; skills?: string[]; category?: string; draft?: boolean }) =>
  [...words(a.title, a.tags ?? [], a.skills ?? [], a.category), ...(a.draft ? [DRAFT] : [])]
/** Search terms. Combining marks stay inside words, so Devanagari and other Indic scripts tokenize correctly. */
export function words(...parts: (string | string[] | undefined)[]) {
  const all = parts.flat().filter(Boolean).join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u)
  return [...new Set(all.filter((w) => w.length >= 2))].slice(0, 80)
}
/** Weighted totals are decision support only. Must-have criteria scored 0 mark an alternative as failing a constraint. */
export function weigh(d: Pick<z.infer<typeof careerSchemas.careerDecisions>, 'alternatives' | 'criteria' | 'scores'>) {
  const total = d.criteria.reduce((s, c) => s + c.weight, 0)
  return d.alternatives.map((a) => {
    const of = (c: string) => d.scores.find((s) => s.alternative === a.id && s.criterion === c)?.score
    const sum = d.criteria.reduce((s, c) => s + c.weight * (of(c.id) ?? 0), 0)
    const missing = d.criteria.filter((c) => of(c.id) === undefined).length
    const failing = d.criteria.filter((c) => c.mustHave && !of(c.id)).map((c) => c.name)
    return { id: a.id, name: a.name, score: total ? Math.round((sum / total) * 100) / 100 : 0, missing, failing }
  })
}
export const sortKey = (value: string) => (value ? historicalBounds(value).from : '')
