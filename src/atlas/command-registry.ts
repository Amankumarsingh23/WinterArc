import {
  BookOpen,
  Bookmark,
  Compass,
  Plus,
  Search,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { destinations, winterArc } from './destinations'
import { matchesSearch } from '../core/search'
import type { LauncherSettings } from './launcher-settings'

export type AtlasCommand = {
  id: string
  title: string
  keywords: string
  href: string
  icon: LucideIcon
  favourite?: boolean
}

const actions: readonly AtlasCommand[] = [
  {
    id: 'capture',
    title: 'Quick capture',
    keywords: 'journal reading log write entry activity',
    href: winterArc.capture,
    icon: Plus,
  },
  {
    id: 'atlas-home',
    title: 'Atlas home',
    keywords: 'observatory dashboard',
    href: '/atlas',
    icon: Compass,
  },
  {
    id: 'workspace-settings',
    title: 'Workspace settings',
    keywords: 'preferences arcs backups data',
    href: '/settings',
    icon: Settings,
  },
]

export function commandResults(
  settings: LauncherSettings,
  query: string,
  contributions: readonly AtlasCommand[] = [],
) {
  const available = destinations
    .filter((item) => !settings.hidden.includes(item.id))
    .map((item) => ({
      id: item.id,
      title: item.title,
      keywords: item.description,
      href: item.href,
      icon: item.icon,
      favourite: settings.favourites.includes(item.id),
    }))
  const libraryActions: AtlasCommand[] = settings.hidden.includes('library')
    ? []
    : [
        {
          id: 'library-find',
          title: 'Find a book',
          keywords: 'library bookshelf search',
          href: '/atlas/library/shelf?find=1',
          icon: Search,
        },
        {
          id: 'library-resume',
          title: 'Resume reading',
          keywords: 'library continue bookmark',
          href: '/atlas/library?action=resume',
          icon: Bookmark,
        },
        {
          id: 'library-log',
          title: 'Log reading',
          keywords: 'library capture session pages',
          href: '/atlas/library?action=log',
          icon: BookOpen,
        },
        {
          id: 'library-add',
          title: 'Add a book',
          keywords: 'library wishlist new title',
          href: '/atlas/library?action=add',
          icon: Plus,
        },
      ]
  return [...actions, ...available, ...libraryActions, ...contributions]
    .filter((item) => matchesSearch(query, [item.title, item.keywords]))
    .sort((a, b) => Number(Boolean(b.favourite)) - Number(Boolean(a.favourite)))
}
