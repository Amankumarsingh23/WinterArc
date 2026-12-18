import { specOf } from '../discover/records'
import type { Piece } from './pieces'
import { sourceHref, type Source } from './reporting'

/** Where a cited record opens in Atlas, when it has a page. */
export const evidenceHref = (e: NonNullable<Piece['evidence']>[number]) => {
  if (e.table && e.id) return specOf(e.table)?.path({ id: e.id })
  if (!e.source) return undefined
  const at = e.source.indexOf(':')
  return sourceHref({ key: e.source, kind: e.source.slice(0, at) as Source['kind'], id: e.source.slice(at + 1), title: '' })
}
