import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Search, Star, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { commandResults, type AtlasCommand } from './command-registry'
import { readLauncherSettings } from './launcher-settings'
import { openCapture } from './capture-trigger'
import './command-palette.css'

export default function CommandPalette({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, search] = useState('')
  const [active, setActive] = useState(0)
  const [settings] = useState(readLauncherSettings)
  const items = commandResults(settings, query)
  const navigate = useNavigate()
  useEffect(() => {
    const modal = dialog.current!
    const previous = document.activeElement
    modal.showModal()
    input.current?.focus()
    return () => {
      modal.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus()
    }
  }, [])
  useEffect(() => {
    document
      .getElementById('atlas-command-' + active)
      ?.scrollIntoView({ block: 'nearest' })
  }, [active])
  function run(item: AtlasCommand) {
    close()
    // Capture actions open the capture desk over the current page instead of navigating away.
    if (item.capture !== undefined) openCapture({ action: item.capture || undefined })
    else navigate(item.href)
  }
  return (
    <dialog
      ref={dialog}
      className="atlas-command-dialog"
      aria-label="Command palette"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          close()
        }
      }}
    >
      <div className="atlas-command-top">
        <label>
          <Search size={19} aria-hidden="true" />
          <input
            ref={input}
            role="combobox"
            aria-label="Search commands"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="atlas-command-list"
            aria-activedescendant={
              items.length ? 'atlas-command-' + active : undefined
            }
            placeholder="Go to a destination or capture something"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              setActive(0)
            }}
            onKeyDown={(event) => {
              if (!items.length) return
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                setActive(
                  (active +
                    (event.key === 'ArrowDown' ? 1 : -1) +
                    items.length) %
                    items.length,
                )
              }
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                run(items[active])
              }
            }}
          />
        </label>
        <button aria-label="Close command palette" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <div
        role="listbox"
        id="atlas-command-list"
        aria-label="Commands"
        className="atlas-command-results"
      >
        {items.map((item, i) => (
          <div
            key={item.id}
            id={'atlas-command-' + i}
            role="option"
            aria-selected={active === i}
            onMouseMove={() => setActive(i)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(item)}
          >
            <item.icon size={18} aria-hidden="true" />
            <span>{item.title}</span>
            {item.favourite && <Star size={13} aria-label="Favourite" />}
            <ArrowUpRight size={16} aria-hidden="true" />
          </div>
        ))}
      </div>
      {!items.length && <p role="status">No destinations found.</p>}
    </dialog>
  )
}
