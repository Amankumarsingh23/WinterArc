import type { z } from 'zod'
import type { editionSchema } from './press-schema'
type Edition = z.infer<typeof editionSchema>
export function issueCard(row: Edition) {
  return {
    id: row.id,
    slot: row.slot,
    headline: row.headline,
    number: row.number,
    state: row.state,
    kind: row.kind,
    from: row.period.from,
    to: row.period.to,
    year: row.period.from.slice(0, 4),
    updated: row.updated,
    published: row.published,
    mode: row.mode,
    theme: row.theme,
    purpose: row.purpose,
    favorite: row.favorite || undefined,
    cover: row.cover,
    subtitle: row.subtitle || undefined,
  }
}
export type IssueCard = ReturnType<typeof issueCard>
