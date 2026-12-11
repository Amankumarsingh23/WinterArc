import { dsaStats, loggedDays, sum, type Data, type Row } from './model'

export const buildings = [
  {
    id: 'home',
    name: 'Home',
    path: '/',
    unit: 'logged days',
    levels: [1],
    x: 443,
    y: 305,
    color: '#974f57',
  },
  {
    id: 'library',
    name: 'Library',
    path: '/library',
    unit: 'pages read',
    levels: [100, 500, 1500, 3000],
    x: 285,
    y: 244,
    color: '#54728e',
  },
  {
    id: 'workshop',
    name: 'Workshop',
    path: '/dsa',
    unit: 'DSA questions',
    levels: [25, 100, 250, 500],
    x: 594,
    y: 347,
    color: '#88706a',
  },
  {
    id: 'cinema',
    name: 'Cinema',
    path: '/cinema',
    unit: 'completed titles',
    levels: [3, 10, 25],
    x: 690,
    y: 258,
    color: '#805e8a',
  },
  {
    id: 'gallery',
    name: 'Memory Gallery',
    path: '/personal/memories',
    unit: 'daily photographs',
    levels: [10, 30, 100],
    x: 350,
    y: 385,
    color: '#a26854',
  },
  {
    id: 'lodge',
    name: 'Training Lodge',
    path: '/body',
    unit: 'measurement days',
    levels: [14, 30, 100],
    x: 162,
    y: 336,
    color: '#526f66',
  },
  {
    id: 'observatory',
    name: 'Observatory',
    path: '/personal/skills',
    unit: 'understood or applied skills',
    levels: [20, 50, 100],
    x: 555,
    y: 189,
    color: '#526785',
  },
  {
    id: 'post',
    name: 'Post Office',
    path: '/personal/letters',
    unit: 'sealed letters',
    levels: [1, 5, 5],
    x: 765,
    y: 375,
    color: '#82566f',
  },
  {
    id: 'clock',
    name: 'Clock Tower',
    path: '/timeline',
    unit: 'logged days',
    levels: [50],
    x: 512,
    y: 423,
    color: '#605e88',
  },
] as const

export const scenery = [
  { id: 'lamps', name: 'Street lamps', days: 7 },
  { id: 'forest', name: 'Pine forest', days: 14 },
  { id: 'square', name: 'Decorated square', days: 30 },
  { id: 'aurora', name: 'Aurora', days: 100 },
  { id: 'landscape', name: 'Expanded landscape', days: 200 },
] as const

export function villageProgress(data: Data) {
  const days = loggedDays(data).length
  const groups = new Map<string, Row<'dsa'>[]>()
  for (const row of data.dsa) {
    const group = groups.get(row.date) ?? []
    group.push(row)
    groups.set(row.date, group)
  }
  const counts = {
    home: days,
    clock: days,
    library: sum(data.reading.map((r) => r.pages)),
    workshop: sum([...groups.values()].map((group) => dsaStats(group).total)),
    cinema: data.media.filter(
      (r) =>
        r.status === 'Completed' &&
        ['Movie', 'TV series', 'Web series', 'Anime'].includes(r.type),
    ).length,
    gallery: new Set(data.memories.map((r) => r.date)).size,
    lodge: new Set(data.weight.map((r) => r.date)).size,
    observatory: new Set(
      [...data.skills, ...data.learning.filter(row => row.kind !== 'session')]
        .filter((r) => r.status === 'Understood' || r.status === 'Applied')
        .map((r) => ('skillId' in r ? r.skillId : r.id)),
    ).size,
    post: data.letters.filter((r) => r.sealed).length,
  }
  const reflection = data.letters.some((r) => r.opened && r.reflection?.trim())
  const earned = new Set<string>()
  const history = new Set(data.village.map((r) => r.milestone))
  const plots = buildings.map((building) => {
    const current = counts[building.id]
    building.levels.forEach((threshold, i) => {
      if (
        current >= threshold &&
        (building.id !== 'post' || i !== 2 || reflection)
      )
        earned.add(building.id + ':' + (i + 1))
    })
    const level = building.levels.reduce<number>(
      (highest, _, i) =>
        history.has(building.id + ':' + (i + 1)) ||
        earned.has(building.id + ':' + (i + 1))
          ? i + 1
          : highest,
      0,
    )
    return { ...building, level, current, next: building.levels[level] }
  })
  for (const item of scenery) if (days >= item.days) earned.add(item.id)
  return { days, plots, earned, visible: new Set([...history, ...earned]) }
}
