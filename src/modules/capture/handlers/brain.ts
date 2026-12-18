import { secretProblem } from '../../../core/admin-schema'
import { newEntry, saveEntry, type Entry } from '../../brain/repository'
import { worldNames } from '../catalogue'
import { fold, line, str, type HandlerSet, type Values } from '../kernel'

const href = (id: string) => '/atlas/second-brain/note/' + encodeURIComponent(id)
type Build = (v: Values) => Partial<Entry>

/** Known-destination entries are filed directly; inbox captures stay in the inbox. */
function entry(build: Build, inbox = false, duplicate?: (e: Entry, row: Entry) => boolean): HandlerSet[string] {
  return {
    tables: ['brainEntries'],
    async plan(db, { id, values: v }) {
      const base = newEntry('Note')
      const row = { ...base, ...build(v), id, created: base.created, updated: base.updated, inbox, tags: (v.tags as string[]) ?? [] } as Entry
      // The inbox accepts rough text, so it refuses the same secrets Life Admin refuses.
      const secret = secretProblem({ body: row.body, title: row.title, attribution: row.attribution })
      if (secret) throw Error(secret.replace('Life Admin keeps', 'Atlas keeps'))
      const same = duplicate ? await db.rows('brainEntries').filter((e) => !e.archived && duplicate(e, row)).limit(3).toArray() : []
      return {
        lines: [...line('Kind', inbox ? 'Atlas Inbox item' : row.kind), ...line('Title', row.title), ...line(row.kind === 'Quotation' ? 'Quotation' : 'Text', row.body), ...line('Attribution', row.attribution), ...line('Link', row.url), ...line('Probably belongs in', row.intended ? worldNames[row.intended as keyof typeof worldNames] : undefined), ...line('Refers to', row.date), ...line('Tags', row.tags)],
        date: row.date,
        duplicates: same.map((e) => ({ title: e.title || e.body.slice(0, 80) || e.url || 'Untitled', href: href(e.id) })),
        observed: [], write: async (db) => { await saveEntry(db, row) },
      }
    },
    undo: async (db, r) => { await db.rows('brainEntries').delete(r.id) },
  }
}

export const handlers: HandlerSet = {
  'brain.idea.create': entry((v) => ({ kind: 'Idea', title: str(v.title)!, body: str(v.body) ?? '', ideaState: 'Captured' })),
  'brain.entry.create': entry((v) => ({ kind: v.kind as Entry['kind'], title: str(v.title) ?? '', body: str(v.body)! })),
  'brain.quote.create': entry((v) => ({ kind: 'Quotation', title: '', body: str(v.body)!, attribution: str(v.attribution) }), false, (e, row) => e.kind === 'Quotation' && fold(e.body) === fold(row.body)),
  'brain.resource.create': entry((v) => ({ kind: 'Link', title: str(v.title) ?? '', body: str(v.body) ?? '', url: str(v.url) }), false, (e, row) => Boolean(e.url) && e.url === row.url),
  'brain.decision.create': entry((v) => ({ kind: 'Decision', title: str(v.title)!, body: str(v.body) ?? '' })),
  'inbox.capture': entry((v) => ({ kind: v.url && !v.body ? 'Link' : 'Note', title: '', body: str(v.body) ?? '', url: str(v.url), date: str(v.date), intended: str(v.intended) }), true),
}
