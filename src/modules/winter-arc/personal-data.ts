import type { Row } from '../../core/database'
export { states } from '../../core/personal-schema'

export function letterStage(
  letter: Row<'letters'>,
  today: string,
) {
  if (letter.opened) return 'Opened'
  if (!letter.sealed) return 'Drafts'
  return letter.opening <= today ? 'Ready to open' : 'Sealed'
}
