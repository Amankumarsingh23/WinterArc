import {
  BookOpen,
  CalendarDays,
  Bookmark,
  Compass,
  Film,
  FileSearch,
  Camera,
  PenLine,
  Plus,
  Search,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { destinations, winterArc } from './destinations'
import { matchesSearch } from '../core/search'
import type { LauncherSettings } from './launcher-settings'
import { parseDateQuery } from './date-command'
import { allActions, worldDestination, worldNames } from '../modules/capture/catalogue'

export type AtlasCommand = {
  id: string
  title: string
  keywords: string
  href: string
  icon: LucideIcon
  favourite?: boolean
  /** Opens Universal Capture (on this action, or the desk when empty) instead of navigating. */
  capture?: string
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
    id: 'universal-capture',
    title: 'Capture anything',
    keywords: 'universal capture anything record add new inbox',
    href: '/atlas/capture',
    icon: PenLine,
    capture: '',
  },
  {
    id: 'discover',
    title: 'Connected Discovery · search everything',
    keywords: 'search find connections backlinks map knowledge graph related',
    href: '/atlas/discover',
    icon: Search,
  },
  {
    id: 'research-desk',
    title: 'The Research Desk · evidence and reports',
    keywords: 'evidence report review compare periods figures statistics retrospective export ai prompt',
    href: '/atlas/research',
    icon: FileSearch,
  },
  {
    id: 'atlas-home',
    title: 'Atlas home',
    keywords: 'observatory dashboard',
    href: '/atlas',
    icon: Compass,
  },
  {
    id: 'data-studio', title: 'Data Studio · Import / Export', keywords: 'csv json tsv library cinema workshop', href: '/settings/studio', icon: Settings,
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
          id: 'library-picks', title: 'What to read next', keywords: 'library recommendations wishlist short reads collections', href: '/atlas/library/shelf?picks=1', icon: Search,
        },
        {
          id: 'library-insights', title: 'Reading analytics', keywords: 'library hours pace weekly rhythm time', href: '/atlas/library/analytics', icon: Search,
        },
        {
          id: 'library-goals', title: 'Reading goals', keywords: 'library targets pages books', href: '/atlas/library/goals', icon: Search,
        },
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
  const cinemaActions: AtlasCommand[] = settings.hidden.includes('cinema') ? [] : [
    { id: 'cinema-find', title: 'Find a movie or series', keywords: 'cinema film archive search', href: '/atlas/cinema/archive?find=1', icon: Search },
    { id: 'cinema-add', title: 'Add a title', keywords: 'cinema movie series', href: '/atlas/cinema?action=add', icon: Plus },
    { id: 'cinema-log', title: 'Log viewing', keywords: 'quick capture screening watch session', href: '/atlas/cinema?action=log', icon: Film },
    { id: 'cinema-resume', title: 'Resume watching', keywords: 'cinema continue show', href: '/atlas/cinema?action=resume', icon: Bookmark },
    { id: 'cinema-watchlist', title: 'Open watchlist', keywords: 'cinema queue', href: '/atlas/cinema/watchlist', icon: Film },
    { id: 'cinema-next', title: 'Choose next screening', keywords: 'cinema watchlist', href: '/atlas/cinema/watchlist?choose=1', icon: Film },
  ]
  const memoryActions: AtlasCommand[] = settings.hidden.includes('memories') ? [] : [
    { id: 'memory-add', title: 'Add a photograph', keywords: 'memory lane upload camera quick capture', href: '/atlas/memories?capture=gallery', icon: Camera },
    { id: 'memory-today', title: 'Add today’s memory', keywords: 'daily photograph quick capture', href: '/atlas/memories?capture=daily', icon: Camera },
    { id: 'memory-find', title: 'Find a photograph', keywords: 'memory lane search gallery', href: '/atlas/memories/gallery?find=1', icon: Search },
    { id: 'memory-albums', title: 'Open albums', keywords: 'memory lane collections', href: '/atlas/memories/albums', icon: Camera },
    { id: 'memory-anniversary', title: 'View On This Day', keywords: 'memory lane past anniversary', href: '/atlas/memories/on-this-day', icon: Camera },
    { id: 'memory-story', title: 'Create a photo story', keywords: 'memory lane essay', href: '/atlas/memories/stories?new=1', icon: Plus },
  ]
  const vitalityActions: AtlasCommand[] = settings.hidden.includes('body') ? [] : [
    { id: 'vitality-weight', title: 'Record weight', keywords: 'vitality body quick capture', href: '/atlas/vitality?log=weight', icon: Plus },
    { id: 'vitality-workout', title: 'Start workout', keywords: 'vitality training exercise', href: '/atlas/vitality/training?log=workout', icon: Plus },
    { id: 'vitality-sport', title: 'Log sports activity', keywords: 'vitality sports activity', href: '/atlas/vitality/sports?log=sport', icon: Plus },
    { id: 'vitality-sleep', title: 'Log sleep', keywords: 'vitality sleep nap', href: '/atlas/vitality/sleep?log=sleep', icon: Plus },
    { id: 'vitality-meal', title: 'Record meal', keywords: 'vitality kitchen nutrition', href: '/atlas/vitality/kitchen?log=meal', icon: Plus },
    { id: 'vitality-checkin', title: 'Wellbeing check-in', keywords: 'vitality journal energy mood', href: '/atlas/vitality/journal?log=checkin', icon: Plus },
  ]

  const skillActions: AtlasCommand[] = settings.hidden.includes('skills') ? [] : [
    { id: 'skills-find', title: 'Find a concept', keywords: 'skills search knowledge', href: '/atlas/skills/concepts', icon: Search },
    { id: 'skills-add', title: 'Add a concept', keywords: 'skills capture knowledge', href: '/atlas/skills/concepts/new', icon: Plus },
    { id: 'skills-log', title: 'Log learning', keywords: 'skills quick capture journal', href: '/atlas/skills/journal/new', icon: Plus },
    { id: 'skills-expedition', title: 'Continue expedition', keywords: 'skills active learning', href: '/atlas/skills/expeditions?continue=1', icon: Bookmark },
    { id: 'skills-review', title: 'Review concepts', keywords: 'skills revision recall', href: '/atlas/skills/revision', icon: Search },
    { id: 'skills-galaxy', title: 'Open Knowledge Galaxy', keywords: 'skills constellation graph', href: '/atlas/skills/galaxy', icon: Search },
  ]

  const capsuleActions: AtlasCommand[] = settings.hidden.includes('letters') ? [] : [
    { id: 'capsule-write', title: 'Write a letter', keywords: 'future self time capsule quick capture', href: '/atlas/time-capsule/letter/new', icon: Plus },
    { id: 'capsule-continue', title: 'Continue draft', keywords: 'time capsule letter', href: '/atlas/time-capsule/continue', icon: Bookmark },
    { id: 'capsule-ready', title: 'View letters ready to open', keywords: 'time capsule future delivery', href: '/atlas/time-capsule/archive?ready=1', icon: Search },
    { id: 'capsule-box', title: 'Create a Memory Box', keywords: 'time capsule keepsake', href: '/atlas/time-capsule/boxes/new', icon: Plus },
    { id: 'capsule-interview', title: 'Start annual interview', keywords: 'time capsule annual life', href: '/atlas/time-capsule/interviews/new', icon: Plus },
  ]
  const arcActions: AtlasCommand[] = settings.hidden.includes('arcs') ? [] : [
    { id: 'arcs-create', title: 'Create an arc', keywords: 'intentional season arc hall', href: '/atlas/arcs/new', icon: Plus },
    { id: 'arc-journal', title: 'Write journal entry', keywords: 'quick capture arc journal lifetime', href: '/atlas/arcs/journal/journal/new', icon: Plus },
  ]
  const workshopActions: AtlasCommand[] = settings.hidden.includes('dsa') ? [] : [
    { id: 'life-chapter', title: 'Create a life chapter', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/new?kind=Chapter', icon: Plus },
    { id: 'life-milestone', title: 'Record a life milestone', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/new?kind=Milestone', icon: Plus },
    { id: 'life-first', title: 'Record a first experience', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/new?kind=Milestone&first=1', icon: Plus },
    { id: 'life-story', title: 'Write a personal story', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/new?kind=Story', icon: Plus },
    { id: 'life-almanac', title: 'Open Personal Almanac', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/almanac', icon: Search },
    { id: 'life-object', title: 'Add a meaningful object', keywords: 'life autobiography chapters capture', href: '/atlas/chapters/new?kind=Object', icon: Plus },
    { id: 'dream-new', title: 'Capture a dream', keywords: 'before 30 wishlist', href: '/atlas/before-30/new', icon: Plus },
    { id: 'dream-find', title: 'Search Dream Catalogue', keywords: 'before 30', href: '/atlas/before-30/catalogue', icon: Search },
    { id: 'calendar-day', title: 'Open Day Machine', keywords: 'life calendar history date time', href: '/atlas/calendar/day', icon: Search },
    { id: 'calendar-random', title: 'Take me back', keywords: 'life calendar random documented day', href: '/atlas/calendar/day?jump=random', icon: Search },
    { id: 'calendar-last-year', title: 'Show this day last year', keywords: 'life calendar day machine', href: '/atlas/calendar/day?jump=year', icon: Search },
    { id: 'calendar-compare', title: 'Compare two periods', keywords: 'parallel lives', href: '/atlas/calendar/compare', icon: Search },
    { id: 'calendar-anniversaries', title: 'Open Anniversary Book', keywords: 'life calendar birthday', href: '/atlas/calendar/anniversaries', icon: Search },
    { id: 'calendar-weeks', title: 'Open Life in Weeks', keywords: 'life calendar visualization', href: '/atlas/calendar/weeks', icon: Search },
    { id: 'calendar-add', title: 'Add calendar event', keywords: 'life calendar quick capture appointment', href: '/atlas/calendar/new', icon: Plus },
    { id: 'brain-capture', title: 'Capture a thought', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/capture', icon: Plus },
    { id: 'brain-find', title: 'Find a note', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/archive', icon: Search },
    { id: 'brain-quote', title: 'Add a quotation', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/capture?kind=quotation', icon: Plus },
    { id: 'brain-idea', title: 'Capture an idea', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/capture?kind=idea', icon: Plus },
    { id: 'brain-decision', title: 'Record a decision', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/capture?kind=decision', icon: Plus },
    { id: 'brain-wisdom', title: 'Open Book of Wisdom', keywords: 'second brain quick capture knowledge', href: '/atlas/second-brain/wisdom', icon: Search },
    { id: 'press-create', title: 'Create a monthly newspaper', keywords: 'atlas press aman times edition', href: '/atlas/press/new', icon: Plus },
    { id: 'press-continue', title: 'Continue newspaper draft', keywords: 'atlas press editorial studio', href: '/atlas/press/continue', icon: Search },
    { id: 'press-archive', title: 'Browse the publication archive', keywords: 'atlas press aman times editions', href: '/atlas/press/archive', icon: Search },
    { id: 'press-print', title: 'Print latest newspaper', keywords: 'atlas press aman times PDF', href: '/atlas/press/latest', icon: Search },
    { id: 'keepsake-portrait', title: 'Make a daily portrait', keywords: 'keepsakes day page print compose', href: '/atlas/keepsakes/portrait', icon: Plus },
    { id: 'keepsake-postcard', title: 'Make a postcard', keywords: 'keepsakes journey photograph card print', href: '/atlas/keepsakes/postcard', icon: Plus },
    { id: 'keepsake-cabinet', title: 'Open the Keepsake Cabinet', keywords: 'keepsakes portraits postcards collection', href: '/atlas/keepsakes', icon: Search },
    { id: 'keepsake-then', title: 'Then and Now', keywords: 'keepsakes same date other years compare', href: '/atlas/keepsakes/then-and-now', icon: Search },
    { id: 'keepsake-remember', title: 'A day worth remembering', keywords: 'keepsakes random past day', href: '/atlas/keepsakes/remember', icon: Search },
    { id: 'life-wrapped', title: 'Open Life Wrapped', keywords: 'year review retrospective annual journey exhibition month birthday', href: '/atlas/wrapped', icon: Search },
    { id: 'yearbooks', title: 'Make a yearbook', keywords: 'life wrapped studio book print keepsake annual', href: '/atlas/wrapped', icon: Plus },
    { id: 'dsa-add', title: 'Add a problem', keywords: 'algorithm workshop practice', href: '/atlas/dsa/problem/new', icon: Plus },
    { id: 'dsa-attempt', title: 'Log an attempt', keywords: 'quick capture dsa coding practice', href: '/atlas/dsa/attempt/new', icon: Plus },
    { id: 'dsa-revision', title: 'Review DSA problems', keywords: 'algorithm workshop revision', href: '/atlas/dsa/revision', icon: Search },
  ]
  const travel:AtlasCommand[]=settings.hidden.includes('explorer')?[]:[
    {id:'place-new',title:'Add a place',keywords:'travel wishlist explorer',href:'/atlas/explorer/place/new',icon:Plus},
    {id:'journey-new',title:'Record a journey',keywords:'travel visit explorer',href:'/atlas/explorer/journey/new',icon:Plus},
    {id:'world-map',title:'My World Map',keywords:'explorer india',href:'/atlas/explorer/map',icon:Compass},
  ]
  const play:AtlasCommand[]=settings.hidden.includes('playground')?[]:['hobbies','creativeProjects','experiments','hobbySessions'].map((key,i)=>({id:'play-'+key,title:['Add a hobby','New creative project','Start an experiment','Log hobby session'][i],keywords:'playground',href:'/atlas/playground/'+key+'/new',icon:Plus}))
  const money:AtlasCommand[]=settings.hidden.includes('money')?[]:[
    {id:'money-capture',title:'Record a transaction',keywords:'moneyos expense spend income salary ledger quick capture',href:'/atlas/money/ledger/new',icon:Plus},
    {id:'money-ledger',title:'Search the financial ledger',keywords:'moneyos transactions find',href:'/atlas/money/ledger',icon:Search},
    {id:'money-account',title:'Add a financial account',keywords:'moneyos bank card wallet loan',href:'/atlas/money/accounts/new',icon:Plus},
    {id:'money-reconcile',title:'Reconcile an account',keywords:'moneyos statement balance',href:'/atlas/money/accounts',icon:Search},
    {id:'money-goals',title:'Open the Dream Fund',keywords:'moneyos goals savings',href:'/atlas/money/goals',icon:Search},
    {id:'money-machine',title:'Financial Time Machine',keywords:'moneyos net worth history balance sheet',href:'/atlas/money/machine',icon:Search},
    {id:'money-import',title:'Import a bank statement',keywords:'moneyos csv statement data studio',href:'/atlas/money/import',icon:Plus},
  ]
  const career:AtlasCommand[]=settings.hidden.includes('career')?[]:[
    {id:'career-capture',title:'Capture an achievement',keywords:'career chronicle brag book win quick capture',href:'/atlas/career/achievements/new',icon:Plus},
    {id:'career-brag',title:'Open the Brag Book',keywords:'career achievements performance review',href:'/atlas/career/achievements',icon:Search},
    {id:'career-resume',title:'Résumé Studio',keywords:'career resume cv',href:'/atlas/career/resumes',icon:Search},
    {id:'career-chronicle',title:'Professional Chronicle',keywords:'career timeline history',href:'/atlas/career/chronicle',icon:Search},
    {id:'career-opportunity',title:'Track a career opportunity',keywords:'career job application interview',href:'/atlas/career/opportunities/new',icon:Plus},
    {id:'career-machine',title:'Professional Time Machine',keywords:'career history date',href:'/atlas/career/machine',icon:Search},
  ]
  const admin:AtlasCommand[]=settings.hidden.includes('admin')?[]:[
    {id:'admin-capture',title:'Capture a practical task in Life Admin',keywords:'life admin inbox todo paperwork',href:'/atlas/admin/inbox/new',icon:Plus},
    {id:'admin-document',title:'Catalogue a document',keywords:'life admin document locator certificate passport licence',href:'/atlas/admin/documents/new',icon:Plus},
    {id:'admin-case',title:'Open an administrative case',keywords:'life admin case application request complaint refund',href:'/atlas/admin/cases/new',icon:Plus},
    {id:'admin-possession',title:'Add a possession to the Household Registry',keywords:'life admin household inventory appliance warranty',href:'/atlas/admin/household/new',icon:Plus},
    {id:'admin-renewals',title:'Renewal Observatory',keywords:'life admin renewals expiry warranty membership insurance',href:'/atlas/admin/observatory',icon:Search},
    {id:'admin-desk',title:'Transition Desk',keywords:'life admin transition moving job graduation checklist',href:'/atlas/admin/desk',icon:Search},
    {id:'admin-handbook',title:'Personal Handbook',keywords:'life admin handbook procedure how to',href:'/atlas/admin/handbook',icon:Search},
  ]
  const circle:AtlasCommand[]=settings.hidden.includes('circle')?[]:[
    {id:'circle-person',title:'Add a person to Inner Circle',keywords:'inner circle family friend people',href:'/atlas/circle/people/new',icon:Plus},
    {id:'circle-gratitude',title:'Record gratitude',keywords:'inner circle thank kindness gratitude',href:'/atlas/circle/gratitude/new',icon:Plus},
    {id:'circle-heritage',title:'Preserve a family story',keywords:'inner circle heritage family story recipe tradition',href:'/atlas/circle/heritage/new',icon:Plus},
    {id:'circle-occasions',title:'Upcoming occasions',keywords:'inner circle birthday anniversary',href:'/atlas/circle/occasions',icon:Search},
    {id:'circle-tree',title:'Open the Family Tree',keywords:'inner circle family tree relatives',href:'/atlas/circle/tree',icon:Search},
    {id:'circle-people',title:'Find a person in Inner Circle',keywords:'inner circle people search',href:'/atlas/circle/people',icon:Search},
  ]
  // A typed date opens the Day Machine for that day, ahead of ordinary matches.
  const date = settings.hidden.includes('life-calendar') ? undefined : parseDateQuery(query)
  const travelTo: AtlasCommand[] = date
    ? [{
        id: 'calendar-date-' + date,
        title: 'Open the Day Machine on ' + new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')),
        keywords: 'life calendar date history',
        href: '/atlas/calendar/day?date=' + date,
        icon: CalendarDays,
      }]
    : []
  // A typed query can open Connected Discovery. The palette itself never searches records: it stays
  // a fast navigator, and the comprehensive search runs on the Discovery page.
  const term = query.trim()
  const discover: AtlasCommand[] = term && !date
    ? [{ id: 'discover-query', title: 'Search Atlas for “' + (term.length > 40 ? term.slice(0, 39) + '…' : term) + '”', keywords: '', href: '/atlas/discover?q=' + encodeURIComponent(term), icon: Search }]
    : []
  const matches = [...actions,...admin,...circle,...career,...money,...play,...travel, ...available, ...libraryActions, ...cinemaActions, ...memoryActions, ...vitalityActions, ...skillActions, ...capsuleActions, ...arcActions, ...workshopActions, ...contributions]
    .filter((item) => matchesSearch(query, [item.title, item.keywords]))
    .sort((a, b) => Number(Boolean(b.favourite)) - Number(Boolean(a.favourite)))
  // Destination matches stay first; the full-search command follows them.
  // Registry actions appear only for a typed query, after the existing matches, so established
  // results keep their order. Choosing one opens the capture desk on that action.
  const captures: AtlasCommand[] = term && !date
    ? allActions
        .filter((a) => a.id === 'inbox.capture' || !settings.hidden.includes(worldDestination[a.world]))
        .filter((a) => matchesSearch(query, ['capture ' + a.title, a.keywords, worldNames[a.world]]))
        .slice(0, 8)
        .map((a) => ({ id: 'capture-' + a.id, title: 'Capture · ' + a.title, keywords: a.keywords, href: '/atlas/capture?action=' + a.id, icon: PenLine, capture: a.id }))
    : []
  return [...travelTo, ...matches, ...captures, ...discover]
}
