import { validReadingRange } from '../../core/reading-range'
import { ZodError } from 'zod'
import { schemas, type Row, type WinterDB } from '../../core/database'
import { stampRow } from '../../core/identity'
import { youtubeId } from '../../core/youtube'
import { validateTitle } from '../cinema/repository'
import { externalKey } from '../dsa/repository'
import { contracts, fields, limit, type Input, type Kind } from './contracts'
import { derive } from '../../core/money-schema'
import { checkTransaction } from '../../core/money-rules'
import { achievementTerms } from '../../core/career-schema'
import { monthDay, personTerms, words } from '../../core/circle-schema'
import { deriveAdmin, secretProblem, type AdminKey } from '../../core/admin-schema'

export type Action = 'Skip' | 'Add' | 'Update'
export type Item = Input & { id: string; created: string; updated: string }
export type Decision = {
  input: Input
  action: Action
  message: string
  before?: Item
  add?: Item
  update?: Item
  stamp: ReturnType<typeof stampRow>
}
export function message(e: unknown) {
  return e instanceof ZodError
    ? e.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; ')
    : e instanceof Error
      ? e.message
      : String(e)
}
function normalize(input: Input, defs: ReturnType<typeof fields>) {
  const result: Input = {}
  for (const { key, type, options } of defs) {
    let v = input[key]
    if (v == null || (typeof v === 'string' && !v.trim())) continue
    if (typeof v === 'string') {
      const s = v.trim()
      if (type === 'integer' || type === 'number')
        v = /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : s
      else if (type === 'boolean')
        v = /^(true|false)$/i.test(s) ? s.toLowerCase() === 'true' : s
      else if (type === 'array')
        v = s.startsWith('[')
          ? JSON.parse(s)
          : s
              .split('|')
              .map((x) => (key === 'episodeIds' ? Number(x) : x.trim()))
      else if (
        ![
          'notes',
          'description',
          'review',
          'code',
          'solution',
          'approach',
          'mistakes',
          'revisionNotes',
          'concepts',
          'reflection',
          'situation',
          'task',
          'action',
          'result',
          'responsibilities',
          'contribution',
        ].includes(key) ||
        options
      )
        v =
          options?.find((o) => String(o).toLowerCase() === s.toLowerCase()) ?? s
    }
    if (Array.isArray(v) && !v.length) continue
    result[key] = v
  }
  return result
}
const refs = {
  arcId: 'arcs',
  mediaId: 'media',
  bookId: 'books',
  problemId: 'problems',
  patternIds: 'patterns',
  conceptIds: 'skills',
  chapters: 'chapters',
  roadmapId: 'practiceRoadmaps',
  contestId: 'practiceContests',
  accountId: 'moneyAccounts',
  holdingId: 'moneyHoldings',
  dreamId: 'dreams',
  experienceId: 'careerExperiences',
  projectId: 'careerProjects',
  people: 'circlePeople',
  groups: 'circleGroups',
  possessionId: 'adminPossessions',
} as const
async function dependencies(db: WinterDB, k: Kind, inputs: Input[]) {
  const indexes = new Map<string, Map<string, Input>>()
  await Promise.all(
    Object.entries(refs).map(async ([field, key]) => {
      if (!contracts[k].columns.includes(field)) return
      const rows = await db.rows(key).toArray()
      indexes.set(field, new Map(rows.map((row) => [row.id, row])))
    }),
  )
  const bounds = new Map<string, number>()
  let ledger: ((row: Item) => void) | undefined
  if (k === 'moneyTransactions') {
    // Only the originals this batch reverses are read, never the whole ledger.
    const reversed = [...new Set(inputs.flatMap((r) => (typeof r.reverses === 'string' ? [r.reverses] : [])))]
    const [a, c, h, originals, t] = await Promise.all([db.rows('moneyAccounts').toArray(), db.rows('moneyCategories').toArray(), db.rows('moneyHoldings').toArray(), db.rows('moneyTransactions').bulkGet(reversed), reversed.length ? db.rows('moneyTransactions').where('reverses').anyOf(reversed).toArray() : []])
    const accounts = new Map(a.map((r) => [r.id, r])), categories = new Map(c.map((r) => [r.id, r])), holdings = new Map(h.map((r) => [r.id, r])), transactions = new Map(originals.flatMap((r) => (r ? [[r.id, r] as const] : [])))
    const arcs = new Set((await db.rows('arcs').toCollection().primaryKeys()))
    ledger = (row) => {
      checkTransaction(row as unknown as Row<'moneyTransactions'>, { account: (id) => accounts.get(id), category: (id) => categories.get(id), holding: (id) => holdings.get(id), transaction: (id) => transactions.get(id) })
      if (row.arcId && !arcs.has(String(row.arcId))) throw Error('Unresolved arcId: ' + String(row.arcId))
      if (row.reverses && t.some((x) => x.reverses === row.reverses && x.id !== row.id && x.status === 'Posted')) throw Error('This transaction has already been reversed.')
    }
  }
  if (k === 'moneyValuations') {
    const accounts = new Map((await db.rows('moneyAccounts').toArray()).map((r) => [r.id, r]))
    const holdings = new Map((await db.rows('moneyHoldings').toArray()).map((r) => [r.id, r]))
    ledger = (row) => {
      const account = accounts.get(String(row.accountId))
      if (account?.currency !== row.currency) throw Error('A valuation uses its account’s currency.')
      if (['Credit card', 'Loan', 'Other liability'].includes(account!.kind)) throw Error('Liabilities are not valued.')
      if (row.holdingId && holdings.get(String(row.holdingId))?.accountId !== row.accountId) throw Error('The holding belongs to another account.')
    }
  }
  if (k === 'books') {
    const books = new Map((await db.rows('books').toArray()).map(b => [b.id,b]))
    for (const r of await db.rows('reading').toArray()) {
      if (r.journeyId && books.get(r.bookId)?.journeys?.some(j => j.id === r.journeyId && j.editionId)) continue
      bounds.set(r.bookId, Math.max(bounds.get(r.bookId) ?? 0, r.from, r.to))
    }
    for (const r of await db.rows('chapters').toArray())
      bounds.set(r.bookId, Math.max(bounds.get(r.bookId) ?? 0, r.last))
  }
  return (row: Item) => {
    ledger?.(row)
    for (const [key, lookup] of indexes) {
      for (const id of [row[key]].flat()) {
        if (id === undefined) continue
        const parent = lookup.get(String(id))
        if (!parent || (key === 'chapters' && parent.bookId !== row.bookId))
          throw Error('Unresolved ' + key + ': ' + String(id))
        if (k === 'reading' && key === 'bookId' && !validReadingRange(parent as unknown as Row<'books'>,row as unknown as Row<'reading'>))
          throw Error(row.journeyId ? 'Check the reading journey, dates and edition bounds.' : 'Bookmark exceeds book total.')
      }
    }
    if (
      k === 'books' &&
      row.total &&
      Number(row.total) < (bounds.get(row.id) ?? 0)
    )
      throw Error('Total below existing chapter or bookmark.')
    if (k === 'reading') {
      if (
        (row.position ?? 'advance') === 'advance' &&
        Number(row.from) > Number(row.to)
      )
        throw Error('Use set or reread for backwards positions.')
      if (row.pagesRecorded === false && row.pages)
        throw Error('Unknown pages must use 0.')
      if (
        !row.pages &&
        !(row.chapters as string[]).length &&
        !row.minutes &&
        !row.notes &&
        row.position !== 'set'
      )
        throw Error('Supply pages, chapters, time or notes.')
    }
  }
}
/** Rows a batch could match. Ledger rows match only by exact ID or by date, so only those are read. */
async function existingRows(db: WinterDB, k: Kind, inputs: Input[]): Promise<Item[]> {
  if (k !== 'moneyTransactions') return db.rows(k).toArray()
  const defs = fields(k)
  const normal = inputs.flatMap((r) => { try { return [normalize(r, defs)] } catch { return [] } })
  const dates = [...new Set(normal.flatMap((r) => (typeof r.date === 'string' ? [r.date] : [])))]
  const ids = [...new Set(normal.flatMap((r) => (typeof r.id === 'string' ? [r.id] : [])))]
  const [byDate, byId] = await Promise.all([dates.length ? db.rows(k).where('date').anyOf(dates).toArray() : [], db.rows(k).bulkGet(ids)])
  const rows = new Map(byDate.map((r) => [r.id, r]))
  for (const r of byId) if (r) rows.set(r.id, r)
  return [...rows.values()]
}
function source(k: Kind, r: Input) {
  if (k === 'media') return youtubeId(String(r.reference))
  if (k === 'problems')
    return externalKey(String(r.platform), String(r.externalId ?? ''))
  if (k === 'attempts' && r.submission) return String(r.submission)
}
function natural(k: Kind, r: Input) {
  // A possible duplicate transaction shares its date, first account and amount. Descriptions are ignored on purpose.
  if (k === 'moneyTransactions') {
    const first = (Array.isArray(r.postings) ? r.postings : []).find((p: { accountId?: string }) => p?.accountId) as { accountId?: string; amount?: number } | undefined
    return JSON.stringify([r.date, first?.accountId, first?.amount])
  }
  return JSON.stringify(
    contracts[k].match.map((key) =>
      String(r[key] ?? '')
        .normalize('NFKC')
        .trim()
        .toLowerCase(),
    ),
  )
}
function canonical(k: Kind, input: Input): Item {
  if (k === 'readingGoals') {
    if (input.kind === 'book' && (!input.bookId || input.target !== 1))
      throw Error('A single-book goal needs bookId and target 1.')
    if (input.kind !== 'book' && input.bookId)
      throw Error('bookId applies only to a single-book goal.')
    if (String(input.start) > String(input.end) && input.start && input.end)
      throw Error('End date must be on or after start.')
  }
  if (
    k === 'books' &&
    (Number(input.current) < Number(input.starting) ||
      (Number(input.total) > 0 && Number(input.current) > Number(input.total)))
  )
    throw Error('Bookmark must be between starting page and total.')
  if (k === 'moneyTransactions') return schemas.moneyTransactions.parse(derive({ ...(input as Row<'moneyTransactions'>), payee: (input.payee as string | undefined)?.trim() || undefined })) as Item
  if (k === 'careerAchievements') { const a = input as Row<'careerAchievements'>; input = { ...input, terms: achievementTerms(a) } }
  if (k === 'circlePeople') input = { ...input, birthMD: monthDay(input.birthMonth as number | undefined, input.birthDay as number | undefined), terms: personTerms(input as never) }
  if (k === 'circleOccasions') input = { ...input, md: monthDay(input.month as number, input.day as number | undefined) }
  if (k.startsWith('admin')) {
    input = deriveAdmin(k as AdminKey, { ...input })
    const secret = secretProblem(input)
    if (secret) throw Error(secret)
  }
  if (k === 'circleHeritage') input = { ...input, terms: words(String(input.title ?? ''), String(input.kind ?? ''), String(input.language ?? ''), String(input.place ?? ''), String(input.era ?? '')) }
  const row = schemas[k].parse(input)
  if (k === 'media') {
    const title = validateTitle(row as Row<'media'>)
    if (title.type === 'YouTube Video' && !title.reference)
      throw Error('Supply the YouTube reference URL.')
    return title
  }
  if (k === 'problems') return { ...row, identity: source(k, row) }
  return row
}
export async function preview(
  db: WinterDB,
  k: Kind,
  inputs: Input[],
  prior?: Decision[],
): Promise<Decision[]> {
  if (!inputs.length || inputs.length > limit)
    throw Error('Select 1–5,000 rows.')
  const defs = fields(k)
  const check = await dependencies(db, k, inputs)
  const ids = new Map<string, Item>(),
    sources = new Map<string, Item>(),
    matches = new Map<string, Item[]>()
  const seen = new Set<string>(),
    seenIds = new Set<string>(),
    seenSources = new Set<string>()
  for (const row of await existingRows(db, k, inputs)) {
    ids.set(row.id, row)
    const key = source(k, row)
    if (key) sources.set(key, row)
    const n = natural(k, row)
    if (!matches.has(n)) matches.set(n, [])
    matches.get(n)!.push(row)
  }
  return inputs.map((input, i) => {
    const stamp = prior?.[i].stamp ?? stampRow()
    const decision: Decision = { input, stamp, action: 'Skip', message: '' }
    try {
      const patch = normalize(input, defs)
      if (k === 'attempts' && typeof patch.submission === 'string')
        patch.submission = patch.submission.replace(
          /^codeforces:/i,
          'Codeforces:',
        )
      if((['places','hobbies','creativeProjects','moneyAccounts','moneyGoals','moneyTransactions','moneyValuations'].includes(k)||k.startsWith('career')||k.startsWith('circle')||k.startsWith('admin')) && ['new','.','..'].includes(String(patch.id))) throw Error('Choose a non-reserved record ID.')
      if (patch.id !== undefined && typeof patch.id !== 'string')
        throw Error('id must be text.')
      if (!Object.keys(patch).length) throw Error('Empty record.')
      if(k==='places' && (patch.latitude===undefined)!==(patch.longitude===undefined))throw Error('Supply both coordinates.')
      const candidate = { ...contracts[k].defaults, ...patch }
      const key = source(k, candidate),
        n = natural(k, candidate)
      const direct = ids.get(String(patch.id ?? '')),
        unique = key ? sources.get(key) : undefined
      const similar = matches.get(n) ?? []
      if (direct && unique && direct.id !== unique.id)
        throw Error('ID conflicts with another source.')
      // Ledger rows update only by exact ID: a similar amount on the same day is never assumed to be the same transaction.
      const before =
        direct ?? unique ?? (similar.length === 1 && k !== 'moneyTransactions' ? similar[0] : undefined)
      const repeated =
        seen.has(n) ||
        !!(key && seenSources.has(key)) ||
        seenIds.has(String(patch.id))
      const duplicate = !!before || !!similar.length || repeated
      let failure = ''
      if (before) {
        decision.before = before
        try {
          const updated = canonical(k, {
            ...before,
            ...patch,
            id: before.id,
            created: before.created,
            updated: stamp.updated,
          })
          if (
            (before.arcId && before.arcId !== updated.arcId) ||
            (k === 'books' && before.arcId !== updated.arcId)
          )
            throw Error('Keep the original arc.')
          if (source(k, before) && source(k, before) !== source(k, updated))
            throw Error('Keep the original source identity.')
          const updatedSource = source(k, updated)
          if (
            updatedSource &&
            sources.has(updatedSource) &&
            sources.get(updatedSource)?.id !== before.id
          )
            throw Error('This source already exists.')
          check(updated)
          decision.update = updated
        } catch (e) {
          failure = message(e)
        }
      }
      if (
        !direct &&
        !unique &&
        !(key && seenSources.has(key)) &&
        !seenIds.has(String(patch.id))
      ) {
        try {
          const added = canonical(k, { ...stamp, ...candidate })
          check(added)
          decision.add = added
        } catch (e) {
          failure = message(e)
        }
      }
      if (!decision.add && !decision.update)
        throw Error(failure || 'Duplicate ID or unique source in file.')
      if (key) seenSources.add(key)
      if (patch.id) seenIds.add(String(patch.id))
      seen.add(n)
      decision.message = duplicate
        ? (repeated
            ? 'Duplicate in file'
            : similar.length > 1 && !direct && !unique
              ? 'Multiple possible matches'
              : 'Possible duplicate') + (failure ? ' · ' + failure : '')
        : 'New'
      if (!duplicate) decision.action = 'Add'
    } catch (e) {
      decision.message = 'Blocked · ' + message(e)
    }
    return decision
  })
}
