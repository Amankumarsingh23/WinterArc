import {
  editionSchema,
  departmentIds,
  discardedWhenExcluded,
  optInDepartments,
  periodSchema,
} from '../../core/press-schema'
import type { WinterDB } from '../../core/database'
import { issueCard, type IssueCard } from '../../core/issue-card'
import { localDay } from '../../core/date-label'
import { stampRow } from '../../core/identity'
import type { ReportRange } from '../../core/phase-two-reporting'
import type { Edition, Report, Source } from './reporting'
import { layoutFor } from './layouts'
import { resurfacing } from '../memories/repository'
import { precedingPeriod, purposeById, type PurposeId } from './purposes'

export const pressRoot = '/atlas/press'
export const issuePath = (id: string) =>
  pressRoot + '/issue/' + encodeURIComponent(id)
export const studioPath = (id: string) =>
  pressRoot + '/studio/' + encodeURIComponent(id)
export const pageSize = 18
export function monthPeriod(month: string): ReportRange {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw Error('Choose a valid month.')
  const from = month + '-01'
  const end = new Date(from + 'T12:00:00Z')
  if (!Number.isFinite(end.getTime()) || end.getUTCFullYear() === 0)
    throw Error('Choose a valid month.')
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return periodSchema.parse({ from, to: end.toISOString().slice(0, 10) })
}
export function previousPeriod(range: ReportRange, years = 0) {
  const month = new Date(range.from.slice(0, 7) + '-01T12:00Z')
  if (years) {
    const shift = (day: string) => {
      const year = String(Number(day.slice(0, 4)) - years).padStart(4, '0')
      const month = year + day.slice(4, 7)
      return [year + day.slice(4), monthPeriod(month).to].sort()[0]
    }
    return { from: shift(range.from), to: shift(range.to), arcId: range.arcId }
  }
  month.setUTCMonth(month.getUTCMonth() - 1)
  return { ...monthPeriod(month.toISOString().slice(0, 7)), arcId: range.arcId }
}
export function comparisonHeading(
  period: ReportRange,
  comparison?: ReportRange,
) {
  if (!comparison) return 'Historical comparison'
  const matches = (range: ReportRange) =>
    comparison.from === range.from && comparison.to === range.to
  if (period.from < '0002-01-01') return 'Historical comparison'
  if (matches(previousPeriod(period))) return 'Previous Month'
  if (matches(previousPeriod(period, 1))) return 'A Year Ago'
  if (matches(precedingPeriod(period))) return 'The Period Before'
  return 'Historical comparison'
}

export function reportCutoff(period: ReportRange, today: string) {
  return period.to < today ? period.to : today
}

