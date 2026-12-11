import { delivery } from '../../core/envelope'
import type { Row } from '../../core/database'
export { states } from '../../core/personal-schema'

export function letterStage(
  letter: Row<'letters'>,
  today: string,
) {
  return delivery(letter, today)
}
