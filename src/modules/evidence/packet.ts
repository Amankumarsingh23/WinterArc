import type { Row, WinterDB } from '../../core/database'
import { localDay } from '../../core/date-label'
import { newId } from '../../core/identity'
import { project, type Event } from '../calendar/projection'
import { context, refKey, resolveRefs, type Resolved } from '../discover/records'
import { metricForPress, metricRef, type MetricDefinition, type World } from './catalogue'
import {
  limits, packetContractVersion, type AttachmentRef, type Definition, type EventEvidence, type EvidencePacket, type EvidenceRequest, type Excerpt,
  type Missing, type Period, type PublishedEvidence, type RecordEvidence, type Relationship, type Tally,
} from './contract'
import { checkPeriod, daysIn, figures } from './figures'
import { ScopeError, authorize, eventAllowed, leavesDevice, metricAllowed, metricsFor, privateTable, textGuard, type Authorization, type Scope } from './scopes'
import { attachmentRefs, readExcerpt, type Draft } from './selection'

/** What counts as a milestone when the owner asks for milestones first. */
const milestones = new Set([
  'Book completed', 'Title completed', 'Arc started', 'Arc closed', 'Arc milestone', 'Milestone', 'First experience', 'Story', 'Chapter began', 'Chapter ended', 'Dream fulfilled',
  'Creative milestone', 'Hobby discovered', 'Newspaper published', 'Photo story', 'Exhibition', 'Contest', 'Mastery transition', 'Learning evidence', 'Travel visit', 'Shared moment',
  'Occasion celebrated', 'Heritage recorded', 'Role began', 'Promotion', 'Role change', 'Professional achievement', 'Professional first', 'Case resolved', 'Transition completed', 'Letter opened', 'Financial milestone', 'First salary',
])
const selfAssessed = new Set(['Mastery transition', 'Skill self-assessment', 'Wellbeing check-in'])
export const isMilestone = (kind: string) => milestones.has(kind)

/** Daily buckets for a season, monthly for up to ten years, yearly beyond. */
export const bucketSize = (p: Period): 'day' | 'month' | 'year' => (daysIn(p) <= 92 ? 'day' : daysIn(p) <= 3660 ? 'month' : 'year')
function tally(events: Event[], by: 'day' | 'month' | 'year'): Tally[] {
  const size = { day: 10, month: 7, year: 4 }[by]
  const rows = new Map<string, Tally>()
  for (const e of events) {
    // An approximate date keeps its own, wider bucket. It is never placed on an invented day.
    const bucket = e.date.slice(0, size)
    const key = bucket + '|' + e.world
    const row = rows.get(key) ?? { bucket, world: e.world, count: 0 }
    row.count++
    if (e.minutes !== undefined) row.minutes = (row.minutes ?? 0) + e.minutes
    rows.set(key, row)
  }
  return [...rows.values()].sort((a, b) => a.bucket.localeCompare(b.bucket) || a.world.localeCompare(b.world))
}

/** A stable, non-cryptographic hash (two cyrb53 passes): enough to notice that evidence changed. */
export function fingerprint(value: unknown) {
  const text = JSON.stringify(value)
  const pass = (seed: number) => {
    let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      a = Math.imul(a ^ c, 2654435761)
      b = Math.imul(b ^ c, 1597334677)
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0')
  }
  return pass(0) + pass(7)
}
const seen = (r: Resolved, scope: Scope) => ['available', 'archived', 'merged'].includes(r.status) && (r.tier === 'standard' || (r.tier === 'personal' && !leavesDevice(scope)))
const describe = (m: MetricDefinition): Definition => ({ metric: metricRef(m), name: m.name, meaning: m.meaning, dated: m.dated, missing: m.missing, limitations: m.limitations })
const uniqueBy = <T>(rows: readonly T[], key: (row: T) => string) => [...new Map(rows.map((r) => [key(r), r])).values()]

export type Built = {
  packet: EvidencePacket
  /** Keys of the events shown, in order, so the desk can offer to remove one. Never exported. */
  keys: string[]
  /** For the owner only: titles and excerpts left out because they named a private person, an employer or an identifier. */
  withheld: number
  /**
   * The record behind each reference, for use on this device. It is kept outside the packet, so an outgoing
   * packet still holds no table, id or address.
   */
  origins: Record<string, { table: string; id: string }>
}
type Reading = [Awaited<ReturnType<typeof figures>>, Event[]]
/**
 * What one open report has already read, so that leaving out an event does not read a lifetime again.
 * The page that shows the report owns it and drops it on leaving. `version` must change whenever a
 * record does; the key also holds the full scope, so a reading never serves another audience.
 */
