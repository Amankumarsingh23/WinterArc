import type { Row } from '../../core/database'
import { sortKey } from '../../core/career-schema'

/**
 * Printable and exportable documents. Composition is pure and works only from fields that are
 * safe for the document's audience: reflections, feedback, evidence notes, compensation and
 * private journal entries never enter a shareable document. Private documents include them
 * only when `includePrivate` is explicitly set.
 */
export type Item = { title: string; meta?: string; lines: string[] }
export type Section = { heading: string; items: Item[] }
export type Doc = { title: string; subtitle?: string; contact?: string; note?: string; sections: Section[] }

type Experience = Row<'careerExperiences'>
type Achievement = Row<'careerAchievements'>
type Project = Row<'careerProjects'>
type Credential = Row<'careerCredentials'>
type Metric = Achievement['metrics'][number]

const period = (start: string, end: string, current = false) => [start, current ? 'Present' : end].filter(Boolean).join(' – ')
const metricText = (m: Metric) => [m.label + ':', m.value, m.unit].filter(Boolean).join(' ') + (m.context ? ' (' + m.context + ')' : '')
const byDate = <T>(get: (r: T) => string) => (a: T, b: T) => sortKey(get(b)).localeCompare(sortKey(get(a)))
const paragraphs = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean)

export type Library = { experiences: Experience[]; achievements: Achievement[]; projects: Project[]; credentials: Credential[] }

/** A résumé uses only selected records and presentation wording; source records are never edited. */
export function composeResume(r: Row<'careerResumes'>, lib: Library): Doc {
  const pick = <T extends { id: string }>(ids: string[], rows: T[]) => ids.flatMap((id) => rows.filter((x) => x.id === id))
  const say = (id: string, fallback: string) => r.wording[id]?.trim() || fallback
  const experiences = pick(r.experienceIds, lib.experiences)
  const education = experiences.filter((e) => e.type === 'Education').sort(byDate((e) => e.start))
  const work = experiences.filter((e) => e.type !== 'Education').sort(byDate((e) => e.start))
  const achievementLine = (a: Achievement) => say(a.id, [a.title, a.result].filter(Boolean).join(': ')) + (a.metrics.length && !r.wording[a.id] ? ' — ' + a.metrics.map(metricText).join('; ') : '')
  const chosen = new Set(r.achievementIds)
  const sections: Record<string, Section> = {
    Summary: { heading: 'Summary', items: r.summary.trim() ? [{ title: '', lines: paragraphs(r.summary) }] : [] },
    Experience: {
      heading: 'Experience',
      items: work.map((e) => ({
        title: [...e.roles].reverse().map((x) => x.title).join(' · ') || e.type,
        meta: [e.organization, e.location, period(e.start, e.end, e.current)].filter(Boolean).join(' · '),
        lines: [...paragraphs(say(e.id, e.shareable)), ...lib.achievements.filter((a) => chosen.has(a.id) && a.experienceId === e.id).map(achievementLine)],
      })),
    },
    Achievements: { heading: 'Selected achievements', items: pick(r.achievementIds, lib.achievements).filter((a) => !a.experienceId || !r.experienceIds.includes(a.experienceId)).map((a) => ({ title: '', lines: [achievementLine(a)] })) },
    Projects: { heading: 'Projects', items: pick(r.projectIds, lib.projects).map((p) => ({ title: p.title, meta: [p.collaboration === 'Collaborative' ? 'Team project' : 'Individual project', period(p.start, p.end), p.links[0]].filter(Boolean).join(' · '), lines: paragraphs(say(p.id, p.contribution || p.description)).concat(p.tools.length ? ['Tools: ' + p.tools.join(', ')] : []) })) },
    Skills: { heading: 'Skills', items: r.skills.length ? [{ title: '', lines: [r.skills.join(' · ')] }] : [] },
    Education: { heading: 'Education', items: education.map((e) => ({ title: e.organization, meta: [e.roles.map((x) => x.title).join(' · '), period(e.start, e.end, e.current)].filter(Boolean).join(' · '), lines: paragraphs(say(e.id, e.shareable)) })) },
    Credentials: { heading: 'Credentials', items: pick(r.credentialIds, lib.credentials).filter((c) => c.status === 'Earned' || c.status === 'In progress').map((c) => ({ title: c.name, meta: [c.issuer, c.status === 'In progress' ? 'In progress' : c.issued, c.verification].filter(Boolean).join(' · '), lines: [] })) },
  }
  return { title: r.name || r.title, subtitle: r.headline, contact: r.contact, sections: r.order.map((s) => sections[s]).filter((s) => s.items.length) }
}

