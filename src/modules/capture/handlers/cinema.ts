import { stampRow } from '../../../core/identity'
import { youtubeId, youtubeUrl } from '../../../core/youtube'
import { findYoutubeTitles, removeScreening, saveScreening, saveTitle, validateTitle, type Title } from '../../cinema/repository'
import { line, num, stamp, str, type HandlerSet } from '../kernel'

const titleHref = (id: string) => '/atlas/cinema/title/' + encodeURIComponent(id)
const used = async (db: Parameters<NonNullable<HandlerSet[string]['dependants']>>[0], id: string) =>
  (await db.rows('watch').where('mediaId').equals(id).count()) + (await db.rows('cinemaAwards').where('mediaId').equals(id).count()) ? 'Screenings or awards now belong to this title.' : undefined

export const handlers: HandlerSet = {
  'cinema.title.add': {
    tables: ['media', 'arcs', 'watch', 'cinemaAwards'],
    async plan(db, { id, values: v, today }) {
      const row = validateTitle({ ...stampRow(id), title: str(v.title)!, type: v.type as Title['type'], status: v.status as Title['status'], year: num(v.year), completed: v.status === 'Completed' ? today : undefined })
      const same = await db.rows('media').where('title').equalsIgnoreCase(row.title).filter((m) => m.type === row.type && (!row.year || !m.year || m.year === row.year)).limit(3).toArray()
      return {
        lines: [...line('Title', row.title), ...line('Type', row.type), ...line('Status', row.status), ...line('Year', row.year), ...line('Details', 'Only what you entered; nothing is fetched.')],
        duplicates: same.map((m) => ({ title: m.title + (m.year ? ' (' + m.year + ')' : ''), href: titleHref(m.id) })),
        observed: [], write: (db) => saveTitle(db, row),
      }
    },
    dependants: (db, r) => used(db, r.id),
    undo: async (db, r) => { await db.rows('media').delete(r.id) },
  },
  'cinema.video.add': {
    tables: ['media', 'arcs', 'watch', 'cinemaAwards'],
    async plan(db, { id, values: v, today }) {
      const video = youtubeId(String(v.reference))
      if (!video) throw Error('Enter a valid YouTube video link.')
      const existing = (await findYoutubeTitles(db, new Set([video]))).get(video)
      const row = validateTitle({ ...stampRow(id), title: str(v.title)!, type: 'YouTube Video', status: v.status as Title['status'], reference: youtubeUrl(video), completed: v.status === 'Completed' ? today : undefined })
      return {
        lines: [...line('Video', row.title), ...line('Link', row.reference), ...line('Status', row.status)],
        duplicates: existing ? [{ title: existing.title, href: titleHref(existing.id) }] : [],
        blocked: existing ? 'This YouTube video is already in your catalogue.' : undefined,
        observed: [], write: (db) => saveTitle(db, row),
      }
    },
    dependants: (db, r) => used(db, r.id),
    undo: async (db, r) => { await db.rows('media').delete(r.id) },
  },
  'cinema.screening.create': {
    tables: ['watch', 'media', 'arcs'],
    async plan(db, { id, values: v }) {
      const media = await db.rows('media').get(String(v.mediaId))
      if (!media) return { lines: [], blocked: 'Choose a title from Cinema Club.', observed: ['missing'], write: async () => {} }
      const arc = typeof v.arcId === 'string' ? await db.rows('arcs').get(v.arcId) : undefined
      const row = { ...stampRow(id), arcId: str(v.arcId), mediaId: media.id, date: String(v.date), outcome: v.outcome as 'watched' | undefined, episodes: num(v.episodes), season: num(v.season), minutes: num(v.minutes), rewatch: v.rewatch === true || undefined, notes: str(v.notes) }
      const same = await db.rows('watch').where('[mediaId+date]').equals([media.id, row.date]).count()
      return {
        lines: [...line('Title', media.title), ...line('Date', row.date), ...line('Outcome', row.outcome), ...line('Episodes', row.episodes), ...line('Season', row.season), ...line('Minutes', row.minutes), ...line('Rewatch', row.rewatch), ...line('Arc', arc?.name ?? 'Outside any arc'), ...line('Notes', row.notes)],
        date: row.date,
        notices: same ? ['This title already has ' + same + ' screening' + (same > 1 ? 's' : '') + ' that day. This one is added as well.'] : [],
        observed: ['media:' + stamp(media)], write: (db) => saveScreening(db, row),
      }
    },
    undo: async (db, r) => { await removeScreening(db, r.id) },
  },
}