export type Reuse = { version: number; key?: string; reading?: Promise<Reading> }
/**
 * Builds one packet. The authorization is checked first and decides what is read; nothing is written.
 * `today` bounds what can have happened: a period that is not over is counted up to today.
 */
export async function buildPacket(db: WinterDB, request: EvidenceRequest, auth: Authorization, { zone, today, now = new Date(), reuse }: { zone: string; today: string; now?: Date; reuse?: Reuse }): Promise<Built> {
  checkPeriod(request.period)
  const scope = auth.scope
  const outward = leavesDevice(scope)
  const worlds = [...new Set(request.worlds)]
  authorize(auth, worlds)
  if (outward && request.photos?.length) throw new ScopeError('Photographs cannot be referenced in this privacy scope.')
  const period = { from: request.period.from, to: request.period.to }
  const elapsed = { from: period.from, to: period.to > today ? today : period.to }
  const begun = elapsed.from <= elapsed.to
  const choice = request.events ?? 'milestones'
  const maxEvents = Math.max(0, Math.min(limits.maxEvents, Math.floor(request.maxEvents ?? limits.events)))
  const guard = outward ? await textGuard(db) : undefined
  const refused = new Set<string>()
  const safe = (text: string) => {
    if (!guard || guard(text)) return true
    refused.add(text)
    return false
  }

  const granted = { health: scope === 'local-sensitive' && !!auth.grants?.includes('Health') }
  const plans = !!request.plans
  const read = (): Promise<Reading> => Promise.all([
    begun ? figures(db, elapsed, zone, auth, worlds) : { metrics: [], unavailable: [], hidden: false },
    worlds.length && (begun || plans) ? project({ db, range: plans ? period : elapsed, zone, scope: 'explore', worlds, evidence: granted }) : [],
  ])
  const key = JSON.stringify([reuse?.version, scope, auth.grants ?? [], worlds, period, plans, zone, today])
  if (reuse && reuse.key !== key) Object.assign(reuse, { key, reading: undefined })
  const reading = reuse?.reading ?? read()
  if (reuse) reuse.reading = reading
  const [figure, projected] = await reading.catch((error: unknown) => {
    // A failed reading is never kept.
    if (reuse?.reading === reading) reuse.reading = undefined
    throw error
  })
  const permitted = projected.filter((e) => eventAllowed(e, auth) && (e.occurrence === 'actual' ? e.date <= today.slice(0, e.date.length) : plans))
  const actual = permitted.filter((e) => e.occurrence === 'actual')
  const by = bucketSize(period)

  const removed = new Set(request.removed ?? [])
  const offered = choice === 'none' ? [] : permitted.filter((e) => choice === 'all' || isMilestone(e.category) || e.occurrence !== 'actual')
  const candidates = offered.filter((e) => !removed.has(e.key))
  // Over the limit, milestones stay before ordinary records, and recent before old.
  const chosen = candidates.length <= maxEvents ? candidates
    : [...candidates].sort((a, b) => Number(isMilestone(b.category)) - Number(isMilestone(a.category)) || b.date.localeCompare(a.date) || a.key.localeCompare(b.key)).slice(0, maxEvents)
      .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))
  // A life entry or dream that refers to a private world keeps its place but not its title.
  const quiet = new Set<string>()
  if (outward)
    for (const table of ['lifeEntries', 'dreams'] as const) {
      const ids = [...new Set([...chosen.map((e) => e.source), ...(request.records ?? [])].filter((r) => r.table === table).map((r) => r.id))]
      for (const row of await db.rows(table).bulkGet(ids)) if (row?.refs.some((r) => privateTable(r.table))) quiet.add(table + ':' + row.id)
    }
  const events = chosen.map((e, i): EventEvidence => {
    const hush = quiet.has(e.source.table + ':' + e.source.id)
    if (hush && e.detail) refused.add(e.detail)
    return {
      ref: 'E' + (i + 1), world: e.world, date: e.date, precision: e.precision, occurrence: e.occurrence, kind: e.category,
      title: e.detail && !hush && safe(e.detail) ? e.detail : undefined,
      nature: selfAssessed.has(e.category) ? 'self-assessed' : 'recorded',
      source: outward ? undefined : { table: e.source.table, id: e.source.id, href: e.href },
    }
  })

  const ctx = request.records?.length || request.relationships ? await context(db) : undefined
  const picks = uniqueBy(request.records ?? [], (r) => r.table + ':' + r.id)
  const resolved = (picks.length ? await resolveRefs(db, picks, ctx) : []).filter((r) => seen(r, scope) && !!r.world && worlds.includes(r.world) && !quiet.has(refKey(r.canonical)) && safe(r.title))
  const records = resolved.slice(0, limits.records).map((r, i): RecordEvidence => ({ ref: 'R' + (i + 1), world: r.world!, kind: r.type, title: r.title, source: outward ? undefined : { table: r.canonical.table, id: r.canonical.id, href: r.href ?? '' } }))
  const links = request.relationships ? await relationshipsOf() : []
  async function relationshipsOf(): Promise<Relationship[]> {
    const { edgesOf, relations } = await import('../discover/graph')
    const anchors = uniqueBy([...chosen.filter((e) => e.occurrence === 'actual').map((e) => ({ table: e.source.table as string, id: e.source.id })), ...resolved.map((r) => r.canonical)], refKey)
    const edges = uniqueBy((await Promise.all(anchors.map((a) => edgesOf(db, a as never)))).flatMap((x) => [...x.outgoing, ...x.incoming]), (e) => refKey(e.from) + '>' + refKey(e.to) + '>' + e.relation)
      // Who appears in a record is Inner Circle's to say, not a packet's.
      .filter((e) => e.relation !== 'shared' && e.relation !== 'involves')
    const ends = await resolveRefs(db, edges.flatMap((e) => [e.from, e.to]), ctx)
    return edges.flatMap((e, i) => {
      const pair = [ends[i * 2], ends[i * 2 + 1]]
      if (!pair.every((r) => seen(r, scope) && !!r.world && worlds.includes(r.world) && !quiet.has(refKey(r.canonical)) && safe(r.title))) return []
      const [from, to] = pair.map((r) => ({ world: r.world!, title: r.title }))
      return [{ from, relation: relations[e.relation][0], to }]
    }).sort((a, b) => a.from.title.localeCompare(b.from.title) || a.relation.localeCompare(b.relation) || a.to.title.localeCompare(b.to.title))
  }

  const drafts = (await Promise.all(uniqueBy(request.excerpts ?? [], (p) => p.table + ':' + p.id).map((p) => readExcerpt(db, p, elapsed, zone, scope))))
    .filter((d): d is Draft => !!d && (worlds.includes(d.world) || (outward && d.world === 'Second Brain')) && safe(d.text) && safe(d.title ?? ''))
  const excerpts = drafts.slice(0, limits.excerpts).map(({ key, href, text, ...rest }, i): Excerpt => {
    const letters = [...text]
    return { ref: 'X' + (i + 1), ...rest, text: letters.slice(0, limits.excerptLength).join(''), truncated: letters.length > limits.excerptLength, source: outward ? undefined : { ...key, href } }
  })
  const photos = !outward && request.photos?.length && worlds.includes('Memory Lane') ? await attachmentRefs(db, request.photos, elapsed) : []
  const attachments = photos.slice(0, limits.attachments).map((p, i): AttachmentRef => ({ ref: 'P' + (i + 1), ...p }))
  const papers = begun && worlds.includes('Atlas Press') ? (await publishedFigures(db, elapsed, auth, worlds, zone)).filter((p) => safe(p.title)) : []

  const missing: Missing[] = figure.unavailable.map((world) => ({ world, about: 'All figures', reason: 'unavailable', note: 'This world could not be read. Its absence says nothing about the period.' }))
  for (const world of worlds) {
    const own = figure.metrics.filter((m) => m.world === world)
    if (own.length && own.every((m) => m.state === 'none')) missing.push({ world, about: 'All figures', reason: 'none', note: 'Nothing was recorded in this period. That is not evidence that nothing happened.' })
    for (const m of own) {
      if (m.state === 'partial')
        missing.push({ world, about: m.name, reason: 'partial', note: m.coverage!.measured + ' of ' + m.coverage!.of + (m.aggregation === 'average' ? ' days have a record.' : ' records have this measurement, so the real total may be higher.') })
      if (m.state === 'unmeasured') missing.push({ world, about: m.name, reason: 'unmeasured', note: 'None of the ' + m.coverage!.of + ' records has this measurement. The amount is unknown, not zero.' })
    }
  }
  const removedHere = offered.length - candidates.length
  const limitations = [
    'Only what was recorded in Atlas is here. Gaps in the record are not gaps in the life.',
    'Figures are counts and totals. They show no cause, and they do not measure effort, ability or worth.',
    ...(!begun ? ['The period has not begun, so nothing has been counted.'] : period.to > today ? ['The period is not over. Figures count up to ' + today + '.'] : []),
    ...(!outward && figure.hidden ? ['Vitality records you have hidden are left out.'] : []),
    ...(outward ? ['Private worlds are not represented, and some titles may be withheld for privacy.'] : []),
    ...(removedHere ? ['Some events were removed by hand. The figures still include them.'] : []),
  ]
  const truncation: EvidencePacket['truncation'] = []
  const cut = (section: EvidencePacket['truncation'][number]['section'], included: number, available: number) => {
    if (available > included) truncation.push({ section, included, available })
  }
  cut('events', events.length, candidates.length)
  cut('records', records.length, resolved.length)
  cut('relationships', Math.min(links.length, limits.relationships), links.length)
  cut('excerpts', excerpts.length, drafts.length)
  cut('attachments', attachments.length, photos.length)
  cut('published', Math.min(papers.length, limits.editions), papers.length)

  const body: Omit<EvidencePacket, 'id' | 'generated' | 'fingerprint'> = {
    contract: packetContractVersion, purpose: request.purpose.trim().slice(0, 200), scope,
    period: { ...period, days: daysIn(period), zone, ...(period.to > today && begun ? { through: today } : {}) },
    worlds, filters: { events: choice, plans, removed: removedHere },
    metrics: figure.metrics, activity: { by, total: actual.length, rows: tally(actual, by) },
    events, records, relationships: links.slice(0, limits.relationships), excerpts, attachments, published: papers.slice(0, limits.editions),
    missing, truncation, limitations,
    definitions: metricsFor(auth, worlds).filter((m) => figure.metrics.some((r) => r.metric === metricRef(m))).map(describe),
  }
  return { packet: { ...body, id: newId(), generated: now.toISOString(), fingerprint: fingerprint(body) }, keys: chosen.map((e) => e.key), withheld: refused.size,
    origins: Object.fromEntries([
      ...chosen.map((e, i) => ['E' + (i + 1), { table: e.source.table as string, id: e.source.id }] as const),
      ...resolved.slice(0, limits.records).map((r, i) => ['R' + (i + 1), { table: r.canonical.table as string, id: r.canonical.id }] as const),
      ...drafts.slice(0, limits.excerpts).map((d, i) => ['X' + (i + 1), { table: d.key.table, id: d.key.id }] as const),
    ]),
  }
}