export function sectionsFor(format: Edition['format']) {
  return format === 'Brief'
    ? departmentIds.filter((id) =>
        [
          'numbers',
          'literary',
          'cinema',
          'coding',
          'editorial',
          'back',
        ].includes(id),
      )
    : departmentIds.filter((id) => !optInDepartments.includes(id))
}
export function currentMonth(zone: string) {
  return localDay(zone).slice(0, 7)
}
const tables = ['pressEditions', 'issueCards'] as const
/** Source kinds that always name private people or household matters. */
const privateKinds = ['moment', 'occasion', 'shared', 'gratitude', 'heritage', 'adminCase', 'adminRun', 'adminService', 'journey', 'place', 'dream', 'creation', 'achievement', 'credential', 'careerProject']
async function write(db: WinterDB, input: Edition) {
  const row = editionSchema.parse(input)
  await db.rows('pressEditions').put(row)
  await db.issueCards.put(issueCard(row))
  return row
}
function identity(kind: Edition['kind'], range: ReportRange, headline: string, purpose?: PurposeId) {
  // A month and a year keep one edition each, whatever they are called. Other purposes may share a period.
  if (kind === 'Custom' && purpose && purpose !== 'custom')
    return [
      [purpose, range.from, range.to, range.arcId ?? ''].join(':'),
      purposeById(purpose)!.prefix + ' ' + range.from,
    ]
  if (kind === 'Monthly')
    return [
      'month:' +
        range.from.slice(0, 7) +
        (range.arcId ? ':' + range.arcId : ''),
      'M ' + range.from.slice(0, 7),
    ]
  if (kind === 'Annual')
    return [
      'year:' + range.from.slice(0, 4) + (range.arcId ? ':' + range.arcId : ''),
      'Y ' + range.from.slice(0, 4),
    ]
  return [
    kind.toLowerCase() +
      ':' +
      range.from +
      ':' +
      range.to +
      ':' +
      (range.arcId ?? '') +
      ':' +
      (kind === 'Special' ? headline.trim().toLowerCase().slice(0, 80) : ''),
    (kind === 'Special' ? 'S ' : 'D ') + range.from,
  ]
}
export async function createDraft(
  db: WinterDB,
  kind: Edition['kind'],
  range: ReportRange,
  zone: string,
  headline = 'A month in review',
  format: Edition['format'] = 'Classic',
  purposeId?: PurposeId,
) {
  const period = periodSchema.parse(range)
  const purpose = purposeById(purposeId)
  if (purpose && purpose.kind !== kind) throw Error('This purpose belongs to another kind of edition.')
  const [slot, number] = identity(kind, period, headline, purposeId)
  if (kind === 'Monthly') {
    const month = monthPeriod(period.from.slice(0, 7))
    if (period.from !== month.from || period.to !== month.to)
      throw Error('A monthly issue must cover one calendar month.')
  }
  if (
    kind === 'Annual' &&
    (period.from.slice(5) !== '01-01' ||
      period.to !== period.from.slice(0, 4) + '-12-31')
  )
    throw Error('An annual issue must cover one calendar year.')
  return db.transaction('rw', [...tables], async () => {
    const existing = await db
      .rows('pressEditions')
      .where('slot')
      .equals(slot)
      .first()
    if (existing) return existing
    const stamp = stampRow()
    return write(db, {
      ...stamp,
      slot,
      number:
        kind === 'Special' ? number + ' / ' + stamp.id.slice(0, 8) : number,
      kind,
      format,
      theme: 'Broadsheet',
      mode: 'Private',
      period,
      zone,
      headline,
      subtitle: '',
      coverStory: '',
      captions: {},
      back: '',
      articles: [],
      sections: purpose ? [...purpose.sections] : sectionsFor(format),
      hiddenFigures: [],
      edits: {},
      selections: [],
      excerpts: [],
      photoOrder: [],
      charts: true,
      reports: [],
      state: 'Draft',
      revision: 0,
      // Every new edition uses the layouts of version 2. Earlier ones keep theirs until the owner changes it.
      layoutVersion: 2,
      layout: layoutFor(purpose?.style ?? (format === 'Collector' ? 'collector' : 'broadsheet')),
      ...(purpose ? { purpose: purpose.id, tone: purpose.tone } : {}),
    })
  })
}
export function reportFor(row: Edition) {
  return row.published ? (row.snapshot ?? []) : row.reports
}
export function publishableSources(
  row: Edition,
  report: Report,
  shareable: boolean,
) {
  const selected = new Set(row.selections)
  const allowed = report.sources.filter((source) => {
    if (
      source.kind === 'ticket' ||
      source.kind === 'award' ||
      source.kind === 'video'
    )
      return selected.has(source.key)
    return !source.sensitive || (!shareable && selected.has(source.key))
  })
  const explicit = allowed.filter((source) => selected.has(source.key))
  if (report.id === 'photographs' || report.id === 'letters') return explicit
  if (row.format === 'Collector')
    return allowed.sort(
      (a, b) => Number(selected.has(b.key)) - Number(selected.has(a.key)),
    )
  return [
    ...explicit,
    ...allowed
      .filter((source) => !selected.has(source.key))
      .slice(0, row.format === 'Brief' ? 3 : 8),
  ]
}
function freeze(row: Edition) {
  // A photograph or a title placed by a piece is as deliberate a choice as a ticked one.
  const placed = new Set(row.articles.flatMap((a) => [...(a.photos ?? []).map((p) => 'photo:' + p), ...(a.evidence ?? []).flatMap((e) => e.source ?? [])]))
  return row.reports.map((report) => ({
    ...report,
    sources: report.sources.filter(
      (source) =>
        !source.sensitive ||
        row.selections.includes(source.key) ||
        placed.has(source.key) ||
        (source.kind === 'photo' && row.photoOrder.includes(source.id)),
    ),
  }))
}
export async function saveEdition(
  db: WinterDB,
  input: Edition,
  action: 'save' | 'publish' | 'correct' | 'archive' | 'redact' | 'favorite' = 'save',
) {
  return db.transaction('rw', [...tables], async () => {
    const existing = await db.rows('pressEditions').get(input.id)
    if (!existing || existing.updated !== input.updated)
      throw Error(
        'This issue changed in another tab. Reopen it before continuing.',
      )
    const now = new Date(
      Math.max(Date.now(), Date.parse(existing.updated) + 1),
    ).toISOString()
    if (action === 'archive')
      return write(db, {
        ...existing,
        state:
          existing.state === 'Archived'
            ? existing.published
              ? 'Published'
              : 'Draft'
            : 'Archived',
        updated: now,
      })
    // Liking an edition is a note about it, not a change to it: no revision, and the writing is untouched.
    if (action === 'favorite')
      return write(db, { ...existing, favorite: existing.favorite ? undefined : true, updated: now })
    if (action === 'redact')
      return write(db, {
        ...existing,
        updated: now,
        revision: existing.revision + (existing.published ? 1 : 0),
        corrected: existing.published ? now : undefined,
        cover: undefined,
        coverStory: '',
        back: '',
        backTitle: undefined,
        backDeck: undefined,
        edits: {},
        photoOrder: [],
        captions: {},
        crops: undefined,
        credits: undefined,
        bridge: undefined,
        excerpts: [],
        selections: existing.selections.filter(
          (key) =>
            !key.startsWith('photo:') &&
            !key.startsWith('collection:') &&
            !key.startsWith('openedLetter:') &&
            !privateKinds.some((kind) => key.startsWith(kind + ':')),
        ),
        reports: existing.reports.map((report) => ({
          ...report,
          sources: report.sources.filter((source) => !source.sensitive),
        })),
        snapshot: existing.snapshot?.map((report) => ({
          ...report,
          sources: report.sources.filter((source) => !source.sensitive),
        })),
        // Evidence can name a private record, so what stays keeps its words and loses its sources.
        articles: existing.articles.filter((article) => !article.sensitive && !(article.kind && !article.body.trim() && article.photos?.length)).map((article) =>
          article.kind ? { ...article, photos: undefined, evidence: undefined } : article),
      })
    if (action === 'save' && existing.published)
      throw Error('Create a corrected revision to edit a published issue.')
    if (action === 'correct' && !existing.published)
      throw Error('Publish the draft before making corrections.')
    if (action === 'publish' && existing.published)
      throw Error('This issue is already published.')
    const [slot] = identity(existing.kind, input.period, input.headline, existing.purpose)
    const nextSlot = existing.kind === 'Special' ? existing.slot : slot
    if (
      nextSlot !== existing.slot &&
      (await db.rows('pressEditions').where('slot').equals(nextSlot).count())
    )
      throw Error('An issue already exists for that period and arc.')
    const next = {
      ...input,
      reports: input.reports.filter(report => !discardedWhenExcluded.includes(report.id) || input.sections.includes(report.id)),
      slot: nextSlot,
      number: existing.number,
      kind: existing.kind,
      purpose: existing.purpose,
      favorite: existing.favorite,
      created: existing.created,
      updated: now,
    }
    if (action === 'publish' || action === 'correct') {
      next.state = 'Published'
      next.published = existing.published ?? now
      next.corrected = action === 'correct' ? now : undefined
      next.revision = existing.revision + (action === 'correct' ? 1 : 0)
      next.snapshot = freeze(next)
      next.reports = []
      // Prompts and unused external drafts are working papers. The historical edition does not keep them.
      next.bridge = undefined
    }
    return write(db, next)
  })
}
export async function removeEdition(
  db: WinterDB,
  id: string,
  expected: string,
) {
  await db.transaction('rw', [...tables], async () => {
    if ((await db.rows('pressEditions').get(id))?.updated !== expected)
      throw Error('Reload the issue before deleting it.')
    await db.rows('pressEditions').delete(id)
    await db.issueCards.delete(id)
  })
}
/** Editions from before purposes existed are found under the one they match. */
export const purposeOf = (row: { purpose?: string; kind: string }) =>
  row.purpose ?? ({ Monthly: 'monthly', Annual: 'annual', Custom: 'custom' } as Record<string, string>)[row.kind] ?? 'special'