function star(a: Achievement, includePrivate: boolean): string[] {
  const labels: [keyof Achievement, string][] = a.structure === 'CAR' ? [['situation', 'Challenge'], ['action', 'Action'], ['result', 'Result']] : [['situation', 'Situation'], ['task', 'Task'], ['action', 'Action'], ['result', 'Result']]
  return [
    ...labels.flatMap(([k, l]) => (String(a[k] ?? '').trim() ? [l + ': ' + String(a[k]).trim()] : [])),
    ...(a.qualitative.trim() ? ['Impact: ' + a.qualitative.trim()] : []),
    ...a.metrics.map(metricText),
    ...(a.skills.length ? ['Skills: ' + a.skills.join(', ')] : []),
    ...(includePrivate && a.feedback.trim() ? ['Feedback: ' + a.feedback.trim()] : []),
    ...(includePrivate && a.reflection.trim() ? ['Reflection: ' + a.reflection.trim()] : []),
  ]
}

export function composeBrag(achievements: Achievement[], { from = '', to = '', includePrivate = false } = {}): Doc {
  const rows = achievements.filter((a) => !a.draft || includePrivate).sort(byDate((a) => a.date))
  const groups = new Map<string, Achievement[]>()
  for (const a of rows) groups.set(a.category, [...(groups.get(a.category) ?? []), a])
  return {
    title: 'The Brag Book',
    subtitle: from || to ? period(from, to) : 'All recorded achievements',
    note: includePrivate ? 'Private review copy: contains reflections and feedback.' : undefined,
    sections: [...groups].map(([heading, list]) => ({ heading, items: list.map((a) => ({ title: a.title, meta: [a.date, a.draft ? 'Draft' : ''].filter(Boolean).join(' · '), lines: star(a, includePrivate) })) })),
  }
}

export function composeReview(r: Row<'careerReviews'>, achievements: Achievement[], projects: Project[]): Doc {
  const a = new Map(achievements.map((x) => [x.id, x]))
  const p = new Map(projects.map((x) => [x.id, x]))
  const fields: [string, string][] = [['Self-assessment', r.selfAssessment], ['Goals', r.goals], ['Development areas', r.development], ['Feedback summary', r.feedback], ['Follow-up commitments', r.commitments]]
  return {
    title: r.title,
    subtitle: [r.kind, period(r.start, r.end)].filter(Boolean).join(' · '),
    note: 'Prepared privately from my own records. Not an employer document.',
    sections: [
      ...fields.filter(([, v]) => v.trim()).map(([heading, v]) => ({ heading, items: [{ title: '', lines: paragraphs(v) }] })),
      ...r.sections.map((s) => ({
        heading: s.heading + (s.theme !== 'Other' ? ' · ' + s.theme : ''),
        items: [
          ...(s.note.trim() ? [{ title: '', lines: paragraphs(s.note) }] : []),
          ...s.achievementIds.flatMap((id) => (a.get(id) ? [{ title: a.get(id)!.title, meta: a.get(id)!.date, lines: star(a.get(id)!, false) }] : [])),
          ...s.projectIds.flatMap((id) => (p.get(id) ? [{ title: p.get(id)!.title, meta: 'Project · ' + period(p.get(id)!.start, p.get(id)!.end), lines: [p.get(id)!.contribution, p.get(id)!.outcomes].filter((x) => x.trim()) }] : [])),
        ],
      })),
    ],
  }
}

