import { processPhoto } from '../../../core/attachments'
import type { Picture } from '../../../core/attachment-record'
import { stampRow } from '../../../core/identity'
import { attachmentKey, dailyAt, removePhoto, savePhoto, type Photo, type PhotoInput } from '../../memories/repository'
import { line, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'memories.photo.add': {
    tables: ['arcs', 'memories', 'pictures', 'photoCollections', 'settings'],
    // Encoded before any transaction, with the same pipeline Memory Lane uses.
    files: async (v, id) => processPhoto(v.photo as Blob, attachmentKey(id)),
    async plan(db, { id, values: v, files }) {
      const picture = files as Picture | undefined
      if (!picture) throw Error('Choose a photograph.')
      const kind = v.kind === 'daily' ? 'daily' : 'gallery'
      const active = await db.rows('settings').get('preferences')
      const arcId = kind === 'daily' ? active?.active : undefined
      const conflict = kind === 'daily' ? await dailyAt(db, arcId, String(v.date)) : undefined
      const row = { ...stampRow(id), arcId, date: String(v.date), caption: str(v.caption) ?? '', location: str(v.location) ?? '', tags: [], kind, hidden: v.hidden === true || undefined } as PhotoInput
      return {
        lines: [...line('Date', row.date), ...line('Caption', row.caption), ...line('Location', row.location || 'Not given'), ...line('Placement', kind === 'daily' ? 'Daily photograph' : 'Gallery'), ...line('Private', row.hidden), ...line('Size', Math.round((picture.image.size + picture.thumbnail.size) / 1024) + ' KB stored')],
        date: row.date,
        duplicates: conflict ? [{ title: 'Daily photograph on ' + row.date, href: '/atlas/memories/photo/' + encodeURIComponent(conflict.id) }] : [],
        blocked: conflict ? 'There is already a daily photograph for this date. Add this one to the gallery instead.' : undefined,
        observed: [], write: (db) => savePhoto(db, row, picture),
      }
    },
    dependants: async (db, r) => ((await db.rows('photoCollections').where('photos').equals(r.id).count()) ? 'This photograph is now in an album or story.' : undefined),
    undo: async (db, _r, row) => { await removePhoto(db, row as Photo) },
  },
}
