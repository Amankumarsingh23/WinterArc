const videoId = /^[A-Za-z0-9_-]{11}$/
const youtubeHosts = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
])

export const videoCategories = [
  'Educational',
  'Podcast',
  'Interview',
  'Tutorial',
  'Documentary',
  'Entertainment',
] as const

export function youtubeUrl(id: string, seconds?: number) {
  const url = new URL('https://www.youtube.com/watch')
  url.searchParams.set('v', id)
  if (seconds) url.searchParams.set('t', seconds + 's')
  return url.href
}

export function youtubeId(value?: string) {
  if (!value) return undefined
  try {
    const url = new URL(value.trim())
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port
    )
      return undefined
    const path = url.pathname.split('/').filter(Boolean)
    let id: string | null | undefined
    if (url.hostname === 'youtu.be' && path.length === 1) id = path[0]
    if (youtubeHosts.has(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      if (path.length === 2 && ['shorts', 'live', 'embed'].includes(path[0]))
        id = path[1]
    }
    return id && videoId.test(id) ? id : undefined
  } catch {
    return undefined
  }
}

export function resumeLabel(seconds: number) {
  const time = [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
  const [hours, minutes, remainder] = time
  return (
    (hours ? hours + ':' + String(minutes).padStart(2, '0') : String(minutes)) +
    ':' +
    String(remainder).padStart(2, '0')
  )
}
