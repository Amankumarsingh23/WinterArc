import { useCallback, useEffect, useRef, useState } from 'react'
import type { WinterDB } from '../../core/database'
import type { Edition } from './reporting'
import { reportFor, saveEdition } from './repository'

/** What can be stored while a title is still being typed. The screen keeps the owner's own, unfinished text. */
export const savable = (row: Edition): Edition => ({
  ...row,
  headline: row.headline.trim() || 'Untitled edition',
  articles: row.articles.map((a) => (a.title.trim() ? a : { ...a, title: 'Untitled piece' })),
})
export type DraftStatus = { state: 'saved' | 'waiting' | 'saving' | 'conflict' | 'problem' | 'held'; message: string }
export type Change = Partial<Edition> | ((row: Edition) => Edition)
const pause = 700

/**
 * One open draft. Every change is kept on the page at once and stored shortly afterwards, one save at a time.
 * If another tab has stored a newer version, nothing is overwritten: saving stops and this page keeps its text
 * until the owner decides. A correction to a published edition is only held here until it is published.
 */
export function useDraft(db: WinterDB, initial: Edition, held: boolean) {
  const [row, show] = useState<Edition>(() => ({ ...initial, reports: reportFor(initial) }))
  const [status, set] = useState<DraftStatus>({ state: held ? 'held' : 'saved', message: held ? 'Corrections stay on this page until you publish them.' : 'Saved' })
  const latest = useRef(row), version = useRef(initial.updated), dirty = useRef(false), stopped = useRef(held)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), queue = useRef<Promise<unknown>>(Promise.resolve())

  const save = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current)
    const run = queue.current.then(async () => {
      if (stopped.current) return false
      if (!dirty.current) return true
      const sent = latest.current
      dirty.current = false
      set({ state: 'saving', message: 'Saving…' })
      try {
        version.current = (await saveEdition(db, { ...savable(sent), updated: version.current }, 'save')).updated
        if (!dirty.current) set({ state: 'saved', message: 'Saved' })
        return true
      } catch (error) {
        dirty.current = true
        const message = error instanceof Error ? error.message : 'Could not save.'
        const conflict = /changed in another tab|already published|corrected revision/.test(message)
        if (conflict) stopped.current = true
        set(conflict
          ? { state: 'conflict', message: 'This edition was changed in another tab or window. Nothing there has been overwritten, and your text is still on this page.' }
          : { state: 'problem', message: /[[{]/.test(message) ? 'Not saved yet. One of the fields holds more than it can.' : 'Not saved yet. ' + message })
        return false
      }
    })
    queue.current = run
    return run
  }, [db])

  const edit = useCallback((change: Change) => {
    const next = typeof change === 'function' ? change(latest.current) : { ...latest.current, ...change }
    if (next === latest.current) return
    latest.current = next
    show(next)
    dirty.current = true
    if (stopped.current) return
    set({ state: 'waiting', message: 'Not saved yet…' })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(), pause)
  }, [save])

  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') void save() }
    const leave = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return
      void save()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('beforeunload', leave)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('beforeunload', leave)
      // Leaving the Studio for another page of Atlas stores what is left.
      void save()
    }
  }, [save])

  /** Publishes exactly what is on the page, after any save in progress. */
  const publish = useCallback(async (action: 'publish' | 'correct') => {
    clearTimeout(timer.current)
    await queue.current
    const saved = await saveEdition(db, { ...latest.current, updated: version.current }, action)
    dirty.current = false
    stopped.current = true
    return saved
  }, [db])
  return { row, edit, save, publish, status, latest, version }
}
export type Draft = ReturnType<typeof useDraft>
