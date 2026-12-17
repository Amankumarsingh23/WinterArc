import {Briefcase, ClipboardCheck, HeartHandshake, Landmark, Palette} from 'lucide-react'
import {
  Activity,
  BookOpen,
  CalendarDays,
  Camera,
  CodeXml,
  Film,
  Flag,
  Mail,
  MountainSnow,
  Newspaper,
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
    id: 'admin', title: 'Life Admin', description: 'Documents, renewals, household and practical life', href: '/atlas/admin', icon: ClipboardCheck, tone: 'leaf',
  },
  {
    id: 'circle', title: 'Inner Circle', description: 'People, shared memories and family heritage', href: '/atlas/circle', icon: HeartHandshake, tone: 'gold',
  },{
    id:'career',title:'Career Chronicle',description:'Professional history, projects and achievements',href:'/atlas/career',icon:Briefcase,tone:'gold',
  },{
    id: 'money', title: 'MoneyOS', description: 'Treasury, ledger, wealth and financial goals', href: '/atlas/money', icon: Landmark, tone: 'leaf',
  },
  {
    id: 'playground', title: 'Playground', description: 'Hobbies, creative work and experiments', href: '/atlas/playground', icon: Palette, tone: 'gold',
  },
  {
    id: 'explorer', title: 'Explorer', description: 'A world map, journeys and a traveller’s passport', href: '/atlas/explorer', icon: Waypoints, tone: 'gold',
  },
  {
    id: 'before-30', title: 'Before 30', description: 'Dreams, small adventures and an experience passport', href: '/atlas/before-30', icon: CalendarDays, tone: 'gold',
  },
  {
    id: 'life-calendar',
    title: 'Life Calendar',
    description: 'Day Machine, historical calendar and Parallel Lives',
    href: '/atlas/calendar',
    icon: CalendarDays,
    tone: 'gold',
  },
  {
    id: 'life',
    title: 'Life in Chapters',
    description: 'An autobiography, milestones and personal history',
    href: '/atlas/chapters',
    icon: BookOpen,
    tone: 'gold',
  },
  {
    id: 'brain',
    title: 'Second Brain',
    description: 'Notes, ideas, decisions and a personal commonplace',
    href: '/atlas/second-brain',
    icon: BookOpen,
    tone: 'leaf',
  },
  {
    id: 'press',
    title: 'The Atlas Press',
    description: 'Edit, publish and print The Aman Times',
    href: '/atlas/press',
    icon: Newspaper,
    tone: 'rust',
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
