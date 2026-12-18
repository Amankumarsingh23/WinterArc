import { stampRow } from '../../../core/identity'
import { attachmentId, saveDraft, type Letter } from '../../time-capsule/repository'
import { line, str, type HandlerSet } from '../kernel'

export const handlers: HandlerSet = {
  'capsule.letter.draft': {
    tables: ['letters', 'envelopes', 'pictures', 'arcs'],
    async plan(_db, { id, values: v }) {
      const row: Letter = { ...stampRow(id), title: str(v.title) ?? '', body: str(v.body) ?? '', occasion: str(v.occasion) ?? '', opening: str(v.opening), color: 'Amber', attachment: false }
      if (!row.title && !row.body) throw Error('Enter a title or the start of the letter.')
      return {
        // Letter contents are private correspondence: the preview names them without repeating them.
        lines: [...line('Letter', 'Unsealed draft', { provenance: 'default' }), ...line('Title', row.title ? 'Entered' : 'Not yet', { sensitive: true }), ...line('Words', row.body.split(/\s+/).filter(Boolean).length), ...line('Intended opening', row.opening)],
        observed: [], write: async (db) => { await saveDraft(db, row, undefined) },
      }
    },
    dependants: async (db, r) => ((await db.rows('letters').get(r.id))?.sealed ? 'This letter has been sealed.' : undefined),
    undo: async (db, r) => {
      await db.rows('letters').delete(r.id)
      await db.envelopes.delete(r.id)
      await db.pictures.delete(attachmentId(r.id))
    },
  },
}
