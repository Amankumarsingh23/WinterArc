export type EnvelopeSource = {
  id: string
  created: string
  updated: string
  title: string
  arcId?: string
  opening?: string
  sealed?: string
  opened?: string
  condition?: string
  archived?: boolean
  replyTo?: string
  conversation?: string
  tags?: string[]
  color: 'Amber' | 'Mint' | 'Glacier'
}
export function envelope(row: EnvelopeSource) {
  const {
    id,
    arcId,
    created,
    updated,
    title,
    opening,
    sealed,
    opened,
    color,
    archived,
    replyTo,
    conversation,
    tags,
  } = row
  const type = row.condition
    ? 'Open When'
    : row.replyTo
      ? 'Reply'
      : 'Future self'
  const state = archived
    ? 'Archived'
    : opened
      ? 'Opened'
      : sealed
        ? 'Sealed'
        : 'Drafts'
  return {
    id,
    arcId,
    created,
    updated,
    title,
    opening,
    sealed,
    opened,
    color,
    archived,
    replyTo,
    conversation,
    tags,
    type,
    state,
    eligibility: opening ?? (row.condition ? '' : undefined),
  }
}
export type Envelope = ReturnType<typeof envelope>
export function delivery(
  row: { sealed?: string; opened?: string; opening?: string },
  today: string,
) {
  if (row.opened) return 'Opened'
  if (!row.sealed) return 'Drafts'
  return !row.opening || row.opening <= today ? 'Ready to open' : 'Sealed'
}
