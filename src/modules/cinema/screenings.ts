import { isSeries, type Screening, type Title } from './repository'

export function tickets(titles: Title[], sessions: Screening[]) {
  const byId = new Map(titles.map((title) => [title.id, title]))
  const events = sessions.flatMap((row) => {
    const title = byId.get(row.mediaId)
    return title && row.outcome === 'completed'
      ? [
          {
            id: 'screening-' + row.id,
            title,
            date: row.date,
            rewatch: Boolean(row.rewatch),
            arc: row.arcId,
          },
        ]
      : []
  })
  const initialEvents = new Set(
    events
      .filter((event) => !event.rewatch)
      .map((event) => JSON.stringify([event.title.id, event.date])),
  )
  for (const title of titles) {
    if (
      title.completed &&
      !initialEvents.has(JSON.stringify([title.id, title.completed]))
    )
      events.push({
        id: 'catalogue-' + title.id,
        title,
        date: title.completed,
        rewatch: false,
        arc: title.arcId,
      })
  }
  return events.sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  )
}

export function seriesProgress(title: Title, rows: Screening[]) {
  const watched = new Set<string>()
  const seasons = new Set<number>()
  let aggregate = 0
  let latest: string | undefined
  for (const row of rows) {
    if (row.outcome === 'partial' || row.rewatch) continue
    if (row.outcome === 'season' && row.season) seasons.add(row.season)
    if (!row.episodeIds?.length) aggregate += row.episodes ?? 0
    else
      for (const episode of row.episodeIds) {
        watched.add((row.season ?? 1) + ':' + episode)
        latest ??=
          (row.season ?? 1) + ' · episode ' + Math.max(...row.episodeIds)
      }
  }
  return {
    watched,
    seasons,
    aggregate,
    latest,
    position:
      isSeries(title) && title.episode !== undefined
        ? (title.season ?? 1) + ' · episode ' + title.episode
        : undefined,
  }
}

export function aggregateScreenings(rows: Screening[]) {
  const days = new Map<string, number>()
  const periods = new Map<string, number>()
  const years = new Map<string, number>()
  const titles = new Set<string>()
  const episodes = new Set<string>()
  let unknown = 0
  let unassignedEpisodes = 0
  for (const row of rows) {
    titles.add(row.mediaId)
    days.set(row.date, (days.get(row.date) ?? 0) + (row.minutes ?? 0))
    if (row.minutes === undefined) unknown++
    else {
      const month = row.date.slice(0, 7)
      const year = month.slice(0, 4)
      periods.set(month, (periods.get(month) ?? 0) + row.minutes)
      years.set(year, (years.get(year) ?? 0) + row.minutes)
    }
    if (row.outcome !== 'partial' && !row.rewatch) {
      if (!row.episodeIds?.length) unassignedEpisodes += row.episodes ?? 0
      else
        for (const episode of row.episodeIds)
          episodes.add([row.mediaId, row.season ?? 1, episode].join(':'))
    }
  }
  return {
    days: days.size,
    titles,
    unknown,
    episodes: episodes.size,
    unassignedEpisodes,
    minutes: [...periods.values()].reduce((a, b) => a + b, 0),
    longest:
      rows.length > unknown
        ? [...days.values()].reduce(
            (largest, minutes) => Math.max(largest, minutes),
            0,
          )
        : undefined,
    periods,
    years,
  }
}

export function filterQueue(
  titles: Title[],
  filter: {
    type?: string
    genre?: string
    language?: string
    mood?: string
    time?: number
  },
) {
  const contains = (value = '', query = '') =>
    value.toLowerCase().includes(query.trim().toLowerCase())
  return titles
    .filter(
      (title) =>
        title.status === 'Watchlist' &&
        (!filter.type || title.type === filter.type) &&
        (!filter.time ||
          (title.runtime !== undefined && title.runtime <= filter.time)) &&
        contains(title.genre, filter.genre) &&
        contains(title.language, filter.language) &&
        contains(title.tags?.join(' '), filter.mood),
    )
    .sort(
      (a, b) =>
        (b.priority ?? 0) - (a.priority ?? 0) ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id),
    )
}

export function screeningEvent(row: Screening, title: Title) {
  return {
    source: 'cinema' as const,
    sourceId: row.id,
    kind:
      row.outcome === 'completed'
        ? ('completion' as const)
        : ('screening' as const),
    date: row.date,
    arcId: row.arcId,
    title: title.title,
  }
}
