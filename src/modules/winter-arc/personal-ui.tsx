import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Camera, Compass, Mail, Mountain } from 'lucide-react'
import type { Data, WinterDB } from './model'
import { usePicture } from '../../core/attachments'

export type PersonalProps = {
  db: WinterDB
  data: Data
  arcId: string
  today: string
  saved: (message: string) => Promise<void>
}

export const personalLinks = [
  ['village', 'Winter Village', Mountain],
  ['memories', 'Memory Wall', Camera],
  ['skills', 'Knowledge Universe', Compass],
  ['letters', 'Time Capsule', Mail],
] as const

export function PersonalScreen({ children }: { children: ReactNode }) {
  return (
    <>
      <nav className="personal-nav" aria-label="Personal space">
        {personalLinks.map(([path, label, Icon]) => (
          <NavLink key={path} to={'/personal/' + path}>
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>
      {children}
    </>
  )
}

export function useAction() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(work: () => Promise<void>) {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      await work()
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not complete this action.',
      )
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    error: error && (
      <p className="error" role="alert">
        {error}
      </p>
    ),
  }
}

export function Photo({
  db,
  id,
  alt,
  thumb = false,
}: {
  db: WinterDB
  id: string
  alt: string
  thumb?: boolean
}) {
  const url = usePicture(db, id, thumb)
  return url ? (
    <img
      src={url}
      alt={alt}
      loading={thumb ? 'lazy' : 'eager'}
      decoding="async"
    />
  ) : null
}
