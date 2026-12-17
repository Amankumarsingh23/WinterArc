import { destinations } from './destinations'
import { isDemoWorkspace } from '../core/workspace-identity'

export function resumeDestination(path: string) {
  return destinations.find(
    (item) =>
      item.href === path ||
      (item.id === 'admin' && path.startsWith('/atlas/admin/') && !path.startsWith('/atlas/admin/print')) ||
      (item.id === 'circle' && path.startsWith('/atlas/circle/') && !path.startsWith('/atlas/circle/print')) ||
      (item.id === 'career' && path.startsWith('/atlas/career/') && !path.startsWith('/atlas/career/print')) ||
      (item.id === 'money' && path.startsWith('/atlas/money/') && !path.startsWith('/atlas/money/print')) ||
      (item.id === 'playground' && path.startsWith('/atlas/playground/')) ||
      (item.id === 'explorer' && path.startsWith('/atlas/explorer/')) ||
      (item.id === 'before-30' && path.startsWith('/atlas/before-30/')) ||
      (item.id === 'life' && path.startsWith('/atlas/chapters/')) ||
      (item.id === 'life-calendar' && path.startsWith('/atlas/calendar/')) ||
      (item.id === 'brain' && path.startsWith('/atlas/second-brain/')) ||
      (item.id === 'press' && path.startsWith('/atlas/press/')) ||
      (item.id === 'arcs' && path.startsWith('/atlas/arcs/')) ||
      (item.id === 'dsa' && (path === '/dsa' || path.startsWith('/atlas/dsa/'))) ||
      (item.id === 'letters' && (path === '/personal/letters' || path.startsWith('/atlas/time-capsule/'))) ||
      (item.id === 'skills' && (path === '/personal/skills' || path.startsWith('/atlas/skills/'))) ||
      (item.id === 'body' && (path === '/body' || path.startsWith('/atlas/vitality/'))) ||
      (item.id === 'memories' && (path === '/personal/memories' || path.startsWith('/atlas/memories/'))) ||
      (item.id === 'cinema' && (path === '/cinema' || path.startsWith('/atlas/cinema/'))) ||
      (item.id === 'library' &&
        (path === '/library' ||
          /^\/(?:library|atlas\/library\/book)\/[a-z0-9-]+$/i.test(path))),
  )
}

function resumeKey() {
  return isDemoWorkspace() ? 'atlas.resume.demo' : 'atlas.resume.personal'
}

export function enterDestination(path: string) {
  if (!resumeDestination(path)) return
  try {
    localStorage.setItem(resumeKey(), path)
  } catch {
    /* Browser storage is optional for navigation. */
  }
}

export function readResume() {
  try {
    return localStorage.getItem(resumeKey()) ?? ''
  } catch {
    return ''
  }
}
