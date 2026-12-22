import { useState, useRef, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  composition,
  loadDesign,
  editions,
  initial,
  type Design,
} from './world-scenes'
import type { DestinationId } from './destinations'
import WorldPrint from './WorldPrint'
import './world-mural.css'

const filters = [
  'none',
  'sepia(.36) saturate(1.4)',
  'hue-rotate(34deg) saturate(.85)',
  'grayscale(.9) contrast(1.18)',
]
function minute() {
  const t = new Date()
  return (
    Date.UTC(
      t.getFullYear(),
      t.getMonth(),
      t.getDate(),
      t.getHours(),
      t.getMinutes(),
    ) / 60000
  )
}
export function WorldMural({
  world,
  children,
  foreground,
  wide = false,
}: {
  world: DestinationId
  children?: ReactNode
  foreground?: ReactNode
  wide?: boolean
}) {
  const [settings, set] = useState(() => loadDesign(world))
  const [time, updateDay] = useState(minute)
  const day = Math.floor(time / 1440)
  const hour = (time % 1440) / 60
  const [saved, save] = useState(true)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const tick = () => updateDay(minute())
    const timer = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const plan = composition(world, day, settings)
  const names = editions[world].slice(1)
  function change(patch: Partial<Design>) {
    const value = { ...settings, original: false, ...patch }
    set(value)
    try {
      localStorage.setItem('atlas.mural.' + world, JSON.stringify(value))
      save(true)
    } catch {
      save(false)
    }
  }
  const [open, toggle] = useState(false)
  const lighting =
    settings.light ||
    (hour < 6 || hour >= 20 ? 3 : hour < 9 || hour >= 17 ? 2 : 1)
  const art = (
    <div
      className="mural-frame"
      data-light={lighting}
      style={{ filter: filters[settings.tone] }}
    >
      <WorldPrint world={world} plan={plan} />
      {foreground}
    </div>
  )
  return (
    <>
      {settings.original ? children : null}
      <div
        className="world-mural"
        data-world={world}
        data-wide={wide}
        data-original={settings.original}
      >
        {!settings.original && art}
        <button
          type="button"
          className="mural-trigger"
          onClick={() => {
            toggle(true)
            dialog.current?.showModal()
          }}
        >
          Change artwork
        </button>
      </div>
      {createPortal(
        <dialog
          className="mural-dialog"
          aria-label="Change artwork"
          ref={dialog}
          onClose={() => toggle(false)}
        >
          {open && (
            <>
              <h2>Change artwork</h2>
              {settings.original ? <p>Original design</p> : art}
              <p>
                {settings.original ? 'Default layout' : names[plan.edition]}
              </p>
              <label>
                Illustration
                <select
                  value={settings.original ? -2 : settings.edition}
                  onChange={(ev) => {
                    const n = Number(ev.target.value)
                    change(
                      n === -2 ? { original: true } : { edition: n, turn: 0 },
                    )
                  }}
                >
                  <option value="-1">Rotate daily</option>
                  {names.map((name, i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                  <option value="-2">Original design</option>
                </select>
              </label>
              <label>
                Colour
                <select
                  value={settings.tone}
                  disabled={settings.original}
                  onChange={(ev) => change({ tone: Number(ev.target.value) })}
                >
                  {['Signature', 'Amber', 'Cool', 'Ink'].map((name, i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Lighting
                <select
                  value={settings.light}
                  disabled={settings.original}
                  onChange={(ev) => change({ light: Number(ev.target.value) })}
                >
                  {['Local time', 'Daylight', 'Golden hour', 'Twilight'].map(
                    (v, i) => (
                      <option key={v} value={i}>
                        {v}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <div>
                <button
                  type="button"
                  onClick={() =>
                    change({ edition: -1, turn: (settings.turn + 1) % 100000 })
                  }
                >
                  Surprise me
                </button>
                <button type="button" onClick={() => change(initial)}>
                  Reset
                </button>
                <button type="button" onClick={() => dialog.current?.close()}>
                  Done
                </button>
              </div>
              {!saved && <p role="alert">This choice lasts until reload.</p>}
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  )
}
