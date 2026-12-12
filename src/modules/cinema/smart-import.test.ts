import 'fake-indexeddb/auto'
import { afterEach, expect, it, vi } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { youtubeId, youtubeUrl, resumeLabel } from '../../core/youtube'
import { collect, privateChoices } from '../press/reporting'
import {
  createDraft,
  monthPeriod,
  publishableSources,
  reportFor,
  saveEdition,
} from '../press/repository'
import { previewYoutube } from './smart-import'
import { saveTitle, saveYoutubeBatch, type Title } from './repository'

const id = '8ETRd0mgWAI'
const second = 'aBcDeFgHi12'
const stamp = '2026-05-01T00:00:00.000Z'
const base = { created: stamp, updated: stamp }
function video(rowId: string, videoId: string): Title {
  return {
    ...base,
    id: rowId,
    type: 'YouTube Video',
    status: 'Watchlist',
    title: rowId,
    reference: youtubeUrl(videoId),
  }
}

afterEach(() => vi.unstubAllGlobals())

it('normalizes only recognized YouTube video URLs and creates resume links', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=' + id + '&list=ignored',
    'https://youtu.be/' + id + '?si=tracking',
    'https://m.youtube.com/shorts/' + id + '?feature=share',
    'https://youtube.com/live/' + id,
    'https://www.youtube.com/embed/' + id,
  ])
    expect(youtubeId(url)).toBe(id)
  for (const url of [
    'https://youtube.com.example/watch?v=' + id,
    'https://www.youtube.com/playlist?list=' + id,
    'https://youtu.be/' + id + '/extra',
    'https://youtube.com@other.example/watch?v=' + id,
    'https://name@youtube.com/watch?v=' + id,
    'https://youtu.be/too-short',
    'ftp://youtu.be/' + id,
  ])
    expect(youtubeId(url)).toBeUndefined()
  expect(youtubeUrl(id, 73)).toBe(
    'https://www.youtube.com/watch?v=' + id + '&t=73s',
  )
  expect(resumeLabel(3701)).toBe('1:01:41')
})

it('bounds requests, skips old and repeated links, and keeps a manual draft on metadata failure', async () => {
  const db = new WinterDB()
  try {
    await db
      .rows('media')
      .add({
        ...video('Old authored title', id),
        type: 'Other',
        reference: 'https://youtu.be/' + id,
      })
    let active = 0
    let maximum = 0
    const fetch = vi.fn(async (input: string) => {
      const url = new URL(input)
      expect(url.pathname).toBe('/oembed')
      active++
      maximum = Math.max(maximum, active)
      await new Promise((resolve) => setTimeout(resolve, 8))
      active--
      if (url.searchParams.get('url')?.includes(second))
        return new Response(null, { status: 404 })
      return Response.json({
        title: 'Mock title',
        author_name: 'Mock channel',
        duration: 99,
        upload_date: '2020-01-01',
        thumbnail_url: 'https://untrusted.example/thumbnail.jpg',
      })
    })
    vi.stubGlobal('fetch', fetch)
    const rows = await previewYoutube(db, [
      'https://youtu.be/' + id,
      'https://youtu.be/' + second,
      'https://youtube.com/shorts/' + second,
      'invalid',
      ...['12345678901', '12345678902', '12345678903', '12345678904'].map((i) =>
        youtubeUrl(i),
      ),
    ])
    expect(rows[0].duplicate?.title).toBe('Old authored title')
    expect(rows[1]).toMatchObject({
      draft: { reference: youtubeUrl(second), status: 'Watchlist' },
      notice: /unavailable/,
    })
    expect(rows[2].notice).toMatch(/Duplicate/)
    expect(rows[3].notice).toMatch(/valid/)
    expect(rows[4].draft).toMatchObject({
      title: 'Mock title',
      creator: 'Mock channel',
    })
    expect(rows[4].draft?.runtime).toBeUndefined()
    expect(rows[4].draft?.videoReleaseDate).toBeUndefined()
    expect(rows[4].draft?.image).toBeUndefined()
    expect(fetch).toHaveBeenCalledTimes(5)
    expect(maximum).toBe(3)
    await expect(
      saveYoutubeBatch(db, [video('new', id), video('other', second)]),
    ).rejects.toThrow(/already/)
    expect(await db.rows('media').count()).toBe(1)
    await expect(
      Promise.all([
        saveTitle(db, video('one', second)),
        saveTitle(db, video('two', second)),
      ]),
    ).rejects.toThrow(/already/)
    expect(await db.rows('media').count()).toBe(2)
  } finally {
    await db.delete()
  }
})

