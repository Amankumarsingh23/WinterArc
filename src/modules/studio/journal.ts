import {savePlace} from '../explorer/repository'
import { ensureCategories, removeTransactions, saveTransactions } from '../money/ledger'
import { type WinterDB, type Row, keys } from '../../core/database'
import { newId } from '../../core/identity'
import { saveProblem, saveAttempt } from '../dsa/repository'
import {
  saveTitle,
  saveScreening,
  saveYoutubeBatch,
} from '../cinema/repository'
import {
  saveBook,
  saveGoal,
  saveSession,
  addNewBooks,
} from '../library/repository'
import { preview, type Decision, type Item } from './engine'
import { type Kind } from './contracts'
type Change = { before?: Item; after: Item }
type Batch = {
  id: string
  at: string
  dataset: Kind
  changes: Change[]
  added: number
  updated: number
  skipped: number
}
const journal = (db: WinterDB) => db.table<Batch, string>('importJournal')
export async function history(db: WinterDB) {
  return (await journal(db).orderBy('at').reverse().toArray()).map(
    ({ id, at, dataset, added, updated, skipped }) => ({
      id,
      at,
      dataset,
      added,
      updated,
      skipped,
    }),
  )
}
async function save(db: WinterDB, k: Kind, r: Item, previous?: Item) {
  switch (k) {
    case 'hobbies':
    case 'creativeProjects': return db.rows(k).put(r as Row<'hobbies'|'creativeProjects'>)
    case 'moneyAccounts': await ensureCategories(db); return db.rows(k).put(r as Row<'moneyAccounts'>)
    case 'moneyGoals':
    case 'moneyValuations': return db.rows(k).put(r as Row<'moneyGoals'|'moneyValuations'>)
    case 'moneyTransactions': return saveTransactions(db, [r as Row<'moneyTransactions'>])
    case 'careerExperiences':
    case 'careerProjects':
    case 'careerAchievements':
    case 'careerCredentials':
    case 'careerOpportunities':
    case 'circlePeople':
    case 'circleOccasions':
    case 'circleHeritage':
    case 'circleGifts':
    case 'circleGratitude':
    case 'adminDocuments':
    case 'adminPossessions':
    case 'adminMemberships':
    case 'adminWarranties':
    case 'adminCases':
    case 'adminTemplates': return db.rows(k).put(r as never)
    case 'places': return savePlace(db,r as Row<'places'>)
    case 'books':
      return saveBook(db, r as Row<'books'>, previous as Row<'books'> | undefined)
    case 'readingGoals':
      return saveGoal(db, r as Row<'readingGoals'>)
    case 'reading':
      return saveSession(db, r as Row<'reading'>)
    case 'media':
      return saveTitle(db, r as Row<'media'>)
    case 'watch':
      return saveScreening(db, r as Row<'watch'>)
    case 'problems':
      return saveProblem(db, r as Row<'problems'>)
    case 'attempts':
      return saveAttempt(db, r as Row<'attempts'>)
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export function commit(db: WinterDB, k: Kind, plan: Decision[]) {
  return db.transaction('rw', db.tables, async () => {
    const fresh = await preview(
      db,
      k,
      plan.map((r) => r.input),
      plan,
    )
    const changes: Change[] = [],
      books: Row<'books'>[] = [],
      videos: Row<'media'>[] = [],
      ledger: Row<'moneyTransactions'>[] = []
    const targets = new Set<string>()
    for (const [i, d] of plan.entries()) {
      if (d.action === 'Skip') continue
      const next = fresh[i]
      const add = d.action === 'Add'
      const after = add ? next.add : next.update
      if (
        !after ||
        !same(next.before, d.before) ||
        !same(after, add ? d.add : d.update) ||
        next.message !== d.message
      )
        throw Error('Row ' + (i + 1) + ' changed. Preview again.')
      if (targets.has(after.id))
        throw Error(
          'Choose just one change per record. Conflict at row ' + (i + 1),
        )
      targets.add(after.id)
      changes.push({ before: add ? undefined : next.before, after })
      if (add && !after.arcId && k === 'books')
        books.push(after as Row<'books'>)
      else if (
        add &&
        !after.arcId &&
        k === 'media' &&
        after.type === 'YouTube Video'
      )
        videos.push(after as Row<'media'>)
      else if (k === 'moneyTransactions') ledger.push(after as Row<'moneyTransactions'>)
      else await save(db, k, after, next.before)
    }
    if (!changes.length) throw Error('Select at least one record.')
    if (books.length) await addNewBooks(db, books)
    if (videos.length) await saveYoutubeBatch(db, videos)
    if (ledger.length) await saveTransactions(db, ledger)
    const added = changes.filter((c) => !c.before).length
    const result = {
      id: newId(),
      at: new Date().toISOString(),
      dataset: k,
      added,
      updated: changes.length - added,
      skipped: plan.length - changes.length,
    }
    const table = journal(db)
    await table.add({ ...result, changes })
    await table.orderBy('at').reverse().offset(10).delete()
    return result
  })
}
function references(v: unknown, ids: Set<string>): boolean {
  if (typeof v === 'string') return ids.has(v)
  return (
    !!v &&
    typeof v === 'object' &&
    Object.values(v).some((x) => references(x, ids))
  )
}
export function undo(db: WinterDB, id: string) {
  return db.transaction('rw', db.tables, async () => {
    const batch = await journal(db).get(id)
    if (!batch) throw Error('This batch is no longer available.')
    const { dataset: k, changes } = batch
    const removed = new Set(
      changes.filter((c) => !c.before).map((c) => c.after.id),
    )
    const current = await db.rows(k).bulkGet(changes.map((c) => c.after.id))
    if (current.some((r, i) => !same(r, changes[i].after)))
      throw Error(
        'A record was edited or removed after import. Undo cancelled.',
      )
    if (removed.size) {
      for (const key of keys) {
        const conflict = await db
          .rows(key)
          .filter(
            (row) =>
              !(key === k && removed.has(row.id)) && references(row, removed),
          )
          .first()
        if (conflict)
          throw Error(
            'A record in ' + key + ' may reference this batch. Undo cancelled.',
          )
      }
    }
    if (k === 'moneyTransactions') {
      // Undo cannot rewrite history an owner has since reconciled against a statement.
      const touched = new Map<string, string>()
      for (const { before, after } of changes) for (const row of [before, after]) for (const p of ((row?.postings ?? []) as { accountId?: string }[])) if (p.accountId) touched.set(p.accountId, [touched.get(p.accountId), String(row!.date)].filter(Boolean).sort()[0]!)
      for (const [accountId, earliest] of touched) {
        const account = await db.rows('moneyAccounts').get(accountId)
        if (account?.reconciliations.some((r) => r.at > batch.at && r.date >= earliest)) throw Error(account.name + ' was reconciled after this import. Undo cancelled; correct individual transactions instead.')
      }
      await removeTransactions(db, [...removed])
      const restored = changes.flatMap((c) => (c.before ? [c.before as Row<'moneyTransactions'>] : []))
      if (restored.length) await saveTransactions(db, restored)
    } else {
      await db.rows(k).bulkDelete([...removed])
      for (const { before, after } of changes) if (before) await save(db, k, before, after)
    }
    await journal(db).delete(id)
  })
}