/** Published editions about the same days of the year, in earlier years. */
export async function fromEarlierYears(db: WinterDB, today: string, limit = 3) {
  const near = (from: string, to: string) => {
    const at = today.slice(5)
    // An edition of a year or more is always near; it is kept for the turn of the year instead.
    if (to.slice(0, 4) !== from.slice(0, 4) || (from.slice(5) === '01-01' && to.slice(5) === '12-31')) return at < '01-15' && Number(to.slice(0, 4)) < Number(today.slice(0, 4)) - 1
    return from.slice(5) <= at && to.slice(5) >= at
  }
  return (await db.issueCards.where('state').equals('Published').filter((c) => c.to < today && c.from.slice(0, 4) < today.slice(0, 4) && near(c.from, c.to)).toArray())
    .sort((a, b) => b.from.localeCompare(a.from)).slice(0, limit)
}
export const orders = ['Newest period', 'Oldest period', 'Recently changed'] as const
export type ArchiveFilters = { year?: string; kind?: string; purpose?: string; state?: string; query?: string; favorite?: boolean; order?: (typeof orders)[number] }
/** One page of the archive. Only the small issue cards are read, never whole editions. */
export async function archive(db: WinterDB, filters: ArchiveFilters, page: number) {
  const cards = db.issueCards, term = filters.query?.trim().toLowerCase()
  const keep = (row: IssueCard) =>
    (!filters.year || row.year === filters.year) &&
    (!filters.kind || row.kind === filters.kind) &&
    (!filters.purpose || purposeOf(row) === filters.purpose) &&
    (!filters.favorite || !!row.favorite) &&
    (!term || [row.headline, row.number, row.subtitle ?? ''].some((value) => value.toLowerCase().includes(term)))
  const rows = filters.state ? cards.where('[state+updated]').between([filters.state, ''], [filters.state, '\uffff'], true, true) : cards.orderBy('updated')
  if (!filters.order || filters.order === 'Recently changed') return rows.reverse().filter(keep).offset(page * pageSize).limit(pageSize + 1).toArray()
  const way = filters.order === 'Oldest period' ? 1 : -1
  return (await rows.filter(keep).toArray())
    .sort((a, b) => way * (a.from.localeCompare(b.from) || a.to.localeCompare(b.to) || a.id.localeCompare(b.id)))
    .slice(page * pageSize, (page + 1) * pageSize + 1)
}
/** Cover photographs that may be shown outside their edition. A hidden photograph, or one in a hidden album, is not. */
export async function coversFor(db: WinterDB, cards: readonly IssueCard[]): Promise<Map<string, string>> {
  // Cards written before Phase 7A do not name the cover, so those editions are opened once to look.
  const older = cards.flatMap((c) => (Object.hasOwn(c, 'cover') ? [] : [c.id]))
  const covers = new Map(cards.flatMap((c) => (c.cover ? [[c.id, c.cover] as const] : [])))
  for (const row of await db.rows('pressEditions').bulkGet(older)) if (row?.cover) covers.set(row.id, row.cover)
  const rows = (await db.rows('memories').bulkGet([...new Set(covers.values())])).flatMap((m) => (m ? [m] : []))
  const open = new Set((await resurfacing(db, rows)).map((m) => m.id))
  return new Map([...covers].filter(([, photo]) => open.has(photo)))
}
export function sourceDisplay(
  row: Edition,
  source: Source,
  shareable: boolean,
) {
  return shareable ? source.title : row.captions[source.key] || source.title
}
export function visibleFigures(row: Edition, reports: Report[]) {
  const keys = new Set([
    'pages',
    'books',
    'reads',
    'films',
    'series',
    'videos-watched',
    'watch-time',
    'episodes',
    'solves',
    'legacy',
    'contests',
    'concepts-studied',
    'mastery',
    'study',
    'study-time',
    'workouts',
    'sports',
    'photos',
    'photo-days',
    'journal',
    'milestones',
  ])
  return reports
    .flatMap((report) =>
      report.status === 'unavailable' ||
      (row.format === 'Brief' && report.status === 'empty') ||
      report.id === 'historical'
        ? []
        : report.metrics,
    )
    .filter(
      (metric) =>
        keys.has(metric.key) && !row.hiddenFigures.includes(metric.key),
    )
}