export function composeAutobiography(lib: Library & { lessons: Row<'careerJournal'>[] }, { includePrivate = false } = {}): Doc {
  const exp = [...lib.experiences].filter((e) => !e.archived).sort((a, b) => sortKey(a.start).localeCompare(sortKey(b.start)))
  const hall = lib.achievements.filter((a) => a.hall && !a.draft)
  return {
    title: 'A Professional Autobiography',
    subtitle: exp.length ? period(exp[0].start, '') + ' onwards' : '',
    note: includePrivate ? 'Private edition: includes personal reflections.' : undefined,
    sections: [
      { heading: 'Chapters', items: exp.map((e) => ({ title: e.organization + (e.type !== 'Employment' ? ' · ' + (e.customType || e.type) : ''), meta: period(e.start, e.end, e.current) + (e.approximate ? ' (approximate)' : ''), lines: [...e.roles.map((r) => r.title + (r.start ? ' — from ' + r.start : '') + (r.change !== 'Started' ? ' (' + r.change.toLowerCase() + ')' : '')), ...paragraphs(e.shareable), ...(includePrivate ? paragraphs(e.reflection) : [])] })) },
      { heading: 'Milestones', items: hall.sort((a, b) => sortKey(a.date).localeCompare(sortKey(b.date))).map((a) => ({ title: a.title, meta: [a.hall, a.date].filter(Boolean).join(' · '), lines: [a.result].filter((x) => x.trim()) })) },
      { heading: 'Credentials', items: lib.credentials.filter((c) => c.status === 'Earned' || c.status === 'Expired' || c.status === 'Retired').map((c) => ({ title: c.name, meta: [c.issuer, c.issued].filter(Boolean).join(' · '), lines: [] })) },
      { heading: 'Lessons', items: lib.lessons.filter((l) => l.includeInExports && l.kind !== 'Person').map((l) => ({ title: l.title, meta: l.date, lines: paragraphs(l.body) })) },
    ].filter((s) => s.items.length),
  }
}

export function composeFirstJob(e: Experience | undefined, firstSalary: Row<'moneyJournal'> | undefined, achievements: Achievement[]): Doc {
  if (!e) return { title: 'My First Job', note: 'Record your first employment or internship to create this keepsake.', sections: [] }
  const first = e.roles[0]
  return {
    title: 'My First Job',
    subtitle: [first?.title, e.organization].filter(Boolean).join(' at '),
    note: 'A private keepsake made from recorded entries only.',
    sections: [
      { heading: 'The beginning', items: [{ title: e.start ? 'Started ' + e.start + (e.approximate ? ' (approximately)' : '') : 'Start date not recorded', meta: [e.location, e.workMode].filter(Boolean).join(' · '), lines: [...paragraphs(e.responsibilities), ...paragraphs(e.reflection)] }] },
      ...(firstSalary ? [{ heading: 'First salary', items: [{ title: firstSalary.title, meta: firstSalary.date, lines: ['Recorded in MoneyOS. Amounts stay in MoneyOS.'] }] }] : []),
      { heading: 'Early wins', items: achievements.filter((a) => a.experienceId === e.id && !a.draft).sort((a, b) => sortKey(a.date).localeCompare(sortKey(b.date))).slice(0, 6).map((a) => ({ title: a.title, meta: a.date, lines: [a.result].filter((x) => x.trim()) })) },
    ].filter((s) => s.items.length),
  }
}

export function composePostcard(a: Achievement, organization?: string): Doc {
  return { title: a.title, subtitle: [a.hall || 'Milestone', a.date, organization].filter(Boolean).join(' · '), sections: a.result.trim() ? [{ heading: '', items: [{ title: '', lines: paragraphs(a.result) }] }] : [] }
}

export function toMarkdown(d: Doc) {
  return [
    '# ' + d.title, d.subtitle && '_' + d.subtitle + '_', d.contact, d.note && '> ' + d.note,
    ...d.sections.flatMap((s) => [s.heading && '## ' + s.heading, ...s.items.flatMap((i) => [i.title && '### ' + i.title, i.meta && '_' + i.meta + '_', ...i.lines.map((l) => '- ' + l), ''])]),
  ].filter((x) => x !== undefined && x !== '').join('\n\n').replace(/\n{3,}/g, '\n\n') + '\n'
}
export function toText(d: Doc) {
  return [
    d.title.toUpperCase(), d.subtitle, d.contact, d.note,
    ...d.sections.flatMap((s) => ['', s.heading.toUpperCase(), ...s.items.flatMap((i) => [i.title, i.meta, ...i.lines.map((l) => '  • ' + l)])]),
  ].filter((x) => x !== undefined && x !== '').join('\n') + '\n'
}
