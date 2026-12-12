import { localPoster } from './poster'
import { youtubeId, youtubeUrl } from '../../core/youtube'
import { findYoutubeTitles, type Title } from './repository'
import type { WinterDB } from '../../core/database'

export type Preview = {
  input: string
  id?: string
  duplicate?: Pick<Title, 'id' | 'title'>
  draft?: Partial<Title>
  notice: string
}

const request = (url: string) =>
  fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })

async function thumbnail(value: unknown, id: string) {
  if (typeof value !== 'string') return undefined
  const url = new URL(value)
  if (
    url.origin !== 'https://i.ytimg.com' ||
    !url.pathname.startsWith('/vi/' + id + '/')
  )
    return undefined
  const response = await request(url.href)
  if (
    !response.ok ||
    !response.headers.get('content-type')?.startsWith('image/') ||
    Number(response.headers.get('content-length')) > 2_000_000
  )
    return undefined
  const file = await response.blob()
  return file.size && file.size <= 2_000_000 ? localPoster(file) : undefined
}

async function details(id: string, input: string): Promise<Preview> {
  const reference = youtubeUrl(id)
  const draft: Partial<Title> = {
    type: 'YouTube Video',
    status: 'Watchlist',
    reference,
  }
  const endpoint = new URL('https://www.youtube.com/oembed')
  endpoint.search = new URLSearchParams({
    url: reference,
    format: 'json',
  }).toString()
  try {
    const response = await request(endpoint.href)
    if (!response.ok) throw Error('Metadata unavailable')
    const raw: {
      title?: unknown
      author_name?: unknown
      thumbnail_url?: unknown
    } = await response.json()
    if (typeof raw.title === 'string')
      draft.title = raw.title.trim().slice(0, 20000) || undefined
    if (typeof raw.author_name === 'string')
      draft.creator = raw.author_name.trim().slice(0, 20000) || undefined
    draft.image = await thumbnail(raw.thumbnail_url, id).catch(() => undefined)
    return {
      input,
      id,
      draft,
      notice: !draft.title
        ? 'Complete the title manually.'
        : draft.image
          ? 'Details fetched.'
          : 'Details fetched. Thumbnail unavailable.',
    }
  } catch {
    return {
      input,
      id,
      draft,
      notice: 'Details unavailable. Complete this entry manually.',
    }
  }
}

export async function previewYoutube(db: WinterDB, inputs: string[]) {
  const ids = inputs.map(youtubeId)
  const existing = await findYoutubeTitles(
    db,
    new Set(ids.filter((id) => id !== undefined)),
  )
  const seen = new Set<string>()
  const tasks = inputs.map((input, index) => {
    const id = ids[index]
    if (!id)
      return async (): Promise<Preview> => ({
        input,
        notice: 'Enter a valid YouTube video link.',
      })
    const row = existing.get(id)
    if (row)
      return async (): Promise<Preview> => ({
        input,
        id,
        duplicate: row,
        notice: 'Already in your catalogue.',
      })
    if (seen.has(id))
      return async (): Promise<Preview> => ({
        input,
        id,
        notice: 'Duplicate link in this batch.',
      })
    seen.add(id)
    return () => details(id, input)
  })
  const rows: Preview[] = []
  let index = 0
  await Promise.all(
    Array.from({ length: Math.min(3, tasks.length) }, async () => {
      while (index < tasks.length) {
        const next = index++
        rows[next] = await tasks[next]()
      }
    }),
  )
  return rows
}
