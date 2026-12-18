import type { Row, WinterDB } from '../../core/database'
import { saveEntry } from '../brain/repository'
import { specOf } from '../discover/records'

/**
 * The Atlas Inbox (Phase 6C) is a projection, not a store.
 *
 * - General captures are Second Brain entries with `inbox: true`: the inbox Second Brain already had.
 * - Practical tasks are Life Admin inbox items, which keep Life Admin's own conversion workflow.
 *
 * Nothing is copied between them. Processing a Second Brain item runs an action and, in the same
 * transaction, records what it became (`capture`) so it can only be processed once.
 */
export type InboxStatus = 'unprocessed' | 'awaiting' | 'processed' | 'archived'
export type InboxItem = {
  id: string
  source: 'Atlas Inbox' | 'Life Admin'
  status: InboxStatus
  title: string
  text: string
  url?: string
  intended?: string
  date?: string
  created: string
  href: string
  result?: { table: string; id: string; href?: string }
}
type Entry = Row<'brainEntries'>

export function statusOf(e: Pick<Entry, 'capture' | 'archived' | 'awaiting' | 'inbox'>): InboxStatus {
  if (e.capture) return 'processed'
  if (e.archived) return 'archived'
  return e.awaiting ? 'awaiting' : 'unprocessed'
}
const adminStatus: Record<string, InboxStatus> = { Open: 'unprocessed', Waiting: 'awaiting', Converted: 'processed', Done: 'archived', Cancelled: 'archived' }

export async function inboxItems(db: WinterDB, filter: InboxStatus | 'all' = 'unprocessed', limit = 200): Promise<InboxItem[]> {
  const keep = (s: InboxStatus) => filter === 'all' || s === filter
  const brain = await db.rows('brainEntries').orderBy('created').reverse()
    .filter((e) => (e.inbox || Boolean(e.capture)) && keep(statusOf(e))).limit(limit).toArray()
  const admin = await db.rows('adminInbox').filter((r) => keep(adminStatus[r.status] ?? 'unprocessed')).limit(limit).toArray()
  const items: InboxItem[] = [
    ...brain.map((e) => {
      const spec = e.capture ? specOf(e.capture.table) : undefined
      return {
        id: e.id, source: 'Atlas Inbox' as const, status: statusOf(e), title: e.title || e.body.split('\n')[0].slice(0, 90) || e.url || 'Untitled', text: e.body, url: e.url,
        intended: e.intended, date: e.date, created: e.created, href: '/atlas/second-brain/note/' + encodeURIComponent(e.id),
        result: e.capture ? { table: e.capture.table, id: e.capture.id, href: spec && e.capture.table !== 'arcs' ? spec.path({ id: e.capture.id }) : undefined } : undefined,
      }
    }),
    ...admin.map((r) => ({
      id: r.id, source: 'Life Admin' as const, status: adminStatus[r.status] ?? 'unprocessed', title: r.title, text: r.description, date: r.due || undefined, created: r.created,
      intended: 'Life Admin', href: '/atlas/admin/inbox/' + encodeURIComponent(r.id),
      result: r.convertedTo ? { table: r.convertedTo.table, id: r.convertedTo.id } : undefined,
    })),
  ]
  return items.sort((a, b) => b.created.localeCompare(a.created)).slice(0, limit)
}

/** Explicit, reversible state changes for Atlas Inbox items. Processed items change only through undo. */
export async function setInboxState(db: WinterDB, id: string, to: 'awaiting' | 'unprocessed' | 'archived') {
  return db.transaction('rw', db.rows('brainEntries'), async () => {
    const entry = await db.rows('brainEntries').get(id)
    if (!entry) throw Error('This inbox item is no longer available.')
    if (entry.capture) throw Error('This item was processed. Undo the capture to reopen it.')
    return saveEntry(db, { ...entry, inbox: true, awaiting: to === 'awaiting' || undefined, archived: to === 'archived' }, true)
  })
}
