import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { enterDestination } from './resume'

const CommandPalette = lazy(() => import('./CommandPalette'))

export function GlobalCommands() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => {
    if (
      location.pathname === '/' &&
      new URLSearchParams(location.search).has('capture')
    )
      return
    enterDestination(location.pathname)
  }, [location.pathname, location.search])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    const show = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('atlas:commands', show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('atlas:commands', show)
    }
  }, [])
  return open ? (
    <Suspense fallback={null}>
      <CommandPalette close={() => setOpen(false)} />
    </Suspense>
  ) : null
}
