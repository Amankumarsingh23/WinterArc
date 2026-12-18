import Dexie from 'dexie'
import type { WinterDB } from '../../core/database'

/**
 * Change tracking for Atlas Discovery's rebuildable in-memory indexes.
 *
 * Dexie publishes `storagemutated` after every committed write: from this tab directly and from other
 * open tabs of the same workspace through its cross-tab channel. Saves, imports, Data Studio undo,
 * backup restore (which clears and refills tables), deletions and merges all arrive here, so derived
 * indexes are marked stale per table and rebuilt on the next read. Nothing is persisted: the indexes
 * are never part of a backup, and the demo and personal workspaces (separate databases) can never
 * share one.
 */
type Listener = (tables: Set<string>) => void
const listeners = new Map<string, Set<Listener>>()
let subscribed = false

function subscribe() {
  if (subscribed) return
  subscribed = true
  Dexie.on('storagemutated', (parts) => {
    const changed = new Map<string, Set<string>>()
    for (const key of Object.keys(parts)) {
      const match = /^idb:\/\/([^/]+)\/([^/]+)\//.exec(key)
      if (!match) continue
      const [, name, table] = match
      if (!changed.has(name)) changed.set(name, new Set())
      changed.get(name)!.add(table)
    }
    for (const [name, tables] of changed) for (const listener of listeners.get(name) ?? []) listener(tables)
  })
}

export function onTablesChanged(db: WinterDB, listener: Listener) {
  subscribe()
  if (!listeners.has(db.name)) listeners.set(db.name, new Set())
  listeners.get(db.name)!.add(listener)
  return () => listeners.get(db.name)?.delete(listener)
}

/**
 * One rebuildable index per workspace, built per table on demand. A table changed while it was being
 * read is rebuilt again on the next request, so a result never mixes old and new rows silently.
 */
export class TableCache<T> {
  private parts = new Map<string, T>()
  private generation = new Map<string, number>()
  private building = new Map<string, Promise<T>>()
  private stop: () => void
  version = 0
  constructor(
    private db: WinterDB,
    private build: (table: string) => Promise<T>,
    /** Tables whose change also invalidates others (privacy context). */
    private dependants: Record<string, readonly string[]> = {},
  ) {
    this.stop = onTablesChanged(db, (tables) => this.invalidate(tables))
  }
  invalidate(tables: Iterable<string>) {
    const all = new Set<string>()
    for (const t of tables) {
      all.add(t)
      for (const d of this.dependants[t] ?? []) all.add(d)
    }
    for (const t of all) {
      this.parts.delete(t)
      this.generation.set(t, (this.generation.get(t) ?? 0) + 1)
    }
    if (all.size) this.version++
  }
  async get(table: string): Promise<T> {
    const ready = this.parts.get(table)
    if (ready) return ready
    const pending = this.building.get(table)
    if (pending) return pending
    const started = this.generation.get(table) ?? 0
    const work = this.build(table).then((value) => {
      this.building.delete(table)
      if ((this.generation.get(table) ?? 0) === started) this.parts.set(table, value)
      return value
    }, (error: unknown) => {
      this.building.delete(table)
      throw error
    })
    this.building.set(table, work)
    return work
  }
  cached() {
    return [...this.parts.entries()]
  }
  dispose() {
    this.stop()
    this.parts.clear()
  }
}

/** One cache per database instance (demo and personal workspaces are separate instances). */
export function perDatabase<T>(make: (db: WinterDB) => T) {
  const caches = new WeakMap<WinterDB, T>()
  return (db: WinterDB) => {
    if (!caches.has(db)) caches.set(db, make(db))
    return caches.get(db)!
  }
}