it('keeps logged videos separate from films and preserves snapshots, artwork and learning IDs on restore', async () => {
  const db = new WinterDB()
  const isolated = new WinterDB(true)
  try {
    const image = 'data:image/png;base64,iVBORw0KGgo='
    const linked = {
      ...video('Learning video', id),
      videoCategory: 'Educational' as const,
      resumeSeconds: 90,
      videoDurationSeconds: 240,
      takeaways: 'Private takeaway',
      conceptIds: ['canonical-skill'],
      expeditionIds: ['canonical-expedition'],
      image,
    }
    await saveTitle(db, linked)
    await saveTitle(db, video('Unwatched video', second))
    await saveTitle(db, {
      ...base,
      id: 'film',
      title: 'Fictional film',
      type: 'Movie',
      status: 'Completed',
    })
    await db.rows('watch').bulkPut([
      {
        ...base,
        id: 'video-session',
        mediaId: linked.id,
        date: '2026-05-03',
        outcome: 'completed',
      },
      {
        ...base,
        id: 'film-session',
        mediaId: 'film',
        date: '2026-05-03',
        outcome: 'completed',
      },
    ])
    expect(await db.rows('learning').count()).toBe(0)
    const range = monthPeriod('2026-05')
    const reports = await collect(db, range, 'UTC')
    const cinema = reports.find((report) => report.id === 'cinema')!
    const metrics = Object.fromEntries(
      cinema.metrics.map((row) => [row.key, row.value]),
    )
    expect(metrics).toMatchObject({
      films: 1,
      'videos-watched': 1,
      'videos-completed': 1,
    })
    expect(JSON.stringify(cinema)).not.toMatch(
      /Private takeaway|Unwatched video/,
    )
    const [takeaway] = await privateChoices(
      db,
      range,
      'videoTakeaway',
      'UTC',
      0,
    )
    expect(takeaway).toMatchObject({
      kind: 'videoTakeaway',
      id: linked.id,
      sensitive: true,
      detail: 'Private takeaway',
    })
    const draft = await createDraft(db, 'Monthly', range, 'UTC')
    expect(
      publishableSources(draft, cinema, false).some(
        (source) => source.kind === 'video',
      ),
    ).toBe(false)
    const published = await saveEdition(
      db,
      {
        ...draft,
        reports,
        excerpts: [takeaway],
        selections: [takeaway.key, 'video:' + linked.id],
      },
      'publish',
    )
    expect(
      publishableSources(published, cinema, false).some(
        (source) => source.kind === 'video',
      ),
    ).toBe(true)
    await saveTitle(db, { ...linked, title: 'Renamed video' })
    expect(
      reportFor(published).find((report) => report.id === 'cinema'),
    ).toEqual(cinema)
    await restore(
      isolated,
      await readBackup(await makeBackup(db, stamp)),
      'replace',
    )
    expect(await isolated.rows('media').get(linked.id)).toMatchObject({
      title: 'Renamed video',
      image,
      resumeSeconds: 90,
      conceptIds: ['canonical-skill'],
      expeditionIds: ['canonical-expedition'],
    })
    expect(await isolated.rows('pressEditions').get(published.id)).toEqual(
      published,
    )
  } finally {
    await db.delete()
    await isolated.delete()
  }
})
