import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Inbox, NotebookPen, PenLine, Search, Star, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useWorld } from '../../core/practice-ui'
import { actionById, worldNames, type ActionDescriptor, type Shortcut } from './catalogue'
import { CaptureForm } from './CaptureForm'
import type { Values } from './kernel'
import { readPreferences, toggleFavourite, writePreferences } from './preferences'
import { matchAction, visibleActions, worldAt, type Visible } from './visible'
import './capture.css'

type Row = { kind: 'action'; item: ActionDescriptor; group: string } | { kind: 'shortcut'; item: Shortcut; group: string }

/**
 * The Command Desk: a compact, keyboard-first capture dialog. Type, choose with the arrow keys,
 * press Enter, fill the short form, save. The Capture Notebook (`/atlas/capture`) is the roomier,
 * world-grouped view of the same registry, with the inbox, batches and templates.
 */
export default function CaptureDialog({ action: initialAction, values, close }: { action?: string; values?: Values; close: () => void }) {
  const { db } = useWorld()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const [visible, setVisible] = useState<Visible>()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [prefs, setPrefs] = useState(readPreferences)
  const [chosen, setChosen] = useState<ActionDescriptor | undefined>(() => (initialAction ? actionById(initialAction) : undefined))
  const here = useMemo(() => worldAt(location.pathname), [location.pathname])
  // Following a link from the desk (Open record, a duplicate) closes it.
  const opened = useRef(location.key)
  useEffect(() => { if (location.key !== opened.current) close() }, [location.key, close])

  useEffect(() => {
    let live = true
    void visibleActions(db).then((v) => live && setVisible(v))
    return () => { live = false }
  }, [db])
  useEffect(() => {
    const modal = dialog.current!
    const previous = document.activeElement
    modal.showModal()
    if (!chosen) input.current?.focus()
    return () => {
      modal.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
    // Focus is set once, when the desk opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = useMemo<Row[]>(() => {
    if (!visible) return []
    const shown = new Map(visible.actions.map((a) => [a.id, a]))
    const q = query.trim()
    if (q)
      return [
        ...visible.actions.filter((a) => matchAction(q, a)).map((item) => ({ kind: 'action' as const, item, group: 'Actions' })),
        ...visible.shortcuts.filter((s) => matchAction(q, s)).map((item) => ({ kind: 'shortcut' as const, item, group: 'Opens the full editor' })),
      ]
    const seen = new Set<string>()
    const out: Row[] = []
    const add = (ids: readonly string[], group: string) => {
      for (const id of ids) {
        const item = shown.get(id)
        if (item && !seen.has(id)) { seen.add(id); out.push({ kind: 'action', item, group }) }
      }
    }
    add(prefs.favourites, 'Favourites')
    add(prefs.recents, 'Recent')
    if (here) add(visible.actions.filter((a) => a.world === here).map((a) => a.id), worldNames[here])
    add(['inbox.capture', 'library.session.create', 'brain.idea.create', 'money.expense.create', 'journal.entry.create', 'vitality.workout.create'], 'Suggested')
    return out
  }, [visible, query, prefs, here])

  useEffect(() => { document.getElementById('cap-row-' + active)?.scrollIntoView({ block: 'nearest' }) }, [active])

  function pick(row: Row) {
    if (row.kind === 'shortcut') {
      close()
      navigate(row.item.href)
      return
    }
    setChosen(row.item)
  }
  const favourite = chosen && prefs.favourites.includes(chosen.id)

  return (
    <dialog
      ref={dialog}
      className="cap-dialog"
      aria-label="Universal capture"
      onCancel={(e) => { e.preventDefault(); close() }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close() } }}
    >
      {chosen ? (
        <div className="cap-dialog-body">
          <div className="cap-dialog-tools">
            <button type="button" className="cap-icon" aria-pressed={favourite} aria-label={favourite ? 'Remove from favourites' : 'Add to favourites'}
              onClick={() => { const next = toggleFavourite(prefs, chosen.id); writePreferences(next); setPrefs(next) }}>
              <Star size={17} fill={favourite ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="cap-icon" aria-label="Close capture" onClick={close}><X size={18} /></button>
          </div>
          <CaptureForm db={db} action={chosen} initial={values} back={() => { setChosen(undefined); requestAnimationFrame(() => input.current?.focus()) }} done={() => setPrefs(readPreferences())} />
        </div>
      ) : (
        <>
          <div className="cap-desk-top">
            <label>
              <PenLine size={19} aria-hidden="true" />
              <input
                ref={input}
                role="combobox"
                aria-label="What do you want to capture?"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="cap-desk-list"
                aria-activedescendant={rows.length ? 'cap-row-' + active : undefined}
                placeholder="What do you want to capture?"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActive(0) }}
                onKeyDown={(e) => {
                  if (!rows.length) return
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length)
                  }
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    pick(rows[active])
                  }
                }}
              />
            </label>
            <button type="button" className="cap-icon" aria-label="Close capture" onClick={close}><X size={19} /></button>
          </div>
          <div role="listbox" id="cap-desk-list" aria-label="Capture actions" className="cap-desk-list">
            {rows.map((row, i) => (
              <div key={row.kind + row.item.id} className="cap-row-wrap" role="presentation">
                {(i === 0 || rows[i - 1].group !== row.group) && <p className="cap-group" aria-hidden="true">{row.group}</p>}
                <div
                  id={'cap-row-' + i}
                  role="option"
                  aria-selected={active === i}
                  className="cap-row"
                  onMouseMove={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(row)}
                >
                  {row.kind === 'shortcut' ? <ArrowUpRight size={17} aria-hidden="true" /> : row.item.id === 'inbox.capture' ? <Inbox size={17} aria-hidden="true" /> : <PenLine size={17} aria-hidden="true" />}
                  <span>{row.item.title}</span>
                  <small>{worldNames[row.item.world]}</small>
                </div>
              </div>
            ))}
          </div>
          {visible && !rows.length && <p role="status" className="cap-hint cap-pad">Nothing matches. Try another word, or capture it to the Atlas Inbox.</p>}
          {!visible && <p role="status" className="cap-hint cap-pad">Loading actions…</p>}
          <footer className="cap-desk-foot">
            <span><Search size={14} aria-hidden="true" /> ↑ ↓ to choose · Enter to open · Esc to close</span>
            <button type="button" className="cap-link" onClick={() => { close(); navigate('/atlas/capture') }}><NotebookPen size={14} aria-hidden="true" /> Capture Notebook, Inbox and batches</button>
          </footer>
        </>
      )}
    </dialog>
  )
}