/** Figures frozen in newspapers published about this period. They are quoted, never recalculated. */
async function publishedFigures(db: WinterDB, range: Period, auth: Authorization, worlds: readonly World[], zone: string): Promise<PublishedEvidence[]> {
  const cards = (await db.issueCards.where('state').anyOf('Published', 'Archived').toArray()).filter((c) => c.from >= range.from && c.to <= range.to)
  const rows = (await db.rows('pressEditions').bulkGet(cards.map((c) => c.id))).filter((r): r is Row<'pressEditions'> => !!r?.published && !!r.snapshot)
  return rows.sort((a, b) => a.period.from.localeCompare(b.period.from) || a.id.localeCompare(b.id)).map((r) => ({
    title: r.headline, number: r.number, revision: r.revision, published: localDay(zone, new Date(r.published!)), period: { from: r.period.from, to: r.period.to }, frozen: true as const,
    figures: r.snapshot!.filter((d) => d.status === 'recorded' && r.sections.includes(d.id)).flatMap((d) => d.metrics).filter((m) => {
      const definition = metricForPress(m.key)
      return !!definition && !r.hiddenFigures.includes(m.key) && m.value !== 0 && worlds.includes(definition.world) && metricAllowed(definition, auth)
    }).map((m) => ({ name: m.label, value: m.value })),
    source: leavesDevice(auth.scope) ? undefined : { table: 'pressEditions', id: r.id, href: '/atlas/press/issue/' + encodeURIComponent(r.id) },
  }))
}
