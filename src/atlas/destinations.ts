import {
  Activity,
  BookOpen,
  Camera,
  CodeXml,
  Film,
  Flag,
  Mail,
  MountainSnow,
  Scale,
  Snowflake,
  Waypoints,
} from 'lucide-react'

export const winterArc = {
  title: 'Winter Arc',
  href: '/',
  capture: '/?capture=1',
} as const

export const destinations = [
  {
    id: 'winter',
    title: 'Winter Arc',
    description: 'Today, active arcs and daily rituals',
    href: winterArc.href,
    icon: Snowflake,
    tone: 'glacier',
  },
  {
    id: 'library',
    title: 'Reading library',
    description: 'Books, chapters and reading sessions',
    href: '/atlas/library',
    icon: BookOpen,
    tone: 'leaf',
  },
  {
    id: 'cinema',
    title: 'Cinema Club',
    description: 'Watchlists, films and series',
    href: '/atlas/cinema',
    icon: Film,
    tone: 'rust',
  },
  {
    id: 'memories',
    title: 'Memory Lane',
    description: 'Daily photographs and collages',
    href: '/atlas/memories',
    icon: Camera,
    tone: 'rust',
  },
  {
    id: 'skills',
    title: 'Skill Universe',
    description: 'Your concepts and learning progress',
    href: '/atlas/skills',
    icon: Waypoints,
    tone: 'glacier',
  },
  {
    id: 'letters',
    title: 'Time Capsule',
    description: 'Letters for the days ahead',
    href: '/atlas/time-capsule',
    icon: Mail,
    tone: 'gold',
  },
  {
    id: 'village',
    title: 'Winter Village',
    description: 'A village shaped by your logged days',
    href: '/personal/village',
    icon: MountainSnow,
    tone: 'leaf',
  },
  {
    id: 'arcs',
    title: 'Arcs',
    description: 'Intentional seasons, journals and closing retrospectives',
    href: '/atlas/arcs',
    icon: Flag,
    tone: 'leaf',
  },
  {
    id: 'dsa',
    title: 'Algorithm Workshop',
    description: 'Problems, revisions and practice totals',
    href: '/atlas/dsa',
    icon: CodeXml,
    tone: 'glacier',
  },
  {
    id: 'body',
    title: 'Vitality',
    description: 'Weight measurements and trends',
    href: '/atlas/vitality',
    icon: Scale,
    tone: 'gold',
  },
  {
    id: 'timeline',
    title: 'Timeline',
    description: 'A chronological view of your arc',
    href: '/timeline',
    icon: Activity,
    tone: 'leaf',
  },
] as const

export type Destination = (typeof destinations)[number]
export type DestinationId = Destination['id']
